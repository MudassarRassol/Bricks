(function () {
  var root = document.documentElement;
  root.classList.add('js');
  try {
    if (localStorage.getItem('brick_kiln_lang') === 'ur') {
      root.lang = 'ur';
      root.dir = 'rtl';
    }
    if (localStorage.getItem('brick_kiln_anim') === '0') {
      root.classList.add('no-anim', 'skip-preloader');
    }
    if (sessionStorage.getItem('brick_kiln_preloader_seen') === '1') {
      root.classList.add('skip-preloader');
    }
  } catch (e) {
    // ignore storage errors
  }
  try {
    var conn = navigator.connection;
    if ((conn && conn.saveData) || (navigator.deviceMemory && navigator.deviceMemory <= 2)) {
      root.classList.add('lite-anim');
    }
  } catch (e) {
    // ignore
  }
})();
