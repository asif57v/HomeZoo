// WhatsApp chat link for an Indian phone number (wa.me needs the country code, digits only).
export const toWhatsAppNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`; // local 10-digit mobile
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits; // already has a country code
};

export const whatsAppLink = (phone, message) => {
  const num = toWhatsAppNumber(phone);
  if (!num) return '';
  return `https://wa.me/${num}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
};

// Official WhatsApp glyph path (24x24 viewBox)
export const WHATSAPP_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';

export const enquiryMessage = (name, property) =>
  `Hi ${name && name !== 'Guest User' ? name : 'there'}, this is regarding your enquiry for ${property || 'my property'} on Hoomzo.`;

// ---------------------------------------------------------------------------
// Partner -> lead WhatsApp reply. The text is admin editable (Admin > WhatsApp Lead Message);
// {placeholders} are filled from the enquiry's property. DEFAULT_LEAD_TEMPLATE is used when
// the admin has not set one.
// ---------------------------------------------------------------------------
export const SITE_URL = 'https://hoomzo.com';

export const DEFAULT_LEAD_TEMPLATE = [
  'Dear {userName},',
  "Thank you for expressing interest in my {propertyName} located in {location}, on Hoomzo. I'd love to connect with you to discuss the details further. Please let me know a convenient time for us to speak.",
  '',
  '*{propertyName}, {location}, {propertyType} | Property ID - {propertyId}*',
  '{propertyName}, located in {location}, is priced at {price}. {details} {amenities}',
  '',
  'You can revisit the property details here: {link}',
  '',
  'Best Regards,',
  '{propertyName}',
].join('\n');

// Shown in the admin editor
export const LEAD_TEMPLATE_PLACEHOLDERS = [
  { key: 'userName', label: 'Enquirer name', example: 'Astha' },
  { key: 'propertyName', label: 'Property name', example: 'Mannat Pg home' },
  { key: 'location', label: 'Area, City', example: 'Sector 137, Noida' },
  { key: 'propertyType', label: 'Property type', example: 'PG' },
  { key: 'propertyId', label: 'Property ID', example: 'HZ-PG-1001' },
  { key: 'price', label: 'Price', example: 'Rs 9,000/month' },
  { key: 'details', label: 'Meals / sharing / BHK / area etc.', example: 'Meal Option - Yes, Available (Breakfast, Lunch, Dinner). For - Girls. Sharing - Double Sharing.' },
  { key: 'amenities', label: 'Amenities', example: 'Amenities: TT Table, Gym, Lift.' },
  { key: 'link', label: 'Property link', example: 'https://hoomzo.com/property/665f1' },
  { key: 'partnerName', label: 'Partner name', example: 'Asif Mansoori' },
  { key: 'enquiryId', label: 'Enquiry ID', example: 'LEAD-308690-189' },
];

const TYPE_LABEL = { pg: 'PG', hostel: 'Hostel', rent: 'Rental home', buy: 'Home for sale', plot: 'Plot', hotel: 'Hotel', resort: 'Resort', villa: 'Villa', homestay: 'Homestay', tent: 'Tent stay' };

const inr = (n) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const compactInr = (n) => {
  const v = Number(n);
  if (v >= 1e7) return `${+(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `${+(v / 1e5).toFixed(2)} Lakh`;
  return inr(v);
};

// All placeholder values for one enquiry
export const leadMessageValues = (booking = {}, partnerName = '') => {
  const p = booking.propertyId || {};
  const type = String(p.propertyType || booking.propertyType || '').toLowerCase();
  const addr = p.address || {};

  const price = type === 'rent' ? p.rentDetails?.monthlyRent
    : type === 'buy' ? p.buyDetails?.expectedPrice
    : type === 'plot' ? p.plotDetails?.expectedPrice
    : booking.propertyStartingPrice;
  const priceText = price > 0
    ? (type === 'buy' || type === 'plot' ? `Rs ${compactInr(price)}`
      : `Rs ${inr(price)}${['pg', 'hostel', 'rent'].includes(type) ? '/month' : '/night'}`)
    : 'on request';

  const facts = [];
  if (['pg', 'hostel'].includes(type)) {
    const food = p.pgDetails?.foodIncluded || {};
    const meals = ['breakfast', 'lunch', 'dinner'].filter((m) => food[m]).map((m) => m[0].toUpperCase() + m.slice(1));
    facts.push(`Meal Option - ${meals.length ? `Yes, Available (${meals.join(', ')})` : 'Not included'}.`);
    if (p.pgDetails?.gender) facts.push(`For - ${p.pgDetails.gender}.`);
    const sharing = (booking.propertySharingOptions || []).join(', ');
    if (sharing) facts.push(`Sharing - ${sharing}.`);
  } else if (type === 'rent') {
    const r = p.rentDetails || {};
    if (r.type) facts.push(`Type - ${r.type}.`);
    if (r.furnishing) facts.push(`Furnishing - ${r.furnishing === 'Unfurnished' ? 'Unfurnished' : `${r.furnishing} furnished`}.`);
  } else if (type === 'buy') {
    const b = p.buyDetails || {};
    const area = b.area?.superBuiltUp || b.area?.carpet;
    if (b.type) facts.push(`Type - ${b.type}.`);
    if (area) facts.push(`Area - ${inr(area)} ${b.area?.unit || 'sqft'}.`);
    if (b.facing) facts.push(`Facing - ${b.facing}.`);
  } else if (type === 'plot') {
    const pl = p.plotDetails || {};
    if (pl.plotArea) facts.push(`Area - ${inr(pl.plotArea)} ${pl.unit || 'sqyrd'}.`);
    if (pl.facing) facts.push(`Facing - ${pl.facing}.`);
  }
  const amenities = (p.amenities || []).filter(Boolean).slice(0, 8);

  return {
    userName: booking.userId?.name && booking.userId.name !== 'Guest User' ? booking.userId.name : 'there',
    propertyName: p.propertyName || p.name || 'my property',
    location: [addr.area, addr.city].filter(Boolean).join(', '),
    propertyType: TYPE_LABEL[type] || 'Property',
    propertyId: p.propertyCode || '',
    price: priceText,
    details: facts.join(' '),
    amenities: amenities.length ? `Amenities: ${amenities.join(', ')}.` : '',
    link: p._id ? `${SITE_URL}/property/${p._id}` : SITE_URL,
    partnerName: partnerName || '',
    enquiryId: booking.bookingId || '',
  };
};

// Fill {placeholders}; unknown ones are left as typed. Tidies gaps left by empty values.
export const fillLeadTemplate = (template, values) =>
  String(template || DEFAULT_LEAD_TEMPLATE)
    .replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m))
    .replace(/ located in ,/g, ',')
    .replace(/, ,/g, ',')
    .replace(/ \| Property ID - \*/g, '*')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const buildLeadWhatsAppMessage = (booking, template, partnerName) =>
  fillLeadTemplate(template, leadMessageValues(booking, partnerName));
