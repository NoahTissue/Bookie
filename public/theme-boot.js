// Paint a safe backdrop even before the main stylesheet or sync settings are ready.
const root = document.documentElement;
root.style.backgroundColor = '#151412';
try {
  const { mode, vars } = JSON.parse(localStorage.getItem('bk-theme') || 'null') || {};
  if (mode === 'dark') {
    for (const k in vars) root.style.setProperty(k, vars[k]);
    root.style.backgroundColor = 'var(--bk-bg, #151412)';
    root.classList.add('dark');
    root.style.colorScheme = mode;
  }
} catch {
  /* The dark backdrop stays until the app resolves the saved theme. */
}
