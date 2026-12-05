import mongoose from 'mongoose';

// One document per Razorpay order we have started fulfilling.
// The unique orderId is the lock that stops the client /verify call and the
// webhook (or two webhook retries) from applying the same payment twice.
const paymentClaimSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true },
  paymentId: { type: String, required: true, index: true },
  type: { type: String, required: true },
  status: { type: String, enum: ['processing', 'done', 'refunded'], default: 'processing', index: true },
  amount: { type: Number }, // rupees
  source: { type: String }, // 'verify' | 'webhook'
  error: { type: String },
  refundId: { type: String }
}, { timestamps: true });

const PaymentClaim = mongoose.model('PaymentClaim', paymentClaimSchema);
export default PaymentClaim;
