import React from 'react';
import { View, ScrollView, StyleSheet, Switch, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Card, AppText, Title, Loading } from '../../src/components/UI';
import { useTheme } from '../../src/theme/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { initials } from '../../src/utils/format';

export default function ProfileScreen() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, logout, loading } = useAuth();
  const c = theme.colors;

  if (loading) return <Loading />;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Profile</Title>

        <Card style={{ marginTop: 18, alignItems: 'center', paddingVertical: 26 }}>
          <View style={[styles.avatar, { backgroundColor: user?.avatar_color || c.primary }]}>
            <AppText bold size={28} style={{ color: '#fff' }}>{initials(user?.name)}</AppText>
          </View>
          <AppText bold size={20} style={{ marginTop: 14 }}>{user?.name}</AppText>
          <AppText muted style={{ marginTop: 4 }}>{user?.email}</AppText>
        </Card>

        <AppText bold size={18} style={styles.section}>Settings</AppText>
        <Card style={styles.settingsCard}>
          <View style={styles.rowBetween}>
            <View style={styles.rowLeft}>
              <Ionicons name={isDark ? 'moon' : 'sunny-outline'} size={22} color={c.secondary} />
              <AppText style={{ marginLeft: 12 }}>Dark mode</AppText>
            </View>
            <Switch value={isDark} onValueChange={toggleTheme} trackColor={{ false: c.border, true: c.highlight }} thumbColor="#FFFFFF" />
          </View>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <TouchableOpacity style={styles.rowBetween} onPress={async () => { await logout(); router.replace('/(auth)/login'); }}>
            <View style={styles.rowLeft}>
              <Ionicons name="log-out-outline" size={22} color={c.danger} />
              <AppText style={{ marginLeft: 12, color: c.danger }}>Sign out</AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 36 },
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 26, marginBottom: 12 },
  settingsCard: { paddingVertical: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  rowLeft: { flexDirection: 'row', alignItems: 'center' },
  divider: { height: 1 },
});
