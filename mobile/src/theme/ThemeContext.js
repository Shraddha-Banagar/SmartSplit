import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as SystemUI from 'expo-system-ui';
import { darkTheme, lightTheme } from './colors';

const ThemeContext = createContext(null);
const THEME_KEY = 'smartsplit_theme';

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await SecureStore.getItemAsync(THEME_KEY);
        if (saved === 'dark' || saved === 'light') setMode(saved);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    try {
      if (typeof Appearance.setColorScheme === 'function') Appearance.setColorScheme(mode);
    } catch {}
    if (typeof SystemUI.setBackgroundColorAsync === 'function') {
      SystemUI.setBackgroundColorAsync(mode === 'dark' ? darkTheme.colors.bg : lightTheme.colors.bg).catch(() => {});
    }
  }, [mode]);

  const toggleTheme = async () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    try { await SecureStore.setItemAsync(THEME_KEY, next); } catch {}
  };

  const value = useMemo(() => ({
    mode,
    theme: mode === 'dark' ? darkTheme : lightTheme,
    isDark: mode === 'dark',
    toggleTheme,
    ready,
  }), [mode, ready]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
