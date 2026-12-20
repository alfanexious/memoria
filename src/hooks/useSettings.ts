import { useEffect, useState } from 'react';
import type { AppSettings, ThemeMode, ThemeStyle } from '../types/memoria.ts';

const SETTINGS_KEY = 'memoria_settings_v2';

const DEFAULT_SETTINGS: AppSettings = {
  theme:
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light',
  themeStyle: 'default',
  defaultFont: 'Cormorant Garamond',
  pageWidth: 'normal',
  autohideHeader: true,
  leftOutlineOpen: true,
  rightToolbarOpen: true,
  sort: {
    order: 'updated_desc',
    pinnedFirst: true,
  },
};

function readSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      sort: {
        ...DEFAULT_SETTINGS.sort,
        ...(parsed.sort || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function applyThemeToDom(theme: ThemeMode, style: ThemeStyle): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = theme === 'dark' ? 'dark' : 'light';
  }
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = style;
  root.dataset.mode = theme;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const iconHref = style === 'dune' ? '/icon-dune.svg' : '/icon.svg';
  if (icon && icon.getAttribute('href') !== iconHref) {
    icon.setAttribute('href', iconHref);
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => readSettings());

  useEffect(() => {
    applyThemeToDom(settings.theme, settings.themeStyle);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage write failure in restricted contexts.
    }
  }, [settings]);

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  return { settings, updateSettings };
}
