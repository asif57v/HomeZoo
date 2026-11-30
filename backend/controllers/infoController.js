import InfoPage, { INFO_PAGE_SLUGS } from '../models/InfoPage.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { getFeatureFlags } from '../middlewares/featureGuards.js';

export const getPublicPage = async (req, res) => {
  try {
    const { audience, slug } = req.params;

    if (!['user', 'partner'].includes(audience)) {
      return res.status(400).json({ success: false, message: 'Invalid audience' });
    }

    if (!INFO_PAGE_SLUGS.includes(slug)) {
      return res.status(400).json({ success: false, message: 'Invalid page type' });
    }

    const page = await InfoPage.findOne({ audience, slug, isActive: true });

    if (!page) {
      return res.status(404).json({ success: false, message: 'Page not configured yet' });
    }

    res.status(200).json({ success: true, page });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching page' });
  }
};

export const getPublicPlatformStatus = async (req, res) => {
  try {
    const settings = await PlatformSettings.getSettings();
    res.status(200).json({
      success: true,
      platformOpen: settings.platformOpen,
      maintenanceMode: settings.maintenanceMode,
      bookingDisabledMessage: settings.bookingDisabledMessage,
      maintenanceTitle: settings.maintenanceTitle,
      maintenanceMessage: settings.maintenanceMessage
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching platform status' });
  }
};

export const getFinancialSettings = async (req, res) => {
  try {
    const settings = await PlatformSettings.getSettings();
    // Only expose taxRate to public/users. defaultCommission is internal usually, 
    // but specific requirement asks for transparency or at least backend uses it.
    // Frontend only needs taxRate for breakdown.
    res.status(200).json({
      success: true,
      taxRate: settings.taxRate ?? 0,
      categoryTaxRates: Object.fromEntries(settings.categoryTaxRates || [])
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching financial settings' });
  }
};

// Public: global feature switches (subscription / Razorpay) shared by the User App and Hotel Panel
export const getTopRatedSectionConfig = async (req, res) => {
  try {
    const settings = await PlatformSettings.getSettings();
    const c = settings.topRatedPartnersSection || {};
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      enabled: c.enabled !== false,
      badgeText: c.badgeText ?? 'Verified Excellence',
      title: (c.title ? c.title.replace(/HomeZo/gi, 'Hoomzo') : 'Top Rated Hoomzo Partners'),
      subtitle: (c.subtitle ? c.subtitle.replace(/HomeZo/gi, 'Hoomzo') : ''),
      buttonText: c.buttonText ?? 'View All Partners',
      maxPartners: c.maxPartners || 6
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching section settings' });
  }
};

// Partner panel: admin-edited WhatsApp reply template for leads (empty = apps use their built-in default)
export const getLeadWhatsAppTemplate = async (req, res) => {
  try {
    const settings = await PlatformSettings.getSettings();
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, template: settings.leadWhatsAppTemplate || '' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching WhatsApp template' });
  }
};

export const getPublicFeatureFlags = async (req, res) => {
  try {
    const { subscriptionEnabled, razorpayEnabled, phonepeHostelFeesEnabled } = await getFeatureFlags();
    const settings = await PlatformSettings.getSettings();
    const nearbySearchRadiusKm = Number(settings.nearbySearchRadiusKm) || 50;
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, subscriptionEnabled, razorpayEnabled, phonepeHostelFeesEnabled, nearbySearchRadiusKm });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching feature flags' });
  }
};
