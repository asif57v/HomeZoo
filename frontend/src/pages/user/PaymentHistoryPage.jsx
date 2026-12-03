import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Building2, Crown, FileDown, Trash2, Receipt, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../services/apiService';
import { printSlip } from '../../utils/paymentSlip';

// Hostel fee and subscription payments get their own colours (same as admin and the app).
const TYPE = {
    hostel: {
        label: 'Hostel Fee',
        Icon: Building2,
        copy: 'CUSTOMER COPY',
        border: 'border-l-amber-500',
        iconBox: 'bg-amber-50 border-amber-200 text-amber-700',
        badge: 'bg-amber-50 border-amber-200 text-amber-700',
        amount: 'text-amber-700',
        btn: 'bg-amber-600 hover:bg-amber-700',
        tab: 'bg-amber-600 border-amber-600 text-white'
    },
    subscription: {
        label: 'Subscription',
        Icon: Crown,
        copy: 'PARTNER COPY',
        border: 'border-l-violet-500',
        iconBox: 'bg-violet-50 border-violet-200 text-violet-700',
        badge: 'bg-violet-50 border-violet-200 text-violet-700',
        amount: 'text-violet-700',
        btn: 'bg-violet-600 hover:bg-violet-700',
        tab: 'bg-violet-600 border-violet-600 text-white'
    }
};

const PAGE = 20;
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—');
const errText = (e, fallback) => e?.response?.data?.message || fallback;

const ConfirmDialog = ({ open, title, message, confirmText, onCancel, onConfirm, busy }) => (
    <AnimatePresence>
        {open && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50" onClick={onCancel}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-3">
                        <AlertTriangle className="text-red-500" size={22} />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">{title}</h3>
                    <p className="text-sm text-gray-600 mt-1">{message}</p>
                    <div className="flex gap-3 mt-5">
                        <button onClick={onCancel} disabled={busy} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                            Cancel
                        </button>
                        <button onClick={onConfirm} disabled={busy} className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
                            {busy && <Loader2 size={15} className="animate-spin" />} {confirmText}
                        </button>
                    </div>
                </motion.div>
            </div>
        )}
    </AnimatePresence>
);

const PaymentCard = ({ item, busy, onDownload, onDelete }) => {
    const t = TYPE[item.type];
    const { Icon } = t;
    return (
        <div className={`bg-white rounded-2xl border border-gray-100 border-l-[5px] ${t.border} p-4 shadow-sm`}>
            <div className="flex items-start gap-3">
                <div className={`w-11 h-11 shrink-0 rounded-xl border flex items-center justify-center ${t.iconBox}`}>
                    <Icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border mb-1 ${t.badge}`}>{t.label}</span>
                    <p className="font-bold text-gray-900 truncate">{item.title}</p>
                    <p className="text-xs text-gray-500 truncate">{item.subtitle}</p>
                </div>
                <div className="text-right shrink-0">
                    <p className={`text-lg font-black ${t.amount}`}>{inr(item.amount)}</p>
                    <p className="text-[10px] font-bold text-green-600">PAID</p>
                </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 mt-3 pt-3 border-t border-gray-100 text-[11px] text-gray-500">
                <span>Receipt: <b className="text-gray-800 font-mono">{item.receiptNumber}</b></span>
                <span>{when(item.date)}</span>
            </div>

            <div className="flex gap-2 mt-3">
                <button
                    onClick={onDownload}
                    disabled={busy}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors disabled:opacity-60 ${t.btn}`}
                >
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
                    {busy ? 'Preparing…' : 'Download Slip (PDF / Print)'}
                </button>
                <button
                    onClick={onDelete}
                    title="Remove from history"
                    className="w-11 flex items-center justify-center rounded-xl border border-gray-200 text-red-500 hover:bg-red-50"
                >
                    <Trash2 size={16} />
                </button>
            </div>
        </div>
    );
};

