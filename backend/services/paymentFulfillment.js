import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import Partner from '../models/Partner.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import HostelFeePayment from '../models/HostelFeePayment.js';
import ReelDurationPayment from '../models/ReelDurationPayment.js';
import PaymentClaim from '../models/PaymentClaim.js';
import emailService from './emailService.js';
import notificationService from './notificationService.js';
import referralService from './referralService.js';
import smsService from '../utils/smsService.js';
import {
  confirmPayment,
  refundPayment,
  NonFulfillableError,
  PaymentVerificationError
} from './razorpayService.js';

// Every Razorpay order this app creates is fulfilled here, from the order's own data
// (amount, notes) — never from values the client sends. Both the client /verify calls
// and the Razorpay webhook go through processPaidOrder(), and a PaymentClaim per order
// makes sure a payment is applied exactly once.

const toRupees = (paise) => Number(paise) / 100;

const getAdminWallet = async () => {
  let adminWallet = await Wallet.findOne({ role: 'admin' });
  if (adminWallet) return adminWallet;
  const AdminUser = mongoose.model('User');
  const adminUser = await AdminUser.findOne({ role: { $in: ['admin', 'superadmin'] } }).sort({ createdAt: 1 });
  if (!adminUser) return null;
  return Wallet.create({ partnerId: adminUser._id, role: 'admin', balance: 0 });
};

// ---------------------------------------------------------------- booking

const populateBooking = (id) => Booking.findById(id)
  .populate('propertyId')
  .populate('roomTypeId')
  .populate('userId', 'name email phone');

const afterBookingPaid = async (booking) => {
  // Partner payout
  try {
    const full = await Booking.findById(booking._id).populate('propertyId');
    const partnerId = full.propertyId?.partnerId;
    const payout = Number(booking.partnerPayout) || 0;
    if (partnerId && payout > 0) {
      const partnerWallet = await Wallet.getUnifiedWallet(partnerId);
      await partnerWallet.credit(payout, `Payment for Booking #${booking.bookingId}`, booking.bookingId, 'booking_payment');
    }
  } catch (err) { console.error('Wallet Credit Failed', err); }

  // Admin commission + tax
  try {
    const commission = Number(booking.adminCommission) || 0;
    const taxes = Number(booking.taxes) || 0;
    if (commission + taxes > 0) {
      const adminWallet = await getAdminWallet();
      if (adminWallet) {
        await adminWallet.credit(commission + taxes, `Commission (₹${commission}) & Tax (₹${taxes}) for Booking #${booking.bookingId}`, booking.bookingId, 'commission_tax');
      } else {
        console.warn('⚠️ No Admin user found. Cannot credit commission/tax.');
      }
    }
  } catch (err) { console.error('Admin Wallet Credit Failed', err); }

  const populated = await populateBooking(booking._id);

  try {
    const user = populated.userId;
    const property = populated.propertyId;
    const propertyName = property?.propertyName || property?.name;

    if (user && user.email) {
      emailService.sendBookingConfirmationEmail(user, populated).catch(err => console.error('Email trigger failed:', err));
    }
    if (user) {
      notificationService.sendToUser(user._id, {
        title: 'Booking Confirmed! 🎉',
        body: `Payment of ₹${populated.totalAmount} confirmed for ${propertyName || 'your stay'}. Booking ID: #${populated.bookingId}`
      }, { type: 'booking', bookingId: populated._id, url: '/bookings' }, 'user').catch(err => console.error('User Push failed:', err));
    }
    if (property && property.partnerId) {
      notificationService.sendToUser(property.partnerId, {
        title: 'New Paid Booking! 🔔',
        body: `${user?.name || 'A guest'} paid ₹${populated.totalAmount} for ${propertyName || 'your property'}.`
      }, { type: 'new_booking', bookingId: populated._id, url: '/partner/bookings' }, 'partner').catch(err => console.error('Partner Push failed:', err));

      const partnerUser = await Partner.findById(property.partnerId);
      if (partnerUser && partnerUser.phone) {
        smsService.sendSMS(partnerUser.phone, `New Booking Alert! Booking #${populated.bookingId} at ${propertyName}. Check App for details.`)
          .catch(err => console.error('Partner SMS failed:', err));
      }
    }
    notificationService.sendToAdmins({
      title: 'New Paid Reservation 💳',
      body: `Booking #${populated.bookingId} paid (₹${populated.totalAmount}) at ${propertyName || 'property'}`
    }, { type: 'admin_booking', bookingId: populated._id, url: '/admin/bookings' }).catch(err => console.error('Admin Push failed:', err));
  } catch (notifErr) {
    console.error('Notification Trigger Custom Error:', notifErr);
  }

  if (populated.userId) {
    const uId = populated.userId._id || populated.userId;
    referralService.processBookingCompletion(uId, populated._id).catch(e => console.error('Referral Trigger Error (Online):', e));
  }
  return populated;
};

