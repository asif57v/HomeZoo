import React, { useCallback, useEffect, useState } from 'react';
import { View, FlatList, TouchableOpacity, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Building2, Crown, FileDown, Printer, Trash2, Receipt } from 'lucide-react-native';
import { Text, Screen, Header, EmptyState, ErrorState, Loader } from '../src/components/ui';
import { api } from '../src/services/apiService';
import useAuthStore from '../src/store/authStore';
import toast from '../src/store/toastStore';
import { errMsg } from '../src/utils/format';
import { downloadSlipPdf, printSlip } from '../src/lib/paymentSlip';
import { colors } from '../src/theme';
import { CENTER } from '../src/lib/responsive';

// Hostel fee and subscription payments get their own colours (same as the admin panel).
const TYPE = {
  hostel: { label: 'Hostel Fee', Icon: Building2, accent: '#B45309', soft: '#FFFBEB', border: '#FCD34D', copy: 'CUSTOMER COPY' },
  subscription: { label: 'Subscription', Icon: Crown, accent: '#6D28D9', soft: '#F5F3FF', border: '#C4B5FD', copy: 'PARTNER COPY' },
};

const PAGE = 20;
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—');

const Tab = ({ label, count, active, color, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.85}
    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: active ? color : colors.gray200, backgroundColor: active ? color : '#fff', flexDirection: 'row', alignItems: 'center', gap: 6 }}
  >
    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#fff' : colors.gray600 }}>{label}</Text>
    <View style={{ minWidth: 20, paddingHorizontal: 5, borderRadius: 999, backgroundColor: active ? 'rgba(255,255,255,0.25)' : colors.gray100, alignItems: 'center' }}>
      <Text style={{ fontSize: 10, fontWeight: '700', color: active ? '#fff' : colors.gray500 }}>{count}</Text>
    </View>
  </TouchableOpacity>
);

const ActionBtn = ({ icon: Icon, label, onPress, busy, color, filled }) => (
  <TouchableOpacity
    onPress={onPress}
    disabled={busy}
    activeOpacity={0.85}
    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 10, backgroundColor: filled ? color : '#fff', borderWidth: 1, borderColor: filled ? color : colors.gray200, opacity: busy ? 0.6 : 1 }}
  >
    {busy ? <ActivityIndicator size="small" color={filled ? '#fff' : color} /> : <Icon size={15} color={filled ? '#fff' : color} />}
    <Text style={{ fontSize: 12, fontWeight: '700', color: filled ? '#fff' : color }}>{label}</Text>
  </TouchableOpacity>
);

