import Razorpay from 'razorpay';
import crypto from 'crypto';
import PaymentConfig from '../config/payment.config.js';

let instance = null;

export const isRazorpayConfigured = () =>
  !!(PaymentConfig.razorpayKeyId && PaymentConfig.razorpayKeySecret);

export const getRazorpay = () => {
  if (!instance && isRazorpayConfigured()) {
    instance = new Razorpay({
      key_id: PaymentConfig.razorpayKeyId,
      key_secret: PaymentConfig.razorpayKeySecret
    });
  }
  return instance;
};

/** The payment is wrong for this order (bad signature, other order, not paid). Client error, nothing to refund. */
export class PaymentVerificationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'PaymentVerificationError';
    this.status = status;
  }
}

/** Money was taken but the thing it paid for can no longer be given. The payment is refunded. */
export class NonFulfillableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NonFulfillableError';
  }
}

const safeEqual = (a, b) => {
  const A = Buffer.from(String(a || ''));
  const B = Buffer.from(String(b || ''));
  return A.length > 0 && A.length === B.length && crypto.timingSafeEqual(A, B);
};

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

/** Signature returned to the checkout handler: HMAC(order_id|payment_id) with the API key secret. */
export const isValidCheckoutSignature = (orderId, paymentId, signature) => {
  if (!PaymentConfig.razorpayKeySecret || !orderId || !paymentId || !signature) return false;
  return safeEqual(hmac(PaymentConfig.razorpayKeySecret, `${orderId}|${paymentId}`), signature);
};

/** Webhook signature: HMAC of the exact raw request body with the webhook secret. */
export const isValidWebhookSignature = (rawBody, signature) => {
  if (!PaymentConfig.razorpayWebhookSecret || !rawBody || !signature) return false;
  return safeEqual(hmac(PaymentConfig.razorpayWebhookSecret, rawBody), signature);
};

/**
 * Asks Razorpay for the order and payment, checks they belong together and the full
 * amount was paid, and captures the payment if it is only authorized.
 * Returns { order, payment } where payment.status === 'captured'.
 */
export const confirmPayment = async (orderId, paymentId) => {
  const rzp = getRazorpay();
  if (!rzp) throw new Error('Razorpay is not configured');

  const [order, fetched] = await Promise.all([
    rzp.orders.fetch(orderId),
    rzp.payments.fetch(paymentId)
  ]);

  if (!order || !fetched || fetched.order_id !== order.id) {
    throw new PaymentVerificationError('Payment does not belong to this order');
  }

  let payment = fetched;
  if (payment.status === 'authorized') {
    try {
      payment = await rzp.payments.capture(paymentId, payment.amount, payment.currency);
    } catch (err) {
      // Captured meanwhile by Razorpay auto-capture or a parallel request
      payment = await rzp.payments.fetch(paymentId);
    }
  }

  if (payment.status !== 'captured') {
    throw new PaymentVerificationError(`Payment is not completed (status: ${payment.status})`);
  }
  if (Number(payment.amount) !== Number(order.amount)) {
    throw new PaymentVerificationError('Paid amount does not match the order amount');
  }
  return { order, payment };
};

/** Full refund of whatever has not been refunded yet. */
export const refundPayment = async (payment, reason) => {
  const rzp = getRazorpay();
  const remaining = Number(payment.amount) - Number(payment.amount_refunded || 0);
  if (!rzp || remaining <= 0) return null;
  return rzp.payments.refund(payment.id, {
    amount: remaining,
    speed: 'normal',
    notes: { reason: String(reason || 'Auto refund').slice(0, 250) }
  });
};
