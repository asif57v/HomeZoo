import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Building2, Crown, IndianRupee, Search, Download, X, ChevronLeft, ChevronRight,
    Receipt, Clock, Copy, RefreshCw, Layers, FileDown, Loader2, Film
} from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../../services/adminService';
import useAdminStore from '../store/adminStore';
import { printSlip } from '../../../utils/paymentSlip';

// Fetches full slip data and opens print / "Save as PDF".
const useSlipDownload = () => {
    const admin = useAdminStore((s) => s.admin);
    const [busyId, setBusyId] = useState(null);
    const download = useCallback(async (payment) => {
        const key = `${payment.type}-${payment.id}`;
        try {
            setBusyId(key);
            const res = await adminService.getPaymentSlip(payment.type, payment.id);
            if (!res.success || !res.slip) throw new Error(res.message);
            const who = admin?.name || admin?.email || '';
            await printSlip(res.slip, { generatedBy: who ? `${who} (Admin)` : '' });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Could not generate slip');
        } finally {
            setBusyId(null);
        }
    }, [admin]);
    return { download, busyId };
};

const SlipButton = ({ payment, onDownload, busy, compact }) => (
    <button
        onClick={(e) => { e.stopPropagation(); onDownload(payment); }}
        disabled={busy}
        title="Download / print slip"
        className={compact
            ? 'p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-900 hover:text-white disabled:opacity-50'
            : 'w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-black disabled:opacity-60'}
    >
        {busy ? <Loader2 size={compact ? 15 : 16} className="animate-spin" /> : <FileDown size={compact ? 15 : 16} />}
        {!compact && (busy ? 'Preparing slip…' : 'Download Slip (PDF / Print)')}
    </button>
);

// Each payment type gets its own colour family so they never blend together.
const TYPE_STYLES = {
    hostel: {
        label: 'Hostel Fee',
        icon: Building2,
        badge: 'bg-amber-100 text-amber-800 border-amber-200',
        rowBorder: 'border-l-amber-500',
        rowHover: 'hover:bg-amber-50/60',
        amount: 'text-amber-700',
        card: 'bg-linear-to-br from-amber-50 to-orange-50 border-amber-200',
        cardIcon: 'bg-amber-500 text-white',
        tabActive: 'bg-amber-500 text-white border-amber-500',
        modalHeader: 'bg-amber-500'
    },
    subscription: {
        label: 'Subscription',
        icon: Crown,
        badge: 'bg-violet-100 text-violet-800 border-violet-200',
        rowBorder: 'border-l-violet-500',
        rowHover: 'hover:bg-violet-50/60',
        amount: 'text-violet-700',
        card: 'bg-linear-to-br from-violet-50 to-indigo-50 border-violet-200',
        cardIcon: 'bg-violet-600 text-white',
        tabActive: 'bg-violet-600 text-white border-violet-600',
        modalHeader: 'bg-violet-600'
    },
    reel: {
        label: 'Reel Upload',
        icon: Film,
        badge: 'bg-rose-100 text-rose-800 border-rose-200',
        rowBorder: 'border-l-rose-500',
        rowHover: 'hover:bg-rose-50/60',
        amount: 'text-rose-700',
        card: 'bg-linear-to-br from-rose-50 to-pink-50 border-rose-200',
        cardIcon: 'bg-rose-500 text-white',
        tabActive: 'bg-rose-500 text-white border-rose-500',
        modalHeader: 'bg-rose-500'
    }
};

// Reel payments have no printable slip yet
const hasSlip = (payment) => payment.type !== 'reel';

const STATUS_STYLES = {
    paid: 'bg-green-100 text-green-700',
    pending: 'bg-yellow-100 text-yellow-800',
    failed: 'bg-red-100 text-red-700'
};

const PAGE_SIZE = 20;

const currency = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

