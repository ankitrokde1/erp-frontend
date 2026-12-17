import type { WorkspaceRole } from '../constants/roles';

export interface RoleBrandScale {
  50: string;
  100: string;
  200: string;
  300: string;
  500: string;
  600: string;
  700: string;
  900: string;
}

export interface SidebarPalette {
  bg: string;
  border: string;
  brandText: string;
  text: string;
  muted: string;
  hoverBg: string;
  activeBg: string;
  activeText: string;
  inputBg: string;
  inputBorder: string;
  logoutText: string;
  logoutHoverBg: string;
}

export interface RoleThemeConfig {
  id: WorkspaceRole;
  themeName: string;
  sidebarStyle?: 'standard' | 'icon-rail';
  radiusCard: string;
  shadowCard: string;
  sidebarPillRadius: string;
  pageBg: string;
  cardBg: string;
  surfaceTint: string;
  onPrimary: string;
  brandRgb: RoleBrandScale;
  accentRgb: RoleBrandScale;
  sidebar: SidebarPalette;
  chartColors: {
    primary: string;
    secondary: string;
    success: string;
    warning: string;
    danger: string;
    neutral: string;
  };
}

const SLATE_ACCENT: RoleBrandScale = {
  50: '241 245 249',
  100: '226 232 240',
  200: '203 213 225',
  300: '148 163 184',
  500: '100 116 139',
  600: '71 85 105',
  700: '51 65 85',
  900: '15 23 42',
};

