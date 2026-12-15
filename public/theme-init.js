// Applies the stored theme before the first paint to prevent theme flash.
(function () {
  try {
    var stored = localStorage.getItem('utn-rh.theme');
    if (
      stored === 'guinda' ||
      stored === 'light' ||
      stored === 'dark' ||
      stored === 'verde'
    ) {
      document.documentElement.setAttribute('data-theme', stored);
    }
  } catch (error) {
    // Storage blocked: the default attribute stands.
  }
})();
