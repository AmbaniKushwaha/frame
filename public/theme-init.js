(function () {
  var root = document.documentElement;
  var mode = 'dark';
  try {
    var stored = window.localStorage.getItem('frame.theme');
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      mode = stored;
    }
  } catch (err) {}
  var systemDark =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var resolved = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-resolved-theme', resolved);
  root.style.colorScheme = resolved;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0b0d10' : '#f7f6f2');
  }
})();
