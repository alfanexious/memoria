try {
  var raw = localStorage.getItem('memoria_settings_v2');
  var parsed = raw ? JSON.parse(raw) : null;
  var theme = parsed && parsed.theme;
  var style = parsed && parsed.themeStyle === 'dune' ? 'dune' : 'default';
  var isDark = theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches);
  var mode = isDark ? 'dark' : 'light';
  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = mode;
  if (isDark) document.documentElement.classList.add('dark');
  document.documentElement.dataset.mode = mode;
  document.documentElement.dataset.theme = style;
  var icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.setAttribute('href', style === 'dune' ? '/icon-dune.svg' : '/icon.svg');
} catch (e) {}
