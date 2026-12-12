/* Hitungku — layar jam sholat digital untuk TV masjid/musala.
 * Butuh calc.js (window.HK) dan kota.js (window.HK_KOTA). Semua pengaturan disimpan di localStorage perangkat ini.
 * Alur per waktu sholat: hitung mundur menuju azan → (azan) hitung mundur iqamah → layar "sholat berlangsung" → normal.
 * Hari Jumat: waktu Zuhur menjadi Jumat dan layar tenang selama khutbah & sholat (tanpa hitung mundur iqamah).
 */
(function () {
  'use strict';
  const HK = window.HK, KT = window.HK_KOTA;
  if (!HK || !KT) return;
  const KEY = 'hitungku:layar-masjid';
  const BAWAAN = {
    nama: 'Masjid', alamat: '', kota: '31.71',
    iq: { subuh: 10, zuhur: 10, asar: 10, magrib: 7, isya: 10 },
    sholat: 10, jumat: 45, koreksiDetik: 0, koreksiHijriah: 0, tema: 'gelap', bip: false, kredit: true,
    teks: 'Selamat datang. Mohon matikan atau senyapkan HP selama sholat berjamaah. Luruskan dan rapatkan shaf.',
  };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dua = (x) => String(x).padStart(2, '0');

  // ---------- pengaturan ----------
  let tersimpan = null;
  try { tersimpan = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* penyimpanan tidak tersedia */ }
  const cfg = Object.assign(JSON.parse(JSON.stringify(BAWAAN)), tersimpan || {});
  cfg.iq = Object.assign({}, BAWAAN.iq, (tersimpan && tersimpan.iq) || {});
  const kotaUrl = new URLSearchParams(location.search).get('kota');
  if (kotaUrl && KT.cari(kotaUrl)) cfg.kota = kotaUrl;
  if (!KT.cari(cfg.kota)) cfg.kota = BAWAAN.kota;
  const simpan = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* abaikan */ } };

  const el = {
    nama: $('[data-nama]'), lokasi: $('[data-lokasi]'), masehi: $('[data-masehi]'), hijriah: $('[data-hijriah]'),
    jam: $('[data-jam]'), info: $('[data-info]'), waktu: $('[data-waktu]'), teks: $('[data-teks]'), kredit: $('[data-kredit]'),
    ov: $('[data-overlay]'), ovJudul: $('[data-ov-judul]'), ovHitung: $('[data-ov-hitung]'), ovSub: $('[data-ov-sub]'),
    atur: $('[data-atur]'), form: $('[data-form-atur]'), gear: $('[data-buka]'),
  };

  // ---------- jadwal ----------
  const URUT = ['imsak', 'subuh', 'terbit', 'zuhur', 'asar', 'magrib', 'isya'];
  let cache = {};
  function jadwal(tanggal, k) {
    if (cache.tanggal !== tanggal || cache.kota !== k[0]) {
      cache = { tanggal, kota: k[0], w: HK.waktuSalat(tanggal, k[4], k[5], k[7], k[6]), wb: HK.waktuSalat(HK.geserHari(tanggal, 1), k[4], k[5], k[7], k[6]) };
    }
    return cache;
  }
  const jumat = (iso) => { const t = HK.parseTanggal(iso); return new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay() === 5; };
  const namaW = (key, iso) => (key === 'zuhur' && jumat(iso) ? 'Jumat' : HK.NAMA_WAKTU[key]);
  const ramadan = (iso) => { const R = HK.RULES.ramadan; return iso >= R.mulai && iso < HK.geserHari(R.mulai, R.hari); };
  const tglPanjang = (iso) => { const t = HK.parseTanggal(iso); return new Date(Date.UTC(t.y, t.m - 1, t.d)).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
  const mmss = (detik) => {
    detik = Math.max(0, Math.ceil(detik));
    const j = Math.floor(detik / 3600), m = Math.floor((detik % 3600) / 60), s = detik % 60;
    return j ? `${j}:${dua(m)}:${dua(s)}` : `${dua(m)}:${dua(s)}`;
  };

  /** Keadaan khusus saat ini: hitung mundur iqamah, sholat berlangsung, atau Jumat. null bila normal. */
  function keadaan(iso, menit, w) {
    for (const key of HK.SHOLAT) {
      const t0 = w[key];
      if (key === 'zuhur' && jumat(iso)) {
        const lama = Number(cfg.jumat) || 0;
        if (menit >= t0 && menit < t0 + lama) return { key, jenis: 'jumat' };
        continue;
      }
      const iq = Number(cfg.iq[key]) || 0, lamaSholat = Number(cfg.sholat) || 0;
      if (menit >= t0 && menit < t0 + iq) return { key, jenis: 'iqamah', sisa: (t0 + iq - menit) * 60 };
      if (menit >= t0 + iq && menit < t0 + iq + lamaSholat) return { key, jenis: 'sholat' };
    }
    return null;
  }

  // ---------- tampilan ----------
  let kunciTile = '', bipTerakhir = '', teksTerpasang = null;
  function pasangTeks() {
    const t = (cfg.teks || '').trim();
    if (t === teksTerpasang) return;
    teksTerpasang = t;
    el.teks.parentElement.hidden = !t;
    el.teks.textContent = t;
    const durasi = Math.max(18, Math.round(t.length * 0.28));
    el.teks.style.animationDuration = durasi + 's';
    el.teks.style.animationDelay = -Math.round(durasi * 0.4) + 's'; // teks langsung terlihat saat layar dibuka
  }
  function tile(key, iso, w, aktif, berikut) {
    const cls = ['tile', key === aktif ? 'aktif' : '', key === berikut ? 'berikut' : '', key === 'imsak' || key === 'terbit' ? 'kecil' : ''].filter(Boolean).join(' ');
    return `<div class="${cls}"><div class="nm">${namaW(key, iso)}</div><div class="j">${HK.jamMenit(w[key])}</div></div>`;
  }
  function tick() {
    const k = KT.cari(cfg.kota);
    const now = HK.sekarangDi(k[7], Date.now() + (Number(cfg.koreksiDetik) || 0) * 1000);
    const menit = now.menit + now.detik / 60;
    const { w, wb } = jadwal(now.tanggal, k);
    const besok = HK.geserHari(now.tanggal, 1);
    el.jam.innerHTML = `${dua(Math.floor(now.menit / 60))}:${dua(now.menit % 60)}<span>:${dua(now.detik)}</span>`;
    el.masehi.textContent = tglPanjang(now.tanggal);
    // Hari Hijriah berganti saat Magrib.
    const hij = HK.tanggalHijriah(menit >= w.magrib ? besok : now.tanggal, cfg.koreksiHijriah);
    el.hijriah.textContent = hij ? hij.teks : '';
    el.nama.textContent = cfg.nama || 'Masjid';
    el.lokasi.textContent = (cfg.alamat ? cfg.alamat + ' · ' : '') + `${k[2]} · ${HK.ZONA[k[7]]}`;
    const st = keadaan(now.tanggal, menit, w);
    const nx = HK.waktuBerikut(w, wb, menit, { imsak: ramadan(now.tanggal) || ramadan(besok) });
    const berikut = nx.besok ? null : nx.nama;
    const kunci = [now.tanggal, k[0], st ? st.key : '', berikut].join('|');
    if (kunci !== kunciTile) { el.waktu.innerHTML = URUT.map((key) => tile(key, now.tanggal, w, st ? st.key : null, berikut)).join(''); kunciTile = kunci; }
    if (st) {
      const nm = namaW(st.key, now.tanggal);
      el.ov.className = 'lyr-ov ' + st.jenis;
      if (st.jenis === 'iqamah') {
        el.ovJudul.textContent = `Iqamah ${nm}`;
        el.ovHitung.textContent = mmss(st.sisa);
        el.ovSub.textContent = st.key === 'magrib' && ramadan(now.tanggal) ? 'Selamat berbuka puasa · luruskan dan rapatkan shaf' : 'Luruskan dan rapatkan shaf · matikan HP';
        const id = now.tanggal + st.key;
        if (cfg.bip && st.sisa <= 10 && bipTerakhir !== id) { bipTerakhir = id; bip(); }
      } else if (st.jenis === 'jumat') {
        el.ovJudul.textContent = 'Sholat Jumat';
        el.ovHitung.textContent = HK.jamMenit(now.menit);
        el.ovSub.textContent = 'Mohon tenang dan dengarkan khutbah · matikan HP';
      } else {
        el.ovJudul.textContent = `Sholat ${nm} berjamaah`;
        el.ovHitung.textContent = HK.jamMenit(now.menit);
        el.ovSub.textContent = 'Mohon tenang · luruskan dan rapatkan shaf';
      }
      el.ov.hidden = false;
    } else {
      el.ov.hidden = true;
      const imsakSekarang = ramadan(now.tanggal) && menit >= w.imsak && menit < w.subuh;
      el.info.innerHTML = imsakSekarang
        ? `<b>Waktu imsak</b> · Subuh ${HK.jamMenit(w.subuh)} · <span class="cd">${mmss((w.subuh - menit) * 60)}</span>`
        : `Menuju <b>${namaW(nx.nama, nx.besok ? besok : now.tanggal)}</b> ${HK.jamMenit(nx.waktu)} · <span class="cd">${mmss(nx.sisa * 60)}</span>`;
    }
    el.kredit.hidden = !cfg.kredit;
  }

  // ---------- suara, layar tetap menyala, layar penuh ----------
  let audio = null, kunciLayar = null;
  function siapkanAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; } }
  function bip() {
    if (!audio) return;
    try { [0, 0.8, 1.6].forEach((t) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.18; o.connect(g); g.connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.45); }); } catch (e) { /* abaikan */ }
  }
  async function jagaLayar() {
    try { if ('wakeLock' in navigator && !kunciLayar && !document.hidden) { kunciLayar = await navigator.wakeLock.request('screen'); kunciLayar.addEventListener('release', () => { kunciLayar = null; }); } } catch (e) { /* tidak didukung */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { jagaLayar(); tick(); } });
  function layarPenuh() {
    const d = document.documentElement;
    try { if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* abaikan */ }
  }

  // ---------- formulir pengaturan ----------
  const f = el.form;
  const provEl = f.querySelector('[name="prov"]'), kotaEl = f.querySelector('[name="kota"]');
  provEl.innerHTML = KT.PROV.map((p) => `<option>${esc(p)}</option>`).join('');
  function isiKota(pilih) {
    const pi = KT.PROV.indexOf(provEl.value);
    const daftar = KT.KOTA.filter((k) => k[1] === pi).sort((a, b) => a[2].localeCompare(b[2], 'id'));
    kotaEl.innerHTML = daftar.map((k) => `<option value="${k[0]}">${esc(k[2])}</option>`).join('');
    kotaEl.value = daftar.some((k) => k[0] === pilih) ? pilih : daftar[0][0];
  }
  provEl.addEventListener('change', () => isiKota(null));
  function isiForm() {
    const k = KT.cari(cfg.kota);
    provEl.value = KT.PROV[k[1]]; isiKota(k[0]);
    for (const n of ['nama', 'alamat', 'teks', 'sholat', 'jumat', 'koreksiDetik', 'koreksiHijriah', 'tema']) f.elements[n].value = cfg[n];
    for (const key of HK.SHOLAT) f.elements['iq_' + key].value = cfg.iq[key];
    f.elements.bip.checked = !!cfg.bip; f.elements.kredit.checked = !!cfg.kredit;
  }
  const angka = (v, min, max, bawaan) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : bawaan; };
  function bacaForm() {
    cfg.nama = f.elements.nama.value.trim().slice(0, 60);
    cfg.alamat = f.elements.alamat.value.trim().slice(0, 80);
    cfg.teks = f.elements.teks.value.trim().slice(0, 600);
    cfg.kota = kotaEl.value;
    for (const key of HK.SHOLAT) cfg.iq[key] = angka(f.elements['iq_' + key].value, 0, 60, BAWAAN.iq[key]);
    cfg.sholat = angka(f.elements.sholat.value, 0, 60, BAWAAN.sholat);
    cfg.jumat = angka(f.elements.jumat.value, 0, 120, BAWAAN.jumat);
    cfg.koreksiDetik = angka(f.elements.koreksiDetik.value, -3600, 3600, 0);
    cfg.koreksiHijriah = angka(f.elements.koreksiHijriah.value, -2, 2, 0);
    cfg.tema = f.elements.tema.value === 'terang' ? 'terang' : 'gelap';
    cfg.bip = f.elements.bip.checked; cfg.kredit = f.elements.kredit.checked;
  }
  function terapkan() {
    document.body.classList.toggle('terang', cfg.tema === 'terang');
    pasangTeks(); cache = {}; kunciTile = ''; tick();
  }
  function bukaAtur() {
    isiForm();
    if (el.atur.showModal) { if (!el.atur.open) el.atur.showModal(); } else el.atur.setAttribute('open', '');
    setTimeout(() => f.elements.nama.focus(), 50);
  }
  function tutupAtur() { if (el.atur.close) { if (el.atur.open) el.atur.close(); } else el.atur.removeAttribute('open'); }
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    bacaForm(); simpan(); terapkan(); tutupAtur();
    if (cfg.bip) siapkanAudio();
    jagaLayar();
  });
  document.querySelectorAll('[data-layar-penuh]').forEach((b) => b.addEventListener('click', () => { layarPenuh(); }));
  el.gear.addEventListener('click', bukaAtur);
  el.jam.addEventListener('dblclick', layarPenuh);

  // Tombol pengaturan & kursor tersembunyi saat layar diam.
  let timerDiam = 0;
  const bangun = () => { document.body.classList.remove('diam'); clearTimeout(timerDiam); timerDiam = setTimeout(() => document.body.classList.add('diam'), 4000); };
  ['mousemove', 'touchstart', 'keydown'].forEach((ev) => document.addEventListener(ev, bangun, { passive: true }));
  document.addEventListener('keydown', (e) => {
    const terbuka = el.atur.open || el.atur.hasAttribute('open');
    if (terbuka) return;
    if (e.key === 'Enter' || e.key === 's' || e.key === 'S' || e.key === 'ContextMenu') { e.preventDefault(); bukaAtur(); }
    if (e.key === 'f' || e.key === 'F') layarPenuh();
  });

  // ---------- jalan ----------
  terapkan();
  bangun();
  if (!tersimpan) bukaAtur(); else jagaLayar();
  setTimeout(() => { tick(); setInterval(tick, 1000); }, 1000 - (Date.now() % 1000));
})();
