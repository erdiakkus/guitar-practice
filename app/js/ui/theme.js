// Theme: 'system' follows the device; 'light' and 'dark' set data-theme on <html>, which
// tokens.css reads. The browser bar colour (theme-color) follows the choice.
const BAR = { light: '#f6f7f9', dark: '#111214' };

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    const scheme = /dark/.test(m.media) ? 'dark' : 'light';
    m.content = BAR[theme === 'light' || theme === 'dark' ? theme : scheme];
  });
}