const PaymentCard = ({ item, busy, onDownload, onPrint, onDelete }) => {
  const t = TYPE[item.type];
  const { Icon } = t;
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: colors.gray100, borderLeftWidth: 5, borderLeftColor: t.accent, padding: 14, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.soft, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={20} color={t.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: t.soft, borderColor: t.border, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, marginBottom: 4 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: t.accent }}>{t.label}</Text>
          </View>
          <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: colors.gray900 }}>{item.title}</Text>
          <Text numberOfLines={1} style={{ fontSize: 12, color: colors.gray500, marginTop: 1 }}>{item.subtitle}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 16, fontWeight: '900', color: t.accent }}>{inr(item.amount)}</Text>
          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.green600, marginTop: 2 }}>PAID</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.gray100 }}>
        <Text style={{ fontSize: 11, color: colors.gray500 }}>Receipt: <Text style={{ fontSize: 11, fontWeight: '700', color: colors.gray800 }}>{item.receiptNumber}</Text></Text>
        <Text style={{ fontSize: 11, color: colors.gray500 }}>{when(item.date)}</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <ActionBtn icon={FileDown} label="Download PDF" color={t.accent} filled busy={busy === 'pdf'} onPress={onDownload} />
        <ActionBtn icon={Printer} label="View / Print" color={t.accent} busy={busy === 'print'} onPress={onPrint} />
        <TouchableOpacity onPress={onDelete} style={{ width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.gray200 }}>
          <Trash2 size={16} color={colors.red500} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default function PaymentHistoryScreen() {
  const params = useLocalSearchParams();
  const user = useAuthStore((s) => s.user);
  const [type, setType] = useState(['hostel', 'subscription'].includes(params.tab) ? params.tab : 'all');
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ all: 0, hostel: 0, subscription: 0 });
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState({}); // { [id]: 'pdf' | 'print' }

  const fetchPage = useCallback(async (p, t) => {
    const { data } = await api.get('/my-payments', { params: { type: t, page: p, limit: PAGE } });
    if (!data.success) throw new Error(data.message);
    return data;
  }, []);

  const load = useCallback(async (t = type) => {
    try {
      setError(null);
      const data = await fetchPage(1, t);
      setItems(data.payments || []);
      setCounts(data.counts || { all: 0, hostel: 0, subscription: 0 });
      setHasMore(!!data.hasMore);
      setPage(1);
    } catch (e) {
      setError(errMsg(e, 'Could not load your payments'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchPage, type]);

  useEffect(() => { setLoading(true); load(type); }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = async () => {
    if (!hasMore || loadingMore) return;
    try {
      setLoadingMore(true);
      const data = await fetchPage(page + 1, type);
      setItems((prev) => [...prev, ...(data.payments || [])]);
      setHasMore(!!data.hasMore);
      setPage(page + 1);
    } catch (e) {
      toast.error(errMsg(e, 'Could not load more'));
    } finally {
      setLoadingMore(false);
    }
  };

  const withSlip = async (item, mode) => {
    const key = `${item.type}-${item.id}`;
    if (busy[key]) return;
    try {
      setBusy((b) => ({ ...b, [key]: mode }));
      const { data } = await api.get(`/my-payments/${item.type}/${item.id}/slip`);
      if (!data.success || !data.slip) throw new Error(data.message);
      const opts = { copyLabel: TYPE[item.type].copy, generatedBy: user?.name || '' };
      if (mode === 'pdf') await downloadSlipPdf(data.slip, opts);
      else await printSlip(data.slip, opts);
    } catch (e) {
      // Closing the print preview without printing is not an error worth showing.
      if (!/cancel/i.test(String(e?.message || ''))) toast.error(errMsg(e, 'Could not create the slip'));
    } finally {
      setBusy((b) => { const n = { ...b }; delete n[key]; return n; });
    }
  };

  const removeOne = (item) => {
    Alert.alert(
      'Remove this payment?',
      `${TYPE[item.type].label} of ${inr(item.amount)} (${item.receiptNumber}) will be removed from your history. Hoomzo keeps the official record.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/my-payments/${item.type}/${item.id}`);
              setItems((prev) => prev.filter((x) => !(x.id === item.id && x.type === item.type)));
              setCounts((c) => ({ ...c, all: Math.max(0, c.all - 1), [item.type]: Math.max(0, c[item.type] - 1) }));
              toast.success('Removed from history');
            } catch (e) {
              toast.error(errMsg(e, 'Could not remove'));
            }
          },
        },
      ],
    );
  };

  const clearAll = () => {
    const scope = type === 'all' ? 'all payments' : `all ${TYPE[type].label.toLowerCase()} payments`;
    const n = counts[type] || 0;
    if (!n) { toast('Nothing to clear'); return; }
    Alert.alert(
      'Clear payment history?',
      `This removes ${scope} (${n}) from your history. Download any slip you still need first. Hoomzo keeps the official record.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data } = await api.delete('/my-payments', { params: { type } });
              toast.success(data.message || 'History cleared');
              setLoading(true);
              load(type);
            } catch (e) {
              toast.error(errMsg(e, 'Could not clear history'));
            }
          },
        },
      ],
    );
  };

  // Subscriptions only matter for hosts; show the tab when there is something in it.
  const showSubTab = counts.subscription > 0 || type === 'subscription';

  return (
    <Screen bg={colors.gray50}>
      <Header
        title="Payments & Slips"
        subtitle="Hostel fee and subscription receipts"
        right={(
          <TouchableOpacity onPress={clearAll} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FEF2F2' }}>
            <Trash2 size={14} color={colors.red500} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.red500 }}>Clear</Text>
          </TouchableOpacity>
        )}
      />

      <View style={[{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12 }, CENTER]}>
        <Tab label="All" count={counts.all} active={type === 'all'} color={colors.gray900} onPress={() => setType('all')} />
        <Tab label="Hostel Fee" count={counts.hostel} active={type === 'hostel'} color={TYPE.hostel.accent} onPress={() => setType('hostel')} />
        {showSubTab ? <Tab label="Subscription" count={counts.subscription} active={type === 'subscription'} color={TYPE.subscription.accent} onPress={() => setType('subscription')} /> : null}
      </View>

      {loading ? <Loader label="Loading payments..." /> : error ? <ErrorState message={error} onRetry={() => { setLoading(true); load(type); }} /> : (
        <FlatList
          data={items}
          keyExtractor={(it) => `${it.type}-${it.id}`}
          contentContainerStyle={[{ paddingHorizontal: 16, paddingBottom: 32, flexGrow: 1 }, CENTER]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(type); }} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => {
            const b = busy[`${item.type}-${item.id}`];
            return (
              <PaymentCard
                item={item}
                busy={b}
                onDownload={() => withSlip(item, 'pdf')}
                onPrint={() => withSlip(item, 'print')}
                onDelete={() => removeOne(item)}
              />
            );
          }}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.gray400} /> : null}
          ListEmptyComponent={(
            <EmptyState
              icon={<Receipt size={28} color={colors.gray400} />}
              title="No payments yet"
              subtitle="When you pay a hostel fee or buy a subscription, its slip will appear here."
            />
          )}
        />
      )}
    </Screen>
  );
}
