export const colors = {
  background: '#F5F7FB',
  surface: '#FFFFFF',
  ink: '#101828',
  muted: '#667085',
  primary: '#0F766E',
  primarySoft: '#CCFBF1',
  border: '#E4E7EC',
  warning: '#B54708',
  danger: '#B42318',
  success: '#027A48'
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 18
};

export const typography = {
  fontSizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 26,
    xxl: 32
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const
  }
};

export const shadow = {
  card: {
    shadowColor: '#0B1F1C',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4
  }
};
