import mongoose from 'mongoose';
import HostelFeePayment from '../models/HostelFeePayment.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Partner from '../models/Partner.js';
import { accountIdsFor } from '../utils/partnerResolver.js';
import { loadPaymentSlip, subscriptionReceiptNumber } from './adminPaymentsController.js';

// "Clear history" only hides records from the user's own list.
// The admin Payments page keeps every record for transparency.

const validIds = (ids) => ids.filter((id) => mongoose.isValidObjectId(id));

/**
 * Subscriptions bought before SubscriptionPayment existed only live on
 * Partner.subscription. Create a record for them once, so they show up in the
 * partner's history (and can be hidden like any other record).
 */
const backfillSubscriptions = async (accountIds) => {
  const partners = await Partner.find({
    _id: { $in: accountIds },
    'subscription.transactionId': { $exists: true, $nin: [null, ''] },
    'subscription.planId': { $exists: true, $ne: null }
  }).select('name phone email subscription').lean();

  await Promise.all(partners.map(async (p) => {
    const exists = await SubscriptionPayment.exists({ razorpayPaymentId: p.subscription.transactionId });
    if (exists) return;
    const plan = await SubscriptionPlan.findById(p.subscription.planId).lean();
    if (!plan) return;
    await SubscriptionPayment.updateOne(
      { razorpayPaymentId: p.subscription.transactionId },
      {
        $setOnInsert: {
          partnerId: p._id,
          partnerName: p.name,
          partnerPhone: p.phone,
          partnerEmail: p.email,
          planId: plan._id,
          planName: plan.name,
          planTier: plan.tier,
          durationDays: plan.durationDays,
          amount: plan.price,
          razorpayPaymentId: p.subscription.transactionId,
          paymentStatus: 'paid',
          startDate: p.subscription.startDate,
          expiryDate: p.subscription.expiryDate,
          paidAt: p.subscription.startDate || new Date(),
          backfilled: true
        }
      },
      { upsert: true }
    ).catch((e) => { if (e.code !== 11000) throw e; });
  }));
};

const hostelQueryFor = (ids) => ({ userId: { $in: ids }, paymentStatus: 'paid', hiddenForUser: { $ne: true } });
const subQueryFor = (ids) => ({ partnerId: { $in: ids }, hiddenForPartner: { $ne: true } });

/**
 * @desc    My hostel fee + subscription payments (for slips)
 * @route   GET /api/my-payments?type=all|hostel|subscription&page&limit
 * @access  Private (user or partner)
 */
export const getMyPayments = async (req, res) => {
  try {
    const type = ['hostel', 'subscription'].includes(req.query.type) ? req.query.type : 'all';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
    const ids = validIds(await accountIdsFor(req.user));

    await backfillSubscriptions(ids).catch((e) => console.error('Subscription backfill failed:', e.message));

    const window = page * limit;
    const hq = hostelQueryFor(ids);
    const sq = subQueryFor(ids);

    const [hostelDocs, hostelCount, subDocs, subCount] = await Promise.all([
      type !== 'subscription' ? HostelFeePayment.find(hq).sort({ paidAt: -1 }).limit(window).lean() : [],
      HostelFeePayment.countDocuments(hq),
      type !== 'hostel' ? SubscriptionPayment.find(sq).sort({ paidAt: -1 }).limit(window).lean() : [],
      SubscriptionPayment.countDocuments(sq)
    ]);

    const rows = [
      ...hostelDocs.map((p) => ({
        id: String(p._id),
        type: 'hostel',
        amount: p.amount,
        status: p.paymentStatus,
        date: p.paidAt || p.createdAt,
        title: p.hostelName,
        subtitle: `${p.studentName}${p.feePeriod ? ` · ${p.feePeriod}` : ''}`,
        receiptNumber: p.receiptNumber
      })),
      ...subDocs.map((p) => ({
        id: String(p._id),
        type: 'subscription',
        amount: p.amount,
        status: 'paid',
        date: p.paidAt || p.createdAt,
        title: p.planName || 'Subscription Plan',
        subtitle: p.durationDays ? `${p.durationDays} days plan` : 'Subscription',
        receiptNumber: subscriptionReceiptNumber(p)
      }))
    ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    const total = type === 'hostel' ? hostelCount : type === 'subscription' ? subCount : hostelCount + subCount;

    res.json({
      success: true,
      payments: rows.slice((page - 1) * limit, page * limit),
      page,
      limit,
      total,
      hasMore: page * limit < total,
      counts: { hostel: hostelCount, subscription: subCount, all: hostelCount + subCount }
    });
  } catch (error) {
    console.error('Get my payments error:', error);
    res.status(500).json({ success: false, message: 'Failed to load payment history' });
  }
};

/**
 * @desc    Full slip data for one of my payments
 * @route   GET /api/my-payments/:type/:id/slip
 * @access  Private
 */
export const getMyPaymentSlip = async (req, res) => {
  try {
    if (String(req.params.id).startsWith('legacy-')) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    const ids = validIds(await accountIdsFor(req.user));
    const { status, body } = await loadPaymentSlip(req.params.type, req.params.id, { accountIds: ids });
    res.status(status).json(body);
  } catch (error) {
    console.error('Get my payment slip error:', error);
    res.status(500).json({ success: false, message: 'Failed to load slip' });
  }
};

/**
 * @desc    Remove one payment from my history (admin keeps it)
 * @route   DELETE /api/my-payments/:type/:id
 * @access  Private
 */
export const hideMyPayment = async (req, res) => {
  try {
    const { type, id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: 'Invalid payment id' });
    const ids = validIds(await accountIdsFor(req.user));

    let result;
    if (type === 'hostel') {
      result = await HostelFeePayment.updateOne({ _id: id, userId: { $in: ids } }, { $set: { hiddenForUser: true } });
    } else if (type === 'subscription') {
      result = await SubscriptionPayment.updateOne({ _id: id, partnerId: { $in: ids } }, { $set: { hiddenForPartner: true } });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid payment type' });
    }
    if (!result.matchedCount) return res.status(404).json({ success: false, message: 'Payment not found' });
    res.json({ success: true, message: 'Removed from your history' });
  } catch (error) {
    console.error('Hide my payment error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove payment' });
  }
};

/**
 * @desc    Clear my payment history (all, or only one type). Admin keeps the records.
 * @route   DELETE /api/my-payments?type=all|hostel|subscription
 * @access  Private
 */
export const clearMyPayments = async (req, res) => {
  try {
    const type = ['hostel', 'subscription'].includes(req.query.type) ? req.query.type : 'all';
    const ids = validIds(await accountIdsFor(req.user));
    let cleared = 0;
    if (type !== 'subscription') {
      const r = await HostelFeePayment.updateMany(hostelQueryFor(ids), { $set: { hiddenForUser: true } });
      cleared += r.modifiedCount;
    }
    if (type !== 'hostel') {
      const r = await SubscriptionPayment.updateMany(subQueryFor(ids), { $set: { hiddenForPartner: true } });
      cleared += r.modifiedCount;
    }
    res.json({ success: true, cleared, message: cleared ? `${cleared} record(s) cleared` : 'Nothing to clear' });
  } catch (error) {
    console.error('Clear my payments error:', error);
    res.status(500).json({ success: false, message: 'Failed to clear history' });
  }
};