const TypeBadge = ({ type }) => {
    const s = TYPE_STYLES[type];
    const Icon = s.icon;
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${s.badge}`}>
            <Icon size={12} /> {s.label}
        </span>
    );
};

const SummaryCard = ({ type, total, count, extra }) => {
    const s = TYPE_STYLES[type];
    const Icon = s.icon;
    return (
        <div className={`rounded-2xl border p-5 shadow-sm ${s.card}`}>
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm font-semibold text-gray-700">{s.label} Collected</p>
                    <p className={`text-2xl font-black mt-1 ${s.amount}`}>{currency(total)}</p>
                    <p className="text-xs text-gray-500 mt-1">{count} paid {count === 1 ? 'payment' : 'payments'}</p>
                    {extra}
                </div>
                <div className={`p-3 rounded-xl ${s.cardIcon}`}><Icon size={22} /></div>
            </div>
        </div>
    );
};

const DetailRow = ({ label, value, copy }) => (
    <div className="flex justify-between gap-4 py-2 border-b border-gray-100 last:border-0">
        <span className="text-xs text-gray-500 shrink-0">{label}</span>
        <span className="text-sm text-gray-900 font-medium text-right break-all flex items-center gap-1.5">
            {value || '—'}
            {copy && value && (
                <button
                    onClick={() => { navigator.clipboard?.writeText(String(value)); toast.success('Copied'); }}
                    className="text-gray-400 hover:text-gray-700"
                    title="Copy"
                >
                    <Copy size={12} />
                </button>
            )}
        </span>
    </div>
);

const PaymentDetailModal = ({ payment, onClose, onDownload, busy }) => {
    if (!payment) return null;
    const s = TYPE_STYLES[payment.type];
    const Icon = s.icon;
    const d = payment.details || {};
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
            <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={`${s.modalHeader} text-white px-6 py-4 flex items-center justify-between`}>
                    <div className="flex items-center gap-3">
                        <Icon size={22} />
                        <div>
                            <p className="text-xs opacity-80">{s.label} Payment</p>
                            <p className="text-xl font-black">{currency(payment.amount)}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/20"><X size={20} /></button>
                </div>
                <div className="px-6 py-4 max-h-[70vh] overflow-y-auto">
                    <div className="flex items-center gap-2 mb-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${STATUS_STYLES[payment.status] || 'bg-gray-100 text-gray-700'}`}>
                            {payment.status}
                        </span>
                        {payment.legacy && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-gray-100 text-gray-600">Older record</span>
                        )}
                    </div>

                    {payment.type === 'reel' ? (
                        <>
                            <DetailRow label="Paid By" value={d.accountName} />
                            <DetailRow label="Phone" value={d.accountPhone} />
                            <DetailRow label="Email" value={d.accountEmail} />
                            <DetailRow label="Account Type" value={d.accountType} />
                            <DetailRow label="Reel Length" value={d.durationSec ? `${d.durationSec} sec` : ''} />
                            <DetailRow label="Free Limit" value={d.freeDurationSec ? `${d.freeDurationSec} sec` : ''} />
                            <DetailRow label="Reel" value={d.reelPublished ? (d.reelCaption || 'Published') : 'Not published yet'} />
                            <DetailRow label="Order Created" value={fmtDate(d.createdAt)} />
                            <DetailRow label="Paid At" value={fmtDate(d.paidAt)} />
                        </>
                    ) : payment.type === 'hostel' ? (
                        <>
                            <DetailRow label="Receipt No." value={d.receiptNumber} copy />
                            <DetailRow label="Student Name" value={d.studentName} />
                            <DetailRow label="Student ID" value={d.studentId} />
                            <DetailRow label="Hostel" value={d.hostelName} />
                            <DetailRow label="Fee Period" value={d.feePeriod} />
                            <DetailRow label="Payment Method" value={d.paymentMethod} />
                            <DetailRow label="Paid By (account)" value={[d.accountName, d.accountPhone || d.accountEmail].filter(Boolean).join(' · ')} />
                            <DetailRow label="Order Created" value={fmtDate(d.createdAt)} />
                            <DetailRow label="Paid At" value={fmtDate(d.paidAt)} />
                        </>
                    ) : (
                        <>
                            <DetailRow label="Partner" value={d.partnerName} />
                            <DetailRow label="Phone" value={d.partnerPhone} />
                            <DetailRow label="Email" value={d.partnerEmail} />
                            <DetailRow label="Plan" value={d.planName} />
                            <DetailRow label="Tier" value={d.planTier} />
                            <DetailRow label="Validity" value={d.durationDays ? `${d.durationDays} days` : ''} />
                            <DetailRow label="Plan Start" value={fmtDay(d.startDate)} />
                            <DetailRow label="Plan Expiry" value={fmtDay(d.expiryDate)} />
                            <DetailRow label="Paid At" value={fmtDate(d.paidAt)} />
                        </>
                    )}
                    <DetailRow label="Razorpay Payment ID" value={payment.razorpayPaymentId} copy />
                    <DetailRow label="Razorpay Order ID" value={payment.razorpayOrderId} copy />

                    {payment.legacy && (
                        <p className="mt-3 text-[11px] text-gray-500 bg-gray-50 rounded-lg p-2">
                            This subscription was bought before payment history was recorded. Amount shown is the plan's
                            current price; verify the exact amount in Razorpay using the payment ID above.
                        </p>
                    )}
                </div>
                {hasSlip(payment) && (
                    <div className="px-6 py-4 border-t border-gray-100 bg-gray-50">
                        <SlipButton payment={payment} onDownload={onDownload} busy={busy} />
                    </div>
                )}
            </motion.div>
        </div>
    );
};

