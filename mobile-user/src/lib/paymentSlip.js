// Builds the full A4 payment slip HTML (same layout as the admin web slip).
// Rendered to PDF on the phone with expo-print.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

const esc = (v) => String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dt = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—');
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const cap = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const METHOD_LABELS = { upi: 'UPI', 'upi payment': 'UPI', gpay: 'Google Pay', 'google pay': 'Google Pay', phonepe: 'PhonePe', paytm: 'Paytm', qr: 'Scan QR (UPI)', 'scan qr': 'Scan QR (UPI)', online: 'Online' };
const methodLabel = (m) => METHOD_LABELS[String(m || '').toLowerCase()] || cap(m);

// Indian-system number to words: 125000 -> "One Lakh Twenty Five Thousand"
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
    'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const twoDigits = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return [h ? `${ONES[h]} Hundred` : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
};
export const amountInWords = (amount) => {
    const value = Math.round(Number(amount || 0) * 100);
    let rupees = Math.floor(value / 100);
    const paise = value % 100;
    if (!rupees && !paise) return 'Zero Rupees Only';
    const parts = [];
    const crore = Math.floor(rupees / 10000000); rupees %= 10000000;
    const lakh = Math.floor(rupees / 100000); rupees %= 100000;
    const thousand = Math.floor(rupees / 1000); rupees %= 1000;
    if (crore) parts.push(`${threeDigits(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rupees) parts.push(threeDigits(rupees));
    let words = parts.length ? `${parts.join(' ')} Rupees` : '';
    if (paise) words += `${words ? ' and ' : ''}${twoDigits(paise)} Paise`;
    return `${words} Only`;
};

const THEME = {
    hostel: { accent: '#b45309', soft: '#fffbeb', border: '#fcd34d', title: 'Hostel Fee Payment Receipt' },
    subscription: { accent: '#6d28d9', soft: '#f5f3ff', border: '#c4b5fd', title: 'Subscription Payment Receipt' }
};
const STATUS = {
    paid: { label: 'PAID', color: '#15803d' },
    pending: { label: 'PENDING', color: '#a16207' },
    failed: { label: 'FAILED', color: '#b91c1c' }
};

const rows = (pairs) => pairs
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v, mono]) => `<tr><th>${esc(k)}</th><td${mono ? ' class="mono"' : ''}>${esc(v)}</td></tr>`)
    .join('');

const section = (title, pairs) => {
    const body = rows(pairs);
    return body ? `<div class="box"><h3>${esc(title)}</h3><table class="kv">${body}</table></div>` : '';
};

export const buildSlipHtml = (slip, { generatedBy, copyLabel = "CUSTOMER COPY" } = {}) => {
    const t = THEME[slip.type];
    const st = STATUS[slip.status] || { label: String(slip.status || '').toUpperCase(), color: '#374151' };
    const isHostel = slip.type === 'hostel';
    const p = slip.payer || {};
    const pay = slip.payment || {};
    const issuer = slip.issuer || {};

    const payerSection = isHostel
        ? section('Received From (Student)', [
            ['Student Name', p.name],
            ['Student / Roll / Room No.', p.studentId],
            ['Paid via Account', p.accountName],
            ['Phone', p.phone],
            ['Email', p.email],
            ['User ID', p.userId, true]
        ])
        : section('Received From (Partner)', [
            ['Partner / Business Name', p.name],
            ['Owner Name', p.ownerName],
            ['Phone', p.phone],
            ['Email', p.email],
            ['Address', p.address],
            ['Partner ID', p.partnerId, true]
        ]);

    const forSection = isHostel
        ? section('Hostel Details', [
            ['Hostel Name', slip.hostel?.name],
            ['Fee Period', slip.hostel?.feePeriod],
            ['Hostel Account', slip.hostel?.accountName],
            ['Hostel Owner', slip.hostel?.ownerName],
            ['Hostel Phone', slip.hostel?.phone],
            ['Hostel Email', slip.hostel?.email],
            ['Hostel Address', slip.hostel?.address]
        ])
        : section('Plan Details', [
            ['Plan Name', slip.plan?.name],
            ['Tier', cap(slip.plan?.tier)],
            ['Validity', slip.plan?.durationDays ? `${slip.plan.durationDays} days` : ''],
            ['Plan Start Date', day(slip.plan?.startDate)],
            ['Plan Expiry Date', day(slip.plan?.expiryDate)],
            ['Properties Allowed', slip.plan?.maxProperties ?? ''],
            ['Lead Cap', slip.plan?.leadCap === 0 ? 'Unlimited' : (slip.plan?.leadCap ?? '')],
            ['Pause Days Allowed', slip.plan?.pauseDaysAllowed ?? ''],
            ['Badges', [slip.plan?.hasVerifiedTag && 'Verified', slip.plan?.hasPremiumTag && 'Premium'].filter(Boolean).join(', ')]
        ]);

    const lineDesc = isHostel
        ? `Hostel Fee — ${slip.hostel?.name || ''}${slip.hostel?.feePeriod ? ` (${slip.hostel.feePeriod})` : ''}`
        : `Subscription Plan — ${slip.plan?.name || ''}${slip.plan?.durationDays ? ` (${slip.plan.durationDays} days)` : ''}`;

    const paymentSection = section('Payment Details', [
        ['Payment Status', st.label],
        ['Payment Mode', methodLabel(pay.method)],
        ['Payment Gateway', cap(pay.gateway)],
        ['Razorpay Payment ID', pay.razorpayPaymentId, true],
        ['Razorpay Order ID', pay.razorpayOrderId, true],
        ['Order Created On', dt(slip.createdAt)],
        ['Paid On', slip.paidAt ? dt(slip.paidAt) : 'Not paid'],
        ['Record ID', slip.recordId, true]
    ]);

    const supportLine = [issuer.email && `Email: ${issuer.email}`, issuer.phone && `Phone: ${issuer.phone}`,
        issuer.whatsapp && `WhatsApp: ${issuer.whatsapp}`, issuer.hours && `Hours: ${issuer.hours}`].filter(Boolean).join('  ·  ');

    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" />
<title>${esc(`${isHostel ? 'Hostel-Fee' : 'Subscription'}-Receipt-${slip.receiptNumber}`)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #111827; margin: 0; font-size: 12px; }
  .slip { max-width: 760px; margin: 0 auto; border: 1px solid #e5e7eb; border-top: 6px solid ${t.accent}; border-radius: 10px; padding: 22px 26px; position: relative; overflow: hidden; }
  .watermark { position: absolute; top: 42%; left: 50%; transform: translate(-50%, -50%) rotate(-24deg); font-size: 96px; font-weight: 900; color: ${st.color}; opacity: 0.07; letter-spacing: 8px; pointer-events: none; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .brand { font-size: 26px; font-weight: 900; letter-spacing: -1px; }
  .brand span { color: ${t.accent}; }
  .brand-sub { font-size: 10px; color: #6b7280; margin-top: 2px; }
  .doc-title { text-align: right; }
  .doc-title h1 { margin: 0; font-size: 16px; color: ${t.accent}; text-transform: uppercase; letter-spacing: .5px; }
  .copy { display: inline-block; margin-top: 4px; font-size: 10px; font-weight: 700; border: 1px solid #d1d5db; border-radius: 4px; padding: 1px 6px; color: #4b5563; }
  .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 18px 0 14px; background: ${t.soft}; border: 1px solid ${t.border}; border-radius: 8px; padding: 10px 14px; }
  .meta div small { display: block; color: #6b7280; font-size: 10px; text-transform: uppercase; letter-spacing: .4px; }
  .meta div b { font-size: 13px; word-break: break-all; }
  .stamp { display: inline-block; border: 2px solid ${st.color}; color: ${st.color}; font-weight: 900; padding: 1px 10px; border-radius: 4px; letter-spacing: 2px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .box { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; break-inside: avoid; }
  .box h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; color: ${t.accent}; }
  table.kv { width: 100%; border-collapse: collapse; }
  table.kv th { text-align: left; font-weight: 500; color: #6b7280; padding: 3px 8px 3px 0; width: 42%; vertical-align: top; }
  table.kv td { padding: 3px 0; font-weight: 600; word-break: break-word; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-size: 11px; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 14px; }
  table.items th { background: ${t.accent}; color: #fff; text-align: left; padding: 7px 10px; font-size: 11px; }
  table.items td { padding: 8px 10px; border-bottom: 1px solid #e5e7eb; }
  table.items .r { text-align: right; }
  table.items tfoot td { font-weight: 800; font-size: 14px; border-bottom: none; background: ${t.soft}; }
  .words { margin-top: 6px; font-size: 11px; color: #374151; }
  .full { margin-top: 12px; }
  .note { margin-top: 12px; font-size: 10.5px; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 6px 10px; }
  .foot { margin-top: 18px; padding-top: 10px; border-top: 1px dashed #d1d5db; display: flex; justify-content: space-between; gap: 16px; font-size: 10px; color: #6b7280; }
  .sign { text-align: right; }
  .sign b { display: block; color: #111827; font-size: 11px; margin-top: 22px; }
</style></head>
<body>
<div class="slip">
  <div class="watermark">${esc(st.label)}</div>
  <div class="head">
    <div>
      <div class="brand">HOOM<span>ZO</span></div>
      <div class="brand-sub">Hostels · PGs · Stays</div>
    </div>
    <div class="doc-title">
      <h1>${esc(t.title)}</h1>
      <span class="copy">${esc(copyLabel)}</span>
    </div>
  </div>

  <div class="meta">
    <div><small>Receipt No.</small><b>${esc(slip.receiptNumber)}</b></div>
    <div><small>Payment Date</small><b>${esc(slip.paidAt ? dt(slip.paidAt) : dt(slip.createdAt))}</b></div>
    <div><small>Status</small><span class="stamp">${esc(st.label)}</span></div>
  </div>

  <div class="grid">
    ${payerSection}
    ${forSection}
  </div>

  <table class="items">
    <thead><tr><th style="width:40px">#</th><th>Description</th><th class="r" style="width:150px">Amount</th></tr></thead>
    <tbody><tr><td>1</td><td>${esc(lineDesc)}</td><td class="r">${esc(inr(slip.amount))}</td></tr></tbody>
    <tfoot><tr><td></td><td class="r">Total ${slip.status === 'paid' ? 'Paid' : 'Amount'} (${esc(slip.currency || 'INR')})</td><td class="r">${esc(inr(slip.amount))}</td></tr></tfoot>
  </table>
  <div class="words"><b>Amount in words:</b> ${esc(amountInWords(slip.amount))}</div>

  <div class="full">${paymentSection}</div>

  ${slip.legacy ? `<div class="note">This subscription was purchased before payment history was recorded. The amount shown is the plan's current price; confirm the exact amount in Razorpay using the Payment ID above.</div>` : ''}
  ${slip.status !== 'paid' ? `<div class="note">This payment is <b>${esc(st.label)}</b>. This slip is not a proof of payment.</div>` : ''}

  <div class="foot">
    <div>
      This is a computer-generated receipt and does not require a physical signature.<br/>
      ${supportLine ? `Support — ${esc(supportLine)}<br/>` : ''}
      Generated on ${esc(dt(new Date()))}${generatedBy ? ` by ${esc(generatedBy)}` : ''}
    </div>
    <div class="sign">For Hoomzo<b>Authorised Signatory</b></div>
  </div>
</div>
</body></html>`;
};


const slipFileName = (slip) => `${slip.type === 'hostel' ? 'Hostel-Fee' : 'Subscription'}-Receipt-${slip.receiptNumber}`
    .replace(/[^A-Za-z0-9._-]/g, '_');

// Creates a PDF and opens the share sheet (Save to Files / Drive / WhatsApp ...).
export const downloadSlipPdf = async (slip, opts) => {
    const html = buildSlipHtml(slip, opts);
    const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
    let fileUri = uri;
    try {
        const named = `${FileSystem.cacheDirectory}${slipFileName(slip)}.pdf`;
        await FileSystem.deleteAsync(named, { idempotent: true });
        await FileSystem.moveAsync({ from: uri, to: named });
        fileUri = named;
    } catch {
        // keep the generated (random) file name
    }
    if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save or share slip' });
    }
    return fileUri;
};

// Opens the system print preview (also has "Save as PDF").
export const printSlip = async (slip, opts) => {
    await Print.printAsync({ html: buildSlipHtml(slip, opts) });
};
