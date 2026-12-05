import Razorpay from 'razorpay';
import crypto from 'crypto';
import PaymentConfig from '../config/payment.config.js';
import Booking from '../models/Booking.js';
import AvailabilityLedger from '../models/AvailabilityLedger.js';
import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import Offer from '../models/Offer.js';
import Property from '../models/Property.js';
import mongoose from 'mongoose';
import emailService from '../services/emailService.js';
import notificationService from '../services/notificationService.js';
import smsService from '../utils/smsService.js';
import referralService from '../services/referralService.js';
import {
  isValidCheckoutSignature,
  isValidWebhookSignature,
  PaymentVerificationError
} from '../services/razorpayService.js';
import { processPaidOrder, sendPaymentResult, sendPaymentError } from '../services/paymentFulfillment.js';

// Initialize Razorpay
let razorpay;
try {
  if (PaymentConfig.razorpayKeyId && PaymentConfig.razorpayKeySecret) {
    razorpay = new Razorpay({
      key_id: PaymentConfig.razorpayKeyId,
      key_secret: PaymentConfig.razorpayKeySecret
    });
  } else {
    // For Development without Keys
    console.warn("⚠️ Razorpay Keys missing. Payment features will fail if used.");
    razorpay = {
      orders: {
        create: () => Promise.reject(new Error("Razorpay Not Initialized")),
        fetch: () => Promise.reject(new Error("Razorpay Not Initialized"))
      },
      payments: {
        fetch: () => Promise.reject(new Error("Razorpay Not Initialized")),
        refund: () => Promise.reject(new Error("Razorpay Not Initialized"))
      }
    };
  }
} catch (err) {
  console.error("Razorpay Init Failed:", err.message);
}

/**
 * @desc    Create Razorpay order for booking payment
 * @route   POST /api/payments/create-order
 * @access  Private
 */
export const createPaymentOrder = async (req, res) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.paymentStatus === 'paid') return res.status(400).json({ message: 'Booking already paid' });

    let amountInPaise = Math.round(booking.totalAmount * 100);
    if (!amountInPaise || amountInPaise <= 0) return res.status(400).json({ message: 'Invalid booking amount' });

    // WORKAROUND: Razorpay Test Accounts often have a limit (e.g., ₹15,000).
    // If using Test Keys, cap the request amount to ₹10,000 to allow testing the flow.
    const isTestKey = PaymentConfig.razorpayKeyId?.startsWith('rzp_test');
    const MAX_TEST_AMOUNT = 10000 * 100; // ₹10,000

    if (isTestKey && amountInPaise > MAX_TEST_AMOUNT) {
      console.warn(`⚠️ Capping Test Payment of ₹${booking.totalAmount} to ₹10,000 to avoid Razorpay Limit Check.`);
      amountInPaise = MAX_TEST_AMOUNT;
    }

    const options = {
      amount: amountInPaise,
      currency: PaymentConfig.currency,
      receipt: booking._id.toString(),
      notes: {
        bookingId: booking._id.toString(),
        userId: booking.userId.toString(),
        propertyId: booking.propertyId.toString(),
        type: 'booking'
      }
    };
    const order = await razorpay.orders.create(options);
    res.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency
      },
      booking: {
        id: booking._id,
        amount: booking.totalAmount,
        status: booking.bookingStatus,
        paymentStatus: booking.paymentStatus
      },
      razorpayKeyId: PaymentConfig.razorpayKeyId
    });
  } catch (error) {
    console.error('Create Payment Order Error:', error);
    res.status(500).json({
      message: 'Failed to create payment order',
      error: error.error?.description || error.message
    });
  }
};

/**
 * @desc    Verify Razorpay payment for a booking
 * @route   POST /api/payments/verify
 * @access  Private
 * The booking is taken from the Razorpay order (notes.bookingId), not from the request body.
 */
export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!isValidCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature' });
    }

    const result = await processPaidOrder({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      source: 'verify',
      authorize: (order, type) => {
        if (type !== 'booking') throw new PaymentVerificationError('This payment is not for a booking');
        if (order.notes?.userId && String(order.notes.userId) !== String(req.user._id)) {
          throw new PaymentVerificationError('Not allowed', 403);
        }
      }
    });

    return sendPaymentResult(res, result, (data) => ({
      message: 'Payment verified successfully',
      booking: data.booking
    }));
  } catch (error) {
    return sendPaymentError(res, error, 'Payment verification failed');
  }
};

