import mongoose from 'mongoose';

const platformSettingsSchema = new mongoose.Schema(
  {
    platformOpen: {
      type: Boolean,
      default: true
    },
    maintenanceMode: {
      type: Boolean,
      default: false
    },
    bookingDisabledMessage: {
      type: String,
      default: 'Bookings are temporarily disabled. Please try again later.'
    },
    maintenanceTitle: {
      type: String,
      default: 'We will be back soon.'
    },
    maintenanceMessage: {
      type: String,
      default: 'The platform is under scheduled maintenance. Please check back in some time.'
    },
    defaultCommission: {
      type: Number,
      default: 10 // Percentage
    },
    taxRate: {
      type: Number,
      default: 12 // Percentage (GST)
    },
    /** Per-category GST override keyed by lowercase propertyType (pg, hotel, ...). Missing key => taxRate */
    categoryTaxRates: {
      type: Map,
      of: Number,
      default: {}
    },
    /** Home page "Top Rated Partners" section: all text is admin editable */
    topRatedPartnersSection: {
      enabled: { type: Boolean, default: true },
      badgeText: { type: String, default: 'Verified Excellence', maxlength: 60 },
      title: { type: String, default: 'Top Rated Hoomzo Partners', maxlength: 120 },
      subtitle: {
        type: String,
        default: 'Collaborate with our highest-performing locality experts and trusted land advisors with proven track records and verified titles.',
        maxlength: 400
      },
      buttonText: { type: String, default: 'View All Partners', maxlength: 40 },
      maxPartners: { type: Number, default: 6, min: 1, max: 10 }
    },
    /** Message a partner sends to a lead from the WhatsApp button. {placeholders} are filled per enquiry */
    leadWhatsAppTemplate: { type: String, default: "", maxlength: 3000 },
    /** User app: show properties within this many km of the user's live location */
    nearbySearchRadiusKm: {
      type: Number,
      default: 50,
      min: 1,
      max: 1000
    },
    /** How long the "New" tag stays on a property card after approval. value 0 = never show */
    newTagDuration: {
      value: { type: Number, default: 7, min: 0 },
      unit: { type: String, enum: ['hours', 'days'], default: 'days' }
    },
    /** Admin "Platform Feature Controls": global switches read by both apps and enforced in the APIs */
    featureControls: {
      subscriptionEnabled: { type: Boolean, default: true },
      subscriptionUpdatedAt: { type: Date },
      subscriptionUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
      razorpayEnabled: { type: Boolean, default: true },
      razorpayUpdatedAt: { type: Date },
      razorpayUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
      phonepeHostelFeesEnabled: { type: Boolean, default: true },
      phonepeHostelFeesUpdatedAt: { type: Date },
      phonepeHostelFeesUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    },
    /** Free allowance granted to NEW partners at registration (admin controlled) */
    partnerFreeTrial: {
      enabled: { type: Boolean, default: true },
      freeProperties: { type: Number, default: 1, min: 0 },
      freeLeads: { type: Number, default: 5, min: 0 },
    },
    reelCouponTarget: {
      type: Number,
      default: 1000 // Default target likes
    },
    reelCouponDiscount: {
      type: Number,
      default: 500 // Default flat discount
    },
    /** Legacy global reel duration (kept as fallback; prefer reelPricing.user / reelPricing.vendor) */
    reelFreeDurationSec: {
      type: Number,
      default: 10,
      min: 1,
    },
    reelMaxDurationSec: {
      type: Number,
      default: 60,
      min: 1,
    },
    reelPaidDurationEnabled: {
      type: Boolean,
      default: false,
    },
    reelDurationTiers: [
      {
        minDuration: { type: Number, required: true, min: 0 },
        maxDuration: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true, min: 0 },
        enabled: { type: Boolean, default: true },
        order: { type: Number, default: 0 },
      },
    ],
    /**
     * Independent Reel duration/pricing per uploader type.
     * Admin edits these from Reel Settings. Code must not hardcode prices/limits.
     */
    reelPricing: {
      user: {
        active: { type: Boolean, default: true },
        freeDurationSec: { type: Number, default: 10, min: 1 },
        maxDurationSec: { type: Number, default: 60, min: 1 },
        paidDurationEnabled: { type: Boolean, default: false },
        durationTiers: [
          {
            minDuration: { type: Number, required: true, min: 0 },
            maxDuration: { type: Number, required: true, min: 1 },
            price: { type: Number, required: true, min: 0 },
            enabled: { type: Boolean, default: true },
            order: { type: Number, default: 0 },
          },
        ],
      },
      vendor: {
        active: { type: Boolean, default: true },
        freeDurationSec: { type: Number, default: 20, min: 1 },
        maxDurationSec: { type: Number, default: 60, min: 1 },
        paidDurationEnabled: { type: Boolean, default: false },
        durationTiers: [
          {
            minDuration: { type: Number, required: true, min: 0 },
            maxDuration: { type: Number, required: true, min: 1 },
            price: { type: Number, required: true, min: 0 },
            enabled: { type: Boolean, default: true },
            order: { type: Number, default: 0 },
          },
        ],
      },
    },
  },
  { timestamps: true }
);

platformSettingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

platformSettingsSchema.methods.getTaxRateFor = function (propertyType) {
  const key = String(propertyType || '').toLowerCase();
  const override = this.categoryTaxRates?.get(key);
  if (typeof override === 'number' && Number.isFinite(override)) return override;
  return this.taxRate ?? 12;
};

const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);

export default PlatformSettings;

