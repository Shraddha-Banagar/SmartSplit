import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';

export default function AuthLayout() {
  const { isAuthed, loading } = useAuth();
  const { theme } = useTheme();
  if (!loading && isAuthed) return <Redirect href="/(tabs)/home" />;
  return (
    <Stack screenOptions={{
      headerShown: false,
      contentStyle: { backgroundColor: theme.colors.bg },
    }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
