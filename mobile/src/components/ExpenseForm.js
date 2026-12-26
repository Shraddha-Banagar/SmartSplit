import React from 'react';
import { View, ScrollView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Card, AppText, Title } from './UI';
import { PrimaryButton, Chip } from './Buttons';
import { useTheme } from '../theme/ThemeContext';
import { CATEGORIES } from '../utils/format';

const SPLIT_TYPES = [
  { key: 'equal', label: 'Equal' },
  { key: 'unequal', label: 'Unequal' },
  { key: 'percent', label: '%' },
  { key: 'shares', label: 'Shares' },
];

export default function ExpenseForm({
  heading = 'Add expense',
  members = [],
  currency = 'INR',
  values,
  onChange,
  onSubmit,
  loading,
  error,
  submitLabel = 'Save expense',
  onDelete,
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const v = values;
  const total = Number(v.amount_total) || 0;
  const selected = v.splits || {};

  const toggleMember = (userId) => {
    const next = { ...selected };
    if (next[userId] !== undefined) delete next[userId];
    else next[userId] = v.split_type === 'equal' ? null : v.split_type === 'percent' ? '' : '';
    onChange({ ...v, splits: next });
  };

  const setSplitType = (type) => {
    const next = {};
    Object.keys(selected).forEach((id) => { next[id] = type === 'equal' ? null : ''; });
    onChange({ ...v, split_type: type, splits: next });
  };

  const setSplitValue = (userId, text) => {
    onChange({ ...v, splits: { ...selected, [userId]: text } });
  };

  const selectedIds = Object.keys(selected).map(Number);
  const splitValues = selectedIds.map((id) => Number(selected[id]) || 0);
  const splitSum = splitValues.reduce((a, b) => a + b, 0);
  const splitValid =
    v.split_type === 'equal' || v.split_type === 'shares'
      ? true
      : v.split_type === 'unequal'
        ? Math.abs(splitSum - total) < 0.011
        : Math.abs(splitSum - 100) < 0.011;

  const inputStyle = [styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }];
  const labelStyle = [styles.label, { color: c.text }];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={c.text} /></TouchableOpacity>
        <AppText bold size={19} style={{ marginLeft: 12 }}>{heading}</AppText>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error ? <AppText style={{ color: c.danger, marginBottom: 12 }}>{error}</AppText> : null}

        <Card>
          <AppText bold style={labelStyle}>Description</AppText>
          <TextInput style={inputStyle} placeholder="What was this for?" placeholderTextColor={c.textMuted}
            value={v.description} onChangeText={(t) => onChange({ ...v, description: t })} />

          <AppText bold style={labelStyle}>Total amount ({currency})</AppText>
          <TextInput style={inputStyle} placeholder="0.00" placeholderTextColor={c.textMuted} keyboardType="decimal-pad"
            value={v.amount_total} onChangeText={(t) => onChange({ ...v, amount_total: t })} />

          <AppText bold style={labelStyle}>Category</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {CATEGORIES.map((cat) => (
              <Chip key={cat} label={cat} selected={(v.category || 'general') === cat} onPress={() => onChange({ ...v, category: cat })} />
            ))}
          </ScrollView>

          <AppText bold style={labelStyle}>Paid by</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {members.map((m) => (
              <Chip key={m.user_id} label={m.name} selected={v.payer_id === m.user_id} onPress={() => onChange({ ...v, payer_id: m.user_id })} />
            ))}
          </ScrollView>
        </Card>

        <AppText bold size={18} style={styles.section}>Split with</AppText>
        <AppText muted size={12} style={{ marginBottom: 10 }}>Select participants and choose how to split.</AppText>
        <Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {members.map((m) => (
              <Chip key={m.user_id} label={m.name} selected={selected[m.user_id] !== undefined} onPress={() => toggleMember(m.user_id)} />
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {SPLIT_TYPES.map((t) => <Chip key={t.key} label={t.label} selected={v.split_type === t.key} onPress={() => setSplitType(t.key)} />)}
          </ScrollView>

          {selectedIds.length === 0 ? <AppText muted>Select at least one participant.</AppText> : selectedIds.map((uid) => {
            const member = members.find((m) => m.user_id === uid);
            return (
              <View key={uid} style={styles.splitRow}>
                <AppText style={{ flex: 1 }}>{member?.name || uid}</AppText>
                {v.split_type !== 'equal' ? (
                  <TextInput style={[styles.splitInput, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]}
                    keyboardType="decimal-pad" placeholder="0" placeholderTextColor={c.textMuted}
                    value={selected[uid] == null ? '' : String(selected[uid])} onChangeText={(t) => setSplitValue(uid, t)} />
                ) : (
                  <AppText muted>{total > 0 && selectedIds.length > 0 ? (total / selectedIds.length).toFixed(2) : '0.00'}</AppText>
                )}
              </View>
            );
          })}

          {v.split_type === 'unequal' ? (
            <AppText size={12} style={{ color: splitValid ? c.success : c.danger, marginTop: 10 }}>
              Split total: {splitSum.toFixed(2)} / {total.toFixed(2)}
            </AppText>
          ) : null}
          {v.split_type === 'percent' ? (
            <AppText size={12} style={{ color: splitValid ? c.success : c.danger, marginTop: 10 }}>
              Percent total: {splitSum.toFixed(2)} / 100
            </AppText>
          ) : null}
        </Card>

        <PrimaryButton title={submitLabel} onPress={onSubmit} loading={loading} style={{ marginTop: 20 }} />
        {onDelete ? <PrimaryButton title="Delete expense" variant="danger" onPress={onDelete} style={{ marginTop: 12 }} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  content: { padding: 20, paddingBottom: 40 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  section: { marginTop: 24, marginBottom: 4 },
  splitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  splitInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, width: 100, textAlign: 'right', fontSize: 14 },
});