const bookingHandler = {
  async fulfill({ order, payment }) {
    const bookingId = order.notes?.bookingId;
    if (!bookingId || !mongoose.isValidObjectId(bookingId)) {
      throw new NonFulfillableError('Order is not linked to a booking');
    }
    const booking = await Booking.findOneAndUpdate(
      { _id: bookingId, paymentStatus: { $ne: 'paid' }, bookingStatus: { $nin: ['cancelled', 'rejected'] } },
      { $set: { paymentStatus: 'paid', bookingStatus: 'confirmed', paymentId: payment.id, paymentMethod: 'razorpay' } },
      { new: true }
    );
    if (!booking) {
      const existing = await Booking.findById(bookingId);
      if (!existing) throw new NonFulfillableError('Booking no longer exists');
      if (existing.paymentStatus === 'paid') {
        if (existing.paymentId === payment.id) return { booking: await populateBooking(existing._id) };
        throw new NonFulfillableError('Booking was already paid by another payment');
      }
      throw new NonFulfillableError(`Booking is ${existing.bookingStatus}`);
    }
    return { booking: await afterBookingPaid(booking) };
  },
  async describe({ order }) {
    return { booking: await populateBooking(order.notes?.bookingId) };
  }
};

// ---------------------------------------------------------------- subscription

const subscriptionHandler = {
  async fulfill({ order, payment }) {
    const { planId, partnerId } = order.notes || {};
    const plan = mongoose.isValidObjectId(planId) ? await SubscriptionPlan.findById(planId) : null;
    if (!plan) throw new NonFulfillableError('Subscription plan no longer exists');
    const partner = mongoose.isValidObjectId(partnerId) ? await Partner.findById(partnerId) : null;
    if (!partner) throw new NonFulfillableError('Partner account not found');

    // Applied already (e.g. by the old /verify code before this service existed)
    if (await SubscriptionPayment.exists({ razorpayPaymentId: payment.id })) {
      await partner.populate('subscription.planId');
      return { subscription: partner.subscription };
    }

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + plan.durationDays);

    partner.subscription = {
      planId: plan._id,
      status: 'active',
      startDate: new Date(),
      expiryDate,
      propertiesAdded: 0, // fresh count for each new subscription
      transactionId: payment.id,
      leadsUsedThisMonth: 0,
      reelsUploaded: 0, // fresh reel allowance for each new subscription
      isPaused: false
    };
    await partner.save();
    await partner.populate('subscription.planId');

    try {
      await SubscriptionPayment.updateOne(
        { razorpayPaymentId: payment.id },
        {
          $setOnInsert: {
            partnerId: partner._id,
            partnerName: partner.name,
            partnerPhone: partner.phone,
            partnerEmail: partner.email,
            planId: plan._id,
            planName: plan.name,
            planTier: plan.tier,
            durationDays: plan.durationDays,
            amount: toRupees(payment.amount),
            razorpayOrderId: order.id,
            razorpayPaymentId: payment.id,
            paymentStatus: 'paid',
            startDate: partner.subscription.startDate,
            expiryDate: partner.subscription.expiryDate,
            paidAt: new Date()
          }
        },
        { upsert: true }
      );
    } catch (recErr) {
      console.error('Failed to record subscription payment:', recErr.message);
    }

    notificationService.sendToUser(partner._id, {
      title: 'Subscription Activated! 💎',
      body: `Your "${plan.name}" plan is active until ${expiryDate.toLocaleDateString('en-IN')}.`
    }, { type: 'subscription_activated', planId: plan._id, url: '/partner/subscriptions' }, 'partner').catch(e => console.error(e));

    notificationService.sendToAdmins({
      title: 'New Subscription Purchased 💵',
      body: `${partner.name || 'Partner'} purchased "${plan.name}" plan (₹${toRupees(payment.amount)}).`
    }, { type: 'admin_subscription', planId: plan._id, partnerId: partner._id, url: '/admin/payments?type=subscription' }).catch(e => console.error(e));

    return { subscription: partner.subscription };
  },
  async describe({ order }) {
    const partner = await Partner.findById(order.notes?.partnerId).populate('subscription.planId');
    return { subscription: partner?.subscription };
  }
};

