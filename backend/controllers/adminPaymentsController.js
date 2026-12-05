import mongoose from 'mongoose';
import InfoPage from '../models/InfoPage.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import HostelFeePayment from '../models/HostelFeePayment.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import Partner from '../models/Partner.js';
import User from '../models/User.js';
import ReelDurationPayment from '../models/ReelDurationPayment.js';
import '../models/Reel.js'; // registered for populate('reel')
import '../models/Admin.js'; // reel payer may be an Admin (refPath userModel)

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseDateRange = (from, to) => {
  const range = {};
  if (from) {
    const d = new Date(from);
    if (!Number.isNaN(d.getTime())) { d.setHours(0, 0, 0, 0); range.$gte = d; }
  }
  if (to) {
    const d = new Date(to);
    if (!Number.isNaN(d.getTime())) { d.setHours(23, 59, 59, 999); range.$lte = d; }
  }
  return Object.keys(range).length ? range : null;
};

const inRange = (date, range) => {
  if (!range) return true;
  if (!date) return false;
  const t = new Date(date).getTime();
  if (range.$gte && t < range.$gte.getTime()) return false;
  if (range.$lte && t > range.$lte.getTime()) return false;
  return true;
};

const toHostelRow = (p) => ({
  id: String(p._id),
  type: 'hostel',
  amount: p.amount,
  status: p.paymentStatus,
  date: p.paidAt || p.createdAt,
  payerName: p.studentName,
  payerContact: p.userId?.phone || p.userId?.email || '',
  title: p.hostelName,
  subtitle: p.feePeriod,
  reference: p.receiptNumber,
  razorpayOrderId: p.razorpayOrderId || '',
  razorpayPaymentId: p.razorpayPaymentId || '',
  legacy: false,
  details: {
    receiptNumber: p.receiptNumber,
    studentName: p.studentName,
    studentId: p.studentId,
    hostelName: p.hostelName,
    feePeriod: p.feePeriod,
    paymentMethod: p.paymentMethod,
    paymentGateway: p.paymentGateway,
    accountName: p.userId?.name || '',
    accountPhone: p.userId?.phone || '',
    accountEmail: p.userId?.email || '',
    createdAt: p.createdAt,
    paidAt: p.paidAt || null
  }
});

const toSubscriptionRow = (p) => ({
  id: String(p._id),
  type: 'subscription',
  amount: p.amount,
  status: 'paid',
  date: p.paidAt || p.createdAt,
  payerName: p.partnerName || 'Partner',
  payerContact: p.partnerPhone || p.partnerEmail || '',
  title: p.planName || 'Subscription Plan',
  subtitle: [p.planTier, p.durationDays ? `${p.durationDays} days` : null].filter(Boolean).join(' · '),
  reference: p.razorpayPaymentId || '',
  razorpayOrderId: p.razorpayOrderId || '',
  razorpayPaymentId: p.razorpayPaymentId || '',
  legacy: !!(p.legacy || p.backfilled),
  details: {
    partnerId: p.partnerId ? String(p.partnerId) : '',
    partnerName: p.partnerName || '',
    partnerPhone: p.partnerPhone || '',
    partnerEmail: p.partnerEmail || '',
    planName: p.planName || '',
    planTier: p.planTier || '',
    durationDays: p.durationDays || null,
    startDate: p.startDate || null,
    expiryDate: p.expiryDate || null,
    paidAt: p.paidAt || null
  }
});

/**
 * Subscriptions bought before SubscriptionPayment existed only live on
 * Partner.subscription (current plan). Surface those so nothing is hidden.
 * Amount is the plan's current price, so they are flagged `legacy`.
 */
