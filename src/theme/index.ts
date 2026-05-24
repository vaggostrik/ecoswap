export const colors = {
  primary:    '#2D6A4F',
  primaryDark:'#1B4332',
  primaryMid: '#40916C',
  secondary:  '#52B788',
  accent:     '#74C69D',
  light:      '#B7E4C7',
  ultraLight: '#D8F3DC',
  background: '#F8FAF9',
  surface:    '#FFFFFF',
  border:     '#E2E8E5',
  textPrimary:'#1A2E25',
  textSecondary: '#6B7B74',
  textMuted:  '#9EB0A8',
  warning:    '#F4A261',
  error:      '#E63946',
  success:    '#52B788',
  points:     '#F4A261',
  decay:      '#E63946',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
};

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const, color: colors.textPrimary },
  h2: { fontSize: 22, fontWeight: '700' as const, color: colors.textPrimary },
  h3: { fontSize: 18, fontWeight: '600' as const, color: colors.textPrimary },
  body: { fontSize: 15, fontWeight: '400' as const, color: colors.textPrimary },
  bodySmall: { fontSize: 13, fontWeight: '400' as const, color: colors.textSecondary },
  caption: { fontSize: 11, fontWeight: '500' as const, color: colors.textMuted },
  button: { fontSize: 15, fontWeight: '600' as const },
};

export const shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
};