const PaymentHistoryPage = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const initial = ['hostel', 'subscription'].includes(searchParams.get('tab')) ? searchParams.get('tab') : 'all';

    const [type, setType] = useState(initial);
    const [items, setItems] = useState([]);
    const [counts, setCounts] = useState({ all: 0, hostel: 0, subscription: 0 });
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState(null);
    const [busyKey, setBusyKey] = useState(null);
    const [confirm, setConfirm] = useState(null); // { kind: 'one' | 'all', item? }
    const [confirmBusy, setConfirmBusy] = useState(false);

    const user = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; } })();

    const fetchPage = useCallback(async (p, t) => {
        const { data } = await api.get('/my-payments', { params: { type: t, page: p, limit: PAGE } });
        if (!data.success) throw new Error(data.message);
        return data;
    }, []);

    const load = useCallback(async (t) => {
        try {
            setLoading(true);
            setError(null);
            const data = await fetchPage(1, t);
            setItems(data.payments || []);
            setCounts(data.counts || { all: 0, hostel: 0, subscription: 0 });
            setHasMore(!!data.hasMore);
            setPage(1);
        } catch (e) {
            setError(errText(e, 'Could not load your payments'));
        } finally {
            setLoading(false);
        }
    }, [fetchPage]);

    useEffect(() => { load(type); }, [type, load]);

    const changeType = (t) => {
        setType(t);
        const next = new URLSearchParams(searchParams);
        if (t === 'all') next.delete('tab'); else next.set('tab', t);
        setSearchParams(next, { replace: true });
    };

    const loadMore = async () => {
        try {
            setLoadingMore(true);
            const data = await fetchPage(page + 1, type);
            setItems((prev) => [...prev, ...(data.payments || [])]);
            setHasMore(!!data.hasMore);
            setPage(page + 1);
        } catch (e) {
            toast.error(errText(e, 'Could not load more'));
        } finally {
            setLoadingMore(false);
        }
    };

    const download = async (item) => {
        const key = `${item.type}-${item.id}`;
        if (busyKey) return;
        try {
            setBusyKey(key);
            const { data } = await api.get(`/my-payments/${item.type}/${item.id}/slip`);
            if (!data.success || !data.slip) throw new Error(data.message);
            await printSlip(data.slip, { copyLabel: TYPE[item.type].copy, generatedBy: user?.name || '' });
        } catch (e) {
            toast.error(errText(e, 'Could not create the slip'));
        } finally {
            setBusyKey(null);
        }
    };

    const runConfirm = async () => {
        if (!confirm) return;
        try {
            setConfirmBusy(true);
            if (confirm.kind === 'one') {
                const { item } = confirm;
                await api.delete(`/my-payments/${item.type}/${item.id}`);
                setItems((prev) => prev.filter((x) => !(x.id === item.id && x.type === item.type)));
                setCounts((c) => ({ ...c, all: Math.max(0, c.all - 1), [item.type]: Math.max(0, c[item.type] - 1) }));
                toast.success('Removed from history');
            } else {
                const { data } = await api.delete('/my-payments', { params: { type } });
                toast.success(data.message || 'History cleared');
                load(type);
            }
            setConfirm(null);
        } catch (e) {
            toast.error(errText(e, 'Something went wrong'));
        } finally {
            setConfirmBusy(false);
        }
    };

    const clearScope = type === 'all' ? 'all payments' : `all ${TYPE[type].label.toLowerCase()} payments`;
    // Subscriptions only matter for hosts; show the tab when there is something in it.
    const showSubTab = counts.subscription > 0 || type === 'subscription';

    const tabs = [
        { key: 'all', label: 'All', active: 'bg-gray-900 border-gray-900 text-white' },
        { key: 'hostel', label: 'Hostel Fee', active: TYPE.hostel.tab },
        ...(showSubTab ? [{ key: 'subscription', label: 'Subscription', active: TYPE.subscription.tab }] : [])
    ];

    return (
        <div className="min-h-screen bg-gray-50 pb-24">
            <ConfirmDialog
                open={!!confirm}
                busy={confirmBusy}
                title={confirm?.kind === 'one' ? 'Remove this payment?' : 'Clear payment history?'}
                message={confirm?.kind === 'one'
                    ? `${TYPE[confirm.item.type].label} of ${inr(confirm.item.amount)} (${confirm.item.receiptNumber}) will be removed from your history. Hoomzo keeps the official record.`
                    : `This removes ${clearScope} (${counts[type] || 0}) from your history. Download any slip you still need first. Hoomzo keeps the official record.`}
                confirmText={confirm?.kind === 'one' ? 'Remove' : 'Clear'}
                onCancel={() => !confirmBusy && setConfirm(null)}
                onConfirm={runConfirm}
            />

            {/* Header */}
            <div className="bg-surface text-white p-6 pb-6 rounded-b-[30px] shadow-lg sticky top-0 z-30">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
                    <div className="flex items-center gap-4 min-w-0">
                        <button onClick={() => navigate(-1)} className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition">
                            <ArrowLeft size={20} />
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-xl font-bold">Payments &amp; Slips</h1>
                            <p className="text-xs text-white/70">Hostel fee and subscription receipts</p>
                        </div>
                    </div>
                    <button
                        onClick={() => (counts[type] ? setConfirm({ kind: 'all' }) : toast('Nothing to clear'))}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
                    >
                        <Trash2 size={14} /> Clear
                    </button>
                </div>
            </div>

            <div className="max-w-3xl mx-auto px-4">
                {/* Tabs */}
                <div className="flex flex-wrap gap-2 py-4">
                    {tabs.map((t) => (
                        <button
                            key={t.key}
                            onClick={() => changeType(t.key)}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-bold transition-colors ${type === t.key ? t.active : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                        >
                            {t.label}
                            <span className={`min-w-[20px] px-1.5 rounded-full text-[10px] ${type === t.key ? 'bg-white/25' : 'bg-gray-100 text-gray-500'}`}>
                                {counts[t.key] || 0}
                            </span>
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => <div key={i} className="h-36 bg-white rounded-2xl animate-pulse" />)}
                    </div>
                ) : error ? (
                    <div className="text-center py-16">
                        <AlertTriangle className="mx-auto text-red-500 mb-2" size={32} />
                        <p className="text-gray-700 font-semibold">{error}</p>
                        <button onClick={() => load(type)} className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold">
                            <RefreshCw size={14} /> Retry
                        </button>
                    </div>
                ) : items.length === 0 ? (
                    <div className="text-center py-16">
                        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                            <Receipt className="text-gray-400" size={28} />
                        </div>
                        <p className="font-bold text-gray-800">No payments yet</p>
                        <p className="text-sm text-gray-500 mt-1">When you pay a hostel fee or buy a subscription, its slip will appear here.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {items.map((item) => (
                            <PaymentCard
                                key={`${item.type}-${item.id}`}
                                item={item}
                                busy={busyKey === `${item.type}-${item.id}`}
                                onDownload={() => download(item)}
                                onDelete={() => setConfirm({ kind: 'one', item })}
                            />
                        ))}
                        {hasMore && (
                            <button
                                onClick={loadMore}
                                disabled={loadingMore}
                                className="w-full py-3 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-2"
                            >
                                {loadingMore && <Loader2 size={15} className="animate-spin" />} Load more
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PaymentHistoryPage;