// ---------------------------------------------------------------- hostel fee

const hostelReceipt = (fee) => ({
  receiptNumber: fee.receiptNumber,
  studentName: fee.studentName,
  studentId: fee.studentId,
  hostelName: fee.hostelName,
  feePeriod: fee.feePeriod,
  amount: fee.amount,
  paymentMethod: fee.paymentMethod,
  paymentId: fee.razorpayPaymentId,
  paymentStatus: fee.paymentStatus,
  paidAt: fee.paidAt,
  transactionDate: fee.paidAt
    ? new Date(fee.paidAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : undefined
});

const hostelFeeHandler = {
  async fulfill({ order, payment }) {
    const fee = await HostelFeePayment.findOneAndUpdate(
      { razorpayOrderId: order.id, paymentStatus: { $ne: 'paid' } },
      { $set: { paymentStatus: 'paid', razorpayPaymentId: payment.id, paidAt: new Date() } },
      { new: true }
    );
    if (!fee) {
      const existing = await HostelFeePayment.findOne({ razorpayOrderId: order.id });
      if (!existing) throw new NonFulfillableError('Hostel fee record not found');
      if (existing.razorpayPaymentId === payment.id) return { fee: existing, receipt: hostelReceipt(existing) };
      throw new NonFulfillableError('Hostel fee was already paid by another payment');
    }

    try {
      const userWallet = fee.userId ? await Wallet.getUnifiedWallet(fee.userId) : null;
      if (userWallet) {
        await Transaction.create({
          walletId: userWallet._id,
          partnerId: fee.userId,
          modelType: 'User',
          type: 'debit',
          category: 'booking_payment',
          amount: fee.amount,
          balanceAfter: userWallet.balance,
          description: `Paid Hostel Rent (${fee.hostelName}) - Receipt #${fee.receiptNumber}`,
          reference: fee.receiptNumber,
          status: 'completed',
          metadata: {
            razorpayOrderId: order.id,
            razorpayPaymentId: payment.id,
            notes: `Student: ${fee.studentName} (${fee.studentId})`
          }
        });
      }
    } catch (txErr) {
      console.error('Failed to create user transaction log:', txErr.message);
    }

    try {
      const adminWallet = await getAdminWallet();
      if (adminWallet) {
        await adminWallet.credit(
          fee.amount,
          `Hostel Rent Collection: ${fee.studentName} (${fee.hostelName}) - Receipt #${fee.receiptNumber}`,
          fee.receiptNumber,
          'booking_payment'
        );
      }
    } catch (adminErr) {
      console.error('Failed to credit admin wallet for hostel fee:', adminErr.message);
    }

    if (fee.userId) {
      notificationService.sendToUser(fee.userId, {
        title: 'Hostel Fee Paid Successfully ✅',
        body: `Receipt #${fee.receiptNumber}: ₹${fee.amount} paid for ${fee.hostelName} (${fee.feePeriod}).`
      }, { type: 'hostel_fee_paid', feeId: fee._id, url: '/' }, 'user').catch(e => console.error(e));
    }
    notificationService.sendToAdmins({
      title: 'Hostel Rent Collected 🏢',
      body: `${fee.studentName} paid ₹${fee.amount} for ${fee.hostelName}.`
    }, { type: 'admin_hostel_fee', feeId: fee._id, url: '/admin/payments?type=hostel' }).catch(e => console.error(e));

    return { fee, receipt: hostelReceipt(fee) };
  },
  async describe({ order }) {
    const fee = await HostelFeePayment.findOne({ razorpayOrderId: order.id });
    return { fee, receipt: fee ? hostelReceipt(fee) : null };
  }
};

// ---------------------------------------------------------------- wallet top-up

const walletTopupHandler = {
  async fulfill({ order, payment }) {
    const userId = order.notes?.userId;
    const role = order.notes?.role || 'partner';
    if (!mongoose.isValidObjectId(userId)) throw new NonFulfillableError('Order is not linked to a user');
    const wallet = await Wallet.getUnifiedWallet(userId);
    if (!wallet) throw new NonFulfillableError('Wallet not found');

    const amount = toRupees(order.amount);
    // Credited already (e.g. by the old /verify code before this service existed)
    if (!(await Transaction.exists({ reference: payment.id, category: 'topup' }))) {
      await wallet.credit(amount, 'Wallet Top-up', payment.id, 'topup');
      notificationService.sendToUser(userId, {
        title: 'Wallet Credited 💳',
        body: `₹${amount} has been added to your wallet. Current balance: ₹${wallet.balance}`
      }, { type: 'wallet_topup', url: role === 'partner' ? '/hotel/wallet' : '/wallet' }, role).catch(e => console.error(e));
    }
    return { amount, newBalance: wallet.balance };
  },
  async describe({ order }) {
    const wallet = await Wallet.getUnifiedWallet(order.notes?.userId);
    return { amount: toRupees(order.amount), newBalance: wallet?.balance };
  }
};

// ---------------------------------------------------------------- reel duration

const reelDurationHandler = {
  async fulfill({ order, payment }) {
    const record = await ReelDurationPayment.findOneAndUpdate(
      { razorpayOrderId: order.id, paymentStatus: { $in: ['pending', 'failed'] } },
      { $set: { paymentStatus: 'paid', razorpayPaymentId: payment.id, paidAt: new Date() } },
      { new: true }
    );
    if (!record) {
      const existing = await ReelDurationPayment.findOne({ razorpayOrderId: order.id });
      if (!existing) throw new NonFulfillableError('Reel payment record not found');
      if (existing.razorpayPaymentId === payment.id) return { record: existing };
      throw new NonFulfillableError(`Reel payment is already ${existing.paymentStatus}`);
    }

    try {
      await record.populate('user', 'name phone');
      notificationService.sendToAdmins({
        title: 'Reel Upload Payment 🎬',
        body: `${record.user?.name || 'A user'} paid ₹${record.amount} to upload a ${record.durationSec}s reel.`
      }, { type: 'admin_reel_payment', paymentId: record._id, url: '/admin/payments?type=reel' }).catch(e => console.error(e));
      record.depopulate('user');
    } catch (e) { console.error('Reel payment admin notification failed:', e.message); }

    return { record };
  },
  async describe({ order }) {
    return { record: await ReelDurationPayment.findOne({ razorpayOrderId: order.id }) };
  }
};

// ---------------------------------------------------------------- dispatcher

const handlers = {
  booking: bookingHandler,
  subscription: subscriptionHandler,
  hostel_fee: hostelFeeHandler,
  wallet_topup: walletTopupHandler,
  reel_duration: reelDurationHandler
};

/** Which of our flows created this order; null for orders not made by this app. */
export const resolveOrderType = async (order) => {
  const t = order?.notes?.type;
  if (t === 'subscription_purchase') return 'subscription';
  if (t === 'wallet_topup') return 'wallet_topup';
  if (t === 'reel_duration_charge') return 'reel_duration';
  if (t === 'hostel_fee') return 'hostel_fee';
  if (t === 'booking' || t === 'booking_init' || order?.notes?.bookingId) return 'booking';
  if (await HostelFeePayment.exists({ razorpayOrderId: order.id })) return 'hostel_fee';
  return null;
};

const notifyAdminsOfRefund = (type, order, payment, reason) => {
  notificationService.sendToAdmins({
    title: 'Payment auto-refunded ↩️',
    body: `₹${toRupees(payment.amount)} (${type}, ${payment.id}) was refunded: ${reason}`
  }, { type: 'admin_payment_refund', orderId: order.id, paymentId: payment.id, url: '/admin/payments' }).catch(e => console.error(e));
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STALE_CLAIM_MS = 2 * 60 * 1000;

/**
 * Applies a captured Razorpay payment to whatever its order was for, exactly once.
 *
 * authorize(order, type) — optional; throw PaymentVerificationError to reject (used by
 * /verify routes to make sure the caller owns the order).
 *
 * Returns { state, type, data?, reason? } where state is
 *   'done'       — applied now or earlier; data describes the result
 *   'refunded'   — could not be applied, payment refunded; reason says why
 *   'processing' — another request is applying it right now
 *   'ignored'    — the order was not created by this app (no action taken)
 */
export const processPaidOrder = async ({ orderId, paymentId, source, authorize }) => {
  const { order, payment } = await confirmPayment(orderId, paymentId);
  const type = await resolveOrderType(order);
  if (authorize) await authorize(order, type);

  if (!type) {
    // Could belong to another product on the same Razorpay account — never refund those.
    console.warn(`[payments] Ignoring payment ${payment.id}: order ${order.id} was not created by this app`);
    return { state: 'ignored' };
  }
  const handler = handlers[type];
  const ctx = { order, payment };

  let claim = null;
  try {
    claim = await PaymentClaim.create({
      orderId: order.id, paymentId: payment.id, type, source, amount: toRupees(payment.amount)
    });
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }

  if (!claim) {
    for (let attempt = 0; ; attempt++) {
      const existing = await PaymentClaim.findOne({ orderId: order.id });
      if (!existing) throw new Error('Payment claim disappeared, retry');

      if (existing.paymentId !== payment.id) {
        // A second successful payment on an order that was already paid
        const reason = 'Duplicate payment for an order that was already paid';
        await refundPayment(payment, reason);
        notifyAdminsOfRefund(type, order, payment, reason);
        return { state: 'refunded', type, reason };
      }
      if (existing.status === 'done') return { state: 'done', type, data: await handler.describe(ctx) };
      if (existing.status === 'refunded') return { state: 'refunded', type, reason: existing.error };

      if (Date.now() - new Date(existing.updatedAt).getTime() > STALE_CLAIM_MS) {
        // The request that took the claim died part-way; take it over.
        claim = await PaymentClaim.findOneAndUpdate(
          { _id: existing._id, status: 'processing', updatedAt: existing.updatedAt },
          { $set: { source } },
          { new: true }
        );
        if (claim) break;
        continue;
      }
      if (attempt >= 20) return { state: 'processing', type };
      await sleep(500);
    }
  }

  try {
    const data = await handler.fulfill(ctx);
    claim.status = 'done';
    await claim.save();
    return { state: 'done', type, data };
  } catch (err) {
    if (err instanceof NonFulfillableError) {
      let refund;
      try {
        refund = await refundPayment(payment, err.message);
      } catch (refundErr) {
        await PaymentClaim.deleteOne({ _id: claim._id }); // let a retry try again
        throw refundErr;
      }
      claim.status = 'refunded';
      claim.error = err.message;
      claim.refundId = refund?.id;
      await claim.save();
      console.warn(`[payments] Refunded ${payment.id} (${type}): ${err.message}`);
      notifyAdminsOfRefund(type, order, payment, err.message);
      return { state: 'refunded', type, reason: err.message };
    }
    await PaymentClaim.deleteOne({ _id: claim._id }); // transient failure: allow retry
    throw err;
  }
};

/** Development only (no Razorpay keys): apply a simulated `order_sim_*` order directly. */
export const fulfillSimulatedOrder = (type, orderId, paymentId) => {
  if (!String(orderId).startsWith('order_sim_')) throw new PaymentVerificationError('Not a simulated order');
  return handlers[type].fulfill({ order: { id: orderId, notes: {} }, payment: { id: paymentId } });
};

/**
 * Shared response for the /verify endpoints. `ok(data)` builds the success body.
 */
export const sendPaymentResult = (res, result, ok) => {
  switch (result.state) {
    case 'done':
      return res.json({ success: true, ...ok(result.data) });
    case 'refunded':
      return res.status(409).json({
        success: false,
        refunded: true,
        message: `Payment could not be applied (${result.reason}). The amount has been refunded to your account.`
      });
    case 'processing':
      return res.status(202).json({
        success: false,
        processing: true,
        message: 'Payment received and is being confirmed. Please check again in a minute.'
      });
    default:
      return res.status(400).json({ success: false, message: 'This payment is not recognised.' });
  }
};

export const sendPaymentError = (res, err, fallbackMessage) => {
  if (err instanceof PaymentVerificationError) {
    return res.status(err.status).json({ success: false, message: err.message });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({ success: false, message: fallbackMessage });
};
