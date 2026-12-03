import mongoose from 'mongoose';

// One document per successful subscription purchase by a partner.
// Partner.subscription only holds the *current* plan, so this is the
// permanent payment history the admin Payments page reads from.
const subscriptionPaymentSchema = new mongoose.Schema({
  partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', index: true },
  partnerName: { type: String, trim: true },
  partnerPhone: { type: String, trim: true },
  partnerEmail: { type: String, trim: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan' },
  planName: { type: String, trim: true },
  planTier: { type: String },
  durationDays: { type: Number },
  amount: { type: Number, required: true, min: 0 },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String, unique: true, sparse: true },
  paymentStatus: { type: String, enum: ['paid'], default: 'paid' },
  startDate: { type: Date },
  expiryDate: { type: Date },
  paidAt: { type: Date, default: Date.now, index: true },
  // Created later from Partner.subscription for a purchase made before this model existed
  // (amount = plan price at that time of backfill).
  backfilled: { type: Boolean, default: false },
  // Partner cleared this from their own history. Admin still sees it.
  hiddenForPartner: { type: Boolean, default: false }
}, { timestamps: true });

const SubscriptionPayment = mongoose.model('SubscriptionPayment', subscriptionPaymentSchema);
export default SubscriptionPayment;
