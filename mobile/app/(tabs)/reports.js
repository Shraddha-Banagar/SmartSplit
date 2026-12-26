import React, { useCallback, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet, TouchableOpacity } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Card, AppText, Title, EmptyState, Loading } from '../../src/components/UI';
import { useTheme } from '../../src/theme/ThemeContext';
import { groupsApi, reportsApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import { formatMoney } from '../../src/utils/format';

export default function ReportsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const [groups, setGroups] = useState([]);
  const [groupId, setGroupId] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (gid) => {
    try {
      const g = await groupsApi.list();
      setGroups(g);
      const chosen = gid || g[0]?.id;
      if (chosen) {
        setGroupId(chosen);
        setReport(await reportsApi.summary(chosen));
      } else setReport(null);
    } catch (e) { setError(getApiErrorMessage(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(groupId); }, [load]));

  const currency = report?.currency || 'INR';
  const maxCat = Math.max(1, ...(report?.by_category || []).map((x) => x.amount));

  if (loading) return <Loading label="Loading reports..." />;

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(groupId); }} colors={[c.primary]} />}
        contentContainerStyle={styles.content}>
        <Title>Reports</Title>

        {groups.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }}>
            {groups.map((g) => (
              <TouchableOpacity key={g.id} onPress={() => { setGroupId(g.id); load(g.id); }} activeOpacity={0.8}
                style={[styles.groupChip, { backgroundColor: groupId === g.id ? c.primary : c.surfaceAlt, borderColor: groupId === g.id ? c.primary : c.border }]}>
                <AppText style={{ color: groupId === g.id ? '#fff' : c.text, fontWeight: '700' }}>{g.name}</AppText>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {error ? <AppText style={{ color: c.danger, marginTop: 12 }}>{error}</AppText> : null}

        {!report ? (
          <Card style={{ marginTop: 20 }}><EmptyState title="No data yet" message="Add expenses to see your spending breakdown." /></Card>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Card style={[styles.summaryCard, { backgroundColor: c.primary, borderColor: c.primary }]}>
                <AppText style={{ color: '#E4E1F5' }}>Total spent</AppText>
                <AppText bold size={22} style={{ color: '#fff', marginTop: 6 }}>{formatMoney(report.total_spent, currency)}</AppText>
              </Card>
              <Card style={[styles.summaryCard, { backgroundColor: c.surface, borderColor: c.border }]}>
                <AppText muted>Expenses</AppText>
                <AppText bold size={22} style={{ marginTop: 6 }}>{report.expense_count}</AppText>
              </Card>
            </View>

            <AppText bold size={18} style={styles.section}>By category</AppText>
            <Card>
              {(report.by_category || []).length === 0 ? (
                <EmptyState title="No categories" />
              ) : report.by_category.map((item, i) => {
                const barColors = [c.primary, c.secondary, c.highlight, c.soft];
                return (
                  <View key={item.name} style={styles.catRow}>
                    <View style={styles.rowBetween}>
                      <AppText bold style={{ textTransform: 'capitalize' }}>{item.name}</AppText>
                      <AppText>{formatMoney(item.amount, currency)}</AppText>
                    </View>
                    <View style={[styles.barBg, { backgroundColor: c.surfaceAlt }]}>
                      <View style={[styles.barFill, { width: `${(item.amount / maxCat) * 100}%`, backgroundColor: barColors[i % barColors.length] }]} />
                    </View>
                  </View>
                );
              })}
            </Card>

            {(report.by_member || []).length > 0 ? (
              <>
                <AppText bold size={18} style={styles.section}>By member</AppText>
                <Card>
                  {report.by_member.map((m, i) => (
                    <View key={m.name} style={[styles.memberRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                      <AppText>{m.name}</AppText>
                      <AppText bold>{formatMoney(m.amount, currency)}</AppText>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 36 },
  groupChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1, marginRight: 8 },
  summaryRow: { flexDirection: 'row', gap: 12, marginTop: 18 },
  summaryCard: { flex: 1, borderRadius: 20, padding: 16 },
  section: { marginTop: 26, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catRow: { paddingVertical: 10 },
  barBg: { height: 8, borderRadius: 4, marginTop: 8, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  memberRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 },
});
