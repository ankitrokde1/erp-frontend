import React, { useEffect, useMemo } from 'react';
import { ROLE_THEMES } from '../themes/roleThemes';
import { useAuth } from './authContextValue';
import { ThemeContext, type ThemeContextValue } from './themeContextValue';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { activeRole } = useAuth();

  const roleTheme = useMemo(
    () => ROLE_THEMES[activeRole] ?? ROLE_THEMES.CUSTOM_WORKSPACE,
    [activeRole],
  );

  useEffect(() => {
    const root = document.documentElement;
    // Enforce light theme permanently
    root.classList.remove('dark');
    root.style.colorScheme = 'light';

    const { brandRgb: brand, accentRgb: accent, sidebar } = roleTheme;

    root.style.setProperty('--brand-50-rgb', brand[50]);
    root.style.setProperty('--brand-100-rgb', brand[100]);
    root.style.setProperty('--brand-200-rgb', brand[200]);
    root.style.setProperty('--brand-300-rgb', brand[300]);
    root.style.setProperty('--brand-500-rgb', brand[500]);
    root.style.setProperty('--brand-600-rgb', brand[600]);
    root.style.setProperty('--brand-700-rgb', brand[700]);
    root.style.setProperty('--brand-900-rgb', brand[900]);
    root.style.setProperty('--brand-on-primary', roleTheme.onPrimary);

    root.style.setProperty('--accent-50-rgb', accent[50]);
    root.style.setProperty('--accent-100-rgb', accent[100]);
    root.style.setProperty('--accent-200-rgb', accent[200]);
    root.style.setProperty('--accent-300-rgb', accent[300]);
    root.style.setProperty('--accent-500-rgb', accent[500]);
    root.style.setProperty('--accent-600-rgb', accent[600]);
    root.style.setProperty('--accent-700-rgb', accent[700]);
    root.style.setProperty('--accent-900-rgb', accent[900]);

    root.style.setProperty('--sidebar-bg', sidebar.bg);
    root.style.setProperty('--sidebar-border', sidebar.border);
    root.style.setProperty('--sidebar-brand-text', sidebar.brandText);
    root.style.setProperty('--sidebar-text', sidebar.text);
    root.style.setProperty('--sidebar-muted', sidebar.muted);
    root.style.setProperty('--sidebar-hover-bg', sidebar.hoverBg);
    root.style.setProperty('--sidebar-active-bg', sidebar.activeBg);
    root.style.setProperty('--sidebar-active-text', sidebar.activeText);
    root.style.setProperty('--sidebar-input-bg', sidebar.inputBg);
    root.style.setProperty('--sidebar-input-border', sidebar.inputBorder);
    root.style.setProperty('--sidebar-logout-text', sidebar.logoutText);
    root.style.setProperty('--sidebar-logout-hover-bg', sidebar.logoutHoverBg);
    root.style.setProperty('--sidebar-pill-radius', roleTheme.sidebarPillRadius);

    root.style.setProperty('--surface-page', roleTheme.pageBg);
    root.style.setProperty('--surface-card', roleTheme.cardBg);
    root.style.setProperty('--surface-tint', roleTheme.surfaceTint);
    root.style.setProperty('--radius-card', roleTheme.radiusCard);
    root.style.setProperty('--shadow-card', roleTheme.shadowCard);
  }, [roleTheme]);

  const value = useMemo<ThemeContextValue>(() => ({ roleTheme }), [roleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
