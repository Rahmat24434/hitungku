/* Hitungku — pasang sebagai aplikasi (PWA): daftarkan service worker dan tampilkan tombol pasang. */
(function () {
  'use strict';
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* abaikan: situs tetap jalan tanpa mode offline */ });
    });
  }
  var tombol = document.querySelector('[data-install]');
  var tunda = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    tunda = e;
    if (tombol) tombol.hidden = false;
  });
  if (tombol) {
    tombol.addEventListener('click', function () {
      if (!tunda) { location.href = 'tentang.html#pasang'; return; }
      tunda.prompt();
      tunda.userChoice.then(function () { tunda = null; tombol.hidden = true; }, function () { tunda = null; });
    });
  }
  window.addEventListener('appinstalled', function () { if (tombol) tombol.hidden = true; });
})();
