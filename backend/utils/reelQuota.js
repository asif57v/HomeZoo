import Partner from '../models/Partner.js';
import { getFeatureFlags } from '../middlewares/featureGuards.js';

/**
 * Reel uploads are part of the subscription packages: each plan has `reelLimit`
 * (0 = not included, -1 = unlimited). Only a partner with an active subscription may upload,
 * up to the plan's limit per subscription period. Duration charges still apply on top.
 *
 * When the admin turns the subscription system OFF, reel uploads stay open (old behaviour).
 * Admins are never limited.
 */

const isAdmin = (user) => user?.role === 'admin' || user?.role === 'superadmin';

/** Linked Partner for a logged-in User or Partner (lookup only, never creates one). */
async function findPartner(user) {
  if (!user) return null;
  let partner = await Partner.findById(user._id).populate('subscription.planId');
  if (!partner && user.phone) {
    partner = await Partner.findOne({ phone: user.phone }).populate('subscription.planId');
  }
  return partner;
}

/**
 * @returns {{ allowed: boolean, code: string, message: string, limit: number|null,
 *            used: number, remaining: number|null, unlimited: boolean, planName: string|null,
 *            partnerId: string|null }}
 */
export async function getReelQuota(user) {
  const base = {
    allowed: true,
    code: 'OK',
    message: '',
    limit: null,
    used: 0,
    remaining: null,
    unlimited: true,
    planName: null,
    partnerId: null,
  };

  if (isAdmin(user)) return { ...base, code: 'ADMIN' };

  const { subscriptionEnabled } = await getFeatureFlags();
  if (!subscriptionEnabled) return { ...base, code: 'SUBSCRIPTION_DISABLED' };

  const partner = await findPartner(user);
  const sub = partner?.subscription;
  const plan = sub?.planId && typeof sub.planId === 'object' ? sub.planId : null;
  const isActive =
    plan && sub.status === 'active' && sub.expiryDate && new Date(sub.expiryDate) > new Date();

  if (!isActive) {
    return {
      ...base,
      allowed: false,
      code: plan ? 'SUBSCRIPTION_EXPIRED' : 'NO_SUBSCRIPTION',
      message: plan
        ? 'Your subscription has ended. Please renew a subscription plan to upload reels.'
        : 'Reel upload is available only with a subscription plan. Please choose a plan to upload reels.',
      unlimited: false,
      limit: 0,
      remaining: 0,
      partnerId: partner ? String(partner._id) : null,
    };
  }

  const limit = Number(plan.reelLimit ?? 0);
  const used = Number(sub.reelsUploaded || 0);
  const common = { ...base, planName: plan.name, used, partnerId: String(partner._id) };

  if (limit < 0) return { ...common, code: 'OK' };

  if (limit === 0) {
    return {
      ...common,
      allowed: false,
      code: 'NOT_IN_PLAN',
      message: `Your ${plan.name} plan does not include reel uploads. Please upgrade your subscription to upload reels.`,
      unlimited: false,
      limit: 0,
      remaining: 0,
    };
  }

  const remaining = Math.max(0, limit - used);
  return {
    ...common,
    allowed: remaining > 0,
    code: remaining > 0 ? 'OK' : 'LIMIT_REACHED',
    message:
      remaining > 0
        ? ''
        : `Reel limit reached! Your ${plan.name} plan allows ${limit} ${limit === 1 ? 'reel' : 'reels'}. Please upgrade your subscription to upload more.`,
    unlimited: false,
    limit,
    remaining,
  };
}

/** Counts one uploaded reel against the partner's current subscription. */
export async function recordReelUpload(quota) {
  if (!quota?.partnerId || quota.code !== 'OK') return;
  await Partner.updateOne({ _id: quota.partnerId }, { $inc: { 'subscription.reelsUploaded': 1 } });
}
