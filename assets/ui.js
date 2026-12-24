/* Hitungku — perilaku halaman: membaca formulir, memanggil HK (calc.js), menampilkan hasil. */
(function () {
  'use strict';
  const HK = window.HK;
  const CFG = window.HITUNGKU_CONFIG || {};
  const calcId = document.body.dataset.calc;
  const form = document.querySelector('[data-form]');
  const out = document.querySelector('[data-result]');
  if (!HK || !calcId || !form || !out) return;

  // ---------- format ----------
  const nf = new Intl.NumberFormat('id-ID');
  const fmt = (v) => (v < 0 ? '−' : '') + 'Rp' + nf.format(Math.abs(Math.round(v)));
  const bp = (x) => (x / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%';
  const pc = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%';
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tgl = (iso) => {
    const t = HK.parseTanggal(iso);
    if (!t) return iso;
    return new Date(Date.UTC(t.y, t.m - 1, t.d)).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tglPendek = (iso) => {
    const t = HK.parseTanggal(iso);
    return t ? new Date(Date.UTC(t.y, t.m - 1, t.d)).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : iso;
  };
  const tglLokal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  // ---------- input rupiah ----------
  function formatMoneyInput(el) {
    const raw = el.value;
    const caret = el.selectionStart == null ? raw.length : el.selectionStart;
    const digitsBefore = raw.slice(0, caret).replace(/\D/g, '').length;
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const formatted = digits ? nf.format(Number(digits)) : '';
    if (formatted === raw) return;
    el.value = formatted;
    if (document.activeElement === el) {
      let pos = 0, seen = 0;
      while (pos < formatted.length && seen < digitsBefore) { if (/\d/.test(formatted[pos])) seen++; pos++; }
      try { el.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ }
    }
  }
  form.querySelectorAll('[data-type="money"]').forEach((el) => {
    el.addEventListener('input', () => formatMoneyInput(el));
    el.addEventListener('focus', () => { if (el.value === '0') el.select(); });
  });

  // ---------- baca formulir ----------
  function read() {
    const v = {};
    form.querySelectorAll('[name]').forEach((el) => {
      const t = el.dataset.type || el.type;
      if (el.type === 'radio') { if (el.checked) v[el.name] = el.value; return; }
      if (el.type === 'checkbox') { v[el.name] = el.checked; return; }
      if (t === 'money') { v[el.name] = Number(String(el.value).replace(/\D/g, '')) || 0; return; }
      if (t === 'number') { const x = parseFloat(String(el.value).replace(/\./g, '').replace(',', '.')); v[el.name] = Number.isFinite(x) ? x : 0; return; }
      v[el.name] = el.value;
    });
    return v;
  }
  function snapshot() {
    const s = {};
    form.querySelectorAll('[name]').forEach((el) => {
      if (el.type === 'radio') { if (el.checked) s[el.name] = el.value; }
      else if (el.type === 'checkbox') s[el.name] = el.checked;
      else s[el.name] = el.value;
    });
    return s;
  }
  function apply(s) {
    form.querySelectorAll('[name]').forEach((el) => {
      if (!(el.name in s)) return;
      if (el.type === 'radio') el.checked = el.value === s[el.name];
      else if (el.type === 'checkbox') el.checked = !!s[el.name];
      else el.value = s[el.name];
    });
  }
  const DEFAULTS = snapshot();
  // Halaman UMK dan imsakiyah per daerah menyimpan isiannya sendiri-sendiri.
  const KEY = 'hitungku:' + calcId + (calcId === 'umk' || calcId === 'imsakiyah' || calcId === 'sholat' || calcId === 'pkb' ? ':' + (location.pathname.split('/').pop() || 'index') : '');
  try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) apply(saved); } catch (e) { /* penyimpanan tidak tersedia */ }

  // UMK: pilihan kabupaten/kota mengikuti provinsi.
  const provEl = form.querySelector('[name="prov"]');
  const kabEl = form.querySelector('[name="kab"]');
  function isiKab(pilih) {
    const P = HK.umkDaftar && HK.umkDaftar(provEl.value);
    if (!P) return;
    const nama = P.data.map((r) => r.nama).sort((a, b) => a.localeCompare(b, 'id'));
    kabEl.innerHTML = nama.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    kabEl.value = nama.includes(pilih) ? pilih : P.data[0].nama;
  }
  if (calcId === 'umk' && provEl && kabEl) {
    let kabTersimpan = null;
    try { kabTersimpan = (JSON.parse(localStorage.getItem(KEY) || 'null') || {}).kab || null; } catch (e) { /* abaikan */ }
    isiKab(kabTersimpan || kabEl.value);
    provEl.addEventListener('change', () => isiKab(null));
  }

  // Imsakiyah: pilihan kabupaten/kota mengikuti provinsi (data di kota.js).
  const KT = window.HK_KOTA;
  const kotaEl = form.querySelector('[name="kota"]');
  function isiKota(pilih) {
    const pi = KT.PROV.indexOf(provEl.value);
    const daftar = KT.KOTA.filter((k) => k[1] === pi).sort((a, b) => a[2].localeCompare(b[2], 'id'));
    if (!daftar.length) return;
    kotaEl.innerHTML = daftar.map((k) => `<option value="${k[0]}">${esc(k[2])}</option>`).join('');
    kotaEl.value = daftar.some((k) => k[0] === pilih) ? pilih : daftar[0][0];
  }
  if ((calcId === 'imsakiyah' || calcId === 'sholat') && KT && provEl && kotaEl) {
    let kotaTersimpan = null;
    try { kotaTersimpan = (JSON.parse(localStorage.getItem(KEY) || 'null') || {}).kota || null; } catch (e) { /* abaikan */ }
    const awal = KT.cari(kotaTersimpan || kotaEl.value);
    if (awal) provEl.value = KT.PROV[awal[1]];
    isiKota(awal ? awal[0] : null);
    provEl.addEventListener('change', () => isiKota(null));
  }

  // ---------- tampil/sembunyi bersyarat ----------
  function visible(cond, v) {
    return cond.split('&').every((part) => {
      const neg = part.startsWith('!');
      const p = neg ? part.slice(1) : part;
      let ok;
      if (p.includes('=')) { const [k, vals] = p.split('='); ok = vals.split('|').includes(String(v[k])); }
      else ok = !!v[p];
      return neg ? !ok : ok;
    });
  }
  function toggle(v) {
    form.querySelectorAll('[data-show]').forEach((el) => { el.hidden = !visible(el.dataset.show, v); });
  }

  // ---------- render ----------
  const L = (label, value, kind, note) => ({ label, value, kind, note });
  function render(view) {
    let h = '';
    h += `<div class="rhead"><div class="k">${view.head.k}</div><div class="v${view.head.txt ? ' txt' : ''}" data-headline>${view.head.v}</div>${view.head.s ? `<div class="s">${view.head.s}</div>` : ''}</div>`;
    h += '<div class="rbody">';
    for (const a of view.alerts || []) h += `<div class="alert${a.info ? ' info' : ''}">${a.html}</div>`;
    for (const g of view.groups || []) {
      h += `<div class="grp">${g.title ? `<h3>${g.title}</h3>` : ''}`;
      for (const r of g.rows) {
        if (!r) continue;
        h += `<div class="ln ${r.kind || ''}"><span class="l">${r.label}${r.note ? `<small>${r.note}</small>` : ''}</span><span class="a">${r.value}</span></div>`;
      }
      h += '</div>';
    }
    if (view.table) {
      const tc = (i) => ((view.table.t || []).includes(i) ? ' class="t"' : '');
      h += `<div class="grp"><h3>${view.table.title}</h3><div class="scroll"><table class="tbl"><thead><tr>${view.table.cols.map((c, i) => `<th${tc(i)}>${c}</th>`).join('')}</tr></thead><tbody>`;
      for (const r of view.table.rows) h += `<tr${r.hl ? ' class="hl"' : ''}>${r.cells.map((c, i) => `<td${tc(i)}>${c}</td>`).join('')}</tr>`;
      h += '</tbody></table></div></div>';
    }
    if (view.notes && view.notes.length) h += `<ul class="notes">${view.notes.map((n) => `<li>${n}</li>`).join('')}</ul>`;
    h += '</div>';
    h += '<div class="ractions"><button type="button" class="btn primary" data-copy>Salin rincian</button><button type="button" class="btn" data-print>Cetak / PDF</button></div>';
    if (touched && /^https:\/\/\S+$/.test(CFG.donateUrl || '')) {
      h += `<p class="support">Hitungku gratis untuk semua. Kalau kalkulator ini membantu, <a href="${esc(CFG.donateUrl)}" target="_blank" rel="noopener">dukung lewat Saweria</a>.</p>`;
    }
    out.innerHTML = h;
    lastCopy = view.copy || '';
  }

  function copyText(lines) {
    return lines.filter(Boolean).join('\n') + '\n\nDihitung dengan Hitungku — ' + location.href.split('#')[0];
  }

  const VIEWS = {
    pph21(v) {
      const tambahan = [];
      if (v.thr > 0) tambahan.push({ bulan: Number(v.bulanThr), jumlah: v.thr });
      if (v.bonus > 0) tambahan.push({ bulan: Number(v.bulanBonus), jumlah: v.bonus });
      const r = HK.pph21Setahun({ status: v.status, gaji: v.gaji, tunjanganTetap: v.tunjangan, tidakTetap: v.tidakTetap, ikutBpjsKes: v.bpjsKes, ikutBpjsTk: v.bpjsTk, ikutJp: v.jp, jkk: v.jkk, tambahan, zakatBulanan: v.zakat });
      const reg = r.bulan.slice(0, 11).find((b) => !b.tambahan) || r.bulan[0];
      const dec = r.desember;
      return {
        head: { k: 'PPh 21 dipotong per bulan (Januari–November)', v: fmt(reg.pajak), s: `Kategori TER <b>${r.kategori}</b> · tarif <b>${bp(reg.bp)}</b> × bruto ${fmt(reg.bruto)}` },
        alerts: [
          dec < 0 ? { html: `<b>Lebih potong ${fmt(-dec)}.</b> Pajak setahun lebih kecil dari yang dipotong Januari–November, jadi selisihnya dikembalikan pemberi kerja di bulan Desember.` } : null,
        ].filter(Boolean),
        groups: [
          { title: 'Penghasilan bruto sebulan', rows: [
            L('Gaji pokok', fmt(v.gaji)),
            L('Tunjangan tetap', fmt(v.tunjangan)),
            v.tidakTetap ? L('Tunjangan tidak tetap', fmt(v.tidakTetap)) : null,
            r.premi.jkk ? L('Premi JKK', fmt(r.premi.jkk), '', 'dibayar perusahaan, dihitung sebagai penghasilan') : null,
            r.premi.jkm ? L('Premi JKM', fmt(r.premi.jkm), '', 'dibayar perusahaan') : null,
            r.premi.kes ? L('BPJS Kesehatan 4% bagian perusahaan', fmt(r.premi.kes), '', 'dibayar perusahaan') : null,
            L('Bruto bulan biasa', fmt(reg.bruto), 'total'),
          ] },
          { title: 'Hitungan setahun (masa Desember)', rows: [
            L('Bruto setahun', fmt(r.brutoSetahun), '', tambahan.length ? 'termasuk THR/bonus' : ''),
            L('Biaya jabatan (5%, maks. Rp6 juta)', fmt(-r.biayaJabatan), 'minus'),
            r.iuranPensiun ? L('Iuran JHT + JP yang Anda bayar', fmt(-r.iuranPensiun), 'minus') : null,
            r.zakatSetahun ? L('Zakat lewat pemberi kerja', fmt(-r.zakatSetahun), 'minus') : null,
            L('Penghasilan neto', fmt(r.neto), 'total'),
            L(`PTKP ${v.status}`, fmt(-r.ptkp), 'minus'),
            L('PKP (dibulatkan ke ribuan)', fmt(r.pkp), 'total'),
            L('PPh 21 terutang setahun (Pasal 17)', fmt(r.terutang)),
            L('Sudah dipotong Januari–November', fmt(-r.dipotongJanNov), 'minus'),
            L(dec < 0 ? 'Lebih potong, dikembalikan' : 'PPh 21 bulan Desember', fmt(dec), 'total big'),
          ] },
        ],
        table: { title: 'Rincian 12 bulan', cols: ['Bulan', 'Bruto', 'Tarif', 'PPh 21'], rows: r.bulan.map((b) => ({ hl: b.tambahan > 0 || b.bulan === 12, cells: [BULAN[b.bulan - 1], fmt(b.bruto), b.bulan === 12 ? 'Pasal 17' : bp(b.bp), fmt(b.pajak)] })) },
        notes: [
          'Simulasi untuk pegawai tetap yang bekerja setahun penuh dengan gaji sama setiap bulan.',
          'Januari–November memakai tarif efektif (TER) PP 58/2023. Desember dihitung ulang dengan tarif Pasal 17, jadi total setahun tetap sama dengan aturan lama.',
          'Pekerja sektor alas kaki, tekstil & pakaian jadi, furnitur, kulit, dan pariwisata dengan gaji ≤ Rp10 juta: PPh 21 sepanjang 2026 ditanggung pemerintah (PMK 105/2025).',
        ],
        copy: copyText([
          `PPh 21 — status ${v.status} (kategori TER ${r.kategori})`,
          `Bruto bulan biasa: ${fmt(reg.bruto)}`,
          `PPh 21 Jan–Nov: ${fmt(reg.pajak)}/bulan (tarif ${bp(reg.bp)})`,
          `PPh 21 setahun: ${fmt(r.terutang)}`,
          `PPh 21 Desember: ${fmt(dec)}`,
        ]),
      };
    },

    gajiBersih(v) {
      const g = HK.gajiBersih({ status: v.status, gaji: v.gaji, tunjanganTetap: v.tunjangan, tidakTetap: v.tidakTetap, ikutBpjsKes: v.bpjsKes, ikutBpjsTk: v.bpjsTk, ikutJp: v.jp, jkk: v.jkk, hitungPph: v.pph });
      return {
        head: { k: 'Gaji bersih (take home pay) per bulan', v: fmt(g.bersih), s: v.pph ? `PPh 21 bulan ini <b>${fmt(g.pph.pajak)}</b> (TER ${g.pph.kategori} ${bp(g.pph.bp)}) · rata-rata setahun ${fmt(g.pajakRataRata)}/bulan` : 'Tanpa potongan PPh 21' },
        groups: [
          { title: 'Diterima', rows: [
            L('Gaji pokok', fmt(v.gaji)),
            L('Tunjangan tetap', fmt(v.tunjangan)),
            v.tidakTetap ? L('Tunjangan tidak tetap', fmt(v.tidakTetap)) : null,
            L('Total penghasilan', fmt(g.diterimaKotor), 'total'),
          ] },
          { title: 'Potongan dari gaji Anda', rows: [
            g.iuran.kes ? L('BPJS Kesehatan 1%', fmt(-g.iuran.kes), 'minus', g.upahBpjs > HK.RULES.bpjs.kesBatas ? 'dihitung dari batas upah Rp12 juta' : '') : null,
            g.iuran.jht ? L('JHT 2%', fmt(-g.iuran.jht), 'minus') : null,
            g.iuran.jp ? L('Jaminan Pensiun 1%', fmt(-g.iuran.jp), 'minus', g.upahBpjs > HK.RULES.bpjs.jpBatas ? 'dihitung dari batas upah ' + fmt(HK.RULES.bpjs.jpBatas) : '') : null,
            v.pph ? L(`PPh 21 (TER ${g.pph.kategori} ${bp(g.pph.bp)})`, fmt(-g.pph.pajak), 'minus', `dari bruto ${fmt(g.brutoPajak)}`) : null,
            L('Total potongan', fmt(-g.potongan), 'total'),
            L('Gaji bersih', fmt(g.bersih), 'total big plus'),
          ] },
          { title: 'Dibayar perusahaan (tidak memotong gaji)', rows: [
            g.premi.kes ? L('BPJS Kesehatan 4%', fmt(g.premi.kes)) : null,
            g.iuranPemberi.jht ? L('JHT 3,7%', fmt(g.iuranPemberi.jht)) : null,
            g.iuranPemberi.jp ? L('Jaminan Pensiun 2%', fmt(g.iuranPemberi.jp)) : null,
            g.premi.jkk ? L('JKK', fmt(g.premi.jkk)) : null,
            g.premi.jkm ? L('JKM 0,3%', fmt(g.premi.jkm)) : null,
            L('Total biaya perusahaan untuk Anda', fmt(g.biayaPemberiKerja), 'total'),
          ] },
        ],
        notes: [
          'PPh 21 Januari–November memakai TER sehingga bisa sedikit berbeda dari pajak sebenarnya; selisihnya disesuaikan di bulan Desember.',
          'Batas upah BPJS Kesehatan Rp12 juta dan Jaminan Pensiun ' + fmt(HK.RULES.bpjs.jpBatas) + ' per bulan.',
          'Potongan lain (koperasi, pinjaman, iuran serikat) belum termasuk.',
        ],
        copy: copyText([
          `Gaji bersih — status ${v.status}`,
          `Penghasilan: ${fmt(g.diterimaKotor)}`,
          `Potongan BPJS: ${fmt(g.iuran.total)}`,
          v.pph ? `PPh 21 (TER): ${fmt(g.pph.pajak)}` : '',
          `Gaji bersih: ${fmt(g.bersih)}`,
        ]),
      };
    },

    thr(v) {
      const hr = HK.RULES.hariRaya2027.find((h) => h.id === v.hariRaya) || HK.RULES.hariRaya2027[0];
      const masa = v.masaMode === 'tanggal' ? HK.bulanPenuh(v.mulai, hr.tanggal) : Math.floor(v.masaBulan);
      const t = HK.thr({ jenis: v.jenis, masaKerjaBulan: masa, upah: v.upah, status: v.pajak ? v.status : null, gajiBulanItu: v.gajiBulanItu || v.upah });
      const batas = HK.geserHari(hr.tanggal, -7);
      return {
        head: { k: `THR ${hr.nama} 2027`, v: fmt(t.besaran), s: t.keterangan },
        alerts: [
          { info: true, html: `<b>Paling lambat dibayar ${tgl(batas)}</b> (H-7 ${hr.nama}, ${tgl(hr.tanggal)}). THR wajib dibayar penuh, tidak boleh dicicil.` },
          v.masaMode === 'tanggal' && !HK.parseTanggal(v.mulai) ? { html: '<b>Isi tanggal mulai bekerja</b> untuk menghitung masa kerja.' } : null,
        ].filter(Boolean),
        groups: [
          { title: 'Hak THR', rows: [
            L(v.jenis === 'bulanan' ? 'Upah sebulan' : 'Rata-rata upah sebulan', fmt(v.upah), '', 'gaji pokok + tunjangan tetap'),
            L('Masa kerja sampai hari raya', `${masa} bulan`),
            L('THR', fmt(t.besaran), 'total big'),
          ] },
          t.pajak ? { title: 'Perkiraan pajak (TER, bulan THR dibayar)', rows: [
            L('PPh 21 tanpa THR', fmt(t.pajak.pphTanpa), '', `tarif ${bp(t.pajak.bpTanpa)} × ${fmt(t.pajak.brutoTanpa)}`),
            L('PPh 21 dengan THR', fmt(t.pajak.pphDengan), '', `tarif ${bp(t.pajak.bpDengan)} × ${fmt(t.pajak.brutoDengan)}`),
            L('Tambahan PPh 21 karena THR', fmt(-t.pajak.tambahan), 'minus'),
            L('THR bersih (perkiraan)', fmt(t.bersih), 'total big plus'),
          ] } : null,
        ].filter(Boolean),
        notes: [
          'Dasar: Permenaker 6/2016 dan SE Menaker M/3/HK.04.00/III/2026. Jika perjanjian kerja atau kebiasaan perusahaan memberi THR lebih besar, yang berlaku adalah yang lebih besar.',
          'Bulan THR dibayar, tarif TER berlaku untuk seluruh penghasilan bulan itu sehingga potongannya terasa besar. Pajak setahun tetap dihitung ulang di bulan Desember.',
          'Untuk PNS/PPPK gunakan <a href="kalkulator-thr-asn.html">Kalkulator THR ASN</a>; pajaknya ditanggung pemerintah.',
        ],
        copy: copyText([
          `THR ${hr.nama} 2027`,
          `Masa kerja: ${masa} bulan · upah ${fmt(v.upah)}`,
          `THR: ${fmt(t.besaran)}`,
          t.pajak ? `Tambahan PPh 21: ${fmt(t.pajak.tambahan)} · THR bersih ± ${fmt(t.bersih)}` : '',
          `Paling lambat dibayar: ${tgl(batas)}`,
        ]),
      };
    },

    lembur(v) {
      const r = HK.lembur({ upahTetap: v.upah, tunjTidakTetap: v.tidakTetap, hari: v.hari, sistem: v.sistem, terpendek: v.terpendek, jam: v.jam, berapaKali: v.kali });
      return {
        head: { k: r.kali > 1 ? `Upah lembur ${r.kali} kali` : 'Upah lembur', v: fmt(r.total), s: `${r.jam} jam di ${v.hari === 'libur' ? 'hari libur/istirahat' : 'hari kerja'} · upah sejam ${fmt(r.sejam)}` },
        alerts: [
          r.melebihiBatas ? { html: '<b>Melebihi batas.</b> Lembur paling lama 4 jam sehari dan 18 jam seminggu (PP 35/2021 Pasal 26).' } : null,
          r.pola.some((p) => p.lebih) ? { html: '<b>Jam lembur di hari libur melebihi pola yang diatur.</b> Jam tambahan dihitung 4× sebagai perkiraan.' } : null,
        ].filter(Boolean),
        groups: [
          { title: 'Dasar upah', rows: [
            L('Upah sebulan untuk lembur', fmt(r.dasar), '', r.catatanDasar),
            L('Upah sejam (1/173)', fmt(r.sejam)),
          ] },
          { title: 'Rincian per hari', rows: r.pola.map((p) => L(p.jam === 1 ? `Jam ke-${p.dari}` : `Jam ke-${p.dari}–${p.sampai}`, fmt(p.upah), '', `${p.jam} jam × ${String(p.kali).replace('.', ',')} × upah sejam`)).concat([
            L('Upah lembur per hari', fmt(r.perHari), 'total'),
            r.kali > 1 ? L(`× ${r.kali} kali`, fmt(r.total), 'total big plus') : null,
          ]) },
        ],
        notes: [
          'Dasar: PP 35/2021 Pasal 31–32. Upah sejam = 1/173 × upah sebulan.',
          'Pekerja dengan jabatan tertentu (pimpinan/pengambil keputusan) yang waktu kerjanya tidak bisa dibatasi bisa tidak berhak upah lembur, sesuai perjanjian kerja.',
        ],
        copy: copyText([`Upah lembur ${r.jam} jam (${v.hari === 'libur' ? 'hari libur' : 'hari kerja'})`, `Upah sejam: ${fmt(r.sejam)}`, `Per hari: ${fmt(r.perHari)}`, r.kali > 1 ? `Total ${r.kali} kali: ${fmt(r.total)}` : '']),
      };
    },

    gajiPns(v) {
      const g = HK.gajiPns({ golongan: v.golongan, gapok: v.gapok, pasangan: v.pasangan, anak: v.anak, jenisJabatan: v.jabatan, tunjJabatan: v.tunjJabatan, tunjKinerja: v.tukin, tunjLain: v.lain, iwp: v.iwp, tapera: v.tapera, potonganLain: v.potLain });
      const [mn, mx] = g.range || [0, 0];
      return {
        head: { k: `Gaji bersih PNS ${g.golongan} per bulan`, v: fmt(g.bersih), s: `Penghasilan kotor <b>${fmt(g.kotor)}</b> · potongan ${fmt(g.potongan)}` },
        alerts: [
          g.range && (g.gapok < mn || g.gapok > mx) ? { html: `<b>Periksa gaji pokok.</b> Menurut PP 5/2024, gaji pokok ${g.golongan} berkisar ${fmt(mn)}–${fmt(mx)} tergantung masa kerja golongan.` } : null,
        ].filter(Boolean),
        groups: [
          { title: 'Penghasilan', rows: [
            L('Gaji pokok', fmt(g.gapok), '', g.range ? `rentang ${g.golongan}: ${fmt(mn)}–${fmt(mx)}` : ''),
            g.pasangan ? L('Tunjangan suami/istri (10%)', fmt(g.pasangan)) : null,
            g.tAnak ? L(`Tunjangan anak (2% × ${g.jumlahAnak})`, fmt(g.tAnak)) : null,
            L(`Tunjangan pangan (${g.jiwa} jiwa × 10 kg beras)`, fmt(g.pangan)),
            g.jabatan ? L(v.jabatan === 'umum' ? 'Tunjangan umum' : 'Tunjangan jabatan/fungsional', fmt(g.jabatan)) : null,
            g.kinerja ? L('Tunjangan kinerja / TPP', fmt(g.kinerja)) : null,
            g.lain ? L('Tunjangan lain', fmt(g.lain)) : null,
            L('Penghasilan kotor', fmt(g.kotor), 'total'),
          ] },
          { title: 'Potongan', rows: [
            g.iwp ? L('Iuran wajib pegawai 8% (pensiun + THT Taspen)', fmt(-g.iwp), 'minus', 'dari gaji pokok + tunjangan keluarga') : null,
            L('BPJS Kesehatan 1%', fmt(-g.bpjs), 'minus', `dari ${fmt(g.dasarBpjs)}${g.dasarBpjs >= HK.RULES.pns.bpjsBatas ? ' (batas)' : ''}`),
            g.tapera ? L('Tapera 2,5%', fmt(-g.tapera), 'minus') : null,
            g.potonganLain ? L('Potongan lain', fmt(-g.potonganLain), 'minus') : null,
            L('Total potongan', fmt(-g.potongan), 'total'),
            L('Gaji bersih', fmt(g.bersih), 'total big plus'),
          ] },
        ],
        notes: [
          'PPh 21 atas gaji dan tunjangan PNS dari APBN/APBD ditanggung pemerintah (muncul sebagai tunjangan PPh lalu dipotong dengan jumlah sama), jadi tidak mengurangi gaji bersih.',
          'TPP pemerintah daerah bisa dipotong PPh 21 tersendiri sesuai kebijakan daerah; cocokkan dengan slip gaji Anda.',
          'Gaji pokok mengacu pada PP 5/2024 dan belum berubah sampai Desember 2026.',
        ],
        copy: copyText([`Gaji PNS ${g.golongan}`, `Gaji pokok: ${fmt(g.gapok)}`, `Penghasilan kotor: ${fmt(g.kotor)}`, `Potongan: ${fmt(g.potongan)}`, `Gaji bersih: ${fmt(g.bersih)}`]),
      };
    },

    thrAsn(v) {
      const t = HK.thrAsn({ gapok: v.gapok, pasangan: v.pasangan, anak: v.anak, tunjJabatan: v.tunjJabatan, tunjKinerja: v.tukin, persenKinerja: v.persen, pangan: v.pangan });
      return {
        head: { k: 'THR ASN (sama dengan gaji ke-13)', v: fmt(t.total), s: 'PPh 21 ditanggung pemerintah, diterima utuh' },
        groups: [
          { title: 'Komponen THR', rows: [
            L('Gaji pokok', fmt(t.gapok)),
            t.pasangan ? L('Tunjangan suami/istri (10%)', fmt(t.pasangan)) : null,
            t.anak ? L(`Tunjangan anak (2% × ${t.jumlahAnak})`, fmt(t.anak)) : null,
            t.pangan ? L(`Tunjangan pangan (${t.jiwa} jiwa)`, fmt(t.pangan)) : null,
            t.jabatan ? L('Tunjangan jabatan/umum', fmt(t.jabatan)) : null,
            t.kinerja ? L(`Tunjangan kinerja / TPP (${pc(t.persen)})`, fmt(t.kinerja)) : null,
            L('Total THR', fmt(t.total), 'total big plus'),
          ] },
        ],
        notes: [
          'Komponen mengikuti aturan THR ASN 2026: gaji pokok, tunjangan keluarga, tunjangan pangan, tunjangan jabatan/umum, dan tunjangan kinerja dibayar penuh. Aturan 2027 menunggu PP baru.',
          'TPP pemerintah daerah dibayarkan sesuai kemampuan keuangan daerah; ubah persentasenya bila daerah Anda tidak membayar penuh.',
          'Pensiunan menerima THR sebesar pensiun pokok + tunjangan keluarga + tunjangan pangan.',
        ],
        copy: copyText(['THR ASN (perkiraan)', `Gaji pokok: ${fmt(t.gapok)}`, t.kinerja ? `Tunjangan kinerja/TPP: ${fmt(t.kinerja)}` : '', `Total THR: ${fmt(t.total)}`]),
      };
    },

    pensiun(v) {
      const p = HK.pensiunPns({ gapokTerakhir: v.gapok, masaTahun: v.tahun, masaBulan: v.bulan, pasangan: v.pasangan, anak: v.anak });
      const persenMentah = p.bpMentah / 100;
      return {
        head: { k: 'Perkiraan pensiun pokok + tunjangan keluarga', v: fmt(p.total), s: `Pensiun pokok <b>${fmt(p.pokok)}</b> (${bp(p.bp)} dari gaji pokok terakhir)` },
        alerts: [
          p.tahun < 10 ? { html: '<b>Masa kerja kurang dari 10 tahun.</b> Hak pensiun normal umumnya mensyaratkan masa kerja minimal 10 tahun saat mencapai batas usia pensiun.' } : null,
          p.naikKeTerendah ? { info: true, html: `Hasil rumus di bawah batas terendah, jadi dinaikkan ke pensiun pokok terendah <b>${fmt(HK.RULES.pns.pensiunTerendah)}</b> (PP 8/2024).` } : null,
        ].filter(Boolean),
        groups: [
          { title: 'Pensiun pokok', rows: [
            L('Dasar pensiun (gaji pokok terakhir)', fmt(p.dasar)),
            L('Masa kerja', `${p.tahun} th ${p.bulan} bln`),
            L('2,5% × masa kerja', pc(persenMentah), '', p.bp !== p.bpMentah ? `dibatasi menjadi ${bp(p.bp)} (min. 40%, maks. 75%)` : 'antara 40% dan 75%'),
            L('Pensiun pokok', fmt(p.pokok), 'total'),
          ] },
          { title: 'Tunjangan keluarga', rows: [
            p.pasangan ? L('Suami/istri (10%)', fmt(p.pasangan)) : null,
            p.tAnak ? L(`Anak (2% × ${p.jumlahAnak})`, fmt(p.tAnak)) : null,
            L('Pensiun pokok + tunjangan keluarga', fmt(p.total), 'total big plus'),
          ] },
        ],
        notes: [
          'Rumus: 2,5% × masa kerja × gaji pokok terakhir, paling sedikit 40% dan paling banyak 75% (UU 11/1969); pensiun pokok terendah Rp1.748.100 (PP 8/2024).',
          'Ini perkiraan. Jumlah resmi tercantum di SK pensiun dan dibayarkan PT Taspen; pembulatan masa kerja dan tunjangan lain bisa membuatnya berbeda.',
        ],
        copy: copyText(['Perkiraan pensiun PNS', `Gaji pokok terakhir: ${fmt(p.dasar)} · masa kerja ${p.tahun} th ${p.bulan} bln`, `Pensiun pokok: ${fmt(p.pokok)} (${bp(p.bp)})`, `Dengan tunjangan keluarga: ${fmt(p.total)}`]),
      };
    },

    pesangon(v) {
      if (v.hubungan === 'pkwt') {
        const k = HK.kompensasiPkwt({ masaBulan: v.masaPkwt, upah: v.upah });
        return {
          head: { k: 'Uang kompensasi akhir kontrak (PKWT)', v: fmt(k.besaran), s: `${k.masa} bulan ÷ 12 × upah ${fmt(k.upah)}` },
          alerts: k.masa < 1 ? [{ html: '<b>Belum berhak.</b> Uang kompensasi diberikan bila masa kerja minimal 1 bulan terus-menerus.' }] : [],
          groups: [{ title: 'Uang kompensasi', rows: [L('Upah sebulan', fmt(k.upah), '', 'gaji pokok + tunjangan tetap'), L('Masa kerja kontrak', `${k.masa} bulan`), L('Uang kompensasi', fmt(k.besaran), 'total big plus')] }],
          notes: ['Dasar: PP 35/2021 Pasal 15–16. Kompensasi dibayar saat PKWT berakhir, termasuk bila kontrak diperpanjang (dihitung per periode).', 'Tidak berlaku untuk tenaga kerja asing dan bila PKWT diakhiri lebih cepat oleh pekerja.'],
          copy: copyText(['Uang kompensasi PKWT', `Masa kerja: ${k.masa} bulan · upah ${fmt(k.upah)}`, `Kompensasi: ${fmt(k.besaran)}`]),
        };
      }
      const p = HK.pesangon({ alasan: v.alasan, upah: v.upah, masaTahun: v.tahun, masaBulan: v.bulan, sisaCuti: v.cuti, hariKerja: v.hariKerja, ongkosPulang: v.ongkos, uangPisah: v.pisah });
      const kali = (x) => String(x).replace('.', ',') + '×';
      return {
        head: { k: 'Total pesangon diterima (setelah pajak)', v: fmt(p.bersih), s: `Bruto <b>${fmt(p.bruto)}</b> · PPh final ${fmt(p.pajak)}` },
        alerts: [
          { html: '<b>Aturan sudah berubah.</b> UU 27/2026 berlaku sejak 28 Oktober 2026 dan menaikkan pengali pesangon paling rendah menjadi 1×. Hitungan ini masih memakai PP 35/2021, jadi untuk PHK sejak tanggal itu hasilnya bisa lebih rendah dari hak Anda.' },
        ],
        groups: [
          { title: p.alasan.label, rows: [
            L('Upah sebulan', fmt(p.upah), '', 'gaji pokok + tunjangan tetap'),
            L('Masa kerja', `${p.tahun} th ${p.bulan} bln`),
            L(`Uang pesangon (${p.blnPesangon} bln × ${kali(p.alasan.pesangon)})`, fmt(p.uangPesangon), '', p.alasan.pesangon ? 'PP 35/2021' : 'tidak berhak untuk alasan ini'),
            L(`Uang penghargaan masa kerja (${p.blnUpmk} bln × ${kali(p.alasan.upmk)})`, fmt(p.uangUpmk), '', p.blnUpmk ? '' : 'mulai masa kerja 3 tahun'),
            L('Uang penggantian hak', fmt(p.uph), '', `sisa cuti ${fmt(p.cuti)} (upah sehari = upah ÷ ${p.pembagi})${p.ongkos ? ' + ongkos pulang' : ''}`),
            p.alasan.pisah ? L('Uang pisah', fmt(p.pisah), '', 'besarnya diatur perjanjian kerja/PP/PKB') : null,
            L('Total bruto', fmt(p.bruto), 'total'),
          ] },
          { title: 'Pajak final pesangon (PP 68/2009)', rows: p.lapisanPajak.map((l) => L(`${bp(l.bp)} × ${fmt(l.dasar)}`, fmt(-l.pajak), l.pajak ? 'minus' : '', l.sampai ? `lapisan s.d. ${fmt(l.sampai)}` : 'lapisan di atas Rp500 juta')).concat([
            L('Total diterima', fmt(p.bersih), 'total big plus'),
          ]) },
        ],
        notes: [
          'Tabel bulan pesangon dan penghargaan masa kerja: PP 35/2021 Pasal 40 ayat (2) dan (3).',
          'Pajak final: 0% sampai Rp50 juta, 5% sampai Rp100 juta, 15% sampai Rp500 juta, 25% di atasnya.',
          'Jika perjanjian kerja, peraturan perusahaan, atau PKB mengatur lebih baik, yang berlaku adalah ketentuan yang lebih baik.',
        ],
        copy: copyText([`Pesangon — ${p.alasan.label}`, `Upah ${fmt(p.upah)} · masa kerja ${p.tahun} th ${p.bulan} bln`, `Pesangon: ${fmt(p.uangPesangon)}`, `Penghargaan masa kerja: ${fmt(p.uangUpmk)}`, `Penggantian hak: ${fmt(p.uph)}`, p.pisah ? `Uang pisah: ${fmt(p.pisah)}` : '', `Bruto: ${fmt(p.bruto)} · PPh final: ${fmt(p.pajak)}`, `Diterima: ${fmt(p.bersih)}`]),
      };
    },

    kpr(v) {
      const k = HK.kpr({ harga: v.harga, dpMode: v.dpMode, dp: v.dpMode === 'rp' ? v.dpRp : v.dpPersen, tenorTahun: v.tenor, bungaFixed: v.bunga, fixedTahun: v.jenis === 'anuitas' ? v.fixed : 0, bungaFloat: v.jenis === 'anuitas' ? v.floating : '', jenis: v.jenis, penghasilan: v.penghasilan });
      const th = (n) => (n % 12 === 0 ? `${n / 12} tahun` : `${n} bulan`);
      return {
        head: { k: k.cicilanFloat ? `Cicilan per bulan (masa bunga tetap ${th(k.fixedBulan)})` : 'Cicilan per bulan', v: fmt(k.cicilanAwal), s: k.cicilanFloat ? `Setelah itu ± <b>${fmt(k.cicilanFloat)}</b>/bulan dengan bunga ${pc(k.bungaFloat)}` : `${k.jenis === 'flat' ? 'Bunga flat' : 'Bunga efektif (anuitas)'} ${pc(k.bungaFixed)} per tahun · ${th(k.tenorBulan)}` },
        alerts: [
          k.rasio !== null && k.rasio > 0.35 ? { html: `<b>Cicilan ${pc(Math.round(k.rasio * 1000) / 10)} dari penghasilan.</b> Bank umumnya meminta cicilan tidak lebih dari 30–40% penghasilan bulanan.` } : null,
        ].filter(Boolean),
        groups: [
          { title: 'Pinjaman', rows: [
            L('Harga', fmt(k.harga)),
            L('Uang muka', fmt(-k.dp), 'minus', k.harga ? pc(Math.round((k.dp / k.harga) * 1000) / 10) + ' dari harga' : ''),
            L('Pokok pinjaman', fmt(k.pokok), 'total'),
          ] },
          { title: 'Cicilan', rows: [
            L(k.cicilanFloat ? `Cicilan masa bunga tetap (${pc(k.bungaFixed)})` : 'Cicilan per bulan', fmt(k.cicilanAwal)),
            k.cicilanFloat ? L(`Cicilan setelah floating (${pc(k.bungaFloat)})`, fmt(k.cicilanFloat), '', 'perkiraan; bunga floating mengikuti bank') : null,
            L('Total bunga', fmt(k.totalBunga), 'minus'),
            L('Total pembayaran', fmt(k.totalBayar), 'total'),
            k.rasio !== null ? L('Rasio cicilan terhadap penghasilan', pc(Math.round(k.rasio * 1000) / 10)) : null,
          ] },
        ],
        table: { title: 'Ringkasan per tahun', cols: ['Tahun', 'Cicilan/bln', 'Pokok', 'Bunga', 'Sisa pokok'], rows: k.tahunan.map((t) => ({ cells: [String(t.tahun), fmt(t.cicilan), fmt(t.pokok), fmt(t.bunga), fmt(t.sisa)] })) },
        notes: [
          k.jenis === 'flat' ? 'Bunga flat dihitung dari pokok awal sepanjang tenor; biasa dipakai untuk kredit motor/mobil.' : 'Bunga efektif (anuitas) dihitung dari sisa pokok; cicilan tetap sama selama bunganya sama.',
          'Belum termasuk provisi, administrasi, notaris, asuransi, dan pajak pembelian; hitung di <a href="kalkulator-biaya-beli-rumah.html">Kalkulator Biaya Beli Rumah</a>.',
        ],
        copy: copyText([`Simulasi kredit ${k.jenis}`, `Pokok pinjaman: ${fmt(k.pokok)} · tenor ${th(k.tenorBulan)}`, `Cicilan: ${fmt(k.cicilanAwal)}/bulan`, k.cicilanFloat ? `Setelah floating: ± ${fmt(k.cicilanFloat)}/bulan` : '', `Total bunga: ${fmt(k.totalBunga)}`]),
      };
    },

    hariKerja(v) {
      const o = { sistem: v.sistem, cutiBersama: v.cuti };
      const luar = { html: '<b>Sebagian tanggal di luar data libur</b> (Desember 2026 – Desember 2027). Di luar rentang itu hanya akhir pekan yang dihitung.' };
      const cutiNote = v.cuti ? 'Cuti bersama dihitung libur (berlaku untuk ASN; di swasta mengikuti kebijakan perusahaan).' : 'Cuti bersama dihitung hari kerja biasa.';
      const sisNote = Number(v.sistem) === 6 ? 'Sistem 6 hari kerja: hanya Minggu yang libur.' : 'Sistem 5 hari kerja: Sabtu dan Minggu libur.';
      const daftar = (arr) => arr.map((l) => L(tgl(l.t), l.jenis === 'cuti' ? 'cuti bersama' : 'libur nasional', '', esc(l.nama)));
      if (v.mode === 'tenggat') {
        const r = HK.tambahHariKerja({ ...o, mulai: v.mulai, hari: v.n, termasukMulai: v.termasuk });
        if (!r) return { head: { k: 'Isi tanggal mulai', v: '—' } };
        return {
          head: { k: `${r.target} hari kerja ${v.termasuk ? 'terhitung sejak' : 'setelah'} ${tgl(v.mulai)}`, v: tgl(r.hasil), txt: true, s: `<b>${r.kalender}</b> hari kalender dari tanggal mulai` },
          alerts: r.diLuarCakupan ? [luar] : [],
          groups: [{ title: r.dilewati.length ? `Libur yang dilewati (${r.dilewati.length})` : 'Libur yang dilewati', rows: r.dilewati.length ? daftar(r.dilewati) : [L('Tidak ada libur di hari kerja', '—')] }],
          notes: [v.termasuk ? 'Tanggal mulai ikut dihitung sebagai hari kerja pertama bila jatuh di hari kerja.' : 'Hitungan dimulai dari hari kerja setelah tanggal mulai.', sisNote, cutiNote],
          copy: copyText([`${r.target} hari kerja ${v.termasuk ? 'terhitung sejak' : 'setelah'} ${tgl(v.mulai)}: ${tgl(r.hasil)}`, r.dilewati.length ? 'Melewati: ' + r.dilewati.map((l) => `${l.t} ${l.nama}`).join('; ') : '']),
        };
      }
      const r = HK.hariKerja({ ...o, mulai: v.mulai, akhir: v.akhir });
      if (!r) return { head: { k: 'Isi kedua tanggal', v: '—' } };
      const semua = r.liburHariKerja.concat(r.cutiHariKerja).sort((a, b) => (a.t < b.t ? -1 : 1));
      return {
        head: { k: 'Jumlah hari kerja', v: `${r.kerja} hari`, s: `${tgl(r.mulai)} – ${tgl(r.akhir)}` },
        alerts: r.diLuarCakupan ? [luar] : [],
        groups: [
          { title: 'Rincian', rows: [
            L('Hari kalender', `${r.kalender} hari`, '', 'kedua tanggal ikut dihitung'),
            L(Number(v.sistem) === 6 ? 'Hari Minggu' : 'Sabtu & Minggu', `−${r.akhirPekan}`, 'minus'),
            r.liburHariKerja.length ? L('Libur nasional di hari kerja', `−${r.liburHariKerja.length}`, 'minus') : null,
            r.cutiHariKerja.length ? L('Cuti bersama', `−${r.cutiHariKerja.length}`, 'minus') : null,
            L('Hari kerja', `${r.kerja} hari`, 'total big plus'),
          ] },
          semua.length ? { title: 'Libur di hari kerja', rows: daftar(semua) } : null,
          r.cutiTetapKerja.length ? { title: 'Cuti bersama yang tetap dihitung kerja', rows: daftar(r.cutiTetapKerja) } : null,
        ].filter(Boolean),
        notes: [sisNote, cutiNote],
        copy: copyText([`Hari kerja ${r.mulai} s.d. ${r.akhir}: ${r.kerja} hari`, `Kalender ${r.kalender} hari, akhir pekan ${r.akhirPekan}, libur nasional ${r.liburHariKerja.length}, cuti bersama ${r.cutiHariKerja.length}`]),
      };
    },

    ump(v) {
      const d = HK.umpDaftar();
      const x = d.find((r) => r.prov === v.prov) || d[0];
      const urut = [...d].sort((a, b) => b.u27 - a.u27);
      const rank = urut.indexOf(x) + 1;
      const fu = (u) => (u % 1 ? 'Rp' + u.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : fmt(u));
      const g = HK.gajiBersih({ status: v.status, gaji: Math.round(x.u27), tunjanganTetap: 0, ikutBpjsKes: v.bpjsKes, ikutBpjsTk: v.bpjsTk, ikutJp: v.bpjsTk, jkk: 'sangat-rendah' });
      return {
        head: { k: `UMP ${esc(x.prov)} 2027`, v: fu(x.u27), s: x.persen !== null ? (x.naik ? `Naik <b>${pc(Math.round(x.persen * 100) / 100)}</b> (${fmt(x.naik)}) dari ${fu(x.u26)} pada 2026` : `Sama dengan UMP 2026`) : 'UMP 2026 resmi tidak tersedia untuk perbandingan' },
        groups: [
          { title: 'Perkiraan gaji bersih bila digaji sebesar UMP', rows: [
            L('Gaji sebulan (UMP)', fmt(g.diterimaKotor)),
            g.iuran.kes ? L('BPJS Kesehatan 1%', fmt(-g.iuran.kes), 'minus') : null,
            g.iuran.jht ? L('JHT 2%', fmt(-g.iuran.jht), 'minus') : null,
            g.iuran.jp ? L('Jaminan Pensiun 1%', fmt(-g.iuran.jp), 'minus') : null,
            L(`PPh 21 (TER ${g.pph.kategori} ${bp(g.pph.bp)})`, fmt(-g.pph.pajak), g.pph.pajak ? 'minus' : '', g.pph.pajak ? `dari bruto ${fmt(g.brutoPajak)}` : 'bruto masih di bawah batas tarif 0%'),
            L('Gaji bersih', fmt(g.bersih), 'total big plus'),
          ] },
          { title: 'Posisi', rows: [L('Peringkat UMP 2027', `${rank} dari ${d.length}`), L('UMP tertinggi', `${esc(urut[0].prov)} ${fu(urut[0].u27)}`), L('UMP terendah', `${esc(urut[urut.length - 1].prov)} ${fu(urut[urut.length - 1].u27)}`)] },
        ],
        notes: [
          'UMP berlaku mulai 1 Januari 2027 sebagai upah terendah bagi pekerja dengan masa kerja kurang dari 1 tahun. Kabupaten/kota dapat menetapkan UMK yang lebih tinggi.',
          'Pekerja dengan masa kerja 1 tahun atau lebih diupah berdasarkan struktur dan skala upah perusahaan.',
        ],
        copy: copyText([`UMP ${x.prov} 2027: ${fu(x.u27)}`, x.persen !== null && x.naik ? `Naik ${pc(Math.round(x.persen * 100) / 100)} dari 2026` : '', `Perkiraan gaji bersih (${v.status}): ${fmt(g.bersih)}`]),
      };
    },

    umk(v) {
      const P = HK.umkDaftar(v.prov);
      if (!P) return { head: { k: 'Pilih provinsi', v: '—' } };
      const x = P.data.find((r) => r.nama === v.kab) || P.data[0];
      const rank = P.data.indexOf(x) + 1;
      const fu = (u) => (u % 1 ? 'Rp' + u.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : fmt(u));
      const g = HK.gajiBersih({ status: v.status, gaji: Math.round(x.umk), tunjanganTetap: 0, ikutBpjsKes: v.bpjsKes, ikutBpjsTk: v.bpjsTk, ikutJp: v.bpjsTk, jkk: 'sangat-rendah' });
      const atas = x.ikutUmp ? `Tidak menetapkan UMK, memakai UMP ${esc(P.prov)}` : (x.atasUmp > 0.5 ? `<b>${pc(Math.round(x.persenAtasUmp * 100) / 100)}</b> di atas UMP ${esc(P.prov)} (${fu(P.ump)})` : `Sama dengan UMP ${esc(P.prov)}`);
      const top = P.data[0], low = P.data[P.data.length - 1];
      return {
        head: { k: `UMK ${esc(x.nama)} 2027`, v: fu(x.umk), s: atas },
        groups: [
          { title: 'Perkiraan gaji bersih bila digaji sebesar UMK', rows: [
            L('Gaji sebulan (UMK)', fmt(g.diterimaKotor)),
            g.iuran.kes ? L('BPJS Kesehatan 1%', fmt(-g.iuran.kes), 'minus') : null,
            g.iuran.jht ? L('JHT 2%', fmt(-g.iuran.jht), 'minus') : null,
            g.iuran.jp ? L('Jaminan Pensiun 1%', fmt(-g.iuran.jp), 'minus') : null,
            L(`PPh 21 (TER ${g.pph.kategori} ${bp(g.pph.bp)})`, fmt(-g.pph.pajak), g.pph.pajak ? 'minus' : '', g.pph.pajak ? `dari bruto ${fmt(g.brutoPajak)}` : 'bruto masih di bawah batas tarif 0%'),
            L('Gaji bersih', fmt(g.bersih), 'total big plus'),
          ] },
          { title: `Posisi di ${esc(P.prov)}`, rows: [
            L('Peringkat UMK', `${rank} dari ${P.data.length}`),
            L(`Tertinggi: ${esc(top.nama)}`, fu(top.umk)),
            L(`Terendah: ${esc(low.nama)}`, fu(low.umk)),
          ] },
        ],
        notes: [`Dasar: ${esc(P.dasar)}. Berlaku mulai 1 Januari 2027.`, 'UMK berlaku bagi pekerja dengan masa kerja kurang dari 1 tahun. Usaha mikro dan kecil dikecualikan dari ketentuan upah minimum.'],
        copy: copyText([`UMK ${x.nama} 2027: ${fu(x.umk)}`, `Perkiraan gaji bersih (${v.status}): ${fmt(g.bersih)}`]),
      };
    },

    zakat(v) {
      const Z = HK.RULES.zakat;
      if (v.jenis === 'mal') {
        const m = HK.zakatMal({ tabungan: v.tabungan, emas: v.emasNilai, investasi: v.investasi, lainnya: v.lainnya, utang: v.utang, nisab: v.nisab, haul: v.haul });
        return {
          head: { k: 'Zakat mal (harta) setahun', v: fmt(m.zakat), s: m.wajib ? `2,5% × harta bersih ${fmt(m.bersih)}` : (!m.cukupNisab ? `Belum wajib: harta bersih di bawah nisab ${fmt(m.nisab)}` : 'Belum wajib: harta belum dimiliki genap satu tahun (haul)') },
          groups: [{ title: 'Perhitungan', rows: [
            m.harta ? L('Total harta', fmt(m.harta)) : null,
            m.utang ? L('Utang jatuh tempo', fmt(-m.utang), 'minus') : null,
            L('Harta bersih', fmt(m.bersih), 'total'),
            L('Nisab (85 gram emas)', fmt(m.nisab)),
            L('Sudah dimiliki 1 tahun (haul)', m.haul ? 'ya' : 'belum'),
            L('Zakat 2,5%', fmt(m.zakat), 'total big plus'),
          ].filter(Boolean) }],
          notes: ['Harta yang dihitung: tabungan, deposito, emas/perak simpanan, saham, reksa dana, piutang lancar, dan kas usaha, dikurangi utang yang jatuh tempo.', 'Nisab bawaan memakai acuan BAZNAS 2026 (Rp91.681.728, setara 85 gram emas). Anda bisa menggantinya dengan 85 × harga emas terkini.'],
          copy: copyText(['Zakat mal', `Harta bersih: ${fmt(m.bersih)} · nisab ${fmt(m.nisab)}`, `Zakat: ${fmt(m.zakat)}`]),
        };
      }
      if (v.jenis === 'fitrah') {
        const f = HK.zakatFitrah({ jiwa: v.jiwa, perJiwa: v.perJiwa });
        return {
          head: { k: `Zakat fitrah ${f.jiwa} jiwa`, v: fmt(f.total), s: `atau beras <b>${String(f.berasKg).replace('.', ',')} kg</b> (${String(f.berasLiter).replace('.', ',')} liter)` },
          groups: [{ title: 'Perhitungan', rows: [L('Jumlah jiwa', `${f.jiwa} orang`), L('Per jiwa', fmt(f.perJiwa), '', '2,5 kg / 3,5 liter beras'), L('Total zakat fitrah', fmt(f.total), 'total big plus')] }],
          notes: ['Besaran BAZNAS RI 2026 untuk Jabodetabek Rp50.000 per jiwa (SK Ketua BAZNAS No. 14/2026). BAZNAS provinsi/kabupaten menetapkan besaran sendiri sesuai harga beras setempat.', 'Dibayar paling lambat sebelum salat Idulfitri. Fidyah 2026: Rp65.000 per hari.'],
          copy: copyText([`Zakat fitrah ${f.jiwa} jiwa: ${fmt(f.total)}`, `Beras: ${f.berasKg} kg`]),
        };
      }
      const z = HK.zakatPenghasilan({ penghasilan: v.penghasilan, lain: v.lain, periode: v.periode });
      const per = z.periode === 'tahun' ? 'setahun' : 'per bulan';
      return {
        head: { k: `Zakat penghasilan ${per}`, v: fmt(z.zakat), s: z.wajib ? `2,5% × penghasilan ${fmt(z.penghasilan)}` : `Belum wajib: kurang <b>${fmt(z.kurang)}</b> dari nisab` },
        groups: [{ title: 'Perhitungan', rows: [
          L(`Penghasilan ${per}`, fmt(z.penghasilan)),
          L(`Nisab ${per} (BAZNAS 2026)`, fmt(z.nisab)),
          L('Mencapai nisab', z.wajib ? 'ya' : 'belum'),
          L('Zakat 2,5%', fmt(z.zakat), 'total big plus'),
        ] }],
        notes: [`Nisab zakat pendapatan dan jasa 2026: ${fmt(Z.nisabBulan)} per bulan atau ${fmt(Z.nisabTahun)} per tahun (SK Ketua BAZNAS No. 15/2026).`, 'Bila belum mencapai nisab, dianjurkan berinfak/bersedekah. Zakat yang dibayar lewat BAZNAS/LAZ resmi dapat mengurangi penghasilan kena pajak.'],
        copy: copyText([`Zakat penghasilan ${per}: ${fmt(z.zakat)}`, `Penghasilan ${fmt(z.penghasilan)} · nisab ${fmt(z.nisab)}`]),
      };
    },

    imsakiyah(v) {
      const k = KT.cari(v.kota) || KT.cari('31.71') || KT.KOTA[0];
      const j = HK.imsakiyah({ lat: k[4], lng: k[5], elv: k[6], tz: k[7] });
      const J = HK.jamMenit, z = j.zona, R0 = HK.RULES.ramadan;
      const now = HK.sekarangDi(k[7]);
      const sisa = (m) => { const h = Math.floor(m / 60), mm = m % 60; return h ? `${h} jam ${mm} menit` : `${mm} menit`; };
      const lama = (m) => `${Math.floor(m / 60)} jam ${m % 60} menit`;
      const utc = (iso) => { const t = HK.parseTanggal(iso); return Date.UTC(t.y, t.m - 1, t.d); };
      const idx = j.rows.findIndex((r) => r.tanggal === now.tanggal);
      let head, row, judul;
      if (idx >= 0) {
        row = j.rows[idx];
        const besok = j.rows[idx + 1];
        judul = `Hari ini, ${tgl(row.tanggal)}`;
        if (now.menit < row.imsak) head = { k: `Imsak hari ini · Ramadan ke-${row.ke}`, v: `${J(row.imsak)} ${z}`, s: `<b>${sisa(row.imsak - now.menit)}</b> lagi · Subuh ${J(row.subuh)} · buka puasa ${J(row.magrib)}` };
        else if (now.menit < row.magrib) head = { k: `Buka puasa hari ini · Ramadan ke-${row.ke}`, v: `${J(row.magrib)} ${z}`, s: `<b>${sisa(row.magrib - now.menit)}</b> lagi · imsak tadi ${J(row.imsak)}` };
        else if (besok) head = { k: `Imsak besok · Ramadan ke-${besok.ke}`, v: `${J(besok.imsak)} ${z}`, s: `<b>${sisa(24 * 60 - now.menit + besok.imsak)}</b> lagi · buka puasa besok ${J(besok.magrib)}` };
        else head = { k: `Hari terakhir Ramadan ${j.tahunH} H`, v: 'Selamat Idulfitri', txt: true, s: `Idulfitri ${tgl(R0.idulfitri)} menurut pemerintah.` };
      } else if (now.tanggal < j.mulai) {
        row = j.rows[0];
        const hari = Math.round((utc(j.mulai) - utc(now.tanggal)) / 86400000);
        judul = `1 Ramadan ${j.tahunH} H, ${tgl(row.tanggal)}`;
        head = { k: `Buka puasa hari pertama · ${tgl(row.tanggal)}`, v: `${J(row.magrib)} ${z}`, s: `Imsak <b>${J(row.imsak)}</b> · Ramadan dimulai <b>${hari} hari</b> lagi (perkiraan, menunggu sidang isbat)` };
      } else {
        row = j.rows[j.rows.length - 1];
        judul = `Hari terakhir, ${tgl(row.tanggal)}`;
        head = { k: `Ramadan ${j.tahunH} H sudah selesai`, v: 'Selamat Idulfitri', txt: true, s: 'Tabel di bawah adalah jadwal Ramadan 1448 H, 8 Februari – 9 Maret 2027.' };
      }
      // Tabel 30 hari di bawah kalkulator ikut diperbarui saat daerah atau tanggal berganti.
      const tb = document.querySelector('[data-imsak-tabel]');
      const kunci = k[0] + '|' + now.tanggal;
      if (tb && tb.dataset.kunci !== kunci) {
        tb.innerHTML = HK.tabelImsakiyahHtml(j, { judul: `${esc(k[2])} · Ramadan ${j.tahunH} H / 2027`, hariIni: now.tanggal });
        tb.dataset.kunci = kunci;
        const der = (x, pos, neg) => `${Math.abs(x).toLocaleString('id-ID', { maximumFractionDigits: 2 })}° ${x < 0 ? neg : pos}`;
        const info = document.querySelector('[data-imsak-info]');
        if (info) info.textContent = `Titik acuan ${k[3]}: ${der(k[4], 'LU', 'LS')}, ${der(k[5], 'BT', 'BB')}, ±${k[6]} m · ${z} · kriteria Kemenag`;
      }
      const halaman = 'jadwal-imsakiyah-2027-' + KT.slug(k[2]) + '.html';
      const diHalamannya = location.pathname.endsWith('/' + halaman);
      return {
        head,
        groups: [
          { title: judul, rows: [
            L('Imsak', J(row.imsak), '', '10 menit sebelum Subuh'),
            L('Subuh', J(row.subuh)),
            L('Terbit', J(row.terbit)),
            L('Duha', J(row.duha)),
            L('Zuhur', J(row.zuhur)),
            L('Asar', J(row.asar)),
            L('Magrib · buka puasa', J(row.magrib), 'total'),
            L('Isya', J(row.isya)),
          ] },
          { title: 'Sepanjang Ramadan', rows: [
            L('Imsak', `${J(j.imsakAwal.imsak)}–${J(j.imsakAkhir.imsak)}`),
            L('Buka puasa', `${J(j.magribAwal.magrib)}–${J(j.magribAkhir.magrib)}`),
            L('Lama puasa (Subuh sampai Magrib)', `${lama(j.lamaMin.lama)} – ${lama(j.lamaMax.lama)}`, 'wrap'),
          ] },
        ],
        notes: [
          `${esc(k[2])}, ${esc(KT.PROV[k[1]])}. Waktu dalam ${z}, dihitung untuk ${esc(k[3])} dengan kriteria Kemenag; bisa berbeda 1–2 menit dari jadwal masjid setempat.`,
          `1 Ramadan 1448 H diperkirakan ${tgl(R0.mulai)}. Idulfitri ${tgl(R0.idulfitri)} (pemerintah) atau ${tgl(R0.idulfitriMuhammadiyah)} (Muhammadiyah).`,
          diHalamannya ? '' : `<a href="${halaman}">Buka halaman jadwal ${esc(k[2])}</a> untuk dicetak atau dibagikan.`,
          `Jadwal sholat harian dan arah kiblat: <a href="jadwal-sholat-${KT.slug(k[2])}.html">jadwal sholat ${esc(k[2])}</a>.`,
        ].filter(Boolean),
        copy: copyText([
          `Jadwal Imsakiyah Ramadan ${j.tahunH} H — ${k[2]} (${z})`,
          ...j.rows.map((r) => `${r.ke}. ${r.hari.slice(0, 3)} ${HK.parseTanggal(r.tanggal).d}/${HK.parseTanggal(r.tanggal).m} · imsak ${J(r.imsak)} · buka ${J(r.magrib)}`),
        ]),
      };
    },

    sholat(v) {
      const k = KT.cari(v.kota) || KT.cari('31.71') || KT.KOTA[0];
      const J = HK.jamMenit, z = HK.ZONA[k[7]];
      const now = HK.sekarangDi(k[7]);
      const besokIso = HK.geserHari(now.tanggal, 1);
      const w = HK.waktuSalat(now.tanggal, k[4], k[5], k[7], k[6]);
      const wb = HK.waktuSalat(besokIso, k[4], k[5], k[7], k[6]);
      const nx = HK.waktuBerikut(w, wb, now.menit + now.detik / 60);
      const jumat = (iso) => { const t = HK.parseTanggal(iso); return new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay() === 5; };
      const nama = (key, iso) => (key === 'zuhur' && jumat(iso) ? 'Jumat' : HK.NAMA_WAKTU[key]);
      const sisa = (m) => { m = Math.max(1, Math.ceil(m)); const h = Math.floor(m / 60), mm = m % 60; return h ? `${h} jam ${mm} menit` : `${mm} menit`; };
      const hij = HK.tanggalHijriah(now.tanggal);
      const q = HK.arahKiblat(k[4], k[5]);
      const qTeks = q.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '°';
      // Tabel bulanan: ikut daerah dan bulan yang dipilih (tombol ‹ ›), bawaan bulan berjalan.
      if (!sholatBulan) sholatBulan = now.tanggal.slice(0, 7);
      const [ty, tm] = sholatBulan.split('-').map(Number);
      const tb = document.querySelector('[data-sholat-tabel]');
      const kunci = k[0] + '|' + sholatBulan + '|' + now.tanggal;
      if (tb && tb.dataset.kunci !== kunci) {
        const jb = HK.jadwalBulan({ lat: k[4], lng: k[5], elv: k[6], tz: k[7], tahun: ty, bulan: tm });
        tb.innerHTML = HK.tabelBulanHtml(jb, { judul: esc(k[2]), hariIni: now.tanggal });
        tb.dataset.kunci = kunci;
        const der = (x, pos, neg) => `${Math.abs(x).toLocaleString('id-ID', { maximumFractionDigits: 2 })}° ${x < 0 ? neg : pos}`;
        const info = document.querySelector('[data-sholat-info]');
        if (info) info.textContent = `Titik acuan ${k[3]}: ${der(k[4], 'LU', 'LS')}, ${der(k[5], 'BT', 'BB')}, ±${k[6]} m · ${z} · kriteria Kemenag`;
      }
      const halaman = 'jadwal-sholat-' + KT.slug(k[2]) + '.html';
      const diHalamannya = location.pathname.endsWith('/' + halaman);
      const R0 = HK.RULES.ramadan;
      const ramadanDekat = now.tanggal >= HK.geserHari(R0.mulai, -45) && now.tanggal <= HK.geserHari(R0.mulai, R0.hari);
      return {
        head: { k: `Waktu sholat berikutnya${nx.besok ? ' (besok)' : ''} · ${nama(nx.nama, nx.besok ? besokIso : now.tanggal)}`, v: `${J(nx.waktu)} ${z}`, s: `<b>${sisa(nx.sisa)}</b> lagi · ${tgl(now.tanggal)}${hij ? ` · ${hij.teks}` : ''}` },
        groups: [
          { title: `Hari ini, ${tgl(now.tanggal)}`, rows: HK.WAKTU.map((key) => L(nama(key, now.tanggal), J(w[key]), !nx.besok && key === nx.nama ? 'next' : '', key === 'imsak' ? 'untuk puasa sunah & Ramadan' : key === 'terbit' ? 'batas akhir Subuh' : '')) },
          { title: 'Arah kiblat', rows: [L(`Dari ${esc(k[3])}`, qTeks, '', 'dari utara sejati, searah jarum jam (barat laut)')] },
        ],
        notes: [
          `${esc(k[2])}, ${esc(KT.PROV[k[1]])}. Kriteria Kemenag; bisa berbeda 1–2 menit dari jadwal masjid setempat.`,
          diHalamannya ? '' : `<a href="${halaman}">Buka halaman jadwal sholat ${esc(k[2])}</a> untuk dicetak atau dibagikan.`,
          ramadanDekat ? `Ramadan 1448 H: lihat <a href="jadwal-imsakiyah-2027-${KT.slug(k[2])}.html">jadwal imsakiyah ${esc(k[2])}</a>.` : '',
          `<a href="layar-masjid.html?kota=${k[0]}">Tampilkan di TV masjid</a> dengan hitung mundur iqamah.`,
        ].filter(Boolean),
        copy: copyText([
          `Jadwal sholat ${k[2]} — ${tgl(now.tanggal)}${hij ? ' / ' + hij.teks : ''}`,
          HK.WAKTU.map((key) => `${nama(key, now.tanggal)} ${J(w[key])}`).join(' · ') + ' ' + z,
          `Arah kiblat ${qTeks} dari utara`,
        ]),
      };
    },

    cekSpt(v) {
      const jml = Math.min(3, Math.max(1, Number(v.jumlah) || 1));
      const bukti = [];
      for (let i = 1; i <= jml; i++) bukti.push({ neto: v['neto' + i], pph: v['pph' + i] });
      const r = HK.cekSpt({ status: v.status, bukti, netoLain: v.lain ? v.netoLain : 0, zakat: v.lain ? v.zakat : 0, kreditLain: v.lain ? v.kreditLain : 0 });
      const S = HK.RULES.spt;
      const batas = tgl(S.batas);
      const label = { nihil: 'Nihil', kurang: 'Kurang bayar', lebih: 'Lebih bayar' }[r.status];
      const head = r.status === 'nihil'
        ? { k: 'Perkiraan status SPT Tahunan 2026', v: 'Nihil', txt: true, s: `PPh setahun ${fmt(r.terutang)} sudah lunas dipotong. Tinggal lapor paling lambat <b>${batas}</b>.` }
        : r.status === 'kurang'
          ? { k: 'Perkiraan SPT Tahunan 2026: kurang bayar', v: fmt(r.selisih), s: `Lunasi dengan kode billing dari Coretax, paling lambat <b>${batas}</b>.` }
          : { k: 'Perkiraan SPT Tahunan 2026: lebih bayar', v: fmt(-r.selisih), s: 'Bisa diminta kembali atau dikompensasikan ke tahun berikutnya, kecuali pengecualian di bawah.' };
      const alerts = [];
      if (r.status === 'kurang' && jml > 1) alerts.push({ html: `<b>Kenapa kurang bayar?</b> Tiap kantor memotong pajak dengan PTKP penuh dan tarif mulai 5%, sehingga totalnya hanya ${fmt(r.kreditBukti)}. Setelah penghasilan digabung, PTKP hanya dipakai sekali dan sebagian penghasilan kena tarif lebih tinggi.` });
      if (r.status === 'kurang' && jml === 1 && !v.lain && r.selisih >= 1000) alerts.push({ info: true, html: 'Dengan satu bukti potong setahun penuh, hasilnya biasanya nihil. Periksa lagi angka 13 dan 21 yang Anda salin, atau tanyakan ke bagian keuangan kantor.' });
      if (r.status === 'lebih') alerts.push({ info: true, html: '<b>Perhatikan:</b> lebih bayar karena pembulatan, PPh ditanggung pemerintah (DTP), atau pada ASN/TNI/Polri yang penghasilannya hanya dari APBN/APBD dianggap tidak ada (PER-11/PJ/2025 Pasal 128), sehingga tidak bisa diminta kembali.' });
      if (r.selisih !== 0 && Math.abs(r.selisih) < 1000) alerts.push({ info: true, html: `Selisih ${fmt(Math.abs(r.selisih))} kemungkinan hanya karena pembulatan.` });
      return {
        head,
        alerts,
        groups: [
          { title: 'Penghasilan setahun', rows: [
            ...r.bukti.map((b, i) => L(`Penghasilan neto bukti potong ${i + 1}`, fmt(b.neto))),
            r.netoLain ? L('Penghasilan neto lain', fmt(r.netoLain)) : null,
            r.zakat ? L('Zakat lewat BAZNAS/LAZ', fmt(-r.zakat), 'minus') : null,
            L('Jumlah penghasilan neto', fmt(r.neto), 'total'),
            L(`PTKP ${v.status}`, fmt(-r.ptkp), 'minus', 'dipakai sekali saja'),
            L('Penghasilan kena pajak', fmt(r.pkp), 'total', 'dibulatkan ke ribuan ke bawah'),
          ] },
          { title: 'Pajak setahun', rows: [
            ...r.lapisan.map((l) => L(`${bp(l.bp)} × ${fmt(l.dasar)}`, fmt(l.pajak))),
            L('PPh terutang (tarif Pasal 17)', fmt(r.terutang), 'total'),
            ...r.bukti.map((b, i) => L(`PPh 21 bukti potong ${i + 1}`, fmt(-b.pph), 'minus')),
            r.kreditLain ? L('Pajak lain yang sudah dibayar', fmt(-r.kreditLain), 'minus') : null,
            L(label, r.status === 'nihil' ? 'Rp0' : fmt(Math.abs(r.selisih)), 'total big'),
          ] },
        ],
        notes: [
          'Angka diambil dari BPA1 angka 13 dan 21, atau dari BPA2 (PNS/TNI/Polri) "Jumlah Penghasilan Neto" dan "PPh Pasal 21 Terutang pada Bukti Pemotongan Ini".',
          'Pindah kerja: isi angka 13 dan 21 dari masing-masing bukti potong, bukan angka 15.',
          'Untuk SPT satu orang. Suami-istri yang memilih pisah harta (PH) atau memisahkan hak dan kewajiban pajak (MT) menghitung pajak dari penghasilan gabungan, sehingga hasilnya bisa berbeda.',
          `Batas lapor ${batas}; terlambat lapor didenda ${fmt(S.denda)}.`,
        ],
        copy: copyText([
          `Cek SPT Tahunan 2026 — status ${v.status}, ${jml} bukti potong`,
          `Penghasilan neto: ${fmt(r.neto)} · PKP: ${fmt(r.pkp)}`,
          `PPh terutang: ${fmt(r.terutang)} · sudah dipotong: ${fmt(r.kredit)}`,
          `${label}${r.status === 'nihil' ? '' : ': ' + fmt(Math.abs(r.selisih))}`,
        ]),
      };
    },

    pkb(v) {
      const R = HK.RULES.pkb;
      const P = R.prov[v.prov] || {};
      const cc = v.jenis === 'motor' ? v.ccMotor : v.ccMobil;
      const p3 = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 3 }) + '%';
      const tp = (iso) => { const t = HK.parseTanggal(iso); return t ? new Date(Date.UTC(t.y, t.m - 1, t.d)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'; };
      const sekarang = new Date();
      const hariIni = `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, '0')}-${String(sekarang.getDate()).padStart(2, '0')}`;
      const JENIS = { motor: 'Sepeda motor', sedan: 'Sedan', minibus: 'MPV/SUV/minibus', pickup: 'Pick-up/blind van', mikrobus: 'Mikrobus', bus: 'Bus', trukRingan: 'Truk ringan', truk: 'Truk' };
      const opsenNote = P.tanpaOpsen ? 'DKI Jakarta tidak memungut opsen' : '';

      if (v.mode === 'balik') {
        const b = HK.balikNamaKendaraan({ jenis: v.jenis, gantiPelat: v.gantiPelat, mutasi: v.mutasi });
        const r2 = v.jenis === 'motor';
        return {
          head: { k: `Biaya balik nama ${r2 ? 'motor' : 'mobil'} bekas (PNBP)`, v: fmt(b.total), s: 'Bea balik nama (BBNKB) untuk kendaraan bekas <b>tidak dipungut</b> sejak 5 Januari 2025.' },
          groups: [{ title: 'Biaya resmi', rows: [
            L('BPKB ganti kepemilikan', fmt(b.bpkb)),
            L('STNK atas nama pemilik baru', fmt(b.stnk)),
            b.tnkb ? L('Pelat nomor (TNKB) baru', fmt(b.tnkb)) : null,
            b.mutasi ? L('Surat mutasi ke luar daerah', fmt(b.mutasi), '', 'dibayar di Samsat asal') : null,
            L('Total', fmt(b.total), 'total big'),
          ] }],
          notes: [
            'Tarif PNBP menurut Lampiran PP 76/2020. BBNKB sekarang hanya untuk penyerahan pertama (kendaraan baru), sesuai UU 1/2022 (HKPD).',
            'Pajak tahunan yang jatuh tempo dan tunggakannya harus lunas lebih dulu. Hitung dengan pilihan "Dari tagihan terakhir".',
            'Siapkan KTP pemilik baru, BPKB, STNK, kuitansi jual beli, dan cek fisik kendaraan di Samsat.',
          ],
          copy: copyText([`Balik nama ${JENIS[v.jenis]} bekas`, `BPKB ${fmt(b.bpkb)} + STNK ${fmt(b.stnk)}${b.tnkb ? ` + TNKB ${fmt(b.tnkb)}` : ''}${b.mutasi ? ` + mutasi ${fmt(b.mutasi)}` : ''}`, `Total PNBP: ${fmt(b.total)}`]),
        };
      }

      const r = HK.pkb({ prov: v.prov, jenis: v.jenis, cc, mode: v.mode, pkbPokok: v.pkbPokok, opsen: v.opsen, njkb: v.njkb, ke: v.ke, tarifSendiri: v.tarifSendiri, keringanan: v.keringanan, jatuhTempo: v.jatuhTempo, tglBayar: v.tglBayar || hariIni, limaTahun: v.limaTahun });
      const alerts = [];
      if (r.mode === 'njkb' && r.tanpaTarif) alerts.push({ html: `<b>Tarif PKB ${esc(v.prov)} belum kami verifikasi.</b> Isi kolom "Tarif sendiri" sesuai Perda atau tagihan Anda, atau pakai pilihan "Dari tagihan terakhir".` });
      if (r.mode === 'njkb' && P.efektif && !(v.keringanan > 0) && !(v.tarifSendiri > 0)) alerts.push({ info: true, html: `<b>${esc(v.prov)}:</b> ${esc(P.ket)}. Isi keringanan ${Math.round((1 - P.efektif / P.t[0]) * 100)}% bila insentif itu masih berlaku.` });
      else if (r.mode === 'njkb' && P.ket) alerts.push({ info: true, html: `<b>${esc(v.prov)}:</b> ${esc(P.ket)}.` });
      if (r.tahun > 1) alerts.push({ html: `<b>Menunggak ${r.tahun} tahun pajak.</b> Pajak setiap tahun yang lewat jatuh tempo ikut ditagih, masing-masing dengan dendanya.` });
      if (r.bulanTelat > 24) alerts.push({ info: true, html: 'Bunga dibatasi paling lama 24 bulan untuk setiap tahun pajak. Bila STNK sudah habis masa berlakunya 2 tahun dan tidak diregistrasi ulang, registrasi kendaraan dapat dihapus (UU 22/2009 Pasal 74).' });
      const nTelat = r.tahunan.filter((t) => t.bulan > 0);
      const tarifTeks = r.mode === 'njkb' && r.tarif ? `${p3(r.tarif)}${v.tarifSendiri > 0 ? ' (tarif sendiri)' : r.perda && r.perda.progresif ? ` (kendaraan ke-${r.perda.idx + 1})` : ''}` : '';
      const progNote = r.mode !== 'njkb' || !r.perda ? '' : !(P.t && P.t.length > 1) ? `${v.prov} tidak memakai tarif progresif untuk kendaraan pribadi.` : P.progMotorMin && v.jenis === 'motor' && cc < P.progMotorMin ? `Di ${v.prov}, tarif progresif hanya untuk mobil dan motor ${P.progMotorMin} cc ke atas.` : P.motorFlat && v.jenis === 'motor' && cc <= P.motorFlat ? `Di ${v.prov}, motor sampai ${P.motorFlat} cc tidak kena tarif progresif.` : P.roda ? 'Urutan kepemilikan dihitung per kategori roda: motor dan mobil masing-masing mulai dari kendaraan pertama.' : 'Urutan kepemilikan dihitung dari kendaraan atas nama, NIK, dan/atau alamat yang sama.';
      const groups = [];
      groups.push({ title: r.mode === 'njkb' ? 'Pajak setahun' : 'Pajak setahun (dari tagihan Anda)', rows: [
        r.mode === 'njkb' ? L(`NJKB × bobot ${String(r.bobot).replace('.', ',')}`, fmt(r.dpp), '', `${JENIS[r.jenis]}; bobot sesuai jenis kendaraan`) : null,
        r.mode === 'njkb' && r.keringananRp ? L(`Keringanan ${pc(v.keringanan)}`, fmt(-r.keringananRp), 'minus') : null,
        L(r.mode === 'njkb' ? `PKB pokok ${tarifTeks}` : 'PKB pokok', fmt(r.pokok)),
        L('Opsen PKB 66% (untuk kabupaten/kota)', r.adaOpsen ? fmt(r.opsen) : 'Rp0', '', opsenNote),
        L('SWDKLLJ Jasa Raharja', fmt(r.sw), '', r.jenis === 'motor' ? (cc > 250 ? 'motor di atas 250 cc' : 'motor 50–250 cc') : ''),
        L('Biaya kartu SWDKLLJ', fmt(r.kartu)),
      ] });
      if (r.tahun > 1) groups.push({ title: 'Tunggakan', rows: [L(`Pajak ${r.tahun - 1} tahun sebelumnya`, fmt((r.tahun - 1) * (r.pokok + r.opsen + r.sw)), '', 'PKB + opsen + SWDKLLJ per tahun, dianggap sama dengan tahun ini')] });
      if (r.denda > 0) groups.push({ title: 'Denda keterlambatan', rows: nTelat.map((t) => L(`Jatuh tempo ${tp(t.jatuhTempo)}: telat ${t.bulan} bulan`, fmt(t.bungaPkb + t.bungaOpsen + t.dendaSw), '', `bunga ${t.bulanKena}% PKB ${fmt(t.bungaPkb)}${r.adaOpsen ? ` + opsen ${fmt(t.bungaOpsen)}` : ''} + denda SWDKLLJ ${fmt(t.dendaSw)}`)) });
      if (v.limaTahun) groups.push({ title: 'Ganti STNK & pelat (5 tahunan)', rows: [L('Penerbitan STNK', fmt(r.stnk)), L('Pelat nomor (TNKB)', fmt(r.tnkb))] });
      groups.push({ title: '', rows: [L('Total dibayar', fmt(r.total), 'total big')] });
      let table = null;
      if (r.mode === 'njkb' && P.t && P.t.length > 1 && !P.motorKecil && !P.besar) {
        table = { title: `Tarif progresif ${esc(v.prov)}`, cols: ['Kendaraan ke-', 'Tarif', 'PKB + opsen'], rows: P.t.map((t, i) => {
          const x = HK.pkb({ prov: v.prov, jenis: v.jenis, cc, mode: 'njkb', njkb: v.njkb, ke: i + 1, keringanan: v.keringanan });
          return { hl: r.perda && i === r.perda.idx, cells: [i === P.t.length - 1 ? `${i + 1} dst.` : String(i + 1), p3(x.tarif), fmt(x.pokok + x.opsen)] };
        }) };
      }
      const headS = `PKB ${fmt(r.pokok)}${r.adaOpsen ? ` + opsen ${fmt(r.opsen)}` : ''} + SWDKLLJ ${fmt(r.sw + r.kartu)}${r.denda ? ` + denda <b>${fmt(r.denda)}</b>` : ''}${r.stnk ? ` + STNK & pelat ${fmt(r.stnk + r.tnkb)}` : ''}${r.tahun > 1 ? ` · ${r.tahun} tahun pajak` : ''}`;
      return {
        head: { k: r.denda ? `Total bayar, termasuk denda ${r.bulanTelat} bulan` : v.limaTahun ? 'Total bayar pajak 5 tahunan' : 'Total bayar pajak tahunan', v: fmt(r.total), s: headS },
        alerts,
        groups,
        table,
        notes: [
          r.mode === 'tagihan' ? `Diisi dari tagihan tahun lalu. Pajak tahun ini biasanya sedikit lebih rendah karena NJKB diperbarui tiap tahun.${r.adaOpsen && !(v.opsen > 0) ? ' Opsen dihitung 66% dari PKB pokok.' : ''}` : `Tarif menurut ${esc(P.dasar || 'Perda provinsi')}. Banyak provinsi memberi keringanan lewat Pergub, jadi tagihan bisa lebih rendah.`,
          progNote,
          `Bunga keterlambatan 1% per bulan, paling lama 24 bulan (PP 35/2023). Denda SWDKLLJ 25–100% sesuai lama telat, paling banyak ${fmt(R.swdkllj.dendaMaks)}.`,
          'Program pemutihan atau diskon denda diadakan sebagian provinsi pada waktu tertentu. Cek Bapenda atau Samsat daerah Anda.',
        ].filter(Boolean),
        copy: copyText([
          `Pajak ${JENIS[r.jenis]} — ${v.prov}`,
          `PKB pokok: ${fmt(r.pokok)}${r.adaOpsen ? ` · opsen: ${fmt(r.opsen)}` : ''} · SWDKLLJ: ${fmt(r.sw + r.kartu)}`,
          r.denda ? `Denda: ${fmt(r.denda)} (${r.bulanTelat} bulan)` : '',
          r.stnk ? `STNK + TNKB: ${fmt(r.stnk + r.tnkb)}` : '',
          `Total: ${fmt(r.total)}`,
        ]),
      };
    },

    biayaRumah(v) {
      const r = HK.biayaRumah({ harga: v.harga, jenis: v.jenis, subsidi: v.subsidi, bebasBphtb: v.bebasBphtb, njop: v.njop, npoptkp: v.npoptkp, pertama: v.pertama, tarifBphtb: v.tarifBphtb, diskonBphtb: v.diskonBphtb, ppnDtp: v.ppnDtp, ppat: v.ppat, nilaiTanah: v.nilaiTanah, kpr: v.kpr, dpPersen: v.dpPersen, provisi: v.provisi, admin: v.admin, appraisal: v.appraisal, asuransi: v.asuransi, notarisKpr: v.notarisKpr });
      const H = HK.RULES.rumah;
      const k = r.kpr;
      const alerts = [];
      if (r.baru && !r.subsidi && r.harga > H.dtpMaksHarga) alerts.push({ html: `<b>Tidak dapat PPN DTP.</b> Insentif hanya untuk rumah dengan harga paling banyak ${fmt(H.dtpMaksHarga)}.` });
      if (r.dtpBerlaku) alerts.push({ info: true, html: `<b>PPN ditanggung pemerintah ${fmt(r.ppnDtp)}.</b> Untuk serah terima rumah baru sampai 31 Desember 2027, PPN atas bagian harga sampai ${fmt(H.dtpBagian)} ditanggung pemerintah (perpanjangan 2027 diumumkan pemerintah; aturan 2026: PMK 90/2025).` });
      if (r.subsidi) alerts.push({ info: true, html: `Rumah subsidi untuk MBR dibebaskan PPN. ${r.bebasBphtb ? 'BPHTB dihitung nol karena pemda Anda sudah membebaskannya.' : 'BPHTB tetap dihitung; baru sebagian pemda yang membebaskan BPHTB rumah MBR.'}` });
      if (r.npop > r.harga) alerts.push({ info: true, html: `BPHTB dihitung dari NJOP ${fmt(r.npop)} karena lebih tinggi dari harga transaksi.` });
      const groups = [
        { title: 'Pajak pembeli', rows: [
          L(r.npop > r.harga ? 'Dasar BPHTB (NJOP)' : 'Dasar BPHTB (harga transaksi)', fmt(r.npop)),
          L('NPOPTKP', fmt(-r.npoptkp), 'minus', v.pertama === false ? 'tidak dapat: bukan perolehan pertama di daerah ini' : 'Perda kabupaten/kota'),
          L(`BPHTB ${pc(r.tarifBphtb)}`, fmt(r.bphtbPokok)),
          r.diskonBphtb ? L(r.bebasBphtb ? 'Pembebasan BPHTB rumah MBR' : `Keringanan BPHTB ${pc(v.diskonBphtb)}`, fmt(-r.diskonBphtb), 'minus') : null,
          L('BPHTB dibayar', fmt(r.bphtb), 'total'),
          r.baru ? (r.subsidi ? L('PPN', 'Rp0', '', 'dibebaskan untuk rumah subsidi') : L('PPN 11% (12% × DPP 11/12)', fmt(r.ppn))) : null,
          r.ppnDtp ? L('PPN ditanggung pemerintah', fmt(-r.ppnDtp), 'minus') : null,
          r.baru && !r.subsidi ? L('PPN dibayar', fmt(r.ppnBayar), 'total') : null,
        ] },
        { title: 'Akta jual beli dan balik nama sertifikat', rows: [
          L(`Honor PPAT (${pc(r.ppatPersen)} dari harga)`, fmt(r.ppat), '', 'paling banyak 1%; pembagian pembeli–penjual sesuai kesepakatan'),
          L('PNBP balik nama di BPN', fmt(r.bpnBalikNama), '', r.nilaiTanahDiisi ? '1‰ × nilai tanah + Rp50.000' : '1‰ × harga rumah + Rp50.000 (batas atas; isi nilai tanah agar lebih tepat)'),
          L('Pengecekan sertifikat', fmt(r.bpnCek)),
        ] },
      ];
      if (k) groups.push({ title: 'Biaya KPR', rows: [
        L('Plafon kredit', fmt(k.plafon), '', `uang muka ${fmt(k.dp)}`),
        L(`Provisi ${pc(v.provisi)}`, fmt(k.provisi)),
        k.admin ? L('Administrasi bank', fmt(k.admin)) : null,
        k.appraisal ? L('Appraisal (penilaian rumah)', fmt(k.appraisal)) : null,
        k.asuransi ? L('Asuransi jiwa & kebakaran', fmt(k.asuransi)) : null,
        k.notaris ? L('Notaris KPR (perjanjian kredit, SKMHT/APHT)', fmt(k.notaris)) : null,
        L('PNBP pendaftaran hak tanggungan', fmt(k.ht), '', 'PP 128/2015, menurut nilai hak tanggungan (di sini sama dengan plafon)'),
      ] });
      groups.push({ title: 'Ringkasan', rows: [
        L('Total biaya pembeli', fmt(r.pembeli), 'total big', `${pc(Math.round(r.persenBiaya * 10) / 10)} dari harga rumah`),
        L(k ? 'Disiapkan di awal (uang muka + biaya)' : 'Disiapkan (harga + biaya)', fmt(r.uangAwal), 'total'),
      ] });
      if (!r.baru) groups.push({ title: 'Kewajiban penjual', rows: [L('PPh final 2,5% dari harga', fmt(r.pphPenjual), '', 'PP 34/2016; dibayar penjual sebelum akta ditandatangani')] });
      return {
        head: { k: 'Biaya di luar harga rumah', v: fmt(r.pembeli), s: `${pc(Math.round(r.persenBiaya * 10) / 10)} dari harga · siapkan <b>${fmt(r.uangAwal)}</b> di awal${k ? ` (termasuk uang muka ${fmt(k.dp)})` : ''}` },
        alerts,
        groups,
        notes: [
          'BPHTB dibayar pembeli dan harus lunas sebelum akta ditandatangani. Tarif dan NPOPTKP mengikuti Perda kabupaten/kota (tarif paling tinggi 5%; NPOPTKP paling sedikit Rp80 juta, hanya untuk perolehan pertama di daerah itu).',
          k ? 'Biaya bank dan notaris KPR berbeda-beda; isi sesuai surat penawaran kredit agar totalnya lengkap.' : '',
          'Rumah mewah berharga Rp30 miliar ke atas juga dikenai PPnBM; tidak dihitung di sini.',
        ].filter(Boolean),
        copy: copyText([
          `Biaya beli rumah ${r.baru ? 'baru' : 'bekas'} ${fmt(r.harga)}`,
          `BPHTB: ${fmt(r.bphtb)}${r.baru ? ` · PPN dibayar: ${fmt(r.ppnBayar)}` : ''}`,
          `PPAT: ${fmt(r.ppat)} · BPN: ${fmt(r.bpnBalikNama + r.bpnCek)}`,
          k ? `Biaya KPR: ${fmt(k.total)}` : '',
          `Total biaya pembeli: ${fmt(r.pembeli)}`,
          `Disiapkan di awal: ${fmt(r.uangAwal)}`,
        ]),
      };
    },

    terbilang(v) {
      const t = HK.terbilang(v.angka);
      if (t === null) return { head: { k: 'Angka terlalu besar', v: '—', s: 'Maksimal 999 triliun.' } };
      const dasar = t + (v.rupiah ? ' rupiah' : '');
      const teks = HK.gayaHuruf(dasar, v.gaya);
      const akhir = v.pagar ? `# ${teks} #` : teks;
      return {
        head: { k: fmt(v.angka), v: esc(akhir), txt: true, s: 'Siap disalin ke kuitansi, SPJ, atau cek.' },
        groups: [{ title: 'Pilihan penulisan', rows: [
          L('Kapital tiap kata', esc(HK.gayaHuruf(dasar, 'judul')), 'wrap'),
          L('Huruf besar', esc(HK.gayaHuruf(dasar, 'besar')), 'wrap'),
          L('Untuk kuitansi', esc(`${fmt(v.angka)},00 (${HK.gayaHuruf(dasar, 'kecil')})`), 'wrap'),
        ] }],
        notes: ['Kuitansi dan dokumen resmi sebaiknya mencantumkan angka dan hurufnya sekaligus, seperti contoh "Untuk kuitansi".'],
        copy: akhir,
      };
    },

    fitrah(v) {
      const Z = HK.RULES.zakat;
      const kg = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 3 }) + ' kg';
      const hariIni = tglLokal();
      if (v.jenis === 'fidyah') {
        const f = HK.fidyah({ hari: v.hari, orang: v.orang, alasan: v.alasan, tahunTunda: v.tahunTunda, bentuk: v.bentuk, perHari: v.perHari, hargaBeras: v.hargaBerasF });
        const nilai = f.beras ? (f.hargaBeras ? fmt(f.uang) : '—') : fmt(f.uang);
        const notes = [
          'Fidyah diberikan kepada fakir miskin: satu mud untuk satu hari puasa. Jatah satu hari tidak boleh dipecah untuk dua orang, tetapi beberapa hari boleh diberikan kepada satu orang.',
          `Takaran 1 mud menurut mazhab Syafi'i sekitar 675 gram beras (sebagian membulatkan 0,6 kg atau ¾ liter). BAZNAS RI 2026 menetapkan fidyah uang ${fmt(Z.fidyahPerHari)} per hari untuk Jabodetabek; BAZNAS daerah bisa berbeda.`,
          f.alasan === 'tunda' ? "Menurut pendapat yang lebih kuat dalam mazhab Syafi'i, fidyah keterlambatan berlipat sesuai jumlah Ramadan yang terlewat, dan qadha tetap wajib." : '',
          f.alasan === 'hamilAnak' || f.alasan === 'hamilDiri' ? 'Ibu hamil/menyusui yang hanya khawatir pada dirinya cukup mengqadha; bila khawatir pada bayinya, mengqadha sekaligus membayar fidyah (mazhab Syafi\'i).' : '',
        ].filter(Boolean);
        if (!f.wajibFidyah) {
          return {
            head: { k: 'Fidyah', v: 'Tidak wajib', txt: true, s: `Cukup mengganti (qadha) <b>${f.qadhaHari} hari</b> puasa.` },
            groups: [{ title: 'Kewajiban', rows: [L('Alasan', f.namaAlasan), L('Qadha (puasa ganti)', `${f.qadhaHari} hari`, 'total big'), L('Fidyah', fmt(0))] }],
            notes, copy: copyText([`Fidyah: tidak wajib (${f.namaAlasan})`, `Qadha ${f.qadhaHari} hari`]),
          };
        }
        return {
          head: { k: `Fidyah ${f.hari} hari puasa${f.orang > 1 ? ` · ${f.orang} orang` : ''}`, v: f.beras ? kg(f.berasKg) + ' beras' : fmt(f.uang), txt: f.beras, s: f.beras ? (f.hargaBeras ? `Senilai <b>${fmt(f.uang)}</b> dengan harga beras ${fmt(f.hargaBeras)}/kg · ${f.mud} mud` : `${f.mud} mud × ${kg(f.kgMud)}`) : `${f.mud} mud × ${fmt(f.perHari)} · setara ${kg(f.berasKg)} beras` },
          groups: [{ title: 'Perhitungan', rows: [
            L('Alasan', f.namaAlasan),
            L('Hari tidak berpuasa', `${f.hari} hari`),
            f.orang > 1 ? L('Jumlah orang', `${f.orang} orang`) : null,
            f.kali > 1 ? L('Ramadan yang terlewat sebelum qadha', `× ${f.kali}`, '', 'fidyah berlipat') : null,
            L('Jumlah fidyah', `${f.mud} mud`, '', 'untuk ' + f.mud + ' kali makan orang miskin'),
            L('Setara beras', kg(f.berasKg), f.beras ? 'total big plus' : '', `1 mud ≈ ${kg(f.kgMud)}`),
            f.beras ? (f.hargaBeras ? L('Nilai beras', nilai) : null) : L('Fidyah uang', fmt(f.uang), 'total big plus', `${fmt(f.perHari)} per hari`),
            f.wajibQadha ? L('Qadha (puasa ganti)', `${f.qadhaHari} hari`, '', 'tetap wajib') : L('Qadha', 'tidak wajib'),
          ] }],
          notes, copy: copyText([`Fidyah ${f.hari} hari (${f.namaAlasan})`, `${f.mud} mud ≈ ${kg(f.berasKg)} beras${f.beras ? (f.hargaBeras ? ' · ' + fmt(f.uang) : '') : ' · ' + fmt(f.uang)}`, f.wajibQadha ? `Qadha ${f.qadhaHari} hari` : '']),
        };
      }
      const f = HK.fitrah({ jiwa: v.jiwa, perJiwa: v.perJiwa, dariHarga: v.dariHarga, hargaBeras: v.hargaBeras });
      const sisa = HK.selisihHari(hariIni, Z.fitrahBatas);
      const alerts = [];
      if (sisa >= 0 && sisa <= 120) alerts.push({ info: true, html: `Bayar sebelum salat Idulfitri, <b>${tgl(Z.fitrahBatas)}</b>${sisa ? ` (${sisa} hari lagi)` : ' (hari ini)'}. Boleh dibayar sejak awal Ramadan, ${tgl(Z.fitrahMulai)}.` });
      return {
        head: { k: `Zakat fitrah ${f.jiwa} jiwa`, v: fmt(f.total), s: `${fmt(f.perJiwa)} per jiwa · atau <b>${kg(f.berasKg)}</b> (${f.berasLiter.toLocaleString('id-ID')} liter) beras` },
        alerts,
        groups: [{ title: 'Perhitungan', rows: [
          L('Jumlah jiwa', `${f.jiwa} orang`, '', 'termasuk anak, istri, dan anggota keluarga yang ditanggung'),
          L('Per jiwa', fmt(f.perJiwa), '', f.dariHarga ? `2,5 kg × ${fmt(f.hargaBeras)}/kg` : `BAZNAS RI ${Z.fitrahTahunH} H (Jabodetabek)`),
          L('Beras', `${kg(f.berasKg)} · ${f.berasLiter.toLocaleString('id-ID')} liter`, '', '2,5 kg atau 3,5 liter per jiwa'),
          L('Total zakat fitrah', fmt(f.total), 'total big plus'),
        ] }],
        notes: [
          `Angka ${fmt(Z.fitrahPerJiwa)} adalah ketetapan BAZNAS RI untuk Ramadan ${Z.fitrahTahunH} H (2026). Ketetapan 1448 H biasanya terbit awal Februari 2027, dan BAZNAS kabupaten/kota boleh menetapkan angka sesuai harga beras setempat.`,
          'Zakat fitrah wajib bagi setiap muslim yang hidup di akhir Ramadan dan punya kelebihan makanan pokok untuk malam dan hari raya, termasuk bayi. Kepala keluarga membayarkan untuk orang yang ditanggungnya.',
        ],
        copy: copyText([`Zakat fitrah ${f.jiwa} jiwa: ${fmt(f.total)}`, `${fmt(f.perJiwa)} per jiwa · atau ${kg(f.berasKg)} beras`]),
      };
    },

    hijriah(v) {
      const kor = Number(v.koreksi) || 0;
      const hariIni = tglLokal();
      let bln = v.bulan || hariIni.slice(0, 7);
      if (bln < '2026-12') bln = '2026-12';
      if (bln > '2027-12') bln = '2027-12';
      const [y, m] = bln.split('-').map(Number);
      const k = HK.kalenderHijriahBulan(y, m, kor);
      const box = document.querySelector('[data-kal]');
      const kunci = [bln, kor, hariIni, v.pekanan].join('|');
      if (box && box.dataset.kunci !== kunci) { box.innerHTML = HK.kalenderHijriahHtml(k, { hariIni, pekanan: v.pekanan }); box.dataset.kunci = kunci; }
      const P = HK.PUASA;
      const nm = (ks) => ks.map((x) => P[x][0]).join(', ');
      const kapan = (d) => (d === 0 ? 'hari ini' : d === 1 ? 'besok' : `${d} hari lagi`);
      const sekarang = HK.puasaPadaTanggal(hariIni, kor);
      const next = HK.puasaBerikut(hariIni, { jumlah: 1, koreksi: kor, pekanan: v.pekanan })[0];
      const alerts = [];
      const haram = sekarang.puasa.filter((x) => P[x][1] === 'haram');
      if (haram.length) alerts.push({ html: `Hari ini <b>${nm(haram)}</b>.` });
      if (sekarang.puasa.includes('ramadan')) alerts.push({ info: true, html: `Hari ini <b>${sekarang.hij.teks}</b>. Lihat <a href="jadwal-imsakiyah-2027.html">jadwal imsakiyah</a> untuk waktu imsak dan berbuka.` });
      const penting = HK.hariPentingBerikut(hariIni, kor, 5);
      const daftar = k.rows.filter((r) => r.puasa.some((x) => v.pekanan || P[x][1] !== 'pekanan'));
      const hjSingkat = (r) => (r.hij ? `${r.hij.hari} ${r.hij.namaBulan}` : '—');
      return {
        head: next
          ? { k: next.selisih === 0 ? 'Hari ini bisa puasa sunah' : 'Puasa sunah berikutnya', v: tglPendek(next.iso), txt: true, s: `<b>${nm(next.sunah)}</b> · ${next.hij ? next.hij.teks : ''} · ${kapan(next.selisih)}` }
          : { k: 'Kalender Hijriah', v: sekarang.hij ? sekarang.hij.teks : '—', txt: true },
        alerts,
        groups: [
          { title: 'Hari ini', rows: [L(tgl(hariIni), sekarang.hij ? sekarang.hij.teks : '—', '', kor ? `${kor > 0 ? 'maju' : 'mundur'} ${Math.abs(kor)} hari dari kalender Kemenag` : 'Kalender Hijriah Indonesia (Kemenag)')] },
          { title: 'Hari besar Islam berikutnya', rows: penting.map((p) => L(p.nama, tglPendek(p.tanggal), '', `${p.hij} · ${kapan(p.selisih)}`)) },
        ],
        table: { title: `Jadwal puasa ${k.namaBulan} ${k.tahun} (${k.rentang})`, cols: ['Tanggal', 'Hijriah', 'Puasa'], t: [1, 2], rows: daftar.map((r) => ({ cells: [tglPendek(r.iso).replace(/ \d{4}$/, ''), hjSingkat(r), nm(r.puasa.filter((x) => v.pekanan || P[x][1] !== 'pekanan'))], hl: r.iso === hariIni })) },
        notes: [
          'Tanggal Hijriah mengikuti Kalender Hijriah Indonesia 2027 terbitan Kemenag (kriteria MABIMS). Awal Ramadan, Syawal, dan Zulhijah tetap menunggu sidang isbat.',
          'Kalender NU (rukyat) dan Muhammadiyah (KHGT) bisa berbeda satu hari pada beberapa bulan; pakai pilihan Tanggal Hijriah −1/+1 hari untuk menyesuaikan.',
        ],
        copy: copyText([`Jadwal puasa sunah ${k.namaBulan} ${k.tahun} (${k.rentang})`, ...daftar.map((r) => `${tglPendek(r.iso)} / ${hjSingkat(r)} — ${nm(r.puasa.filter((x) => v.pekanan || P[x][1] !== 'pekanan'))}`)]),
      };
    },

    waris(v) {
      const o = { ...v };
      for (const x of ['suami', 'ayah', 'ibu', 'kakek', 'nenekIbu', 'nenekAyah']) o[x] = v[x] ? 1 : 0;
      const r = HK.faraid(o);
      const H = r.harta;
      const q = HK.qTeks;
      const hartaRows = [
        L('Harta milik pewaris', fmt(H.pribadi)),
        H.bersama ? L('Separuh harta bersama (gono-gini)', fmt(H.bagianBersama), '', `separuh lainnya ${fmt(H.bersama - H.bagianBersama)} milik pasangan (KHI Pasal 96)`) : null,
        H.biaya ? L('Biaya perawatan & pemakaman', fmt(-H.biaya), 'minus') : null,
        H.utang ? L('Utang pewaris', fmt(-H.utang), 'minus') : null,
        H.wasiat ? L('Wasiat', fmt(-H.wasiat), 'minus', H.wasiatMinta > H.wasiat ? `dibatasi 1/3 dari ${fmt(H.setelahUtang)}` : 'paling banyak 1/3') : null,
        L('Harta yang dibagi', fmt(H.bersih), 'total big plus'),
      ];
      if (!r.ada) {
        return {
          head: { k: 'Harta yang dibagi', v: fmt(H.bersih), s: 'Isi ahli waris yang masih hidup saat pewaris meninggal.' },
          groups: [{ title: 'Harta peninggalan', rows: hartaRows }],
          notes: ['Bila tidak ada ahli waris sama sekali, harta diserahkan kepada Baitul Mal untuk kepentingan umat (KHI Pasal 191).'],
          copy: copyText([`Harta yang dibagi: ${fmt(H.bersih)}`]),
        };
      }
      const KASUS = {
        gharrawain: '<b>Gharrawain (umariyyatan):</b> ibu mendapat 1/3 dari sisa setelah bagian suami/istri, bukan 1/3 harta, agar bagian ayah tetap dua kali bagian ibu.',
        musytarakah: "<b>Musytarakah:</b> saudara kandung ikut berbagi 1/3 bersama saudara seibu, sama rata (pendapat Umar bin Khattab, mazhab Syafi'i dan Maliki). Menurut mazhab Hanafi dan Hanbali, saudara kandung tidak mendapat bagian.",
        akdariyah: "<b>Akdariyah:</b> bagian kakek (1/6) dan saudari (1/2) digabung setelah aul lalu dibagi 2:1, sehingga asal masalah menjadi 27 (pendapat Zaid bin Tsabit).",
        kakekSaudara: "<b>Kakek bersama saudara:</b> memakai pendapat Zaid bin Tsabit (jumhur, termasuk mazhab Syafi'i): kakek mengambil yang terbesar antara berbagi seperti saudara laki-laki, 1/3, atau 1/6. Menurut Abu Bakar dan mazhab Hanafi, kakek menghalangi saudara.",
      };
      const alerts = r.kasus.map((x) => ({ info: true, html: KASUS[x] }));
      if (r.aul) alerts.push({ info: true, html: `<b>Aul:</b> jumlah bagian tetap melebihi harta (${r.aul.menjadi}/${r.aul.dari}), sehingga semua bagian dikurangi secara proporsional (KHI Pasal 192).` });
      if (r.radd) alerts.push({ info: true, html: `<b>Radd:</b> ada sisa harta tanpa ashabah, dikembalikan kepada ahli waris bagian tetap sesuai perbandingan bagiannya (KHI Pasal 193)${r.khi.raddPasangan ? '. Suami/istri tidak ikut radd menurut jumhur ulama; sebagian putusan pengadilan agama mengikutkannya' : ''}.` });
      if (r.khi.anakPerempuanSaudara) alerts.push({ html: '<b>Catatan Pengadilan Agama:</b> menurut yurisprudensi Mahkamah Agung (antara lain Putusan No. 86 K/AG/1994), selama ada anak, laki-laki maupun perempuan, saudara dan kerabat lain selain orang tua dan suami/istri tidak mendapat warisan. Bila sengketa diputus pengadilan, sisa harta bisa jatuh ke anak perempuan.' });
      if (r.khi.cucuTerhalang) alerts.push({ html: '<b>Ahli waris pengganti:</b> bila orang tua cucu sudah meninggal lebih dulu, KHI Pasal 185 memungkinkan cucu menggantikan bagian orang tuanya (tidak melebihi bagian ahli waris yang sederajat). Hitungan di sini memakai fikih faraid klasik.' });
      if (H.wasiatMinta > H.wasiat) alerts.push({ html: `Wasiat ${fmt(H.wasiatMinta)} melebihi 1/3 harta, jadi yang dihitung ${fmt(H.wasiat)}. Kelebihannya hanya berlaku bila semua ahli waris setuju (KHI Pasal 195).` });
      if (H.kurang) alerts.push({ html: 'Biaya dan utang lebih besar dari harta: tidak ada harta yang dibagikan, dan ahli waris tidak wajib menanggung kekurangannya dari harta pribadi.' });
      const STATUS = { fard: '', ashabah: '', 'fard+ashabah': '', mahjub: 'Terhalang', nol: 'Tidak kebagian sisa' };
      const rows = r.rows.map((x) => ({
        cells: [
          `${esc(x.nama)}${x.jumlah > 1 ? ` <b>× ${x.jumlah}</b>` : ''}<small>${esc(x.keterangan)}</small>`,
          x.bagian.n ? `${q(x.bagian)}${`${x.saham * x.jumlah}/${r.pembagi}` !== q(x.bagian) ? `<small>${x.saham * x.jumlah}/${r.pembagi}</small>` : ''}` : STATUS[x.status] || '—',
          x.bagian.n ? `${fmt(x.nilai)}${x.jumlah > 1 ? `<small>${fmt(x.nilaiPerOrang)}/orang</small>` : ''}` : fmt(0),
        ],
      }));
      if (r.sisaTakTerbagi.n) rows.push({ cells: ['Sisa harta<small>tidak ada ahli waris ashabah atau radd: untuk dzawil arham, atau Baitul Mal (KHI Pasal 191)</small>', `${q(r.sisaTakTerbagi)}`, fmt(r.nilaiSisa)] });
      const penerima = r.rows.filter((x) => x.bagian.n);
      return {
        head: { k: 'Harta yang dibagi', v: fmt(H.bersih), s: `Asal masalah <b>${r.pembagi}</b>${r.aul ? ` · aul ${r.aul.dari} → ${r.aul.menjadi}` : ''}${r.radd ? ' · radd' : ''} · ${penerima.length} kelompok ahli waris menerima bagian` },
        alerts,
        groups: [{ title: 'Harta peninggalan', rows: hartaRows }],
        table: { title: 'Bagian setiap ahli waris', cols: ['Ahli waris', 'Bagian', 'Jumlah'], rows },
        notes: [
          "Dihitung menurut ilmu faraid jumhur ulama (mazhab Syafi'i untuk masalah yang diperselisihkan), sejalan dengan bagian dalam KHI Pasal 176–193. Ahli waris adalah kerabat beragama Islam yang masih hidup saat pewaris meninggal.",
          r.pembulatan ? `Selisih pembulatan ${fmt(r.pembulatan)} dapat diberikan kepada salah satu ahli waris atas kesepakatan.` : '',
          'Ahli waris boleh bersepakat membagi secara damai setelah masing-masing mengetahui bagiannya (KHI Pasal 183). Penetapan ahli waris yang mengikat dikeluarkan Pengadilan Agama.',
        ].filter(Boolean),
        copy: copyText([
          `Pembagian waris — harta dibagi ${fmt(H.bersih)} (asal masalah ${r.pembagi}${r.aul ? `, aul ${r.aul.menjadi}` : ''}${r.radd ? ', radd' : ''})`,
          ...r.rows.map((x) => `${x.nama}${x.jumlah > 1 ? ' × ' + x.jumlah : ''}: ${x.bagian.n ? `${q(x.bagian)} = ${fmt(x.nilai)}${x.jumlah > 1 ? ` (${fmt(x.nilaiPerOrang)}/orang)` : ''}` : 'terhalang/tidak mendapat bagian'}`),
        ]),
      };
    },

    bpjs(v) {
      const B = HK.RULES.bpjs;
      if (v.mode === 'kesehatan') {
        const k = HK.bpjsKesMandiri({ kelas: v.kelas, jiwa: v.jiwa, bulan: v.bulan, tunggakan: v.tunggakan, biayaRawat: v.biayaRawat });
        return {
          head: { k: `BPJS Kesehatan mandiri kelas ${k.kelas} (KRIS ${B.kris[k.kelas]}) · ${k.jiwa} orang`, v: fmt(k.perBulan) + '/bulan', txt: false, s: `${fmt(k.perOrang)} per orang per bulan${k.bantuan ? ` (iuran ${fmt(k.iuran)}, dibantu pemerintah ${fmt(k.bantuan)})` : ''}` },
          alerts: k.tunggakan ? [{ html: `Menunggak ${k.tunggakan} bulan: kartu aktif lagi setelah melunasi <b>${k.tunggakDibayar} bulan</b> tunggakan${k.tunggakan > k.tunggakDibayar ? ' (paling banyak 24 bulan)' : ''} plus iuran bulan berjalan, yaitu <b>${fmt(k.aktifKembali)}</b>.` }] : [],
          groups: [
            { title: 'Iuran', rows: [L('Iuran per orang', fmt(k.perOrang), '', `kelas ${k.kelas}`), L('Jumlah anggota keluarga', `${k.jiwa} orang`), L('Per bulan', fmt(k.perBulan), 'total'), L(`Untuk ${k.bulan} bulan`, fmt(k.total), 'total big plus')] },
            k.tunggakan ? { title: 'Tunggakan & denda', rows: [
              L('Tunggakan yang harus dilunasi', fmt(k.perBulan * k.tunggakDibayar), '', `${k.tunggakDibayar} bulan`),
              L('Bayar agar aktif kembali', fmt(k.aktifKembali), 'total', 'tunggakan + bulan berjalan'),
              k.biayaRawat ? L('Denda bila rawat inap ≤ 45 hari setelah aktif', fmt(k.denda), 'minus', `5% × ${fmt(k.biayaRawat)} × ${k.bulanDenda} bulan, paling tinggi ${fmt(B.kesDendaMaks)}`) : null,
            ] } : null,
          ].filter(Boolean),
          notes: [
            'Iuran dibayar paling lambat tanggal 10 setiap bulan. Perpres 117/2026 menyebut kelas 1, 2, 3 sebagai Kelas Rawat Inap Standar (KRIS) A, B, C; besaran iurannya tidak naik.',
            'Denda hanya dikenakan bila peserta yang tadinya menunggak menjalani rawat inap dalam 45 hari setelah kepesertaannya aktif kembali (Perpres 117/2026 Pasal 128). Peserta yang iurannya dibayar pemerintah pusat atau pemda tidak dikenai denda ini.',
          ],
          copy: copyText([`BPJS Kesehatan kelas ${k.kelas}, ${k.jiwa} orang: ${fmt(k.perBulan)}/bulan`, `${k.bulan} bulan: ${fmt(k.total)}`, k.tunggakan ? `Agar aktif kembali: ${fmt(k.aktifKembali)}` : '']),
        };
      }
      if (v.mode === 'bpu') {
        const b = HK.bpjsBpu({ penghasilan: v.penghasilan, jht: v.bpuJht, bulan: v.bulan });
        return {
          head: { k: 'Iuran BPJS Ketenagakerjaan pekerja mandiri', v: fmt(b.perBulan) + '/bulan', s: `Dasar penghasilan ${fmt(b.dasar)} · ${b.jht ? 'JKK + JKM + JHT' : 'JKK + JKM'}` },
          groups: [{ title: 'Rincian per bulan', rows: [
            L('Jaminan Kecelakaan Kerja (JKK) 1%', fmt(b.jkk)), L('Jaminan Kematian (JKM)', fmt(b.jkm), '', 'tetap'),
            b.jht ? L('Jaminan Hari Tua (JHT) 2%', fmt(b.jht), '', 'tabungan yang bisa dicairkan') : null,
            L('Total per bulan', fmt(b.perBulan), 'total'), b.bulan > 1 ? L(`Untuk ${b.bulan} bulan`, fmt(b.total), 'total big plus') : null,
          ] }],
          notes: [
            'Untuk ojol, pedagang, petani, nelayan, freelancer, dan pekerja informal lain. Penghasilan dibulatkan ke tabel kelipatan Rp200.000, terendah Rp1.000.000.',
            'Peserta bukan penerima upah tidak ikut Jaminan Pensiun dan BPJS Kesehatan dihitung terpisah (pilih tab Kesehatan).',
          ],
          copy: copyText([`BPJS TK pekerja mandiri: ${fmt(b.perBulan)}/bulan (dasar ${fmt(b.dasar)})`, `JKK ${fmt(b.jkk)} · JKM ${fmt(b.jkm)}${b.jht ? ' · JHT ' + fmt(b.jht) : ''}`]),
        };
      }
      if (v.mode === 'jht') {
        const j = HK.jht({ saldo: v.saldo, upah: v.upahJht, tahun: v.tahun, naik: v.naik, imbal: v.imbal, cair: v.cair });
        const SYARAT = {
          100: 'Cair penuh bila berhenti bekerja (resign/PHK) setelah masa tunggu 1 bulan, mencapai usia 56 tahun, cacat total tetap, meninggal dunia, atau meninggalkan Indonesia selamanya.',
          30: 'Cair 30% untuk kepemilikan rumah, sekali selama kepesertaan, bila sudah menjadi peserta paling sedikit 10 tahun dan masih bekerja.',
          10: 'Cair 10% untuk persiapan pensiun, sekali selama kepesertaan, bila sudah menjadi peserta paling sedikit 10 tahun dan masih bekerja.',
        };
        return {
          head: { k: j.tahun ? `Saldo JHT ${j.tahun} tahun lagi` : 'Saldo JHT', v: fmt(j.saldo), s: `Pencairan ${j.cair}%: diterima <b>${fmt(j.bersih)}</b> setelah PPh ${fmt(j.pajak)}` },
          groups: [
            j.tahun ? { title: 'Proyeksi saldo', rows: [L('Saldo sekarang', fmt(j.awal)), L('Iuran JHT 5,7% per bulan', fmt(j.iuranBulan), '', '2% pekerja + 3,7% pemberi kerja'), L(`Total iuran ${j.tahun} tahun`, fmt(j.iuranTotal), 'plus', v.naik ? `upah naik ${pc(HK.n(v.naik))} per tahun` : ''), L('Hasil pengembangan', fmt(j.pengembangan), 'plus', `${pc(j.imbal)} per tahun`), L('Perkiraan saldo', fmt(j.saldo), 'total')] } : null,
            { title: `Pencairan ${j.cair}%`, rows: [
              L('Jumlah dicairkan', fmt(j.jumlah)),
              ...j.pajakRincian.filter((x) => x.dasar > 0).map((x) => L(`PPh ${bp(x.bp)} × ${fmt(x.dasar)}`, fmt(-x.pajak), 'minus', j.final ? 'PPh 21 final (PP 68/2009)' : 'tarif Pasal 17, tidak final')),
              L('Diterima', fmt(j.bersih), 'total big plus'),
              j.sisaSaldo ? L('Sisa saldo JHT', fmt(j.sisaSaldo), '', 'tetap berkembang di BPJS') : null,
            ] },
          ].filter(Boolean),
          alerts: [{ info: true, html: SYARAT[j.cair] }],
          notes: [
            `Hasil pengembangan JHT 2025 tercatat ${pc(B.jhtImbal)}; hasil tahun-tahun mendatang bisa berbeda, jadi proyeksi ini hanya perkiraan.`,
            j.final ? 'JHT yang dibayar sekaligus kena PPh 21 final: 0% sampai Rp50 juta dan 5% atas kelebihannya, selama seluruh pencairan terjadi dalam 2 tahun kalender.' : 'Pencairan sebagian saat masih bekerja dipotong PPh dengan tarif Pasal 17 atas jumlah bruto (PMK 168/2023), tidak final. Angka ini perkiraan; potongan pastinya dihitung saat klaim.',
            'Saldo resmi bisa dicek di aplikasi JMO (Jamsostek Mobile).',
          ],
          copy: copyText([`Saldo JHT: ${fmt(j.saldo)}`, `Cair ${j.cair}%: ${fmt(j.jumlah)} − PPh ${fmt(j.pajak)} = ${fmt(j.bersih)}`]),
        };
      }
      const g = HK.bpjsGaji({ upah: v.upah, jkk: v.jkk, ikutKes: v.ikutKes, ikutTk: v.ikutTk, ikutJp: v.ikutJp, keluargaTambahan: v.tambahan });
      const P = g.pekerja, E = g.pemberi;
      return {
        head: { k: 'Potongan BPJS dari gaji per bulan', v: fmt(g.totalPekerja), s: `Ditanggung perusahaan <b>${fmt(g.totalPemberi)}</b> · total disetor ${fmt(g.total)}` },
        groups: [
          { title: 'Dipotong dari gaji (pekerja)', rows: [
            v.ikutKes ? L('BPJS Kesehatan 1%', fmt(-P.kes), 'minus', g.upah > B.kesBatas ? `dari batas upah ${fmt(B.kesBatas)}` : '') : null,
            P.kesTambahan ? L(`Keluarga tambahan ${g.tambahan} orang × 1%`, fmt(-P.kesTambahan), 'minus', 'orang tua, mertua, anak ke-4 dst.') : null,
            v.ikutTk ? L('Jaminan Hari Tua (JHT) 2%', fmt(-P.jht), 'minus') : null,
            P.jp ? L('Jaminan Pensiun (JP) 1%', fmt(-P.jp), 'minus', g.upah > B.jpBatas ? `dari batas upah ${fmt(B.jpBatas)}` : '') : null,
            L('Total potongan', fmt(-g.totalPekerja), 'total minus'),
            L('Gaji setelah potongan BPJS', fmt(g.gajiDiterima), 'total big', 'belum termasuk PPh 21'),
          ].filter(Boolean) },
          { title: 'Dibayar perusahaan', rows: [
            v.ikutKes ? L('BPJS Kesehatan 4%', fmt(E.kes)) : null,
            v.ikutTk ? L('JHT 3,7%', fmt(E.jht)) : null,
            E.jp ? L('Jaminan Pensiun 2%', fmt(E.jp)) : null,
            v.ikutTk ? L(`Jaminan Kecelakaan Kerja ${bp(g.tarifJkk)}`, fmt(E.jkk)) : null,
            v.ikutTk ? L('Jaminan Kematian 0,3%', fmt(E.jkm)) : null,
            L('Total iuran perusahaan', fmt(g.totalPemberi), 'total'),
          ].filter(Boolean) },
        ],
        notes: [
          `Upah = gaji pokok + tunjangan tetap. Batas upah BPJS Kesehatan ${fmt(B.kesBatas)}; batas upah Jaminan Pensiun ${fmt(B.jpBatas)} sejak Maret 2026. JHT, JKK, dan JKM tidak punya batas atas.`,
          'Jaminan Kehilangan Pekerjaan (JKP) tidak menambah potongan: iurannya dari pemerintah pusat dan rekomposisi iuran JKK/JKM.',
          'Cek gaji bersih setelah PPh 21 di <a href="kalkulator-gaji-bersih.html">Kalkulator Gaji Bersih</a>.',
        ],
        copy: copyText([`Potongan BPJS gaji ${fmt(g.upah)}: ${fmt(g.totalPekerja)}/bulan`, `Kesehatan ${fmt(P.kes + P.kesTambahan)} · JHT ${fmt(P.jht)} · JP ${fmt(P.jp)}`, `Iuran perusahaan: ${fmt(g.totalPemberi)}`]),
      };
    },
  };

  // ---------- jalan ----------
  let sholatBulan = null; // 'YYYY-MM' untuk tabel jadwal sholat bulanan
  document.querySelectorAll('[data-bulan]').forEach((btn) => btn.addEventListener('click', () => {
    if (!sholatBulan) return;
    const [y, m] = sholatBulan.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + Number(btn.dataset.bulan), 1));
    sholatBulan = d.toISOString().slice(0, 7);
    run();
  }));
  let touched = false;
  try { touched = !!localStorage.getItem(KEY); } catch (e) { /* abaikan */ }
  let lastCopy = '';
  function run() {
    const v = read();
    toggle(v);
    let view;
    try { view = VIEWS[calcId](v); }
    catch (e) {
      out.innerHTML = '<div class="rhead"><div class="k">Belum bisa dihitung</div><div class="s">Periksa kembali isian Anda.</div></div>';
      if (window.console) console.error(e);
      return;
    }
    render(view);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(snapshot())); } catch (e) { /* abaikan */ } }
  let timer = 0;
  form.addEventListener('input', () => { touched = true; clearTimeout(timer); timer = setTimeout(() => { run(); save(); }, 60); });
  form.addEventListener('change', () => { touched = true; run(); save(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  // Tombol di artikel yang mengisi formulir, misalnya data-isi="mode=kesehatan&tunggakan=6".
  document.querySelectorAll('[data-isi]').forEach((b) => b.addEventListener('click', () => {
    const isi = Object.fromEntries(new URLSearchParams(b.dataset.isi));
    apply(isi);
    form.querySelectorAll('[data-type="money"]').forEach(formatMoneyInput);
    touched = true; run(); save();
    form.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }));
  // Baris berbatas waktu (program keringanan) hilang sendiri setelah tanggal akhirnya lewat.
  document.querySelectorAll('[data-program]').forEach((w) => {
    const baris = [...w.querySelectorAll('[data-akhir]')];
    baris.forEach((x) => { x.hidden = x.dataset.akhir < tglLokal(); });
    if (baris.every((x) => x.hidden)) w.innerHTML = '<p>Semua program yang kami catat sudah berakhir. Cek program terbaru di Bapenda atau Samsat provinsi Anda.</p>';
  });
  const reset = document.querySelector('[data-reset]');
  if (reset) reset.addEventListener('click', () => { apply(DEFAULTS); try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ } touched = false; run(); });

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  out.addEventListener('click', (e) => {
    if (e.target.closest('[data-copy]')) {
      const done = () => toast('Rincian disalin. Tempel di WhatsApp atau catatan.');
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(lastCopy).then(done, () => fallbackCopy(lastCopy, done));
      else fallbackCopy(lastCopy, done);
    }
    if (e.target.closest('[data-print]')) window.print();
  });
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Gagal menyalin.'); }
    ta.remove();
  }

  // Golongan PNS: isi gaji pokok terendah saat golongan diganti (kalau pengguna belum mengubah manual).
  const gol = form.querySelector('[name="golongan"]');
  const gapokEl = form.querySelector('[name="gapok"]');
  if (gol && gapokEl && HK.RULES.pns.gapok) {
    let manual = false;
    gapokEl.addEventListener('input', () => { manual = true; });
    gol.addEventListener('change', () => {
      const r = HK.RULES.pns.gapok[gol.value];
      const hint = form.querySelector('[data-gapok-hint]');
      if (r && hint) hint.innerHTML = `Rentang ${gol.value} (PP 5/2024): <b>${fmt(r[0])}</b> – <b>${fmt(r[1])}</b>, tergantung masa kerja golongan. Lihat di SK atau slip gaji.`;
      if (r && !manual) { gapokEl.value = nf.format(r[0]); run(); }
    });
    const r0 = HK.RULES.pns.gapok[gol.value];
    const hint0 = form.querySelector('[data-gapok-hint]');
    if (r0 && hint0) hint0.innerHTML = `Rentang ${gol.value} (PP 5/2024): <b>${fmt(r0[0])}</b> – <b>${fmt(r0[1])}</b>, tergantung masa kerja golongan. Lihat di SK atau slip gaji.`;
  }

  form.querySelectorAll('[data-type="money"]').forEach(formatMoneyInput);
  run();
  // Imsakiyah: hitung mundur imsak/buka puasa diperbarui tiap 30 detik.
  if (calcId === 'imsakiyah' || calcId === 'sholat') {
    setInterval(() => { if (!document.hidden) run(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  }
})();