const getLegacySubscriptionRows = async ({ searchRegex, dateRange }) => {
  const recordedIds = await SubscriptionPayment.distinct('razorpayPaymentId');
  const partners = await Partner.find({
    'subscription.transactionId': { $exists: true, $nin: [null, '', ...recordedIds] },
    'subscription.planId': { $exists: true, $ne: null }
  })
    .select('name phone email subscription')
    .populate('subscription.planId', 'name price tier durationDays')
    .lean();

  return partners
    .filter((p) => p.subscription?.planId)
    .map((p) => ({
      _id: `legacy-${p._id}`,
      legacy: true,
      partnerId: p._id,
      partnerName: p.name,
      partnerPhone: p.phone,
      partnerEmail: p.email,
      planName: p.subscription.planId.name,
      planTier: p.subscription.planId.tier,
      durationDays: p.subscription.planId.durationDays,
      amount: p.subscription.planId.price || 0,
      razorpayPaymentId: p.subscription.transactionId,
      startDate: p.subscription.startDate,
      expiryDate: p.subscription.expiryDate,
      paidAt: p.subscription.startDate
    }))
    .filter((r) => inRange(r.paidAt, dateRange))
    .filter((r) => !searchRegex || [r.partnerName, r.partnerPhone, r.partnerEmail, r.planName, r.razorpayPaymentId]
      .some((v) => v && searchRegex.test(String(v))));
};

// 'used' = paid and the reel has been published with it
const REEL_PAID = ['paid', 'used'];

const fmtSeconds = (sec) => {
  const n = Number(sec) || 0;
  return n >= 60 ? `${Math.floor(n / 60)}m ${n % 60 ? `${n % 60}s` : ''}`.trim() : `${n}s`;
};

const toReelRow = (p) => ({
  id: String(p._id),
  type: 'reel',
  amount: p.amount,
  status: REEL_PAID.includes(p.paymentStatus) ? 'paid' : p.paymentStatus,
  date: p.paidAt || p.createdAt,
  payerName: p.user?.name || (p.userModel === 'Partner' ? 'Partner' : 'User'),
  payerContact: p.user?.phone || p.user?.email || '',
  title: 'Reel upload',
  subtitle: [fmtSeconds(p.durationSec), p.uploaderType === 'vendor' ? 'partner' : 'user'].join(' · '),
  reference: p.razorpayPaymentId || '',
  razorpayOrderId: p.razorpayOrderId || '',
  razorpayPaymentId: p.razorpayPaymentId || '',
  legacy: false,
  details: {
    accountName: p.user?.name || '',
    accountPhone: p.user?.phone || '',
    accountEmail: p.user?.email || '',
    accountType: p.userModel,
    durationSec: p.durationSec,
    freeDurationSec: p.freeDurationSnapshot,
    paymentStatus: p.paymentStatus,
    reelCaption: p.reel?.caption || '',
    reelPublished: p.paymentStatus === 'used' || !!p.reel,
    createdAt: p.createdAt,
    paidAt: p.paidAt || null
  }
});

/** Ids of users/partners whose name, phone or email matches the search. */
const findAccountIds = async (searchRegex) => {
  const q = { $or: ['name', 'phone', 'email'].map((f) => ({ [f]: searchRegex })) };
  const [users, partners] = await Promise.all([
    User.find(q).select('_id').limit(500).lean(),
    Partner.find(q).select('_id').limit(500).lean()
  ]);
  return [...users, ...partners].map((d) => d._id);
};

/**
 * @desc    Unified list of hostel fee + subscription + reel upload payments for admin
 * @route   GET /api/admin/payments
 * @query   type=all|hostel|subscription|reel, status=paid|pending|failed|all,
 *          search, from, to (YYYY-MM-DD), page, limit
 * @access  Admin
 */
