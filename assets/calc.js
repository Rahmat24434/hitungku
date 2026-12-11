/*
 * Hitungku — mesin hitung (murni, tanpa DOM). Dipakai di browser (window.HK) dan di Node (module.exports).
 * Semua nominal dalam rupiah bulat. Tarif disimpan dalam basis poin (1% = 100 bp) supaya tidak ada galat pecahan.
 * Setiap angka aturan diberi sumber; perbarui di objek RULES bila ada peraturan baru.
 */
(function (root) {
  'use strict';

  const RULES = {
    updated: '2026-12-12',
    // PTKP setahun — UU PPh Pasal 7 jo. PMK 101/PMK.010/2016 (belum berubah per Desember 2026).
    ptkp: { self: 54000000, kawin: 4500000, tanggungan: 4500000, maxTanggungan: 3 },
    // Kategori TER bulanan per status PTKP — PP 58/2023 Pasal 2 ayat (4).
    terCat: { 'TK/0': 'A', 'TK/1': 'A', 'K/0': 'A', 'TK/2': 'B', 'TK/3': 'B', 'K/1': 'B', 'K/2': 'B', 'K/3': 'C' },
    // Tabel TER bulanan — Lampiran PP 58/2023. [batas atas penghasilan bruto sebulan, tarif bp]; null = tak terbatas.
    ter: {
      A: [[5400000, 0], [5650000, 25], [5950000, 50], [6300000, 75], [6750000, 100], [7500000, 125], [8550000, 150], [9650000, 175], [10050000, 200], [10350000, 225], [10700000, 250], [11050000, 300], [11600000, 350], [12500000, 400], [13750000, 500], [15100000, 600], [16950000, 700], [19750000, 800], [24150000, 900], [26450000, 1000], [28000000, 1100], [30050000, 1200], [32400000, 1300], [35400000, 1400], [39100000, 1500], [43850000, 1600], [47800000, 1700], [51400000, 1800], [56300000, 1900], [62200000, 2000], [68600000, 2100], [77500000, 2200], [89000000, 2300], [103000000, 2400], [125000000, 2500], [157000000, 2600], [206000000, 2700], [337000000, 2800], [454000000, 2900], [550000000, 3000], [695000000, 3100], [910000000, 3200], [1400000000, 3300], [null, 3400]],
      B: [[6200000, 0], [6500000, 25], [6850000, 50], [7300000, 75], [9200000, 100], [10750000, 150], [11250000, 200], [11600000, 250], [12600000, 300], [13600000, 400], [14950000, 500], [16400000, 600], [18450000, 700], [21850000, 800], [26000000, 900], [27700000, 1000], [29350000, 1100], [31450000, 1200], [33950000, 1300], [37100000, 1400], [41100000, 1500], [45800000, 1600], [49500000, 1700], [53800000, 1800], [58500000, 1900], [64000000, 2000], [71000000, 2100], [80000000, 2200], [93000000, 2300], [109000000, 2400], [129000000, 2500], [163000000, 2600], [211000000, 2700], [374000000, 2800], [459000000, 2900], [555000000, 3000], [704000000, 3100], [957000000, 3200], [1405000000, 3300], [null, 3400]],
      C: [[6600000, 0], [6950000, 25], [7350000, 50], [7800000, 75], [8850000, 100], [9800000, 125], [10950000, 150], [11200000, 175], [12050000, 200], [12950000, 300], [14150000, 400], [15550000, 500], [17050000, 600], [19500000, 700], [22700000, 800], [26600000, 900], [28100000, 1000], [30100000, 1100], [32600000, 1200], [35400000, 1300], [38900000, 1400], [43000000, 1500], [47400000, 1600], [51200000, 1700], [55800000, 1800], [60400000, 1900], [66700000, 2000], [74500000, 2100], [83200000, 2200], [95600000, 2300], [110000000, 2400], [134000000, 2500], [169000000, 2600], [221000000, 2700], [390000000, 2800], [463000000, 2900], [561000000, 3000], [709000000, 3100], [965000000, 3200], [1419000000, 3300], [null, 3400]],
    },
    // Tarif Pasal 17 ayat (1) huruf a UU PPh (UU HPP) — [batas atas lapisan PKP setahun, tarif bp].
    pasal17: [[60000000, 500], [250000000, 1500], [500000000, 2500], [5000000000, 3000], [null, 3500]],
    // Biaya jabatan — PMK 168/2023 Pasal 10 ayat (2).
    biayaJabatan: { bp: 500, maxBulan: 500000, maxTahun: 6000000 },
    // BPJS — PP 44/45/46 Tahun 2015, Perpres 64/2020 & 59/2024; batas upah JP dari BPJS Ketenagakerjaan.
    bpjs: {
      kesPekerja: 100, kesPemberi: 400, kesBatas: 12000000,
      jhtPekerja: 200, jhtPemberi: 370,
      jpPekerja: 100, jpPemberi: 200, jpBatas: 10547400,
      jkm: 30,
      jkk: { 'sangat-rendah': 24, rendah: 54, sedang: 89, tinggi: 127, 'sangat-tinggi': 174 },
    },
    // Tarif PPh 21 final atas uang pesangon — PP 68/2009 (lapisan kumulatif).
    pesangonTax: [[50000000, 0], [100000000, 500], [500000000, 1500], [null, 2500]],
    // PP 35/2021 Pasal 40 ayat (2) dan (3).
    pesangonTabel: [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [null, 9]],
    upmkTabel: [[3, 0], [6, 2], [9, 3], [12, 4], [15, 5], [18, 6], [21, 7], [24, 8], [null, 10]],
    // PNS — PP 5/2024 (gaji pokok), Perpres 12/2006 (tunjangan umum), PP 8/2024 (pensiun pokok terendah).
    pns: {
      gapok: {
        'I/a': [1685700, 2522600], 'I/b': [1840800, 2670700], 'I/c': [1918700, 2783700], 'I/d': [1999900, 2901400],
        'II/a': [2184000, 3643400], 'II/b': [2385000, 3797500], 'II/c': [2485900, 3958200], 'II/d': [2591100, 4125600],
        'III/a': [2785700, 4575200], 'III/b': [2903600, 4768800], 'III/c': [3026400, 4970500], 'III/d': [3154400, 5180700],
        'IV/a': [3287800, 5399900], 'IV/b': [3426900, 5628300], 'IV/c': [3571900, 5866400], 'IV/d': [3723000, 6114500], 'IV/e': [3880400, 6373200],
      },
      tunjUmum: { I: 175000, II: 180000, III: 185000, IV: 190000 },
      pasanganBp: 1000, anakBp: 200, maxAnak: 3, // PP 51/1992 (perubahan PP 7/1977): istri/suami 10%, anak 2% maks. 3 anak
      berasPerJiwa: 72420,
      iwpBp: 800, bpjsBp: 100, bpjsBatas: 12000000, taperaBp: 250,
      pensiunBpPerTahun: 250, pensiunMaxBp: 7500, pensiunMinBp: 4000, pensiunTerendah: 1748100,
    },
    // Lembur — PP 35/2021 Pasal 31–32.
    lembur: { pembagiJam: 173 },
    // Hari raya 2027 — SKB 3 Menteri No. 1205, 3, dan 2 Tahun 2026.
    hariRaya2027: [
      { id: 'idulfitri', nama: 'Idulfitri 1448 H', tanggal: '2027-03-10' },
      { id: 'nyepi', nama: 'Hari Suci Nyepi', tanggal: '2027-03-08' },
      { id: 'waisak', nama: 'Hari Raya Waisak', tanggal: '2027-05-20' },
      { id: 'imlek', nama: 'Tahun Baru Imlek', tanggal: '2027-02-06' },
      { id: 'natal', nama: 'Natal', tanggal: '2027-12-25' },
    ],
  };

  // ---------- util ----------
  const n = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const s = String(v == null ? '' : v).replace(/[^\d,-]/g, '').replace(',', '.');
    const x = parseFloat(s);
    return Number.isFinite(x) ? x : 0;
  };
  const rp = (v) => Math.round(n(v));
  const pct = (amount, bp) => Math.floor((amount * bp) / 10000);
  const floorK = (v) => Math.floor(v / 1000) * 1000;
  const STATUSES = Object.keys(RULES.terCat);

  function ptkpSetahun(status) {
    const P = RULES.ptkp;
    const m = /^(TK|K)\/(\d)$/.exec(status || 'TK/0');
    if (!m) throw new Error('Status PTKP tidak dikenal: ' + status);
    const t = Math.min(Number(m[2]), P.maxTanggungan);
    return P.self + (m[1] === 'K' ? P.kawin : 0) + t * P.tanggungan;
  }

  function terKategori(status) {
    const c = RULES.terCat[status];
    if (!c) throw new Error('Status PTKP tidak dikenal: ' + status);
    return c;
  }

  /** Tarif TER (bp) untuk penghasilan bruto sebulan. */
  function terTarif(kategori, bruto) {
    for (const [upTo, bp] of RULES.ter[kategori]) if (upTo === null || bruto <= upTo) return bp;
    return RULES.ter[kategori][RULES.ter[kategori].length - 1][1];
  }

  /** PPh 21 masa Januari–November (TER bulanan). */
  function pph21Ter(status, bruto) {
    const kategori = terKategori(status);
    const bp = terTarif(kategori, bruto);
    return { kategori, bp, pajak: pct(bruto, bp) };
  }

  /** Pajak progresif berlapis: lapisan [batas atas kumulatif, bp]. */
  function progresif(jumlah, lapisan) {
    let sisa = Math.max(0, jumlah), bawah = 0, total = 0;
    const rincian = [];
    for (const [atas, bp] of lapisan) {
      if (sisa <= 0) break;
      const lebar = atas === null ? sisa : Math.min(sisa, atas - bawah);
      const pajak = pct(lebar, bp);
      rincian.push({ dari: bawah, sampai: atas, dasar: lebar, bp, pajak });
      total += pajak;
      sisa -= lebar;
      if (atas !== null) bawah = atas;
    }
    return { total, rincian };
  }

  /** Premi yang dibayar pemberi kerja dan menjadi tambahan penghasilan bruto (JKK, JKM, BPJS Kesehatan). */
  function premiPemberiKerja(o) {
    const B = RULES.bpjs;
    const upah = rp(o.upahBpjs);
    const jkk = o.ikutBpjsTk ? pct(upah, B.jkk[o.jkk || 'sangat-rendah'] || B.jkk['sangat-rendah']) : 0;
    const jkm = o.ikutBpjsTk ? pct(upah, B.jkm) : 0;
    const kes = o.ikutBpjsKes ? pct(Math.min(upah, B.kesBatas), B.kesPemberi) : 0;
    return { jkk, jkm, kes, total: jkk + jkm + kes };
  }

  /** Iuran yang dipotong dari gaji pekerja. */
  function iuranPekerja(o) {
    const B = RULES.bpjs;
    const upah = rp(o.upahBpjs);
    const kes = o.ikutBpjsKes ? pct(Math.min(upah, B.kesBatas), B.kesPekerja) : 0;
    const jht = o.ikutBpjsTk && o.ikutJht !== false ? pct(upah, B.jhtPekerja) : 0;
    const jp = o.ikutBpjsTk && o.ikutJp !== false ? pct(Math.min(upah, B.jpBatas), B.jpPekerja) : 0;
    return { kes, jht, jp, total: kes + jht + jp };
  }

  function iuranPemberiKerjaLain(o) {
    const B = RULES.bpjs;
    const upah = rp(o.upahBpjs);
    const jht = o.ikutBpjsTk && o.ikutJht !== false ? pct(upah, B.jhtPemberi) : 0;
    const jp = o.ikutBpjsTk && o.ikutJp !== false ? pct(Math.min(upah, B.jpBatas), B.jpPemberi) : 0;
    return { jht, jp, total: jht + jp };
  }

  /**
   * Simulasi PPh 21 pegawai tetap setahun penuh (Januari–Desember).
   * o: { status, gaji, tunjanganTetap, tidakTetap (per bulan, rutin), ikutBpjsKes, ikutBpjsTk, ikutJht, ikutJp, jkk,
   *      tambahan: [{bulan: 1..12, jumlah}] (THR/bonus), zakatBulanan }
   */
  function pph21Setahun(o) {
    const gaji = rp(o.gaji), tetap = rp(o.tunjanganTetap), tidakTetap = rp(o.tidakTetap);
    const upahBpjs = gaji + tetap;
    // premiBulanan / iuranPensiunBulanan boleh diisi langsung (mis. bila tarif JKK atau dasar upah berbeda).
    const premi = o.premiBulanan !== undefined ? { jkk: 0, jkm: 0, kes: 0, total: rp(o.premiBulanan) } : premiPemberiKerja({ ...o, upahBpjs });
    const iuran = o.iuranPensiunBulanan !== undefined ? { kes: 0, jht: rp(o.iuranPensiunBulanan), jp: 0, total: rp(o.iuranPensiunBulanan) } : iuranPekerja({ ...o, upahBpjs });
    const tambahanPerBulan = new Array(13).fill(0);
    for (const t of o.tambahan || []) if (t && t.bulan >= 1 && t.bulan <= 12) tambahanPerBulan[t.bulan] += rp(t.jumlah);
    const zakat = rp(o.zakatBulanan);
    const bulan = [];
    let brutoSetahun = 0, dipotong = 0;
    for (let b = 1; b <= 12; b++) {
      const bruto = gaji + tetap + tidakTetap + premi.total + tambahanPerBulan[b];
      brutoSetahun += bruto;
      if (b < 12) {
        const t = pph21Ter(o.status, bruto);
        dipotong += t.pajak;
        bulan.push({ bulan: b, bruto, tambahan: tambahanPerBulan[b], bp: t.bp, pajak: t.pajak });
      } else {
        bulan.push({ bulan: b, bruto, tambahan: tambahanPerBulan[b], bp: null, pajak: 0 });
      }
    }
    const biayaJabatan = Math.min(pct(brutoSetahun, RULES.biayaJabatan.bp), RULES.biayaJabatan.maxTahun);
    const iuranPensiun = (iuran.jht + iuran.jp) * 12;
    const zakatSetahun = zakat * 12;
    const neto = brutoSetahun - biayaJabatan - iuranPensiun - zakatSetahun;
    const ptkp = ptkpSetahun(o.status);
    const pkp = Math.max(0, floorK(neto - ptkp));
    const terutang = progresif(pkp, RULES.pasal17);
    const desember = terutang.total - dipotong;
    bulan[11].pajak = desember;
    return {
      kategori: terKategori(o.status), premi, iuran, bulan, brutoSetahun, biayaJabatan, iuranPensiun, zakatSetahun,
      neto, ptkp, pkp, terutang: terutang.total, lapisan: terutang.rincian, dipotongJanNov: dipotong, desember,
      totalPajak: terutang.total,
    };
  }

  /** Gaji bersih satu bulan (masa Januari–November, TER). */
  function gajiBersih(o) {
    const gaji = rp(o.gaji), tetap = rp(o.tunjanganTetap), tidakTetap = rp(o.tidakTetap);
    const upahBpjs = gaji + tetap;
    const premi = premiPemberiKerja({ ...o, upahBpjs });
    const iuran = iuranPekerja({ ...o, upahBpjs });
    const lain = iuranPemberiKerjaLain({ ...o, upahBpjs });
    const brutoPajak = gaji + tetap + tidakTetap + premi.total;
    const pph = o.hitungPph === false ? { kategori: terKategori(o.status), bp: 0, pajak: 0 } : pph21Ter(o.status, brutoPajak);
    const diterimaKotor = gaji + tetap + tidakTetap;
    const potongan = iuran.total + pph.pajak;
    const setahun = o.hitungPph === false ? null : pph21Setahun({ ...o, tambahan: [] });
    return {
      upahBpjs, premi, iuran, iuranPemberi: lain, brutoPajak, pph, diterimaKotor, potongan,
      bersih: diterimaKotor - potongan,
      biayaPemberiKerja: diterimaKotor + premi.total + lain.total,
      pajakRataRata: setahun ? Math.round(setahun.totalPajak / 12) : 0,
      bersihRataRata: setahun ? diterimaKotor - iuran.total - Math.round(setahun.totalPajak / 12) : diterimaKotor - iuran.total,
    };
  }

  // ---------- tanggal ----------
  function parseTanggal(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }
  /** Jumlah bulan penuh dari tanggal mulai sampai tanggal akhir. */
  function bulanPenuh(mulai, akhir) {
    const a = parseTanggal(mulai), b = parseTanggal(akhir);
    if (!a || !b) return 0;
    let bln = (b.y - a.y) * 12 + (b.m - a.m);
    if (b.d < a.d) bln -= 1;
    return Math.max(0, bln);
  }
  function geserHari(s, hari) {
    const t = parseTanggal(s);
    const d = new Date(Date.UTC(t.y, t.m - 1, t.d + hari));
    return d.toISOString().slice(0, 10);
  }

  /**
   * THR keagamaan pekerja swasta — Permenaker 6/2016 & SE Menaker M/3/HK.04.00/III/2026.
   * o: { jenis: 'bulanan'|'harian'|'satuan', masaKerjaBulan, upah (sebulan / rata-rata), status, gajiBulanItu, premiBulanan }
   */
  function thr(o) {
    const masa = Math.max(0, Math.floor(n(o.masaKerjaBulan)));
    const upah = rp(o.upah);
    let besaran = 0, keterangan = '';
    if (masa < 1) {
      besaran = 0; keterangan = 'Belum berhak: masa kerja kurang dari 1 bulan.';
    } else if (o.jenis === 'harian' || o.jenis === 'satuan') {
      besaran = upah;
      keterangan = masa >= 12
        ? 'Masa kerja ≥ 12 bulan: 1 bulan upah = rata-rata upah 12 bulan terakhir.'
        : (o.jenis === 'harian'
          ? 'Masa kerja < 12 bulan: 1 bulan upah = rata-rata upah tiap bulan selama masa kerja.'
          : 'Upah satuan hasil: 1 bulan upah = rata-rata upah 12 bulan terakhir.');
    } else if (masa >= 12) {
      besaran = upah; keterangan = 'Masa kerja ≥ 12 bulan: THR = 1 bulan upah.';
    } else {
      besaran = Math.floor((masa * upah) / 12);
      keterangan = `Masa kerja ${masa} bulan: THR = ${masa}/12 × 1 bulan upah.`;
    }
    let pajak = null;
    if (o.status && besaran > 0) {
      const dasar = rp(o.gajiBulanItu) + rp(o.premiBulanan);
      const tanpa = pph21Ter(o.status, dasar);
      const dengan = pph21Ter(o.status, dasar + besaran);
      pajak = {
        brutoTanpa: dasar, brutoDengan: dasar + besaran,
        bpTanpa: tanpa.bp, bpDengan: dengan.bp,
        pphTanpa: tanpa.pajak, pphDengan: dengan.pajak,
        tambahan: dengan.pajak - tanpa.pajak,
      };
    }
    return { masa, besaran, keterangan, pajak, bersih: besaran - (pajak ? pajak.tambahan : 0) };
  }

  /** THR / gaji ke-13 ASN: jumlah komponen. Pajaknya ditanggung pemerintah. */
  function thrAsn(o) {
    const gapok = rp(o.gapok);
    const pasangan = o.pasangan ? pct(gapok, RULES.pns.pasanganBp) : 0;
    const anak = Math.min(Math.max(0, Math.floor(n(o.anak))), RULES.pns.maxAnak);
    const tAnak = anak * pct(gapok, RULES.pns.anakBp);
    const jiwa = 1 + (o.pasangan ? 1 : 0) + anak;
    const pangan = o.pangan === false ? 0 : jiwa * RULES.pns.berasPerJiwa;
    const jabatan = rp(o.tunjJabatan);
    const kinerjaPenuh = rp(o.tunjKinerja);
    const persen = Math.min(100, Math.max(0, n(o.persenKinerja === undefined ? 100 : o.persenKinerja)));
    const kinerja = Math.floor((kinerjaPenuh * persen) / 100);
    const total = gapok + pasangan + tAnak + pangan + jabatan + kinerja;
    return { gapok, pasangan, anak: tAnak, jumlahAnak: anak, jiwa, pangan, jabatan, kinerja, persen, total };
  }

  /** Gaji PNS sebulan. */
  function gajiPns(o) {
    const P = RULES.pns;
    const gol = String(o.golongan || 'III/a');
    const rumpun = gol.split('/')[0];
    const gapok = rp(o.gapok);
    const pasangan = o.pasangan ? pct(gapok, P.pasanganBp) : 0;
    const anak = Math.min(Math.max(0, Math.floor(n(o.anak))), P.maxAnak);
    const tAnak = anak * pct(gapok, P.anakBp);
    const keluarga = pasangan + tAnak;
    const jiwa = 1 + (o.pasangan ? 1 : 0) + anak;
    const pangan = jiwa * P.berasPerJiwa;
    const jabatan = o.jenisJabatan === 'umum' ? (P.tunjUmum[rumpun] || 0) : rp(o.tunjJabatan);
    const kinerja = rp(o.tunjKinerja);
    const lain = rp(o.tunjLain);
    const kotor = gapok + keluarga + pangan + jabatan + kinerja + lain;
    const iwp = o.iwp === false ? 0 : pct(gapok + keluarga, P.iwpBp);
    const dasarBpjs = Math.min(gapok + keluarga + jabatan + kinerja, P.bpjsBatas);
    const bpjs = pct(dasarBpjs, P.bpjsBp);
    const tapera = o.tapera ? pct(gapok, P.taperaBp) : 0;
    const potonganLain = rp(o.potonganLain);
    const potongan = iwp + bpjs + tapera + potonganLain;
    const range = P.gapok[gol] || null;
    return { golongan: gol, gapok, range, pasangan, tAnak, jumlahAnak: anak, keluarga, jiwa, pangan, jabatan, kinerja, lain, kotor, iwp, dasarBpjs, bpjs, tapera, potonganLain, potongan, bersih: kotor - potongan };
  }

  /** Perkiraan pensiun pokok PNS — UU 11/1969 & PP 8/2024. */
  function pensiunPns(o) {
    const P = RULES.pns;
    const dasar = rp(o.gapokTerakhir);
    const tahun = Math.max(0, Math.floor(n(o.masaTahun)));
    const bulan = Math.min(11, Math.max(0, Math.floor(n(o.masaBulan))));
    const masa = tahun + bulan / 12;
    const bpMentah = Math.round(masa * P.pensiunBpPerTahun);
    const bp = Math.min(P.pensiunMaxBp, Math.max(P.pensiunMinBp, bpMentah));
    let pokok = pct(dasar, bp);
    const naikKeTerendah = pokok < P.pensiunTerendah;
    if (naikKeTerendah) pokok = P.pensiunTerendah;
    const pasangan = o.pasangan ? pct(pokok, P.pasanganBp) : 0;
    const anak = Math.min(Math.max(0, Math.floor(n(o.anak))), P.maxAnak);
    const tAnak = anak * pct(pokok, P.anakBp);
    return { dasar, masa, tahun, bulan, bpMentah, bp, pokok, naikKeTerendah, pasangan, tAnak, jumlahAnak: anak, total: pokok + pasangan + tAnak };
  }

  // ---------- pesangon ----------
  const ALASAN_PHK = {
    'efisiensi-rugi': { label: 'Efisiensi karena perusahaan rugi', pasal: 'Pasal 43 ayat (1)', pesangon: 0.5, upmk: 1 },
    'efisiensi-cegah': { label: 'Efisiensi untuk mencegah kerugian', pasal: 'Pasal 43 ayat (2)', pesangon: 1, upmk: 1 },
    'tutup-rugi': { label: 'Perusahaan tutup karena rugi 2 tahun berturut-turut', pasal: 'Pasal 44 ayat (1)', pesangon: 0.5, upmk: 1 },
    'tutup-bukan-rugi': { label: 'Perusahaan tutup bukan karena rugi', pasal: 'Pasal 44 ayat (2)', pesangon: 1, upmk: 1 },
    'penggabungan': { label: 'Penggabungan/peleburan/pemisahan, pekerja tidak bersedia lanjut', pasal: 'Pasal 41', pesangon: 1, upmk: 1 },
    'pengambilalihan': { label: 'Pengambilalihan perusahaan', pasal: 'Pasal 42 ayat (1)', pesangon: 1, upmk: 1 },
    'pengambilalihan-syarat': { label: 'Pengambilalihan + syarat kerja berubah, pekerja menolak', pasal: 'Pasal 42 ayat (2)', pesangon: 0.5, upmk: 1 },
    'force-majeure-tutup': { label: 'Keadaan memaksa (force majeure), perusahaan tutup', pasal: 'Pasal 45 ayat (1)', pesangon: 0.5, upmk: 1 },
    'force-majeure': { label: 'Keadaan memaksa, perusahaan tidak tutup', pasal: 'Pasal 45 ayat (2)', pesangon: 0.75, upmk: 1 },
    'pkpu-rugi': { label: 'Penundaan kewajiban pembayaran utang (PKPU) karena rugi', pasal: 'Pasal 46 ayat (1)', pesangon: 0.5, upmk: 1 },
    'pkpu': { label: 'PKPU bukan karena rugi', pasal: 'Pasal 46 ayat (2)', pesangon: 1, upmk: 1 },
    'pailit': { label: 'Perusahaan pailit', pasal: 'Pasal 47', pesangon: 0.5, upmk: 1 },
    'pengusaha-melanggar': { label: 'Pekerja minta PHK karena pengusaha berbuat salah (mis. menganiaya, tidak bayar upah 3 bulan)', pasal: 'Pasal 48', pesangon: 1, upmk: 1 },
    'sp-pelanggaran': { label: 'Pekerja melanggar aturan kerja setelah SP 1–3', pasal: 'Pasal 52 ayat (1)', pesangon: 0.5, upmk: 1 },
    'sakit': { label: 'Sakit berkepanjangan/cacat akibat kecelakaan kerja > 12 bulan', pasal: 'Pasal 55 ayat (2)', pesangon: 2, upmk: 1 },
    'pensiun': { label: 'Memasuki usia pensiun', pasal: 'Pasal 56', pesangon: 1.75, upmk: 1 },
    'meninggal': { label: 'Pekerja meninggal dunia (dibayar ke ahli waris)', pasal: 'Pasal 57', pesangon: 2, upmk: 1 },
    'ditahan': { label: 'Pekerja ditahan pihak berwajib (tidak merugikan perusahaan)', pasal: 'Pasal 54 ayat (1)', pesangon: 0, upmk: 1 },
    'resign': { label: 'Mengundurkan diri atas kemauan sendiri', pasal: 'Pasal 50', pesangon: 0, upmk: 0, pisah: true },
    'mangkir': { label: 'Mangkir 5 hari kerja berturut-turut (dikualifikasi mengundurkan diri)', pasal: 'Pasal 51', pesangon: 0, upmk: 0, pisah: true },
    'pelanggaran-mendesak': { label: 'Pelanggaran bersifat mendesak', pasal: 'Pasal 52 ayat (2)', pesangon: 0, upmk: 0, pisah: true },
  };

  function lookupBulan(tabel, tahunKerja) {
    for (const [batas, bulan] of tabel) if (batas === null || tahunKerja < batas) return bulan;
    return tabel[tabel.length - 1][1];
  }

  /** Pesangon PHK — PP 35/2021, pajak final PP 68/2009. */
  function pesangon(o) {
    const alasan = ALASAN_PHK[o.alasan] || ALASAN_PHK['efisiensi-cegah'];
    const upah = rp(o.upah);
    const tahun = Math.max(0, Math.floor(n(o.masaTahun)));
    const bulan = Math.min(11, Math.max(0, Math.floor(n(o.masaBulan))));
    const masa = tahun + bulan / 12;
    const blnPesangon = lookupBulan(RULES.pesangonTabel, masa);
    const blnUpmk = lookupBulan(RULES.upmkTabel, masa);
    const uangPesangon = Math.round(blnPesangon * alasan.pesangon * upah);
    const uangUpmk = Math.round(blnUpmk * alasan.upmk * upah);
    const pembagi = Number(o.hariKerja) === 6 ? 25 : 21;
    const upahSehari = Math.floor(upah / pembagi);
    const cuti = Math.max(0, Math.floor(n(o.sisaCuti))) * upahSehari;
    const ongkos = rp(o.ongkosPulang);
    const uph = cuti + ongkos;
    const pisah = alasan.pisah ? rp(o.uangPisah) : 0;
    const bruto = uangPesangon + uangUpmk + uph + pisah;
    const pajak = progresif(bruto, RULES.pesangonTax);
    return {
      alasan, masa, tahun, bulan, upah, blnPesangon, blnUpmk, uangPesangon, uangUpmk, pembagi, upahSehari, cuti, ongkos, uph, pisah,
      bruto, pajak: pajak.total, lapisanPajak: pajak.rincian, bersih: bruto - pajak.total,
    };
  }

  /** Uang kompensasi berakhirnya PKWT — PP 35/2021 Pasal 16. */
  function kompensasiPkwt(o) {
    const masa = Math.max(0, Math.floor(n(o.masaBulan)));
    const upah = rp(o.upah);
    return { masa, upah, besaran: masa >= 1 ? Math.floor((masa * upah) / 12) : 0 };
  }

  /** Upah lembur — PP 35/2021 Pasal 31–32. */
  function lembur(o) {
    const pokokTetap = rp(o.upahTetap);
    const tidakTetap = rp(o.tunjTidakTetap);
    const total = pokokTetap + tidakTetap;
    let dasar = pokokTetap, catatanDasar = 'Dasar = gaji pokok + tunjangan tetap.';
    if (tidakTetap > 0 && pokokTetap < 0.75 * total) {
      dasar = Math.floor(0.75 * total);
      catatanDasar = 'Gaji pokok + tunjangan tetap < 75% dari seluruh upah, maka dasar = 75% × seluruh upah.';
    } else if (tidakTetap > 0) {
      catatanDasar = 'Dasar = gaji pokok + tunjangan tetap (sudah ≥ 75% dari seluruh upah).';
    }
    const sejam = dasar / RULES.lembur.pembagiJam;
    const jam = Math.max(0, Math.floor(n(o.jam)));
    const pola = [];
    if (o.hari === 'libur') {
      let tiers;
      if (Number(o.sistem) === 6 && o.terpendek) tiers = [[5, 2], [1, 3], [3, 4]];
      else if (Number(o.sistem) === 6) tiers = [[7, 2], [1, 3], [3, 4]];
      else tiers = [[8, 2], [1, 3], [3, 4]];
      let sisa = jam, ke = 1;
      for (const [banyak, kali] of tiers) {
        if (sisa <= 0) break;
        const ambil = Math.min(sisa, banyak);
        pola.push({ dari: ke, sampai: ke + ambil - 1, jam: ambil, kali });
        sisa -= ambil; ke += ambil;
      }
      if (sisa > 0) pola.push({ dari: ke, sampai: ke + sisa - 1, jam: sisa, kali: 4, lebih: true });
    } else {
      if (jam >= 1) pola.push({ dari: 1, sampai: 1, jam: 1, kali: 1.5 });
      if (jam >= 2) pola.push({ dari: 2, sampai: jam, jam: jam - 1, kali: 2 });
    }
    let perHari = 0;
    for (const p of pola) { p.upah = Math.round(p.jam * p.kali * sejam); perHari += p.upah; }
    const kali = Math.max(1, Math.floor(n(o.berapaKali) || 1));
    const batasHarian = o.hari === 'libur' ? null : 4;
    return { dasar, catatanDasar, sejam, jam, pola, perHari, kali, total: perHari * kali, melebihiBatas: batasHarian !== null && jam > batasHarian };
  }

  /** Simulasi kredit/KPR: anuitas (bunga efektif, dengan opsi fixed lalu floating) atau flat. */
  function kpr(o) {
    const harga = rp(o.harga);
    const dp = o.dpMode === 'rp' ? rp(o.dp) : Math.round((harga * n(o.dp)) / 100);
    const pokok = Math.max(0, harga - dp);
    const tenorBulan = Math.max(1, Math.round(n(o.tenorTahun) * 12));
    const bungaFixed = n(o.bungaFixed);
    const fixedBulan = Math.min(tenorBulan, Math.max(0, Math.round(n(o.fixedTahun) * 12)));
    const bungaFloat = o.bungaFloat === '' || o.bungaFloat === undefined || o.bungaFloat === null ? bungaFixed : n(o.bungaFloat);
    const tahunan = [];
    let totalBayar = 0, totalBunga = 0;
    let cicilanAwal = 0, cicilanFloat = null;
    if (o.jenis === 'flat') {
      const bungaBulan = (pokok * bungaFixed) / 100 / 12;
      const cicilan = pokok / tenorBulan + bungaBulan;
      cicilanAwal = Math.ceil(cicilan);
      totalBunga = Math.round(bungaBulan * tenorBulan);
      totalBayar = pokok + totalBunga;
      let sisa = pokok;
      for (let t = 1; t <= Math.ceil(tenorBulan / 12); t++) {
        const bln = Math.min(12, tenorBulan - (t - 1) * 12);
        const pokokTahun = (pokok / tenorBulan) * bln;
        sisa -= pokokTahun;
        tahunan.push({ tahun: t, cicilan: cicilanAwal, pokok: Math.round(pokokTahun), bunga: Math.round(bungaBulan * bln), sisa: Math.max(0, Math.round(sisa)) });
      }
    } else {
      let sisa = pokok;
      let cicilan = 0;
      let acc = { pokok: 0, bunga: 0, bayar: 0 };
      const adaFloat = fixedBulan > 0 && fixedBulan < tenorBulan;
      for (let b = 1; b <= tenorBulan; b++) {
        const rTahun = adaFloat && b > fixedBulan ? bungaFloat : bungaFixed;
        const r = rTahun / 100 / 12;
        if (b === 1 || (adaFloat && b === fixedBulan + 1)) {
          const sisaBln = tenorBulan - b + 1;
          cicilan = r === 0 ? sisa / sisaBln : (sisa * r) / (1 - Math.pow(1 + r, -sisaBln));
          if (b === 1) cicilanAwal = Math.round(cicilan);
          else cicilanFloat = Math.round(cicilan);
        }
        const bunga = sisa * r;
        const pokokBayar = Math.min(sisa, cicilan - bunga);
        sisa -= pokokBayar;
        acc.pokok += pokokBayar; acc.bunga += bunga; acc.bayar += pokokBayar + bunga;
        totalBunga += bunga; totalBayar += pokokBayar + bunga;
        if (b % 12 === 0 || b === tenorBulan) {
          tahunan.push({ tahun: Math.ceil(b / 12), cicilan: Math.round(acc.bayar / (b % 12 === 0 ? 12 : b % 12)), pokok: Math.round(acc.pokok), bunga: Math.round(acc.bunga), sisa: Math.max(0, Math.round(sisa)) });
          acc = { pokok: 0, bunga: 0, bayar: 0 };
        }
      }
      totalBunga = Math.round(totalBunga); totalBayar = Math.round(totalBayar);
      if (!adaFloat) cicilanFloat = null;
    }
    const penghasilan = rp(o.penghasilan);
    return {
      harga, dp, pokok, tenorBulan, jenis: o.jenis === 'flat' ? 'flat' : 'anuitas', bungaFixed, bungaFloat, fixedBulan,
      cicilanAwal, cicilanFloat, totalBunga, totalBayar, tahunan,
      rasio: penghasilan > 0 ? Math.max(cicilanAwal, cicilanFloat || 0) / penghasilan : null,
    };
  }

  const api = {
    RULES, STATUSES, ALASAN_PHK, n, rp, pct, floorK,
    ptkpSetahun, terKategori, terTarif, pph21Ter, progresif, premiPemberiKerja, iuranPekerja, iuranPemberiKerjaLain,
    pph21Setahun, gajiBersih, thr, thrAsn, gajiPns, pensiunPns, pesangon, kompensasiPkwt, lembur, kpr,
    bulanPenuh, geserHari, parseTanggal,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HK = api;
})(typeof self !== 'undefined' ? self : this);
