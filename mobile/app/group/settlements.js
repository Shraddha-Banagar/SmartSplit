import React, { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, AppText, Title, EmptyState, Loading } from '../../src/components/UI';
import { PrimaryButton, Chip } from '../../src/components/Buttons';
import { useTheme } from '../../src/theme/ThemeContext';
import { groupsApi, settlementsApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import { formatMoney, formatDate } from '../../src/utils/format';

export default function SettlementsScreen() {
  const { id } = useLocalSearchParams();
  const groupId = Number(id);
  const { theme } = useTheme();
  const c = theme.colors;
  const [group, setGroup] = useState(null);
  const [balances, setBalances] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromUser, setFromUser] = useState(null);
  const [toUser, setToUser] = useState(null);
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [g, bal, setl] = await Promise.all([
        groupsApi.get(groupId), settlementsApi.balances(groupId), settlementsApi.list(groupId),
      ]);
      setGroup(g); setBalances(bal); setSettlements(setl);
    } catch (e) { setError(getApiErrorMessage(e)); }
    finally { setLoading(false); }
  }, [groupId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const record = async () => {
    setError('');
    const amt = Number(amount);
    if (!fromUser || !toUser || fromUser === toUser) { setError('Choose two different members.'); return; }
    if (!(amt > 0)) { setError('Enter a positive amount.'); return; }
    setSubmitting(true);
    try {
      await settlementsApi.create({
        group_id: groupId,
        from_user_id: fromUser,
        to_user_id: toUser,
        amount: amt,
        note: '',
      });
      setAmount('');
      await load();
    } catch (e) { setError(getApiErrorMessage(e, 'Unable to record settlement')); }
    finally { setSubmitting(false); }
  };

  if (loading) return <Loading label="Loading settlements..." />;
  const members = group?.members || [];
  const currency = balances?.currency || group?.currency || 'INR';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={c.text} /></TouchableOpacity>
        <AppText bold size={19} style={{ marginLeft: 12 }}>Settlements</AppText>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText bold size={18}>Suggested transfers</AppText>
        <Card style={{ marginTop: 10 }}>
          {(balances?.suggested_transfers || []).length === 0 ? (
            <EmptyState title="All settled up" message="No transfers needed." />
          ) : balances.suggested_transfers.map((t, i) => (
            <TouchableOpacity key={i} onPress={() => {
              const from = members.find((m) => m.name === t.from_user_name);
              const to = members.find((m) => m.name === t.to_user_name);
              if (from && to) { setFromUser(from.user_id); setToUser(to.user_id); setAmount(String(t.amount)); }
            }} style={[styles.rowBetween, { paddingVertical: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: c.border }]}>
              <View style={{ flex: 1 }}>
                <AppText>{t.from_user_name} → {t.to_user_name}</AppText>
                <AppText muted size={12}>Tap to prefill</AppText>
              </View>
              <AppText bold>{formatMoney(t.amount, currency)}</AppText>
            </TouchableOpacity>
          ))}
        </Card>

        <AppText bold size={18} style={styles.section}>Record a payment</AppText>
        <Card style={{ marginTop: 10 }}>
          {error ? <AppText style={{ color: c.danger, marginBottom: 10 }}>{error}</AppText> : null}
          <AppText bold style={styles.label}>From (payer)</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {members.map((m) => <Chip key={m.user_id} label={m.name} selected={fromUser === m.user_id} onPress={() => setFromUser(m.user_id)} />)}
          </ScrollView>
          <AppText bold style={styles.label}>To (receiver)</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {members.map((m) => <Chip key={m.user_id} label={m.name} selected={toUser === m.user_id} onPress={() => setToUser(m.user_id)} />)}
          </ScrollView>
          <AppText bold style={styles.label}>Amount ({currency})</AppText>
          <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]}
            keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} value={amount} onChangeText={setAmount} />
          <PrimaryButton title="Record settlement" onPress={record} loading={submitting} style={{ marginTop: 18 }} />
        </Card>

        <AppText bold size={18} style={styles.section}>History</AppText>
        <Card style={{ marginTop: 10 }}>
          {settlements.length === 0 ? <EmptyState title="No settlements yet" /> : settlements.map((s, i) => (
            <View key={s.id} style={[styles.rowBetween, { paddingVertical: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: c.border }]}>
              <View style={{ flex: 1 }}>
                <AppText>{s.from_user_name} → {s.to_user_name}</AppText>
                <AppText muted size={12}>{formatDate(s.settled_at)}</AppText>
              </View>
              <AppText bold>{formatMoney(s.amount, s.currency)}</AppText>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  content: { padding: 20, paddingBottom: 40 },
  section: { marginTop: 24, marginBottom: 4 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
