(function () {
  try {
    var saved =
      window.localStorage.getItem('vite-file-theme') ||
      window.localStorage.getItem('vitefile-theme') ||
      window.localStorage.getItem('filebop-theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch (e) {
    // Ignore storage access errors in restricted contexts
  }
})();
