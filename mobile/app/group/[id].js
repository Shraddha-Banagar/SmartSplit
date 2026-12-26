import React, { useCallback, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet, TouchableOpacity, TextInput, Modal } from 'react-native';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Screen, Card, AppText, Title, EmptyState, Loading } from '../../src/components/UI';
import { PrimaryButton, Chip } from '../../src/components/Buttons';
import { useTheme } from '../../src/theme/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { groupsApi, expensesApi, settlementsApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import { formatMoney, formatDate } from '../../src/utils/format';

const TABS = ['Expenses', 'Balances', 'Members', 'Activity'];

export default function GroupDetailsScreen() {
  const { id } = useLocalSearchParams();
  const groupId = Number(id);
  const { theme } = useTheme();
  const { user } = useAuth();
  const c = theme.colors;
  const [group, setGroup] = useState(null);
  const [tab, setTab] = useState('Expenses');
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currency, setCurrency] = useState('');
  const [memberEmail, setMemberEmail] = useState('');

  const load = useCallback(async () => {
    try {
      const [g, ex, bal, setl, act] = await Promise.all([
        groupsApi.get(groupId),
        expensesApi.list(groupId),
        settlementsApi.balances(groupId),
        settlementsApi.list(groupId),
        groupsApi.activity(groupId),
      ]);
      setGroup(g); setCurrency(g.currency); setExpenses(ex);
      setBalances(bal); setSettlements(setl); setActivity(act);
    } catch (e) { setError(getApiErrorMessage(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [groupId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const isAdmin = (group?.members || []).some((m) => m.user_id === user?.id && m.role === 'admin');

  const saveCurrency = async () => {
    setError('');
    try {
      await groupsApi.update(groupId, { currency: currency.trim().toUpperCase() });
      setSettingsOpen(false);
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  const toggleArchive = async () => {
    setError('');
    try {
      await groupsApi.update(groupId, { is_archived: !group.is_archived });
      setSettingsOpen(false);
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  const addMember = async () => {
    setError('');
    if (!memberEmail.trim()) return;
    try {
      await groupsApi.addMember(groupId, memberEmail.trim());
      setMemberEmail('');
      await load();
    } catch (e) { setError(getApiErrorMessage(e)); }
  };

  if (loading) return <Loading label="Loading group..." />;
  if (!group) return <Screen><View style={{ padding: 24 }}><AppText style={{ color: c.danger }}>{error || 'Group not found'}</AppText></View></Screen>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={c.text} /></TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <AppText bold size={19} numberOfLines={1}>{group.name}</AppText>
          <AppText muted size={12}>{group.members?.length || 0} members · {group.currency}{group.is_archived ? ' · Archived' : ''}</AppText>
        </View>
        <TouchableOpacity onPress={() => setSettingsOpen(true)}><Ionicons name="settings-outline" size={23} color={c.primary} /></TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((t) => <Chip key={t} label={t} selected={tab === t} onPress={() => setTab(t)} />)}
      </ScrollView>

      {error ? <AppText style={{ color: c.danger, paddingHorizontal: 20, marginBottom: 8 }}>{error}</AppText> : null}

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[c.primary]} />}
        contentContainerStyle={styles.content}
      >
        {tab === 'Expenses' && (
          <>
            {!group.is_archived ? (
              <PrimaryButton title="Add expense" onPress={() => router.push({ pathname: '/expense/add', params: { groupId: String(groupId) } })} style={{ marginBottom: 16 }} />
            ) : <AppText muted style={{ marginBottom: 12 }}>This group is archived.</AppText>}
            {expenses.length === 0 ? (
              <Card><EmptyState title="No expenses" message="Add the first expense for this group." /></Card>
            ) : expenses.map((e) => (
              <TouchableOpacity key={e.id} onPress={() => router.push({ pathname: '/expense/[id]', params: { id: String(e.id), expense: JSON.stringify(e), groupId: String(groupId) } })} activeOpacity={0.85}>
                <Card style={{ marginBottom: 10 }}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <AppText bold size={16}>{e.description}</AppText>
                      <AppText muted size={12} style={{ marginTop: 3 }}>{e.payer_name} paid · {formatDate(e.expense_date)} · {e.category}</AppText>
                    </View>
                    <AppText bold size={16}>{formatMoney(e.amount_total, e.currency)}</AppText>
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
          </>
        )}

        {tab === 'Balances' && (
          <>
            <View style={styles.sectionHead}>
              <AppText bold size={18}>Net balances</AppText>
              <TouchableOpacity onPress={() => router.push({ pathname: '/group/settlements', params: { id: String(groupId) } })}>
                <AppText style={{ color: c.primary, fontWeight: '700' }}>Settle up →</AppText>
              </TouchableOpacity>
            </View>
            <Card>
              {(balances?.balances || []).length === 0 ? <EmptyState title="No balances" /> : balances.balances.map((b, i) => (
                <View key={b.user_id} style={[styles.memberRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <AppText bold>{b.name}</AppText>
                  <AppText bold style={{ color: b.net >= 0 ? c.success : c.danger }}>
                    {b.net >= 0 ? '+' : ''}{formatMoney(b.net, balances.currency)}
                  </AppText>
                </View>
              ))}
            </Card>

            <AppText bold size={18} style={styles.section}>Suggested transfers</AppText>
            <Card>
              {(balances?.suggested_transfers || []).length === 0 ? (
                <EmptyState title="All settled up" message="No transfers needed." />
              ) : balances.suggested_transfers.map((t, i) => (
                <View key={i} style={[styles.memberRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={{ flex: 1 }}>
                    <AppText>{t.from_user_name} → {t.to_user_name}</AppText>
                  </View>
                  <AppText bold>{formatMoney(t.amount, balances.currency)}</AppText>
                </View>
              ))}
            </Card>

            <AppText bold size={18} style={styles.section}>Settlement history</AppText>
            <Card>
              {settlements.length === 0 ? <EmptyState title="No settlements yet" /> : settlements.map((s, i) => (
                <View key={s.id} style={[styles.memberRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={{ flex: 1 }}>
                    <AppText>{s.from_user_name} → {s.to_user_name}</AppText>
                    <AppText muted size={12} style={{ marginTop: 2 }}>{formatDate(s.settled_at)}</AppText>
                  </View>
                  <AppText bold>{formatMoney(s.amount, s.currency)}</AppText>
                </View>
              ))}
            </Card>
          </>
        )}

        {tab === 'Members' && (
          <>
            <Card>
              {(group.members || []).map((m, i) => (
                <View key={m.id} style={[styles.memberRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={{ flex: 1 }}>
                    <AppText bold>{m.name}</AppText>
                    <AppText muted size={12}>{m.email}</AppText>
                  </View>
                  <AppText muted size={12} style={{ color: c.secondary }}>{m.role}</AppText>
                </View>
              ))}
            </Card>
            {isAdmin ? (
              <Card style={{ marginTop: 14 }}>
                <AppText bold>Invite by email</AppText>
                <AppText muted size={12} style={{ marginTop: 2 }}>Or share invite code: {group.invite_code}</AppText>
                <View style={styles.inlineRow}>
                  <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text, flex: 1 }]}
                    placeholder="member@example.com" placeholderTextColor={c.textMuted} autoCapitalize="none" keyboardType="email-address"
                    value={memberEmail} onChangeText={setMemberEmail} />
                  <PrimaryButton title="Add" onPress={addMember} style={{ paddingHorizontal: 18 }} />
                </View>
              </Card>
            ) : (
              <Card style={{ marginTop: 14 }}><AppText muted>Invite code: {group.invite_code}</AppText></Card>
            )}
          </>
        )}

        {tab === 'Activity' && (
          <Card>
            {activity.length === 0 ? <EmptyState title="No activity yet" /> : activity.map((a, i) => (
              <View key={a.id} style={[styles.activityRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                <AppText>{a.details}</AppText>
                <AppText muted size={12} style={{ marginTop: 3 }}>{a.user_name} · {formatDate(a.timestamp)}</AppText>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.rowBetween}>
              <Title>Group settings</Title>
              <TouchableOpacity onPress={() => setSettingsOpen(false)}><Ionicons name="close" size={24} color={c.text} /></TouchableOpacity>
            </View>
            <AppText bold style={styles.label}>Currency</AppText>
            <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]}
              autoCapitalize="characters" maxLength={3} value={currency} onChangeText={setCurrency} placeholder="INR" placeholderTextColor={c.textMuted} />
            {isAdmin ? (
              <>
                <PrimaryButton title="Save currency" onPress={saveCurrency} style={{ marginTop: 16 }} />
                <PrimaryButton title={group.is_archived ? 'Unarchive group' : 'Archive group'} variant="secondary" onPress={toggleArchive} style={{ marginTop: 10 }} />
              </>
            ) : <AppText muted style={{ marginTop: 14 }}>Only admins can change group settings.</AppText>}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  tabs: { paddingHorizontal: 20, paddingBottom: 8 },
  content: { padding: 20, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  section: { marginTop: 24, marginBottom: 12 },
  memberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  activityRow: { paddingVertical: 12 },
  inlineRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  label: { fontSize: 13, marginTop: 16, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 20, paddingBottom: 32 },
});
