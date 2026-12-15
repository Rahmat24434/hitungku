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

// Statistik kunjungan anonim (GoatCounter, tanpa cookie, tanpa isian). Kodenya: /alatku/assets/stat.js
;(function () { try { if (location.hostname === 'rahmat24434.github.io' && !window.__rStatMuat) { window.__rStatMuat = 1; var s = document.createElement('script'); s.src = '/alatku/assets/stat.js?v=1'; s.async = true; (document.head || document.documentElement).appendChild(s); } } catch (e) { /* abaikan */ } })();
