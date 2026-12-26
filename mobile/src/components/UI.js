import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function Screen({ children, scroll = false, style }) {
  const { theme } = useTheme();
  return <View style={[styles.screen, { backgroundColor: theme.colors.bg }, style]}>{children}</View>;
}

export function Card({ children, style }) {
  const { theme } = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, style]}>{children}</View>;
}

export function AppText({ children, style, muted, bold, size = 15, color }) {
  const { theme } = useTheme();
  return (
    <Text style={[{ color: color || (muted ? theme.colors.textMuted : theme.colors.text), fontSize: size, fontWeight: bold ? '700' : '400' }, style]}>
      {children}
    </Text>
  );
}

export function Title({ children, style }) {
  return <AppText size={24} bold style={[{ letterSpacing: 0.2 }, style]}>{children}</AppText>;
}

export function EmptyState({ icon, title, message }) {
  const { theme } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 }}>
      {icon}
      <AppText bold size={17} style={{ marginTop: 12, textAlign: 'center' }}>{title}</AppText>
      {message ? <AppText muted style={{ marginTop: 6, textAlign: 'center', lineHeight: 20 }}>{message}</AppText> : null}
    </View>
  );
}

export function Loading({ label }) {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: theme.colors.bg }}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      {label ? <AppText muted style={{ marginTop: 12 }}>{label}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
});