export const ROLE_THEMES: Record<WorkspaceRole, RoleThemeConfig> = {
  // Admin panel: #925FE2 (primary), #EFF1FF (page bg), #FFFEFF (card surface)
  ROLE_SUPER_ADMIN: {
    id: 'ROLE_SUPER_ADMIN',
    themeName: 'Executive Violet',
    radiusCard: '1rem',
    shadowCard: '0 1px 3px 0 rgb(49 27 92 / 0.08), 0 1px 2px -1px rgb(49 27 92 / 0.05)',
    sidebarPillRadius: '0.75rem',
    pageBg: '#EFF1FF',
    cardBg: '#FFFEFF',
    surfaceTint: '#F5F3FF',
    onPrimary: '#FFFFFF',
    brandRgb: {
      50: '239 241 255',
      100: '229 221 252',
      200: '206 190 248',
      300: '179 149 242',
      500: '160 116 232',
      600: '146 95 226',
      700: '122 68 209',
      900: '67 29 133',
    },
    accentRgb: {
      50: '239 241 255',
      100: '229 221 252',
      200: '206 190 248',
      300: '179 149 242',
      500: '160 116 232',
      600: '146 95 226',
      700: '109 40 217',
      900: '67 29 133',
    },
    sidebar: {
      bg: '#925FE2',
      border: '#7E4CD2',
      brandText: '#FFFFFF',
      text: '#F7F3FF',
      muted: '#E9DDFF',
      hoverBg: '#7E4CD2',
      activeBg: '#300879ff',
      activeText: '#FFFFFF',
      inputBg: 'rgb(35 21 61 / 0.35)',
      inputBorder: 'rgb(255 255 255 / 0.28)',
      logoutText: '#FFE4E6',
      logoutHoverBg: 'rgb(35 21 61 / 0.35)',
    },
    chartColors: {
      primary: '#925FE2',
      secondary: '#6D28D9',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
      neutral: '#64748B',
    },
  },

  // HR panel: #00504C (primary), #FAFAFA (page bg), #FFFEFF (card surface)
  ROLE_HR: {
    id: 'ROLE_HR',
    themeName: 'HR People Ops',
    radiusCard: '1.25rem',
    shadowCard: '0 4px 18px -6px rgb(0 80 76 / 0.10), 0 1px 4px -1px rgb(15 23 42 / 0.04)',
    sidebarPillRadius: '9999px',
    pageBg: '#FAFAFA',
    cardBg: '#FFFEFF',
    surfaceTint: '#F2F8F7',
    onPrimary: '#FFFFFF',
    brandRgb: {
      50: '234 244 243',
      100: '207 230 228',
      200: '164 207 203',
      300: '104 170 164',
      500: '17 110 105',
      600: '0 80 76',
      700: '0 62 59',
      900: '0 38 36',
    },
    accentRgb: {
      50: '255 241 242',
      100: '255 228 230',
      200: '254 205 211',
      300: '253 164 175',
      500: '244 63 94',
      600: '225 29 72',
      700: '190 18 60',
      900: '136 19 55',
    },
    sidebar: {
      bg: '#FFFEFF',
      border: '#E5E7EB',
      brandText: '#00504C',
      text: '#1E293B',
      muted: '#00504C',
      hoverBg: '#EAF4F3',
      activeBg: '#00504C',
      activeText: '#FFFFFF',
      inputBg: '#FAFAFA',
      inputBorder: '#CBD5E1',
      logoutText: '#BE123C',
      logoutHoverBg: '#FFE4E6',
    },
    chartColors: {
      primary: '#00504C',
      secondary: '#E11D48',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#E11D48',
      neutral: '#64748B',
    },
  },

  // Project Manager panel: #BF2B2B (primary), #F0F0F0 (page bg), #FFFFFF (card surface)
  ROLE_PROJECT_MANAGER: {
    id: 'ROLE_PROJECT_MANAGER',
    themeName: 'Project Command',
    sidebarStyle: 'icon-rail',
    radiusCard: '0.5rem',
    shadowCard: '0 1px 2px 0 rgb(15 23 42 / 0.06)',
    sidebarPillRadius: '0.5rem',
    pageBg: '#F0F0F0',
    cardBg: '#FFFFFF',
    surfaceTint: '#FDF5F5',
    onPrimary: '#FFFFFF',
    brandRgb: {
      50: '254 242 242',
      100: '254 226 226',
      200: '254 202 202',
      300: '248 148 148',
      500: '216 64 64',
      600: '191 43 43',
      700: '155 31 31',
      900: '105 18 18',
    },
    accentRgb: {
      50: '254 242 242',
      100: '254 226 226',
      200: '254 202 202',
      300: '248 148 148',
      500: '216 64 64',
      600: '191 43 43',
      700: '155 31 31',
      900: '105 18 18',
    },
    sidebar: {
      bg: '#BF2B2B',  // #1E1B1B
      border: '#332C2C',
      brandText: '#FFFFFF',
      text: '#F3ECEC',
      muted: '#C7B8B8',
      hoverBg: '#9c1818ff',
      activeBg: '#a20606ff',
      activeText: '#FFFFFF',
      inputBg: 'rgb(255 255 255 / 0.10)',
      inputBorder: 'rgb(255 255 255 / 0.22)',
      logoutText: '#FCA5A5',
      logoutHoverBg: 'rgb(255 255 255 / 0.09)',
    },
    chartColors: {
      primary: '#BF2B2B',
      secondary: '#475569',
      success: '#059669',
      warning: '#D97706',
      danger: '#DC2626',
      neutral: '#64748B',
    },
  },

  // Developer & QA panels: #FCC031 (primary), #FFF8F2 (page bg), #FFFFFE (card surface)
  ROLE_DEVELOPER: {
    id: 'ROLE_DEVELOPER',
    themeName: 'Developer Gold',
    radiusCard: '0.875rem',
    shadowCard: '0 2px 6px -1px rgb(120 75 10 / 0.08), 0 1px 2px -1px rgb(15 23 42 / 0.04)',
    sidebarPillRadius: '0.75rem',
    pageBg: '#FFF8F2',
    cardBg: '#FFFFFE',
    surfaceTint: '#FFF6E5',
    onPrimary: '#1C1917',
    brandRgb: {
      50: '255 248 232',
      100: '254 240 199',
      200: '253 227 154',
      300: '253 211 101',
      500: '245 180 34',
      600: '252 192 49',
      700: '154 103 0',
      900: '107 69 0',
    },
    accentRgb: {
      50: '255 248 232',
      100: '254 240 199',
      200: '253 227 154',
      300: '253 211 101',
      500: '245 180 34',
      600: '252 192 49',
      700: '154 103 0',
      900: '107 69 0',
    },
    sidebar: {
      bg: '#FCC031',
      border: '#E0A312',
      brandText: '#1C1917',
      text: '#1C1917',
      muted: '#573B00',
      hoverBg: 'rgb(28 25 23 / 0.08)',
      activeBg: '#261D0D',
      activeText: '#FCC031',
      inputBg: 'rgb(255 255 255 / 0.55)',
      inputBorder: 'rgb(28 25 23 / 0.22)',
      logoutText: '#7F1D1D',
      logoutHoverBg: 'rgb(127 29 29 / 0.10)',
    },
    chartColors: {
      primary: '#E0A312',
      secondary: '#9A6700',
      success: '#10B981',
      warning: '#FCC031',
      danger: '#EF4444',
      neutral: '#64748B',
    },
  },

  ROLE_QA_ENGINEER: {
    id: 'ROLE_QA_ENGINEER',
    themeName: 'QA Verification',
    radiusCard: '0.625rem',
    shadowCard: '0 2px 6px -1px rgb(120 75 10 / 0.08), 0 1px 2px -1px rgb(15 23 42 / 0.04)',
    sidebarPillRadius: '0.625rem',
    pageBg: '#FFF8F2',
    cardBg: '#FFFFFE',
    surfaceTint: '#FFF6E5',
    onPrimary: '#1C1917',
    brandRgb: {
      50: '255 248 232',
      100: '254 240 199',
      200: '253 227 154',
      300: '253 211 101',
      500: '245 180 34',
      600: '252 192 49',
      700: '154 103 0',
      900: '107 69 0',
    },
    accentRgb: {
      50: '255 248 232',
      100: '254 240 199',
      200: '253 227 154',
      300: '253 211 101',
      500: '245 180 34',
      600: '252 192 49',
      700: '154 103 0',
      900: '107 69 0',
    },
    sidebar: {
      bg: '#FFFFFE',
      border: '#F3DFB6',
      brandText: '#1C1917',
      text: '#292524',
      muted: '#78716C',
      hoverBg: '#FFF4D6',
      activeBg: '#FCC031',
      activeText: '#1C1917',
      inputBg: '#FFF8E8',
      inputBorder: '#E7D5AE',
      logoutText: '#B91C1C',
      logoutHoverBg: '#FEF2F2',
    },
    chartColors: {
      primary: '#E0A312',
      secondary: '#9A6700',
      success: '#10B981',
      warning: '#FCC031',
      danger: '#EF4444',
      neutral: '#64748B',
    },
  },

  ROLE_SUPPORT_EXECUTIVE: {
    id: 'ROLE_SUPPORT_EXECUTIVE',
    themeName: 'Support Desk',
    radiusCard: '0.875rem',
    shadowCard: '0 2px 8px -2px rgb(3 105 161 / 0.10), 0 1px 2px -1px rgb(15 23 42 / 0.05)',
    sidebarPillRadius: '0.75rem',
    pageBg: '#F0F7FF',
    cardBg: '#FFFFFF',
    surfaceTint: '#E0F2FE',
    onPrimary: '#FFFFFF',
    brandRgb: {
      50: '240 249 255',
      100: '224 242 254',
      200: '186 230 253',
      300: '125 211 252',
      500: '14 165 233',
      600: '3 105 161',
      700: '7 89 133',
      900: '12 74 110',
    },
    accentRgb: {
      50: '236 254 255',
      100: '207 250 254',
      200: '165 243 252',
      300: '103 232 249',
      500: '6 182 212',
      600: '8 145 178',
      700: '14 116 144',
      900: '22 78 99',
    },
    sidebar: {
      bg: '#0C2D48',
      border: '#164266',
      brandText: '#FFFFFF',
      text: '#E0F2FE',
      muted: '#7DD3FC',
      hoverBg: '#164266',
      activeBg: '#0284C7',
      activeText: '#FFFFFF',
      inputBg: 'rgb(255 255 255 / 0.10)',
      inputBorder: 'rgb(255 255 255 / 0.22)',
      logoutText: '#FDA4AF',
      logoutHoverBg: 'rgb(255 255 255 / 0.09)',
    },
    chartColors: {
      primary: '#0369A1',
      secondary: '#06B6D4',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
      neutral: '#64748B',
    },
  },

  CUSTOM_WORKSPACE: {
    id: 'CUSTOM_WORKSPACE',
    themeName: 'Custom Slate',
    radiusCard: '1rem',
    shadowCard: '0 1px 3px 0 rgb(15 23 42 / 0.08), 0 1px 2px -1px rgb(15 23 42 / 0.06)',
    sidebarPillRadius: '0.75rem',
    pageBg: '#F8FAFC',
    cardBg: '#FFFFFF',
    surfaceTint: '#F1F5F9',
    onPrimary: '#FFFFFF',
    brandRgb: SLATE_ACCENT,
    accentRgb: SLATE_ACCENT,
    sidebar: {
      bg: '#1E293B',
      border: '#334155',
      brandText: '#FFFFFF',
      text: '#F1F5F9',
      muted: '#94A3B8',
      hoverBg: '#334155',
      activeBg: '#475569',
      activeText: '#FFFFFF',
      inputBg: 'rgb(255 255 255 / 0.10)',
      inputBorder: 'rgb(255 255 255 / 0.22)',
      logoutText: '#FDA4AF',
      logoutHoverBg: 'rgb(255 255 255 / 0.09)',
    },
    chartColors: {
      primary: '#475569',
      secondary: '#0EA5E9',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
      neutral: '#94A3B8',
    },
  },
};
