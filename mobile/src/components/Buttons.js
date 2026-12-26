import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function PrimaryButton({ title, onPress, loading, disabled, style, variant = 'primary' }) {
  const { theme } = useTheme();
  const bg = variant === 'primary' ? theme.colors.primary : variant === 'danger' ? theme.colors.danger : theme.colors.surfaceAlt;
  const fg = variant === 'secondary' ? theme.colors.text : '#FFFFFF';
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity onPress={onPress} disabled={isDisabled} activeOpacity={0.85}
      style={[styles.btn, { backgroundColor: bg, opacity: isDisabled ? 0.6 : 1, borderWidth: variant === 'secondary' ? 1 : 0, borderColor: theme.colors.border }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.btnText, { color: fg }]}>{title}</Text>}
    </TouchableOpacity>
  );
}

export function Chip({ label, selected, onPress, style }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}
      style={[styles.chip, { backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceAlt, borderColor: selected ? theme.colors.primary : theme.colors.border }, style]}>
      <Text style={{ color: selected ? '#fff' : theme.colors.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
}

export function IconButton({ onPress, children, style }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.iconBtn, { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border }, style]} hitSlop={8}>
      {children}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnText: { fontSize: 16, fontWeight: '700' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, marginRight: 8, marginBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