export const getAdminPayments = async (req, res) => {
  try {
    const type = ['hostel', 'subscription', 'reel'].includes(req.query.type) ? req.query.type : 'all';
    const status = ['paid', 'pending', 'failed', 'all'].includes(req.query.status) ? req.query.status : 'paid';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 1000);
    const search = (req.query.search || '').trim();
    const searchRegex = search ? new RegExp(escapeRegex(search), 'i') : null;
    const dateRange = parseDateRange(req.query.from, req.query.to);
    const want = (t) => type === 'all' || type === t;

    // ---- Hostel fee query ----
    const hostelBase = {};
    if (searchRegex) {
      hostelBase.$or = ['studentName', 'studentId', 'hostelName', 'receiptNumber', 'razorpayPaymentId']
        .map((f) => ({ [f]: searchRegex }));
    }
    const hostelQuery = { ...hostelBase };
    if (status !== 'all') hostelQuery.paymentStatus = status;
    if (dateRange) hostelQuery[status === 'paid' ? 'paidAt' : 'createdAt'] = dateRange;

    // ---- Subscription query (only successful purchases are recorded) ----
    const subQuery = {};
    if (searchRegex) {
      subQuery.$or = ['partnerName', 'partnerPhone', 'partnerEmail', 'planName', 'razorpayPaymentId']
        .map((f) => ({ [f]: searchRegex }));
    }
    if (dateRange) subQuery.paidAt = dateRange;
    const includeSubs = status === 'paid' || status === 'all';

    // ---- Reel upload (duration charge) query ----
    const reelBase = {};
    if (searchRegex) {
      const accountIds = await findAccountIds(searchRegex);
      reelBase.$or = [
        { razorpayPaymentId: searchRegex },
        { razorpayOrderId: searchRegex },
        ...(accountIds.length ? [{ user: { $in: accountIds } }] : [])
      ];
    }
    const reelQuery = { ...reelBase };
    if (status === 'paid') reelQuery.paymentStatus = { $in: REEL_PAID };
    else if (status !== 'all') reelQuery.paymentStatus = status;
    if (dateRange) reelQuery[status === 'paid' ? 'paidAt' : 'createdAt'] = dateRange;

    const window = page * limit; // enough rows from each source to build this page

    const [
      hostelDocs, hostelCount, subDocs, subCount, legacyRows,
      reelDocs, reelCount,
      hostelPaidAgg, hostelPendingCount, subAgg, reelPaidAgg, reelPendingCount
    ] = await Promise.all([
      want('hostel')
        ? HostelFeePayment.find(hostelQuery).sort(status === 'paid' ? { paidAt: -1 } : { createdAt: -1 }).limit(window)
          .populate('userId', 'name phone email').lean()
        : [],
      want('hostel') ? HostelFeePayment.countDocuments(hostelQuery) : 0,
      want('subscription') && includeSubs
        ? SubscriptionPayment.find(subQuery).sort({ paidAt: -1 }).limit(window).lean()
        : [],
      want('subscription') && includeSubs ? SubscriptionPayment.countDocuments(subQuery) : 0,
      getLegacySubscriptionRows({ searchRegex, dateRange }),
      want('reel')
        ? ReelDurationPayment.find(reelQuery).sort(status === 'paid' ? { paidAt: -1 } : { createdAt: -1 }).limit(window)
          .populate('user', 'name phone email')
          .populate('reel', 'caption')
          .lean()
        : [],
      want('reel') ? ReelDurationPayment.countDocuments(reelQuery) : 0,
      // Summary cards always show every type (respecting search + date)
      HostelFeePayment.aggregate([
        { $match: { ...hostelBase, paymentStatus: 'paid', ...(dateRange ? { paidAt: dateRange } : {}) } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      HostelFeePayment.countDocuments({ ...hostelBase, paymentStatus: 'pending', ...(dateRange ? { createdAt: dateRange } : {}) }),
      SubscriptionPayment.aggregate([
        { $match: subQuery },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      ReelDurationPayment.aggregate([
        { $match: { ...reelBase, paymentStatus: { $in: REEL_PAID }, ...(dateRange ? { paidAt: dateRange } : {}) } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      ReelDurationPayment.countDocuments({ ...reelBase, paymentStatus: 'pending', ...(dateRange ? { createdAt: dateRange } : {}) })
    ]);

    const showLegacy = want('subscription') && includeSubs;
    const rows = [
      ...hostelDocs.map((d) => ({ ...toHostelRow(d), _sort: status === 'paid' ? d.paidAt : d.createdAt })),
      ...subDocs.map((d) => ({ ...toSubscriptionRow(d), _sort: d.paidAt })),
      ...(showLegacy ? legacyRows.map((d) => ({ ...toSubscriptionRow(d), _sort: d.paidAt })) : []),
      ...reelDocs.map((d) => ({ ...toReelRow(d), _sort: status === 'paid' ? d.paidAt : d.createdAt }))
    ]
      .sort((a, b) => new Date(b._sort || 0) - new Date(a._sort || 0))
      .map(({ _sort, ...row }) => row);

    const total = hostelCount + subCount + (showLegacy ? legacyRows.length : 0) + reelCount;
    const payments = rows.slice((page - 1) * limit, page * limit);

    const hostelPaid = hostelPaidAgg[0] || { total: 0, count: 0 };
    const subPaid = subAgg[0] || { total: 0, count: 0 };
    const reelPaid = reelPaidAgg[0] || { total: 0, count: 0 };
    const legacyTotal = legacyRows.reduce((s, r) => s + (r.amount || 0), 0);

    res.status(200).json({
      success: true,
      payments,
      page,
      limit,
      total,
      hasMore: page * limit < total,
      summary: {
        hostel: { total: hostelPaid.total, count: hostelPaid.count, pendingCount: hostelPendingCount },
        subscription: {
          total: subPaid.total + legacyTotal,
          count: subPaid.count + legacyRows.length,
          legacyCount: legacyRows.length
        },
        reel: { total: reelPaid.total, count: reelPaid.count, pendingCount: reelPendingCount },
        grandTotal: hostelPaid.total + subPaid.total + legacyTotal + reelPaid.total
      }
    });
  } catch (error) {
    console.error('Get admin payments error:', error);
    res.status(500).json({ success: false, message: 'Failed to load payments' });
  }
};


const formatAddress = (a) => (a
  ? [a.street, a.city, a.state, a.zipCode, a.country].filter(Boolean).join(', ')
  : '');

const getIssuerContact = async () => {
  const pages = await InfoPage.find({ slug: 'support' })
    .select('audience supportEmail supportPhone supportWhatsapp supportHours').lean();
  // Prefer user-facing support details, fall back to partner ones.
  pages.sort((a, b) => (a.audience === 'user' ? 0 : 1) - (b.audience === 'user' ? 0 : 1));
  const pick = (k) => pages.map((p) => p[k]).find(Boolean) || '';
  return {
    name: 'Hoomzo',
    email: pick('supportEmail'),
    phone: pick('supportPhone'),
    whatsapp: pick('supportWhatsapp'),
    hours: pick('supportHours')
  };
};

export const subscriptionReceiptNumber = (rec) =>
  `HZ-SUB-${String(rec.razorpayPaymentId || rec._id).replace(/^pay_/, '').slice(-10).toUpperCase()}`;

const hostelSlip = (p, issuer) => ({
  type: 'hostel',
  recordId: String(p._id),
  receiptNumber: p.receiptNumber,
  status: p.paymentStatus,
  amount: p.amount,
  currency: 'INR',
  createdAt: p.createdAt,
  paidAt: p.paidAt || null,
  payment: {
    method: p.paymentMethod,
    gateway: p.paymentGateway || 'razorpay',
    razorpayOrderId: p.razorpayOrderId || '',
    razorpayPaymentId: p.razorpayPaymentId || ''
  },
  payer: {
    name: p.studentName,
    studentId: p.studentId,
    accountName: p.userId?.name || '',
    phone: p.userId?.phone || '',
    email: p.userId?.email || '',
    userId: p.userId?._id ? String(p.userId._id) : ''
  },
  hostel: {
    name: p.hostelName,
    feePeriod: p.feePeriod,
    accountName: p.hostelAccountId?.name || '',
    ownerName: p.hostelAccountId?.ownerName || '',
    phone: p.hostelAccountId?.phone || '',
    email: p.hostelAccountId?.email || '',
    address: formatAddress(p.hostelAccountId?.address)
  },
  issuer
});

const subscriptionSlip = async (rec, legacy, issuer) => {
  const [partner, plan] = await Promise.all([
    rec.partnerId ? Partner.findById(rec.partnerId).select('name ownerName phone email address').lean() : null,
    rec.planId ? SubscriptionPlan.findById(rec.planId).lean() : null
  ]);
  return {
    type: 'subscription',
    legacy: !!(legacy || rec.backfilled),
    recordId: String(rec._id),
    receiptNumber: subscriptionReceiptNumber(rec),
    status: 'paid',
    amount: rec.amount,
    currency: 'INR',
    createdAt: rec.createdAt || rec.paidAt,
    paidAt: rec.paidAt || null,
    payment: {
      method: 'Online',
      gateway: 'razorpay',
      razorpayOrderId: rec.razorpayOrderId || '',
      razorpayPaymentId: rec.razorpayPaymentId || ''
    },
    payer: {
      name: partner?.name || rec.partnerName || 'Partner',
      ownerName: partner?.ownerName || '',
      phone: partner?.phone || rec.partnerPhone || '',
      email: partner?.email || rec.partnerEmail || '',
      address: formatAddress(partner?.address),
      partnerId: rec.partnerId ? String(rec.partnerId) : ''
    },
    plan: {
      name: rec.planName || plan?.name || '',
      tier: rec.planTier || plan?.tier || '',
      description: plan?.description || '',
      durationDays: rec.durationDays || plan?.durationDays || null,
      maxProperties: plan?.maxProperties ?? null,
      leadCap: plan?.leadCap ?? null,
      pauseDaysAllowed: plan?.pauseDaysAllowed ?? null,
      hasVerifiedTag: !!plan?.hasVerifiedTag,
      hasPremiumTag: !!plan?.hasPremiumTag,
      startDate: rec.startDate || null,
      expiryDate: rec.expiryDate || null
    },
    issuer
  };
};

/**
 * Loads full slip data for one payment.
 * `accountIds` (optional) restricts it to records owned by those User/Partner ids.
 * Returns { status, body } so admin and user routes can share it.
 */
export const loadPaymentSlip = async (type, id, { accountIds } = {}) => {
  const notFound = { status: 404, body: { success: false, message: 'Payment not found' } };
  const bad = { status: 400, body: { success: false, message: 'Invalid payment id' } };
  const owns = (ownerId) => !accountIds || (ownerId && accountIds.includes(String(ownerId)));

  if (type === 'hostel') {
    if (!mongoose.isValidObjectId(id)) return bad;
    const p = await HostelFeePayment.findById(id)
      .populate('userId', 'name phone email')
      .populate('hostelAccountId', 'name ownerName phone email address')
      .lean();
    if (!p || !owns(p.userId?._id || p.userId)) return notFound;
    return { status: 200, body: { success: true, slip: hostelSlip(p, await getIssuerContact()) } };
  }

  if (type === 'subscription') {
    if (String(id).startsWith('legacy-')) {
      // Older purchase only stored on the partner (see getLegacySubscriptionRows)
      const partnerId = id.slice('legacy-'.length);
      if (!mongoose.isValidObjectId(partnerId) || !owns(partnerId)) return accountIds ? notFound : bad;
      const partner = await Partner.findById(partnerId).select('name phone email subscription').lean();
      if (!partner?.subscription?.planId) return notFound;
      const plan = await SubscriptionPlan.findById(partner.subscription.planId).lean();
      const rec = {
        _id: id,
        partnerId: partner._id,
        partnerName: partner.name,
        partnerPhone: partner.phone,
        partnerEmail: partner.email,
        planId: partner.subscription.planId,
        planName: plan?.name,
        planTier: plan?.tier,
        durationDays: plan?.durationDays,
        amount: plan?.price || 0,
        razorpayPaymentId: partner.subscription.transactionId,
        startDate: partner.subscription.startDate,
        expiryDate: partner.subscription.expiryDate,
        paidAt: partner.subscription.startDate
      };
      return { status: 200, body: { success: true, slip: await subscriptionSlip(rec, true, await getIssuerContact()) } };
    }
    if (!mongoose.isValidObjectId(id)) return bad;
    const rec = await SubscriptionPayment.findById(id).lean();
    if (!rec || !owns(rec.partnerId)) return notFound;
    return { status: 200, body: { success: true, slip: await subscriptionSlip(rec, false, await getIssuerContact()) } };
  }

  return { status: 400, body: { success: false, message: 'Invalid payment type' } };
};

/**
 * @desc    Everything needed to print a full payment slip (admin copy)
 * @route   GET /api/admin/payments/:type/:id/slip
 * @access  Admin
 */
export const getAdminPaymentSlip = async (req, res) => {
  try {
    const { status, body } = await loadPaymentSlip(req.params.type, req.params.id);
    res.status(status).json(body);
  } catch (error) {
    console.error('Get admin payment slip error:', error);
    res.status(500).json({ success: false, message: 'Failed to load payment slip' });
  }
};