const toCsv = (rows) => {
    const header = ['Type', 'Date', 'Payer', 'Contact', 'For', 'Details', 'Amount', 'Status', 'Receipt / Reference', 'Razorpay Payment ID', 'Razorpay Order ID'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = rows.map((r) => [
        TYPE_STYLES[r.type].label, fmtDate(r.date), r.payerName, r.payerContact, r.title, r.subtitle,
        r.amount, r.status, r.reference, r.razorpayPaymentId, r.razorpayOrderId
    ].map(esc).join(','));
    return [header.map(esc).join(','), ...lines].join('\n');
};

const AdminPayments = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialType = ['hostel', 'subscription', 'reel'].includes(searchParams.get('type')) ? searchParams.get('type') : 'all';

    const [type, setType] = useState(initialType);
    const [status, setStatus] = useState('paid');
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [page, setPage] = useState(1);

    const [payments, setPayments] = useState([]);
    const [summary, setSummary] = useState(null);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [selected, setSelected] = useState(null);
    const { download: downloadSlip, busyId: slipBusyId } = useSlipDownload();

    // Debounce search box
    useEffect(() => {
        const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    // Keep ?type= in the URL so notification links land on the right tab
    useEffect(() => {
        const next = new URLSearchParams(searchParams);
        if (type === 'all') next.delete('type'); else next.set('type', type);
        if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [type]);

    const params = useMemo(() => ({
        type, status, search: search || undefined, from: from || undefined, to: to || undefined
    }), [type, status, search, from, to]);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const res = await adminService.getPayments({ ...params, page, limit: PAGE_SIZE });
            if (res.success) {
                setPayments(res.payments || []);
                setSummary(res.summary || null);
                setTotal(res.total || 0);
            }
        } catch (error) {
            if (error.response?.status !== 401) toast.error('Failed to load payments');
        } finally {
            setLoading(false);
        }
    }, [params, page]);

    useEffect(() => { load(); }, [load]);

    const handleExport = async () => {
        try {
            setExporting(true);
            const res = await adminService.getPayments({ ...params, page: 1, limit: 1000 });
            const rows = res.payments || [];
            if (!rows.length) { toast('Nothing to export'); return; }
            const blob = new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `payments-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            if (res.total > rows.length) toast(`Exported latest ${rows.length} of ${res.total}. Narrow the dates to export the rest.`);
        } catch {
            toast.error('Export failed');
        } finally {
            setExporting(false);
        }
    };

    const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
    const changeFilter = (setter) => (value) => { setter(value); setPage(1); };
    const hasFilters = search || from || to || status !== 'paid';

    const TABS = [
        { key: 'all', label: 'All Payments', icon: Layers, active: 'bg-gray-900 text-white border-gray-900' },
        { key: 'hostel', label: 'Hostel Fee', icon: Building2, active: TYPE_STYLES.hostel.tabActive },
        { key: 'subscription', label: 'Subscriptions', icon: Crown, active: TYPE_STYLES.subscription.tabActive },
        { key: 'reel', label: 'Reel Uploads', icon: Film, active: TYPE_STYLES.reel.tabActive }
    ];

    return (
        <div className="space-y-6">
            <AnimatePresence>
                {selected && (
                    <PaymentDetailModal
                        payment={selected}
                        onClose={() => setSelected(null)}
                        onDownload={downloadSlip}
                        busy={slipBusyId === `${selected.type}-${selected.id}`}
                    />
                )}
            </AnimatePresence>

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
                    <p className="text-gray-500 text-sm">Every hostel fee, partner subscription and reel upload payment, with receipt and Razorpay IDs.</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={load}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                    <button
                        onClick={handleExport}
                        disabled={exporting}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-black disabled:opacity-60"
                    >
                        <Download size={16} /> {exporting ? 'Exporting…' : 'Export CSV'}
                    </button>
                </div>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-sm font-semibold text-gray-700">Total Collected</p>
                            <p className="text-2xl font-black mt-1 text-gray-900">{currency(summary?.grandTotal)}</p>
                            <p className="text-xs text-gray-500 mt-1">
                                {(summary?.hostel?.count || 0) + (summary?.subscription?.count || 0) + (summary?.reel?.count || 0)} paid payments
                                {(from || to || search) ? ' (filtered)' : ''}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-gray-900 text-white"><IndianRupee size={22} /></div>
                    </div>
                </div>
                <SummaryCard
                    type="hostel"
                    total={summary?.hostel?.total}
                    count={summary?.hostel?.count || 0}
                    extra={summary?.hostel?.pendingCount > 0 && (
                        <button
                            onClick={() => { setType('hostel'); changeFilter(setStatus)('pending'); }}
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-yellow-800 bg-yellow-100 px-2 py-0.5 rounded-full hover:bg-yellow-200"
                        >
                            <Clock size={11} /> {summary.hostel.pendingCount} pending / not completed
                        </button>
                    )}
                />
                <SummaryCard
                    type="subscription"
                    total={summary?.subscription?.total}
                    count={summary?.subscription?.count || 0}
                    extra={summary?.subscription?.legacyCount > 0 && (
                        <p className="mt-2 text-[11px] text-gray-500">Includes {summary.subscription.legacyCount} older record(s)</p>
                    )}
                />
                <SummaryCard
                    type="reel"
                    total={summary?.reel?.total}
                    count={summary?.reel?.count || 0}
                    extra={summary?.reel?.pendingCount > 0 && (
                        <button
                            onClick={() => { setType('reel'); changeFilter(setStatus)('pending'); }}
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-yellow-800 bg-yellow-100 px-2 py-0.5 rounded-full hover:bg-yellow-200"
                        >
                            <Clock size={11} /> {summary.reel.pendingCount} pending / not completed
                        </button>
                    )}
                />
            </div>

            {/* Tabs + filters */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm">
                <div className="p-4 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
                    <div className="flex flex-wrap gap-2">
                        {TABS.map((t) => {
                            const Icon = t.icon;
                            const isActive = type === t.key;
                            return (
                                <button
                                    key={t.key}
                                    onClick={() => changeFilter(setType)(t.key)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-semibold transition-colors ${isActive ? t.active : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                                >
                                    <Icon size={15} /> {t.label}
                                </button>
                            );
                        })}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Name, phone, receipt, hostel, plan, payment ID…"
                                className="pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-gray-200"
                            />
                        </div>
                        <select
                            value={status}
                            onChange={(e) => changeFilter(setStatus)(e.target.value)}
                            className="border border-gray-200 rounded-lg text-sm px-2 py-1.5"
                        >
                            <option value="paid">Paid</option>
                            <option value="pending">Pending (hostel, reel)</option>
                            <option value="failed">Failed (hostel, reel)</option>
                            <option value="all">All statuses</option>
                        </select>
                        <input type="date" value={from} max={to || undefined} onChange={(e) => changeFilter(setFrom)(e.target.value)} className="border border-gray-200 rounded-lg text-sm px-2 py-1.5" />
                        <span className="text-gray-400 text-sm">to</span>
                        <input type="date" value={to} min={from || undefined} onChange={(e) => changeFilter(setTo)(e.target.value)} className="border border-gray-200 rounded-lg text-sm px-2 py-1.5" />
                        {hasFilters && (
                            <button
                                onClick={() => { setSearchInput(''); setSearch(''); setFrom(''); setTo(''); setStatus('paid'); setPage(1); }}
                                className="text-xs font-medium text-gray-500 hover:text-gray-900 underline"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="p-4 font-semibold text-gray-600">Type</th>
                                <th className="p-4 font-semibold text-gray-600">Paid By</th>
                                <th className="p-4 font-semibold text-gray-600">For</th>
                                <th className="p-4 font-semibold text-gray-600">Receipt / Payment ID</th>
                                <th className="p-4 font-semibold text-gray-600">Date</th>
                                <th className="p-4 font-semibold text-gray-600 text-right">Amount</th>
                                <th className="p-4 font-semibold text-gray-600">Status</th>
                                <th className="p-4 font-semibold text-gray-600 text-center">Slip</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                [1, 2, 3, 4].map((i) => (
                                    <tr key={i}>
                                        <td colSpan="8" className="p-4"><div className="h-10 bg-gray-50 animate-pulse rounded-lg" /></td>
                                    </tr>
                                ))
                            ) : payments.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="p-10 text-center text-gray-400">
                                        <Receipt className="mx-auto mb-2 text-gray-300" size={32} />
                                        No payments found{hasFilters ? ' for these filters' : ''}.
                                    </td>
                                </tr>
                            ) : payments.map((p) => {
                                const s = TYPE_STYLES[p.type];
                                return (
                                    <tr
                                        key={`${p.type}-${p.id}`}
                                        onClick={() => setSelected(p)}
                                        className={`border-l-4 ${s.rowBorder} ${s.rowHover} cursor-pointer`}
                                    >
                                        <td className="p-4"><TypeBadge type={p.type} /></td>
                                        <td className="p-4">
                                            <p className="font-semibold text-gray-900">{p.payerName}</p>
                                            {p.payerContact && <p className="text-xs text-gray-500">{p.payerContact}</p>}
                                        </td>
                                        <td className="p-4">
                                            <p className="font-medium text-gray-900">{p.title}</p>
                                            {p.subtitle && <p className="text-xs text-gray-500 capitalize">{p.subtitle}</p>}
                                        </td>
                                        <td className="p-4">
                                            <p className="font-mono text-xs text-gray-800">{p.reference || '—'}</p>
                                            {p.type === 'hostel' && p.razorpayPaymentId && (
                                                <p className="font-mono text-[11px] text-gray-400">{p.razorpayPaymentId}</p>
                                            )}
                                        </td>
                                        <td className="p-4 text-gray-600 whitespace-nowrap">{fmtDate(p.date)}</td>
                                        <td className={`p-4 text-right font-bold whitespace-nowrap ${s.amount}`}>{currency(p.amount)}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${STATUS_STYLES[p.status] || 'bg-gray-100 text-gray-700'}`}>
                                                {p.status}
                                            </span>
                                            {p.legacy && <span className="ml-1 text-[10px] text-gray-400">older</span>}
                                        </td>
                                        <td className="p-4 text-center">
                                            {hasSlip(p) ? (
                                                <SlipButton
                                                    compact
                                                    payment={p}
                                                    onDownload={downloadSlip}
                                                    busy={slipBusyId === `${p.type}-${p.id}`}
                                                />
                                            ) : <span className="text-gray-300">—</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {!loading && total > 0 && (
                    <div className="flex items-center justify-between p-4 border-t border-gray-100 text-sm text-gray-600">
                        <span>
                            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => p - 1)}
                                className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <span>Page {page} of {totalPages}</span>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => p + 1)}
                                className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AdminPayments;
