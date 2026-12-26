import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';
import { PrimaryButton } from '../../src/components/Buttons';
import { getApiErrorMessage } from '../../src/services/api';

export default function LoginScreen() {
  const { login } = useAuth();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    setError('');
    if (!email.trim() || !password) { setError('Email and password are required.'); return; }
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      router.replace('/(tabs)/home');
    } catch (e) {
      const msg = getApiErrorMessage(e, 'Unable to sign in');
      console.log('Login error:', msg);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const c = theme.colors;
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={[styles.logo, { backgroundColor: c.primary }]}><Text style={styles.logoText}>S</Text></View>
            <Text style={[styles.brandName, { color: c.text }]}>SmartSplit</Text>
            <Text style={[styles.tagline, { color: c.textMuted }]}>Split bills fairly. Settle easily.</Text>
          </View>

          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.title, { color: c.text }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: c.textMuted }]}>Sign in to your account</Text>

            {error ? <View style={[styles.errorBox, { backgroundColor: '#FDEBEC', borderColor: '#F2C9CD' }]}><Text style={styles.errorText}>{error}</Text></View> : null}

            <Text style={[styles.label, { color: c.text }]}>Email</Text>
            <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]}
              placeholder="you@example.com" placeholderTextColor={c.textMuted}
              autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />

            <Text style={[styles.label, { color: c.text }]}>Password</Text>
            <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]}
              placeholder="Your password" placeholderTextColor={c.textMuted}
              secureTextEntry value={password} onChangeText={setPassword} />

            <PrimaryButton title="Sign in" onPress={onSubmit} loading={loading} style={{ marginTop: 18 }} />

            <View style={styles.footerRow}>
              <Text style={{ color: c.textMuted }}>New here? </Text>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity><Text style={{ color: c.primary, fontWeight: '700' }}>Create account</Text></TouchableOpacity>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: 28 },
  logo: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  logoText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  brandName: { fontSize: 30, fontWeight: '800' },
  tagline: { marginTop: 6, fontSize: 14 },
  card: { borderRadius: 22, borderWidth: 1, padding: 20 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 14, marginTop: 4, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 12 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15 },
  errorBox: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 4 },
  errorText: { color: '#B83D4B', fontSize: 13, lineHeight: 18 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
});
