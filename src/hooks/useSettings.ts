import { useEffect, useState } from 'react';
import type { AppSettings, ThemeMode } from '../types/memoria.ts';

const SETTINGS_KEY = 'memoria_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  theme:
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light',
  fontFamily: 'serif',
  fontSize: 'normal',
  fullWidth: false,
  sidebarOpen: true,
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

function applyThemeToDom(theme: ThemeMode): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = theme === 'dark' ? 'dark' : 'light';
  }
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('warm', theme === 'warm');
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => readSettings());

  useEffect(() => {
    applyThemeToDom(settings.theme);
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
