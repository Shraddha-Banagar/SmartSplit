export const palette = {
  primary: '#403D88',
  secondary: '#8B639B',
  highlight: '#AF719D',
  soft: '#F8B2B2',
};

export const lightTheme = {
  mode: 'light',
  colors: {
    ...palette,
    bg: '#F7F6FB',
    surface: '#FFFFFF',
    surfaceAlt: '#F0EDF6',
    text: '#1F1D2B',
    textMuted: '#6F6C7B',
    border: '#E6E2EF',
    danger: '#D95C6A',
    success: '#4F9D7A',
    inputBg: '#FFFFFF',
    tabBar: '#FFFFFF',
    cardShadow: '#403D88',
  },
};

export const darkTheme = {
  mode: 'dark',
  colors: {
    ...palette,
    bg: '#16142A',
    surface: '#211E38',
    surfaceAlt: '#2A2645',
    text: '#F4F2FA',
    textMuted: '#B8B3C9',
    border: '#353153',
    danger: '#F08A95',
    success: '#7BC7A3',
    inputBg: '#2A2645',
    tabBar: '#1C1933',
    cardShadow: '#000000',
  },
};
