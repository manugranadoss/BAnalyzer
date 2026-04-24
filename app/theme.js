(function () {
  const SETTINGS_KEY = 'banalyzer_settings';

  function readSetting() {
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return (s.appearance && s.appearance.theme) || 'system';
    } catch { return 'system'; }
  }

  function resolveTheme(setting) {
    if (setting === 'dark')  return 'dark';
    if (setting === 'light') return 'light';
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(setting) {
    const theme = resolveTheme(setting != null ? setting : readSetting());
    document.documentElement.setAttribute('data-theme', theme);
  }

  applyTheme();

  window.addEventListener('storage', e => {
    if (e.key === SETTINGS_KEY) applyTheme();
  });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());

  window.applyTheme = applyTheme;
})();