/**
 * @desc    Handle Razorpay webhook
 * @route   POST /api/payments/webhook
 * @access  Public (Razorpay)
 * Completes payments the app never verified (app closed, network drop) and refunds
 * payments that can no longer be applied. Responds 5xx on temporary errors so Razorpay retries.
 */
export const handleWebhook = async (req, res) => {
  if (!PaymentConfig.razorpayWebhookSecret) {
    console.error('Webhook rejected: RAZORPAY_WEBHOOK_SECRET is not set');
    return res.status(500).json({ message: 'Webhook not configured' });
  }
  if (!isValidWebhookSignature(req.rawBody, req.headers['x-razorpay-signature'])) {
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }

  const { event, payload } = req.body || {};
  console.log(`📨 Webhook received: ${event}`);

  try {
    switch (event) {
      case 'payment.authorized':
      case 'payment.captured':
      case 'order.paid': {
        const p = payload?.payment?.entity;
        if (!p?.id || !p?.order_id) break;
        const result = await processPaidOrder({ orderId: p.order_id, paymentId: p.id, source: 'webhook' });
        console.log(`[webhook] ${event} ${p.id} -> ${result.state}${result.reason ? ` (${result.reason})` : ''}`);
        if (result.state === 'processing') {
          return res.status(503).json({ message: 'Payment is being processed, retry later' });
        }
        break;
      }
      case 'payment.failed':
        console.log('Payment failed:', payload?.payment?.entity?.id, payload?.payment?.entity?.error_description);
        break;
      case 'refund.failed': {
        const r = payload?.refund?.entity;
        console.error('Refund failed:', r?.id, r?.payment_id);
        notificationService.sendToAdmins({
          title: 'Refund failed ⚠️',
          body: `Refund ${r?.id} of ₹${(Number(r?.amount) || 0) / 100} for payment ${r?.payment_id} failed. Please refund it from the Razorpay dashboard.`
        }, { type: 'admin_refund_failed', paymentId: r?.payment_id, url: '/admin/payments' }).catch(e => console.error(e));
        break;
      }
      default:
        console.log('Unhandled event:', event);
    }
    return res.json({ status: 'ok' });
  } catch (error) {
    if (error instanceof PaymentVerificationError) {
      // e.g. payment not captured / amount mismatch: nothing to apply, don't make Razorpay retry
      console.warn(`[webhook] ${event} ignored: ${error.message}`);
      return res.json({ status: 'ignored' });
    }
    console.error('Webhook Error:', error);
    return res.status(500).json({ message: 'Webhook processing failed' });
  }
};

/**
 * @desc    Get payment details
 * @route   GET /api/payments/:paymentId
 * @access  Private
 */
export const getPaymentDetails = async (req, res) => {
  try {
    const { paymentId } = req.params;

    const payment = await razorpay.payments.fetch(paymentId);

    res.json({
      success: true,
      payment
    });

  } catch (error) {
    console.error('Get Payment Details Error:', error);
    res.status(500).json({ message: 'Failed to fetch payment details' });
  }
};

/**
 * @desc    Process refund
 * @route   POST /api/payments/refund/:bookingId
 * @access  Private
 */
export const processRefund = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { amount, reason } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.paymentStatus !== 'paid') return res.status(400).json({ message: 'Booking not paid' });
    const refundAmount = Math.round((amount || booking.totalAmount) * 100);
    const paymentId = booking.paymentId;
    if (!paymentId) return res.status(400).json({ message: 'Payment ID not found on booking' });
    const refund = await razorpay.payments.refund(paymentId, {
      amount: refundAmount,
      notes: { reason, bookingId: booking._id.toString() }
    });
    booking.paymentStatus = 'refunded';
    booking.bookingStatus = 'cancelled';
    booking.cancellationReason = reason;
    booking.cancelledAt = new Date();
    await booking.save();

    await AvailabilityLedger.deleteMany({
      source: 'platform',
      referenceId: booking._id
    });
    res.json({
      success: true,
      message: 'Refund processed successfully',
      refund: {
        id: refund.id,
        amount: refund.amount / 100,
        status: refund.status
      }
    });
  } catch (error) {
    console.error('Process Refund Error:', error);
    res.status(500).json({ message: 'Refund processing failed', error: error.message });
  }
};
