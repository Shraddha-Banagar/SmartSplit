import React, { useCallback, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet, TouchableOpacity } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Card, AppText, Title, EmptyState, Loading } from '../../src/components/UI';
import { useTheme } from '../../src/theme/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { groupsApi, expensesApi, authApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import { formatMoney } from '../../src/utils/format';

export default function HomeScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const c = theme.colors;
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recent, setRecent] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const load = useCallback(async () => {
    try {
      const [g, n] = await Promise.all([groupsApi.list(), authApi.notifications()]);
      setGroups(g);
      setNotifications(n || []);
      const allExpenses = (await Promise.all(g.map((grp) => expensesApi.list(grp.id).catch(() => [])))).flat();
      setRecent(allExpenses.sort((a, b) => (b.expense_date || '').localeCompare(a.expense_date || '')).slice(0, 5));
    } catch (e) {
      console.log('Home load error:', getApiErrorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totalOwed = groups.reduce((s, g) => s + Math.max(0, -(g.my_balance || 0)), 0);
  const totalReceive = groups.reduce((s, g) => s + Math.max(0, g.my_balance || 0), 0);
  const defaultCurrency = groups[0]?.currency || 'INR';

  if (loading) return <Loading label="Loading dashboard..." />;

  return (
    <Screen>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[c.primary]} />}
        contentContainerStyle={styles.content}
      >
        <AppText muted>Hello,</AppText>
        <Title>{user?.name || 'there'}</Title>

        <View style={styles.summaryRow}>
          <Card style={[styles.summaryCard, { backgroundColor: c.primary, borderColor: c.primary }]}>
            <View style={styles.summaryIcon}><Ionicons name="trending-down-outline" size={20} color="#F8B2B2" /></View>
            <AppText style={{ color: '#E4E1F5', fontSize: 13 }}>You owe</AppText>
            <AppText bold size={22} style={{ color: '#fff', marginTop: 4 }}>{formatMoney(totalOwed, defaultCurrency)}</AppText>
          </Card>
          <Card style={[styles.summaryCard, { backgroundColor: c.secondary, borderColor: c.secondary }]}>
            <View style={styles.summaryIcon}><Ionicons name="trending-up-outline" size={20} color="#F8B2B2" /></View>
            <AppText style={{ color: '#F3E8F6', fontSize: 13 }}>You receive</AppText>
            <AppText bold size={22} style={{ color: '#fff', marginTop: 4 }}>{formatMoney(totalReceive, defaultCurrency)}</AppText>
          </Card>
        </View>

        <View style={styles.sectionHead}>
          <AppText bold size={18}>Your groups</AppText>
          <TouchableOpacity onPress={() => router.push('/(tabs)/groups')}>
            <AppText style={{ color: c.primary, fontWeight: '700' }}>See all</AppText>
          </TouchableOpacity>
        </View>

        {groups.length === 0 ? (
          <Card><EmptyState title="No groups yet" message="Create a group or join one with an invite code to start splitting." /></Card>
        ) : groups.slice(0, 4).map((g) => (
          <TouchableOpacity key={g.id} onPress={() => router.push(`/group/${g.id}`)} activeOpacity={0.85}>
            <Card style={{ marginBottom: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <AppText bold size={16}>{g.name}</AppText>
                  <AppText muted style={{ marginTop: 2 }}>{g.members?.length || 0} members · {g.currency}</AppText>
                </View>
                <AppText bold size={15} style={{ color: (g.my_balance || 0) >= 0 ? c.success : c.danger }}>
                  {(g.my_balance || 0) >= 0 ? '+' : ''}{formatMoney(g.my_balance || 0, g.currency)}
                </AppText>
              </View>
            </Card>
          </TouchableOpacity>
        ))}

        <View style={styles.sectionHead}>
          <AppText bold size={18}>Recent activity</AppText>
        </View>
        <Card>
          {notifications.length === 0 && recent.length === 0 ? (
            <EmptyState title="Nothing yet" message="Expenses and updates will appear here." />
          ) : (
            <>
              {notifications.slice(0, 3).map((n, i) => (
                <View key={`n-${n.id}-${i}`} style={[styles.activityItem, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={[styles.dot, { backgroundColor: c.highlight }]} />
                  <View style={{ flex: 1 }}>
                    <AppText style={{ lineHeight: 19 }}>{n.message}</AppText>
                    <AppText muted size={12} style={{ marginTop: 2 }}>{(n.created_at || '').slice(0, 10)}</AppText>
                  </View>
                </View>
              ))}
              {recent.slice(0, 3).map((e, i) => (
                <View key={`e-${e.id}-${i}`} style={[styles.activityItem, { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={[styles.dot, { backgroundColor: c.secondary }]} />
                  <View style={{ flex: 1 }}>
                    <AppText>{e.description}</AppText>
                    <AppText muted size={12} style={{ marginTop: 2 }}>{e.payer_name} paid {formatMoney(e.amount_total, e.currency)}</AppText>
                  </View>
                </View>
              ))}
            </>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 36 },
  summaryRow: { flexDirection: 'row', gap: 12, marginTop: 18 },
  summaryCard: { flex: 1, borderRadius: 20, padding: 16 },
  summaryIcon: { marginBottom: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  activityItem: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
});
