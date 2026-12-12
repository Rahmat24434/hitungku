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
    // Libur nasional & cuti bersama — SKB 3 Menteri No. 1205, 3, dan 2 Tahun 2026 (2027) dan SKB 2026 (Desember 2026).
    liburCakupan: ['2026-12-01', '2027-12-31'],
    libur: [
      { t: '2026-12-24', jenis: 'cuti', nama: 'Cuti bersama Natal' },
      { t: '2026-12-25', jenis: 'libur', nama: 'Kelahiran Yesus Kristus (Natal)' },
      { t: '2027-01-01', jenis: 'libur', nama: 'Tahun Baru 2027 Masehi' },
      { t: '2027-01-05', jenis: 'libur', nama: 'Isra Mikraj Nabi Muhammad SAW' },
      { t: '2027-02-05', jenis: 'cuti', nama: 'Cuti bersama Tahun Baru Imlek' },
      { t: '2027-02-06', jenis: 'libur', nama: 'Tahun Baru Imlek 2578 Kongzili' },
      { t: '2027-03-08', jenis: 'libur', nama: 'Hari Suci Nyepi Tahun Baru Saka 1949' },
      { t: '2027-03-09', jenis: 'cuti', nama: 'Cuti bersama Idulfitri' },
      { t: '2027-03-10', jenis: 'libur', nama: 'Idulfitri 1448 Hijriah' },
      { t: '2027-03-11', jenis: 'libur', nama: 'Idulfitri 1448 Hijriah' },
      { t: '2027-03-12', jenis: 'cuti', nama: 'Cuti bersama Idulfitri' },
      { t: '2027-03-15', jenis: 'cuti', nama: 'Cuti bersama Idulfitri' },
      { t: '2027-03-25', jenis: 'cuti', nama: 'Cuti bersama Wafat Yesus Kristus' },
      { t: '2027-03-26', jenis: 'libur', nama: 'Wafat Yesus Kristus' },
      { t: '2027-03-28', jenis: 'libur', nama: 'Kebangkitan Yesus Kristus (Paskah)' },
      { t: '2027-05-01', jenis: 'libur', nama: 'Hari Buruh Internasional' },
      { t: '2027-05-06', jenis: 'libur', nama: 'Kenaikan Yesus Kristus' },
      { t: '2027-05-17', jenis: 'libur', nama: 'Iduladha 1448 Hijriah' },
      { t: '2027-05-18', jenis: 'cuti', nama: 'Cuti bersama Iduladha' },
      { t: '2027-05-19', jenis: 'cuti', nama: 'Cuti bersama Waisak' },
      { t: '2027-05-20', jenis: 'libur', nama: 'Hari Raya Waisak 2571 BE' },
      { t: '2027-06-01', jenis: 'libur', nama: 'Hari Lahir Pancasila' },
      { t: '2027-06-06', jenis: 'libur', nama: '1 Muharam Tahun Baru Islam 1449 Hijriah' },
      { t: '2027-08-15', jenis: 'libur', nama: 'Maulid Nabi Muhammad SAW' },
      { t: '2027-08-17', jenis: 'libur', nama: 'Proklamasi Kemerdekaan RI' },
      { t: '2027-12-24', jenis: 'cuti', nama: 'Cuti bersama Natal' },
      { t: '2027-12-25', jenis: 'libur', nama: 'Kelahiran Yesus Kristus (Natal)' },
      { t: '2027-12-26', jenis: 'libur', nama: 'Isra Mikraj Nabi Muhammad SAW' },
    ],
    // UMP 2027 (berlaku 1 Januari 2027) dan UMP 2026 — dari daftar Kemnaker yang dikutip Katadata/Bisnis/Metro TV (Nov–Des 2026).
    ump: [
      ['Aceh', 4197134, 3932552], ['Sumatera Utara', 3410000, 3228949], ['Sumatera Barat', 3383258, 3182955], ['Riau', 4031142.72, 3780495],
      ['Jambi', 3711516, 3471497], ['Sumatera Selatan', 4210059, 3942963], ['Bengkulu', 3059085.47, 2827250], ['Lampung', 3285152.48, 3047734],
      ['Kepulauan Bangka Belitung', 4299000, 4035000], ['Kepulauan Riau', 4229356, 3879520], ['DKI Jakarta', 6136941, 5729876], ['Banten', 3372828.70, 3100881],
      ['Jawa Barat', 3000000, 2317601], ['Jawa Tengah', 2655454, 2327386], ['DI Yogyakarta', 2725000, 2417495], ['Jawa Timur', 2730000, 2446881],
      ['Bali', 4559287, 3207459], ['Nusa Tenggara Barat', 2921059, 2673861], ['Nusa Tenggara Timur', 2602441, 2455898], ['Kalimantan Barat', 3316862, 3054552],
      ['Kalimantan Tengah', 3949697, 3686138], ['Kalimantan Selatan', 4055221.25, 3725000], ['Kalimantan Timur', 4046360, 3762431], ['Kalimantan Utara', 4027901, 3775243],
      ['Sulawesi Utara', 4323465, 4002630], ['Sulawesi Tengah', 3452372, 3179565], ['Sulawesi Selatan', 4233913.25, 3921088], ['Sulawesi Tenggara', 3568198.74, 3306496],
      ['Gorontalo', 3748000, 3405144], ['Sulawesi Barat', 3502290.36, 3315934], ['Maluku', 3584844, 3334490], ['Maluku Utara', 3650650, 3510240],
      ['Papua', 4661424, 4436283], ['Papua Barat', 4118000, 3841000], ['Papua Barat Daya', 4042500, 3766000], ['Papua Selatan', 4771600, 4508100],
      ['Papua Tengah', 4285848, 4285848], ['Papua Pegunungan', 4285850, null],
    ],
    // Zakat — SK Ketua BAZNAS No. 15/2026 (nisab pendapatan & jasa) dan No. 14/2026 (zakat fitrah & fidyah, wilayah Jabodetabek).
    // UMK 2027 per kabupaten/kota (berlaku 1 Januari 2027). Daerah di `ikutUmp` tidak menetapkan UMK sehingga memakai UMP.
    umk: {
      'Jawa Barat': { slug: 'jawa-barat', dasar: 'Kepgub Jawa Barat No. 561/Kep.740-Kesra/2026 (24 Nov 2026)', ikutUmp: ['Kabupaten Ciamis', 'Kota Banjar'], data: [['Kota Bekasi', 6480058], ['Kabupaten Bekasi', 6427656], ['Kabupaten Karawang', 6296284], ['Kota Depok', 5924988], ['Kota Bogor', 5822374], ['Kabupaten Bogor', 5514215], ['Kabupaten Purwakarta', 5425150], ['Kota Bandung', 5075356], ['Kota Cimahi', 4350647], ['Kabupaten Bandung Barat', 4321021], ['Kabupaten Bandung', 4273454], ['Kabupaten Sumedang', 4269478], ['Kabupaten Sukabumi', 4116542], ['Kabupaten Subang', 4005385], ['Kabupaten Cianjur', 3600000], ['Kota Sukabumi', 3378628], ['Kabupaten Majalengka', 3254225], ['Kota Tasikmalaya', 3235155], ['Kabupaten Cirebon', 3181908], ['Kota Cirebon', 3123331], ['Kabupaten Tasikmalaya', 3115122], ['Kabupaten Kuningan', 3098744.89], ['Kabupaten Indramayu', 3097768], ['Kabupaten Garut', 3096369], ['Kabupaten Pangandaran', 3096369], ['Kabupaten Ciamis', 3000000], ['Kota Banjar', 3000000]] },
      'Jawa Tengah': { slug: 'jawa-tengah', dasar: 'Keputusan Gubernur Jawa Tengah tentang UMK 2027 (25 Nov 2026)', ikutUmp: ['Kabupaten Grobogan', 'Kabupaten Kebumen', 'Kota Magelang'], data: [['Kota Semarang', 4011616], ['Kabupaten Demak', 3489893], ['Kabupaten Kendal', 3489893], ['Kabupaten Semarang', 3395000], ['Kabupaten Kudus', 3070000], ['Kabupaten Jepara', 2953879], ['Kabupaten Cilacap', 2953164], ['Kabupaten Batang', 2942346], ['Kota Salatiga', 2913163.72], ['Kota Pekalongan', 2895926], ['Kabupaten Pekalongan', 2833598], ['Kabupaten Karanganyar', 2797178], ['Kota Surakarta', 2796417], ['Kabupaten Pemalang', 2783773], ['Kabupaten Magelang', 2782877], ['Kota Tegal', 2755412], ['Kabupaten Tegal', 2749406], ['Kabupaten Boyolali', 2705000], ['Kabupaten Brebes', 2703615.67], ['Kabupaten Wonosobo', 2700000], ['Kabupaten Pati', 2700000], ['Kabupaten Klaten', 2699177], ['Kabupaten Temanggung', 2685000], ['Kabupaten Banjarnegara', 2680670], ['Kabupaten Blora', 2680670], ['Kabupaten Rembang', 2680670], ['Kabupaten Purworejo', 2670000], ['Kabupaten Sragen', 2670000], ['Kabupaten Wonogiri', 2668000], ['Kabupaten Sukoharjo', 2663000], ['Kabupaten Banyumas', 2657730], ['Kabupaten Purbalingga', 2655970.57], ['Kabupaten Grobogan', 2655454], ['Kabupaten Kebumen', 2655454], ['Kota Magelang', 2655454]] },
      'Jawa Timur': { slug: 'jawa-timur', dasar: 'Kepgub Jawa Timur No. 100.3.3.1/778/013/2026 (25 Nov 2026)', ikutUmp: [], data: [['Kota Surabaya', 5659011.72], ['Kabupaten Gresik', 5559079.07], ['Kabupaten Sidoarjo', 5554948.87], ['Kabupaten Mojokerto', 5544949.96], ['Kabupaten Pasuruan', 5507242], ['Kabupaten Malang', 4062749.59], ['Kota Malang', 4008702], ['Kota Pasuruan', 3791144], ['Kota Batu', 3785139], ['Kabupaten Jombang', 3539522.40], ['Kabupaten Tuban', 3413111], ['Kabupaten Lamongan', 3406327], ['Kota Mojokerto', 3401069.36], ['Kabupaten Probolinggo', 3399270.54], ['Kabupaten Jember', 3277270.34], ['Kota Probolinggo', 3271062.86], ['Kabupaten Banyuwangi', 3223793], ['Kabupaten Bojonegoro', 2885229.22], ['Kota Kediri', 2881865], ['Kabupaten Kediri', 2839933], ['Kabupaten Tulungagung', 2828984], ['Kota Madiun', 2800208], ['Kota Blitar', 2797493.15], ['Kabupaten Blitar', 2758219.25], ['Kabupaten Nganjuk', 2751973], ['Kabupaten Bangkalan', 2750725], ['Kabupaten Lumajang', 2746942.13], ['Kabupaten Ngawi', 2743782.10], ['Kabupaten Sumenep', 2743120.58], ['Kabupaten Magetan', 2742533], ['Kabupaten Madiun', 2740308], ['Kabupaten Ponorogo', 2730636], ['Kabupaten Bondowoso', 2730000], ['Kabupaten Pacitan', 2730000], ['Kabupaten Pamekasan', 2730000], ['Kabupaten Sampang', 2730000], ['Kabupaten Situbondo', 2730000], ['Kabupaten Trenggalek', 2730000]] },
      'Banten': { slug: 'banten', dasar: 'Kepgub Banten No. 714 Tahun 2026', ikutUmp: [], data: [['Kota Cilegon', 5926223.53], ['Kota Tangerang', 5750389.31], ['Kabupaten Tangerang', 5580783], ['Kota Tangerang Selatan', 5556970], ['Kabupaten Serang', 5552633.10], ['Kota Serang', 4982227.86], ['Kabupaten Lebak', 3601286.99], ['Kabupaten Pandeglang', 3587421.94]] },
    },
    zakat: { tarifBp: 250, nisabTahun: 91681728, nisabBulan: 7640144, fitrahPerJiwa: 50000, fitrahBerasKg: 2.5, fitrahBerasLiter: 3.5, fidyahPerHari: 65000 },
    // Jadwal salat dengan kriteria Kemenag RI: Subuh saat matahari −20°, Isya −18°, Asar mazhab Syafi'i (bayangan = 1 + panjang
    // bayangan saat zuhur), Duha saat matahari +4,5°, terbit/terbenam −(0°50' + kerendahan ufuk 1,76'×√tinggi tempat).
    // Ihtiyath +2 menit (Zuhur +3) lalu dibulatkan ke atas; terbit −2,5 menit dibulatkan ke bawah. Imsak 10 menit sebelum Subuh.
    // Dikalibrasi dengan jadwal resmi Kemenag (Kab. Tabalong Feb 2027; Garut, Bandung Raya, Malang Raya Mar 2026): selisih 0–2 menit.
    salat: { subuh: 20, isya: 18, duha: 4.5, terbenam: 0.8333, kerendahanUfuk: 0.0293, ihtiyath: 2, ihtiyathZuhur: 3, ihtiyathTerbit: 2.5, imsak: 10 },
    // Ramadan 1448 H: 1 Ramadan diperkirakan Senin 8 Februari 2027 (BRIN, kriteria MABIMS; Muhammadiyah/KHGT sama).
    // Idulfitri pemerintah 10 Maret 2027 (SKB libur 2027), Muhammadiyah 9 Maret 2027. Tanggal resmi menunggu sidang isbat.
    ramadan: { tahunH: 1448, mulai: '2027-02-08', hari: 30, idulfitri: '2027-03-10', idulfitriMuhammadiyah: '2027-03-09' },
    // Arah kiblat: koordinat Kakbah.
    kiblat: { lat: 21.4225, lng: 39.8262 },
    // Tanggal Hijriah = kalender Umm al-Qura digeser agar cocok dengan hari besar di SKB libur 2027:
    // 27 Rajab 1448 = 5 Jan, 1 Ramadan = 8 Feb, 1 Muharam 1449 = 6 Jun (sama); 1 Syawal = 10 Mar, 10 Zulhijah = 17 Mei,
    // 12 Rabiulawal 1449 = 15 Agu, 27 Rajab 1449 = 26 Des 2027 (Umm al-Qura sehari lebih awal). [mulai tanggal, geser hari]
    hijriahKoreksi: [['2027-03-09', -1], ['2027-06-06', 0], ['2027-08-03', -1]],
    // Tanggal yang tidak ada di Umm al-Qura: Ramadan 1448 versi pemerintah 30 hari (Idulfitri 10 Maret 2027).
    hijriahKhusus: { '2027-03-09': [30, 9, 1448] },
    // SPT Tahunan PPh orang pribadi tahun pajak 2026: batas lapor 31 Maret 2027, denda terlambat Rp100.000 (UU KUP Pasal 7).
    spt: { tahunPajak: 2026, batas: '2027-03-31', denda: 100000, masaBerlakuBilling: 14 },
    // Pajak kendaraan bermotor (PKB) — UU 1/2022 (HKPD) Pasal 6–11 & 83, PP 35/2023, Perda/Qanun pajak daerah tiap provinsi.
    pkb: {
      opsen: 66,                 // opsen PKB 66% dari PKB terutang, dipungut bersama PKB untuk kabupaten/kota (kecuali DKI Jakarta)
      bunga: 1, bungaMaks: 24,   // sanksi bunga 1% per bulan, paling lama 24 bulan, bagian bulan dihitung sebulan (PP 35/2023)
      // Dasar pengenaan = NJKB × bobot (koefisien Permendagri, dikutip Pergub DKI 42/2025).
      bobot: { motor: 1, sedan: 1.025, minibus: 1.05, pickup: 1.085, mikrobus: 1.085, bus: 1.1, trukRingan: 1.3, truk: 1.4 },
      // SWDKLLJ Jasa Raharja setahun — PMK 16/PMK.010/2017 Pasal 5; kartu Rp3.000 (Pasal 6);
      // denda (Pasal 7): telat 1–90 hari 25%, 91–180 hari 50%, 181–270 hari 75%, lebih 270 hari 100%, paling banyak Rp100.000.
      swdkllj: { motorKecil: 32000, motorBesar: 80000, mobil: 140000, bus: 150000, barangBesar: 160000, kartu: 3000, dendaMaks: 100000, denda: [[90, 25], [180, 50], [270, 75], [Infinity, 100]] },
      // PNBP Polri — Lampiran PP 76/2020: [roda 2/3, roda 4 atau lebih].
      pnbp: { stnk: [100000, 200000], tnkb: [60000, 100000], bpkb: [225000, 375000], mutasi: [150000, 250000] },
      // Tarif PKB orang pribadi per provinsi (persen). t = kendaraan ke-1, ke-2, …; angka terakhir berlaku untuk seterusnya.
      // umum = angkutan umum/sosial/pemerintah. Data dicek dari Perda/Qanun dan pemberitaan per Desember 2026.
      prov: {
        'Aceh': { t: [1, 1.2, 1.4, 6], dasar: 'Qanun Aceh 4/2024', basis: 'NIK' },
        'Sumatera Utara': { t: [1], dasar: 'Perda Sumut 1/2024' },
        'Sumatera Barat': { t: [1.05], dasar: 'Perda Sumbar 8/2023' },
        'Riau': { t: [1], dasar: 'Perda Riau 2/2024' },
        'Jambi': { t: [1], dasar: 'Perda Jambi 5/2024' },
        'Sumatera Selatan': { t: [1], dasar: 'Perda Sumsel 3/2023' },
        'Bengkulu': { t: [1.2], dasar: 'Perda Bengkulu 7/2023' },
        'Lampung': { t: [1, 1.25, 1.5, 1.75, 2], dasar: 'Perda Lampung 4/2024', roda: true },
        'Kepulauan Bangka Belitung': { t: [1], dasar: 'Perda Babel 2/2024', ket: 'badan usaha 1,2%' },
        'Kepulauan Riau': { t: [1.05], dasar: 'Perda Kepri 1/2024' },
        'DKI Jakarta': { t: [2, 3, 4, 5, 6], dasar: 'Perda DKI 1/2024', roda: true, tanpaOpsen: true },
        'Jawa Barat': { t: [1.12, 1.62, 2.12, 2.62, 3.12], dasar: 'Perda Jabar 9/2023' },
        'Jawa Tengah': { t: [1.05, 1.4, 1.75, 2.1, 2.45], dasar: 'Perda Jateng 12/2023' },
        'DI Yogyakarta': { t: [0.9, 1.4, 1.9, 2.4, 2.9], dasar: 'Perda DIY 11/2023' },
        'Jawa Timur': { t: [1.2, 1.7, 2.2, 2.7, 3.2], dasar: 'Perda Jatim 8/2023', progMotorMin: 250, ket: 'sepanjang 2026 Pemprov memotong dasar pengenaan PKB 24,7% lewat keringanan; cek kebijakan 2027' },
        'Banten': { t: [1.2, 1.4, 1.7, 2.1, 2.4], dasar: 'Perda Banten 1/2024' },
        'Bali': { t: [1.2], dasar: 'Perda Bali 1/2024', motorKecil: { batas: 200, persen: 1.055 } },
        'Nusa Tenggara Barat': { t: [1.025], dasar: 'Perda NTB 2/2024 jo. 3/2026', besar: { motor: 150, mobil: 1500, persen: 1.075 } },
        'Nusa Tenggara Timur': { t: [1.2, 1.5, 1.8, 2.1, 2.4], dasar: 'Perda NTT 1/2024' },
        'Kalimantan Barat': { t: [1.1, 2, 3, 4, 5], dasar: 'Perda Kalbar 1/2024' },
        'Kalimantan Tengah': { t: [1.2], dasar: 'Perda Kalteng 8/2023', ket: 'sejak 5 Januari 2025 Pemprov menurunkan tarif 0,2 poin lewat keputusan gubernur' },
        'Kalimantan Selatan': { t: [1.2], dasar: 'Perda Kalsel 1/2024', ket: 'lewat Pergub insentif tahunan, beban yang dibayar menjadi 0,9%', efektif: 0.9 },
        'Kalimantan Timur': { t: [0.8, 0.9, 1, 1.1, 1.2], dasar: 'Perda Kaltim 1/2024' },
        'Kalimantan Utara': { t: [1.2], dasar: 'Perda Kaltara 1/2024' },
        'Sulawesi Utara': { t: [1.2, 1.5, 1.75, 2, 2.25, 2.5], dasar: 'Perda Sulut 1/2024', roda: true, motorFlat: 200 },
        'Sulawesi Tengah': { t: [1], dasar: 'Perda Sulteng 7/2023' },
        'Sulawesi Selatan': { t: [1], dasar: 'Perda Sulsel 1/2024' },
        'Sulawesi Tenggara': { t: [0.9, 1.2, 1.5, 1.75, 2], dasar: 'Perda Sultra 2/2024', roda: true },
        'Gorontalo': { t: [1], dasar: 'Perda Gorontalo 1/2024' },
        'Sulawesi Barat': { t: [1], dasar: 'Perda Sulbar 4/2024' },
        'Maluku': { t: [1.2, 6], dasar: 'Perda Maluku 2/2024' },
        'Maluku Utara': { t: [1.2, 6], dasar: 'Perda Malut 2/2024' },
        'Papua': { t: [1.05], dasar: 'Perda Papua 1/2024' },
        'Papua Barat': { t: [1.07, 2, 3, 4, 5], dasar: 'Perda Papua Barat 1/2024' },
        'Papua Selatan': { t: [1.05], dasar: 'Perda Papua Selatan 8/2025' },
        'Papua Tengah': { t: [1.05], dasar: 'Perda Papua Tengah 6/2025' },
        'Papua Pegunungan': { t: null, dasar: 'belum terverifikasi' },
        'Papua Barat Daya': { t: null, dasar: 'Perda Papua Barat Daya 3/2025 (naskah belum terbit)' },
      },
    },
    // Biaya beli rumah. BPHTB: UU HKPD (tarif paling tinggi 5%, NPOPTKP paling sedikit Rp80 juta untuk perolehan pertama).
    // PPh final penjual: PP 34/2016 (2,5%; 1% rumah sederhana oleh pengembang). Honor PPAT paling banyak 1% (PP 24/2016 Pasal 32).
    // PPN rumah baru 12% × DPP 11/12 = 11% (PMK 131/2024); DTP 100% atas bagian harga s.d. Rp2 miliar untuk rumah ≤ Rp5 miliar
    // (PMK 90/2025 untuk 2026, diperpanjang pemerintah sampai 31 Desember 2027). PNBP BPN: PP 128/2015.
    rumah: {
      bphtbMaks: 5, npoptkp: 80000000, pphJual: 2.5, pphRumahSederhana: 1, ppat: 1,
      ppnEfektif: 11, dtpBagian: 2000000000, dtpMaksHarga: 5000000000, dtpSampai: '2027-12-31',
      bpnPeralihanTetap: 50000, bpnPermil: 1, bpnCek: 50000, roya: 50000,
      ht: [[250000000, 50000], [1000000000, 200000], [10000000000, 2500000], [1000000000000, 25000000], [null, 50000000]],
    },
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

  // ---------- kalender & hari kerja ----------
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const DAY = 86400000;
  const LIBUR = {};
  for (const l of RULES.libur) LIBUR[l.t] = l;
  const msDari = (iso) => { const t = parseTanggal(iso); return t ? Date.UTC(t.y, t.m - 1, t.d) : null; };
  const isoDari = (ms) => new Date(ms).toISOString().slice(0, 10);
  const dalamCakupan = (iso) => iso >= RULES.liburCakupan[0] && iso <= RULES.liburCakupan[1];

  /** Status satu tanggal. o.sistem: 5 (Sabtu–Minggu libur) atau 6 (Minggu saja); o.cutiBersama: cuti bersama ikut libur. */
  function infoTanggal(iso, o = {}) {
    const dow = new Date(msDari(iso)).getUTCDay();
    const akhirPekan = dow === 0 || (Number(o.sistem) !== 6 && dow === 6);
    const l = LIBUR[iso] || null;
    const libur = !!l && (l.jenis === 'libur' || o.cutiBersama !== false);
    return { iso, hari: HARI[dow], dow, akhirPekan, libur: l, diliburkan: libur, kerja: !akhirPekan && !libur };
  }

  /** Jumlah hari kerja antara dua tanggal (kedua ujung ikut dihitung). */
  function hariKerja(o) {
    let a = msDari(o.mulai), b = msDari(o.akhir);
    if (a === null || b === null) return null;
    const tukar = b < a;
    if (tukar) [a, b] = [b, a];
    const r = { kalender: 0, kerja: 0, akhirPekan: 0, liburHariKerja: [], cutiHariKerja: [], cutiTetapKerja: [], liburAkhirPekan: [], diLuarCakupan: false };
    for (let t = a; t <= b; t += DAY) {
      const iso = isoDari(t);
      const i = infoTanggal(iso, o);
      r.kalender++;
      if (!dalamCakupan(iso)) r.diLuarCakupan = true;
      if (i.akhirPekan) { r.akhirPekan++; if (i.libur) r.liburAkhirPekan.push(i.libur); }
      else if (i.diliburkan) (i.libur.jenis === 'cuti' ? r.cutiHariKerja : r.liburHariKerja).push(i.libur);
      else { r.kerja++; if (i.libur) r.cutiTetapKerja.push(i.libur); }
    }
    r.mulai = isoDari(a); r.akhir = isoDari(b); r.tukar = tukar;
    return r;
  }

  /** Tanggal setelah N hari kerja. Hitungan dimulai hari kerja berikutnya, kecuali o.termasukMulai. */
  function tambahHariKerja(o) {
    let t = msDari(o.mulai);
    const target = Math.max(0, Math.floor(n(o.hari)));
    if (t === null) return null;
    const dilewati = [];
    let hitung = 0, diLuarCakupan = false, kalender = 0;
    if (o.termasukMulai) {
      const i0 = infoTanggal(isoDari(t), o);
      if (i0.kerja) hitung = 1;
    }
    while (hitung < target && kalender < 4000) {
      t += DAY; kalender++;
      const iso = isoDari(t);
      if (!dalamCakupan(iso)) diLuarCakupan = true;
      const i = infoTanggal(iso, o);
      if (i.kerja) hitung++;
      else if (i.diliburkan && !i.akhirPekan) dilewati.push(i.libur);
    }
    const hasil = isoDari(t);
    return { hasil, hari: HARI[new Date(t).getUTCDay()], kalender: Math.round((t - msDari(o.mulai)) / DAY), dilewati, diLuarCakupan, target };
  }

  /** Rangkaian libur ≥ 3 hari dan saran cuti jembatan dalam satu tahun (sistem 5 hari kerja, cuti bersama libur). */
  function liburPanjang(tahun, o = { sistem: 5, cutiBersama: true }) {
    const hari = [];
    for (let t = Date.UTC(tahun, 0, 1); t <= Date.UTC(tahun, 11, 31); t += DAY) {
      const i = infoTanggal(isoDari(t), o);
      hari.push({ iso: i.iso, off: !i.kerja, libur: i.diliburkan ? i.libur : null });
    }
    const runs = [];
    let k = 0;
    while (k < hari.length) {
      let j = k;
      while (j < hari.length && hari[j].off === hari[k].off) j++;
      runs.push({ off: hari[k].off, dari: k, sampai: j - 1, len: j - k, libur: hari.slice(k, j).filter((h) => h.libur).map((h) => h.libur) });
      k = j;
    }
    const blok = runs.filter((r) => r.off && r.len >= 3 && r.libur.length).map((r) => ({ dari: hari[r.dari].iso, sampai: hari[r.sampai].iso, hari: r.len, libur: r.libur }));
    const jembatan = [];
    for (let x = 1; x < runs.length - 1; x++) {
      const g = runs[x];
      if (g.off || g.len > 2) continue;
      const kiri = runs[x - 1], kanan = runs[x + 1];
      const adaLibur = kiri.libur.length || kanan.libur.length;
      const total = kiri.len + g.len + kanan.len;
      if (!adaLibur || total < 4) continue;
      jembatan.push({ cuti: hari.slice(g.dari, g.sampai + 1).map((h) => h.iso), dari: hari[kiri.dari].iso, sampai: hari[kanan.sampai].iso, total, libur: kiri.libur.concat(kanan.libur) });
    }
    return { blok, jembatan };
  }

  // ---------- UMP ----------
  function umpDaftar() {
    return RULES.ump.map(([prov, u27, u26]) => ({ prov, u27, u26, naik: u26 ? u27 - u26 : null, persen: u26 ? ((u27 - u26) / u26) * 100 : null }));
  }


  // ---------- UMK ----------
  function umkDaftar(prov) {
    const P = RULES.umk[prov];
    if (!P) return null;
    const ump = (RULES.ump.find((u) => u[0] === prov) || [])[1] || null;
    const data = P.data.map(([nama, umk]) => ({ nama, umk, ikutUmp: P.ikutUmp.includes(nama), atasUmp: ump ? umk - ump : null, persenAtasUmp: ump ? ((umk - ump) / ump) * 100 : null }));
    return { prov, ump, dasar: P.dasar, slug: P.slug, data: data.sort((a, b) => b.umk - a.umk) };
  }

  // ---------- zakat ----------
  function zakatPenghasilan(o) {
    const Z = RULES.zakat;
    const tahun = o.periode === 'tahun';
    const penghasilan = rp(o.penghasilan) + rp(o.lain);
    const nisab = tahun ? Z.nisabTahun : Z.nisabBulan;
    const wajib = penghasilan >= nisab && penghasilan > 0;
    return { periode: tahun ? 'tahun' : 'bulan', penghasilan, nisab, wajib, zakat: wajib ? Math.round((penghasilan * Z.tarifBp) / 10000) : 0, kurang: Math.max(0, nisab - penghasilan) };
  }
  function zakatMal(o) {
    const harta = rp(o.tabungan) + rp(o.emas) + rp(o.investasi) + rp(o.lainnya);
    const utang = rp(o.utang);
    const bersih = Math.max(0, harta - utang);
    const nisab = rp(o.nisab) || RULES.zakat.nisabTahun;
    const cukupNisab = bersih >= nisab && bersih > 0;
    const wajib = cukupNisab && o.haul !== false;
    return { harta, utang, bersih, nisab, cukupNisab, haul: o.haul !== false, wajib, zakat: wajib ? Math.round((bersih * RULES.zakat.tarifBp) / 10000) : 0 };
  }
  function zakatFitrah(o) {
    const Z = RULES.zakat;
    const jiwa = Math.max(0, Math.floor(n(o.jiwa)));
    const perJiwa = rp(o.perJiwa) || Z.fitrahPerJiwa;
    return { jiwa, perJiwa, total: jiwa * perJiwa, berasKg: jiwa * Z.fitrahBerasKg, berasLiter: jiwa * Z.fitrahBerasLiter };
  }

  // ---------- terbilang ----------
  const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function ratusan(x) {
    if (x < 12) return SATUAN[x];
    if (x < 20) return ratusan(x - 10) + ' belas';
    if (x < 100) return ratusan(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + ratusan(x % 10) : '');
    if (x < 200) return 'seratus' + (x > 100 ? ' ' + ratusan(x - 100) : '');
    return ratusan(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + ratusan(x % 100) : '');
  }
  /** Angka bulat (0 s.d. 999 triliun) → kata dalam bahasa Indonesia. */
  function terbilang(v) {
    let x = Math.floor(Math.abs(typeof v === 'number' ? v : n(v)));
    if (!Number.isFinite(x) || x > 999999999999999) return null;
    if (x === 0) return 'nol';
    const out = [];
    for (const [u, nama] of [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']]) {
      if (x >= u) {
        const q = Math.floor(x / u);
        x -= q * u;
        out.push(u === 1e3 && q === 1 ? 'seribu' : ratusan(q) + ' ' + nama);
      }
    }
    if (x > 0) out.push(ratusan(x));
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }
  function gayaHuruf(s, gaya) {
    if (gaya === 'besar') return s.toUpperCase();
    if (gaya === 'kecil') return s.toLowerCase();
    if (gaya === 'kalimat') return s.charAt(0).toUpperCase() + s.slice(1);
    return s.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
  }

  // ---------- Jadwal salat & imsakiyah (kriteria Kemenag) ----------
  const RAD = Math.PI / 180;
  const sudut = (a) => a - 360 * Math.floor(a / 360);
  const jamNormal = (h) => h - 24 * Math.floor(h / 24);
  function hariJulian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  /** Deklinasi matahari dan perata waktu (jam) — rumus Almanak Astronomi ringkas, teliti sampai hitungan detik waktu. */
  function posisiMatahari(jd) {
    const D = jd - 2451545.0;
    const g = sudut(357.529 + 0.98560028 * D), q = sudut(280.459 + 0.98564736 * D);
    const L = sudut(q + 1.915 * Math.sin(g * RAD) + 0.020 * Math.sin(2 * g * RAD));
    const e = 23.439 - 0.00000036 * D;
    const ra = Math.atan2(Math.cos(e * RAD) * Math.sin(L * RAD), Math.cos(L * RAD)) / RAD / 15;
    return { dekl: Math.asin(Math.sin(e * RAD) * Math.sin(L * RAD)) / RAD, eqt: q / 15 - jamNormal(ra) };
  }
  /** Waktu salat satu hari dalam menit sejak 00.00 waktu setempat. lat/lng derajat (LS & BB negatif), tz jam dari UTC, elv meter. */
  function waktuSalat(iso, lat, lng, tz, elv = 0) {
    const S = RULES.salat;
    const ufuk = -(S.terbenam + S.kerendahanUfuk * Math.sqrt(Math.max(0, elv)));
    const t = parseTanggal(iso);
    if (!t) throw new Error('Tanggal tidak valid: ' + iso);
    const jd0 = hariJulian(t.y, t.m, t.d) - lng / 360;
    const mat = (jam) => posisiMatahari(jd0 + jam / 24);
    const transit = (jam) => 12 - mat(jam).eqt;
    const sudutJam = (alt, jam) => {
      const s = mat(jam);
      const c = (Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(s.dekl * RAD)) / (Math.cos(lat * RAD) * Math.cos(s.dekl * RAD));
      return Math.acos(Math.max(-1, Math.min(1, c))) / RAD / 15;
    };
    const altAsar = (jam) => { const s = mat(jam); return Math.atan(1 / (1 + Math.tan(Math.abs(lat - s.dekl) * RAD))) / RAD; };
    const ulang = (f, jam) => { for (let i = 0; i < 3; i++) jam = f(jam); return jam; };
    const geser = tz - lng / 15;
    const menit = (jam) => (jam + geser) * 60;
    const naik = (jam, ih = S.ihtiyath) => Math.ceil(menit(jam) + ih - 1e-9);
    const subuh = naik(ulang((j) => transit(j) - sudutJam(-S.subuh, j), 5));
    return {
      imsak: subuh - S.imsak, subuh,
      terbit: Math.floor(menit(ulang((j) => transit(j) - sudutJam(ufuk, j), 6)) - S.ihtiyathTerbit + 1e-9),
      duha: naik(ulang((j) => transit(j) - sudutJam(S.duha, j), 6.5)),
      zuhur: naik(ulang((j) => transit(j), 12), S.ihtiyathZuhur),
      asar: naik(ulang((j) => transit(j) + sudutJam(altAsar(j), j), 15)),
      magrib: naik(ulang((j) => transit(j) + sudutJam(ufuk, j), 18)),
      isya: naik(ulang((j) => transit(j) + sudutJam(-S.isya, j), 19)),
    };
  }
  const ZONA = { 7: 'WIB', 8: 'WITA', 9: 'WIT' };
  const WAKTU = ['imsak', 'subuh', 'terbit', 'duha', 'zuhur', 'asar', 'magrib', 'isya'];
  const jamMenit = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  /** Jadwal imsakiyah sebulan Ramadan untuk satu lokasi. */
  function imsakiyah(o) {
    const R0 = RULES.ramadan;
    const mulai = o.mulai || R0.mulai, hari = o.hari || R0.hari;
    const rows = [];
    for (let i = 0; i < hari; i++) {
      const tanggal = geserHari(mulai, i);
      const w = waktuSalat(tanggal, n(o.lat), n(o.lng), n(o.tz), n(o.elv));
      rows.push({ ke: i + 1, tanggal, hari: HARI[new Date(msDari(tanggal)).getUTCDay()], ...w, lama: w.magrib - w.subuh });
    }
    const pilih = (k, lebih) => rows.reduce((a, r) => (lebih ? r[k] > a[k] : r[k] < a[k]) ? r : a);
    return {
      rows, zona: ZONA[o.tz] || 'UTC+' + o.tz, mulai, akhir: rows[rows.length - 1].tanggal, tahunH: R0.tahunH,
      imsakAwal: pilih('imsak', false), imsakAkhir: pilih('imsak', true), magribAwal: pilih('magrib', false), magribAkhir: pilih('magrib', true),
      lamaMin: pilih('lama', false), lamaMax: pilih('lama', true),
    };
  }
  /** Tanggal & jam (menit) saat ini di zona waktu tz, dari epoch ms. */
  function sekarangDi(tz, ms) {
    const d = new Date((ms == null ? Date.now() : ms) + tz * 3600000);
    return { tanggal: d.toISOString().slice(0, 10), menit: d.getUTCHours() * 60 + d.getUTCMinutes(), detik: d.getUTCSeconds() };
  }
  /** Tabel imsakiyah (HTML) — dipakai bersama oleh build (halaman statis) dan browser. */
  function tabelImsakiyahHtml(j, o = {}) {
    const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const tgl = (iso) => { const t = parseTanggal(iso); return `${t.d} ${BLN[t.m - 1]}`; };
    let h = `<table class="tbl imsak"><caption>${o.judul || 'Jadwal imsakiyah Ramadan ' + j.tahunH + ' H'} · ${j.zona}</caption><thead><tr><th class="t" title="Ramadan ke-">Ke</th><th class="t">Tanggal</th><th>Imsak</th><th>Subuh</th><th>Terbit</th><th>Duha</th><th>Zuhur</th><th>Asar</th><th>Magrib</th><th>Isya</th></tr></thead><tbody>`;
    for (const r of j.rows) {
      h += `<tr${r.tanggal === o.hariIni ? ' class="hl" aria-current="date"' : ''}><td class="t">${r.ke}</td><td class="t">${r.hari.slice(0, 3)}, ${tgl(r.tanggal)}</td>${WAKTU.map((k) => `<td${k === 'imsak' || k === 'magrib' ? ' class="key"' : ''}>${jamMenit(r[k])}</td>`).join('')}</tr>`;
    }
    return h + '</tbody></table>';
  }

  // ---------- Jadwal sholat harian, waktu berikutnya, kiblat, Hijriah ----------
  const SHOLAT = ['subuh', 'zuhur', 'asar', 'magrib', 'isya'];
  const NAMA_WAKTU = { imsak: 'Imsak', subuh: 'Subuh', terbit: 'Terbit', duha: 'Duha', zuhur: 'Zuhur', asar: 'Asar', magrib: 'Magrib', isya: 'Isya' };
  const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const BULAN_HIJRIAH = ['Muharam', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jumadilawal', 'Jumadilakhir', 'Rajab', 'Syakban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'];
  const dua = (x) => String(x).padStart(2, '0');
  /** Jadwal sholat satu bulan Masehi untuk satu lokasi. */
  function jadwalBulan(o) {
    const y = Number(o.tahun), m = Number(o.bulan);
    const jumlah = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const rows = [];
    for (let d = 1; d <= jumlah; d++) {
      const tanggal = `${y}-${dua(m)}-${dua(d)}`;
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      rows.push({ tanggal, d, dow, hari: HARI[dow], ...waktuSalat(tanggal, n(o.lat), n(o.lng), n(o.tz), n(o.elv)) });
    }
    return { rows, tahun: y, bulan: m, namaBulan: BULAN_ID[m - 1], zona: ZONA[o.tz] || 'UTC+' + o.tz };
  }
  /** Waktu sholat berikutnya. menit boleh pecahan (detik). Setelah Isya, beralih ke Subuh (atau Imsak) besok. */
  function waktuBerikut(hariIni, besok, menit, o = {}) {
    const daftar = o.imsak ? ['imsak', ...SHOLAT] : SHOLAT;
    for (const k of daftar) if (hariIni[k] > menit) return { nama: k, waktu: hariIni[k], sisa: hariIni[k] - menit, besok: false };
    const k = daftar[0];
    return { nama: k, waktu: besok[k], sisa: 24 * 60 - menit + besok[k], besok: true };
  }
  /** Arah kiblat (derajat dari utara sejati, searah jarum jam) — rumus segitiga bola. */
  function arahKiblat(lat, lng) {
    const K = RULES.kiblat;
    const f1 = lat * RAD, f2 = K.lat * RAD, dl = (K.lng - lng) * RAD;
    const b = Math.atan2(Math.sin(dl), Math.cos(f1) * Math.tan(f2) - Math.sin(f1) * Math.cos(dl)) / RAD;
    return (b + 360) % 360;
  }
  /** Tanggal Hijriah (kalender pemerintah, lihat RULES.hijriahKoreksi); koreksi = geser manual ±hari. null bila browser tak mendukung. */
  function tanggalHijriah(iso, koreksi = 0) {
    const khusus = !Number(koreksi) && RULES.hijriahKhusus[iso];
    if (khusus) return { hari: khusus[0], bulan: khusus[1], tahun: khusus[2], namaBulan: BULAN_HIJRIAH[khusus[1] - 1], teks: `${khusus[0]} ${BULAN_HIJRIAH[khusus[1] - 1]} ${khusus[2]} H` };
    let geser = 0;
    for (const [t, k] of RULES.hijriahKoreksi) if (iso >= t) geser = k;
    try {
      const d = new Date(msDari(geserHari(iso, geser + Number(koreksi || 0))) + 12 * 3600000);
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).formatToParts(d);
      const ambil = (t) => Number((parts.find((p) => p.type === t) || {}).value);
      const hari = ambil('day'), bulan = ambil('month'), tahun = ambil('year') || ambil('relatedYear');
      if (!hari || !bulan || !tahun || bulan > 12) return null;
      return { hari, bulan, tahun, namaBulan: BULAN_HIJRIAH[bulan - 1], teks: `${hari} ${BULAN_HIJRIAH[bulan - 1]} ${tahun} H` };
    } catch (e) { return null; }
  }
  /** Tabel jadwal sholat sebulan (HTML) — dipakai build dan browser. */
  function tabelBulanHtml(j, o = {}) {
    const KOL = ['imsak', 'subuh', 'terbit', 'duha', 'zuhur', 'asar', 'magrib', 'isya'];
    let h = `<table class="tbl sholat"><caption>${o.judul ? o.judul + ' · ' : ''}${j.namaBulan} ${j.tahun} · ${j.zona}</caption><thead><tr><th class="t">Tanggal</th>${KOL.map((k) => `<th>${NAMA_WAKTU[k]}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of j.rows) {
      const cls = [r.tanggal === o.hariIni ? 'hl' : '', r.dow === 5 ? 'jumat' : ''].filter(Boolean).join(' ');
      h += `<tr${cls ? ` class="${cls}"` : ''}${r.tanggal === o.hariIni ? ' aria-current="date"' : ''}><td class="t">${r.hari.slice(0, 3)} ${r.d}</td>${KOL.map((k) => `<td>${jamMenit(r[k])}</td>`).join('')}</tr>`;
    }
    return h + '</tbody></table>';
  }

  // ---------- SPT Tahunan karyawan dari bukti potong ----------
  /**
   * o: { status, bukti: [{ neto, pph }] (BPA1 angka 13 & 21 / BPA2 "Jumlah Penghasilan Neto" & "PPh Pasal 21 Terutang pada
   *      Bukti Pemotongan Ini"), netoLain, zakat (di luar potongan kantor), kreditLain }
   * PTKP dipakai sekali; penghasilan neto semua bukti potong dijumlah lalu dikenai tarif Pasal 17 (UU PPh Pasal 17 & 28).
   */
  function cekSpt(o) {
    const bukti = (o.bukti || []).map((b) => ({ neto: rp(b.neto), pph: rp(b.pph) }));
    const netoKerja = bukti.reduce((s, b) => s + b.neto, 0);
    const netoLain = Math.max(0, rp(o.netoLain));
    const zakat = Math.max(0, rp(o.zakat));
    const neto = Math.max(0, netoKerja + netoLain - zakat);
    const ptkp = ptkpSetahun(o.status);
    const pkp = Math.max(0, floorK(neto - ptkp));
    const pajak = progresif(pkp, RULES.pasal17);
    const kreditBukti = bukti.reduce((s, b) => s + b.pph, 0);
    const kreditLain = Math.max(0, rp(o.kreditLain));
    const kredit = kreditBukti + kreditLain;
    const selisih = pajak.total - kredit;
    // Pajak bila tiap bukti potong dihitung sendiri-sendiri dengan PTKP penuh — untuk menjelaskan asal kurang bayar.
    const terpisah = bukti.reduce((s, b) => s + progresif(Math.max(0, floorK(b.neto - ptkp)), RULES.pasal17).total, 0);
    return {
      bukti, netoKerja, netoLain, zakat, neto, ptkp, pkp, terutang: pajak.total, lapisan: pajak.rincian,
      kreditBukti, kreditLain, kredit, selisih, status: selisih > 0 ? 'kurang' : selisih < 0 ? 'lebih' : 'nihil', terpisah,
    };
  }

  // ---------- pajak kendaraan ----------
  function tambahBulan(iso, k) {
    const t = parseTanggal(iso);
    const akhir = new Date(Date.UTC(t.y, t.m - 1 + k + 1, 0)).getUTCDate();
    return new Date(Date.UTC(t.y, t.m - 1 + k, Math.min(t.d, akhir))).toISOString().slice(0, 10);
  }
  function selisihHari(a, b) {
    const x = parseTanggal(a), y = parseTanggal(b);
    return Math.round((Date.UTC(y.y, y.m - 1, y.d) - Date.UTC(x.y, x.m - 1, x.d)) / 86400000);
  }
  /** Bulan keterlambatan: dari jatuh tempo sampai tanggal bayar, bagian bulan dihitung sebulan penuh (PP 35/2023). */
  function bulanTelat(jatuhTempo, bayar) {
    if (!parseTanggal(jatuhTempo) || !parseTanggal(bayar) || bayar <= jatuhTempo) return 0;
    const penuh = bulanPenuh(jatuhTempo, bayar);
    return penuh + (bayar > tambahBulan(jatuhTempo, penuh) ? 1 : 0);
  }
  const RODA2 = (jenis) => (jenis === 'motor' ? 0 : 1);

  /** Tarif SWDKLLJ setahun menurut jenis dan isi silinder (PMK 16/PMK.010/2017 Pasal 5). */
  function tarifSwdkllj(jenis, cc) {
    const S = RULES.pkb.swdkllj, c = n(cc);
    if (jenis === 'motor') return c > 0 && c < 50 ? 0 : c > 250 ? S.motorBesar : S.motorKecil;
    if (jenis === 'mikrobus' || jenis === 'bus') return S.bus;
    if (jenis === 'truk') return S.barangBesar;
    if (jenis === 'pickup' || jenis === 'trukRingan') return c > 2400 ? S.barangBesar : S.mobil;
    return S.mobil;
  }
  function dendaSwdkllj(tarif, hariTelat) {
    const S = RULES.pkb.swdkllj;
    if (hariTelat <= 0 || !tarif) return 0;
    const persen = S.denda.find(([batas]) => hariTelat <= batas)[1];
    return Math.min(S.dendaMaks, Math.round((tarif * persen) / 100));
  }

  /**
   * Tarif PKB menurut Perda provinsi. ke = urutan kepemilikan (1..). Hasil: { persen, idx, progresif, perda } atau null.
   */
  function tarifPkb(prov, jenis, cc, ke) {
    const P = RULES.pkb.prov[prov];
    if (!P || !P.t) return null;
    const c = n(cc);
    if (P.motorKecil) {
      const kecil = jenis === 'motor' && c <= P.motorKecil.batas;
      return { persen: kecil ? P.motorKecil.persen : P.t[0], idx: 0, progresif: false };
    }
    if (P.besar) {
      const besar = jenis === 'motor' ? c > P.besar.motor : c > P.besar.mobil;
      return { persen: besar ? P.besar.persen : P.t[0], idx: 0, progresif: false };
    }
    let idx = Math.max(0, Math.floor(n(ke)) - 1);
    let progresif = P.t.length > 1;
    if (P.progMotorMin && jenis === 'motor' && c < P.progMotorMin) { idx = 0; progresif = false; }
    if (P.motorFlat && jenis === 'motor' && c <= P.motorFlat) { idx = 0; progresif = false; }
    idx = Math.min(idx, P.t.length - 1);
    return { persen: P.t[idx], idx, progresif };
  }

  /**
   * Pajak kendaraan tahunan + denda telat + SWDKLLJ + ganti STNK/pelat 5 tahunan.
   * o: { prov, jenis, cc, mode: 'tagihan'|'njkb', pkbPokok, opsen (0 = otomatis), njkb, ke, tarifSendiri (persen, 0 = Perda),
   *      keringanan (persen dari dasar pengenaan), jatuhTempo, tglBayar ('YYYY-MM-DD'), limaTahun }
   */
  function pkb(o) {
    const R = RULES.pkb;
    const P = R.prov[o.prov] || {};
    const jenis = R.bobot[o.jenis] ? o.jenis : 'motor';
    const roda = RODA2(jenis);
    const cc = n(o.cc);
    let pokok, dpp = 0, bobot = R.bobot[jenis], tarif = null, perda = null, keringananRp = 0, tanpaTarif = false;
    if (o.mode === 'njkb') {
      const njkb = Math.max(0, rp(o.njkb));
      dpp = Math.round(njkb * bobot);
      perda = tarifPkb(o.prov, jenis, cc, o.ke);
      tarif = n(o.tarifSendiri) > 0 ? n(o.tarifSendiri) : perda ? perda.persen : 0;
      tanpaTarif = !(tarif > 0);
      const k = Math.min(100, Math.max(0, n(o.keringanan)));
      const penuh = Math.round((dpp * tarif) / 100);
      pokok = Math.round((dpp * (100 - k) * tarif) / 10000);
      keringananRp = penuh - pokok;
    } else {
      pokok = Math.max(0, rp(o.pkbPokok));
    }
    const opsenOtomatis = !(rp(o.opsen) > 0) || o.mode === 'njkb';
    const opsen = P.tanpaOpsen ? 0 : opsenOtomatis ? Math.round((pokok * R.opsen) / 100) : rp(o.opsen);
    const sw = tarifSwdkllj(jenis, cc);

    // Kewajiban tahunan yang sudah lewat jatuh tempo pada tanggal bayar.
    const bayar = parseTanggal(o.tglBayar) ? o.tglBayar : null;
    const jt = parseTanggal(o.jatuhTempo) ? o.jatuhTempo : null;
    const tahunan = [];
    if (jt && bayar && bayar > jt) {
      for (let k = 0; k < 30; k++) {
        const d = tambahBulan(jt, 12 * k);
        if (d >= bayar) break;
        const bulan = bulanTelat(d, bayar);
        const bulanKena = Math.min(R.bungaMaks, bulan);
        const hari = selisihHari(d, bayar);
        tahunan.push({
          jatuhTempo: d, bulan, bulanKena, hari,
          bungaPkb: Math.round((pokok * R.bunga * bulanKena) / 100),
          bungaOpsen: Math.round((opsen * R.bunga * bulanKena) / 100),
          dendaSw: dendaSwdkllj(sw, hari),
        });
      }
    }
    if (!tahunan.length) tahunan.push({ jatuhTempo: jt, bulan: 0, bulanKena: 0, hari: 0, bungaPkb: 0, bungaOpsen: 0, dendaSw: 0 });
    const tahun = tahunan.length;
    const sum = (k) => tahunan.reduce((s, t) => s + t[k], 0);
    const bungaPkb = sum('bungaPkb'), bungaOpsen = sum('bungaOpsen'), dendaSw = sum('dendaSw');
    const kartu = R.swdkllj.kartu;
    const stnk = o.limaTahun ? R.pnbp.stnk[roda] : 0;
    const tnkb = o.limaTahun ? R.pnbp.tnkb[roda] : 0;
    const pajakSetahun = pokok + opsen;
    const total = tahun * (pokok + opsen + sw) + kartu + bungaPkb + bungaOpsen + dendaSw + stnk + tnkb;
    return {
      prov: o.prov, P, jenis, roda: roda ? 4 : 2, cc, mode: o.mode === 'njkb' ? 'njkb' : 'tagihan',
      dpp, bobot, tarif, perda, tanpaTarif, keringananRp,
      pokok, opsen, adaOpsen: !P.tanpaOpsen, pajakSetahun, sw, kartu,
      tahunan, tahun, bulanTelat: tahunan[0].bulan, hariTelat: tahunan[0].hari,
      bungaPkb, bungaOpsen, dendaSw, denda: bungaPkb + bungaOpsen + dendaSw,
      stnk, tnkb, total,
    };
  }

  /** Biaya balik nama kendaraan bekas (BBNKB penyerahan kedua tidak dipungut sejak 5 Januari 2025, UU HKPD). */
  function balikNamaKendaraan(o) {
    const R = RULES.pkb.pnbp, roda = RODA2(o.jenis);
    const bpkb = R.bpkb[roda], stnk = R.stnk[roda], tnkb = o.gantiPelat ? R.tnkb[roda] : 0, mutasi = o.mutasi ? R.mutasi[roda] : 0;
    return { bpkb, stnk, tnkb, mutasi, total: bpkb + stnk + tnkb + mutasi };
  }

  // ---------- biaya beli rumah ----------
  function pnbpHakTanggungan(nilai) {
    const x = rp(nilai);
    if (x <= 0) return 0;
    return RULES.rumah.ht.find(([batas]) => batas === null || x <= batas)[1];
  }
  /**
   * o: { harga, jenis: 'bekas'|'baru', subsidi, bebasBphtb, njop, npoptkp, pertama, tarifBphtb (persen), diskonBphtb (persen),
   *      ppnDtp, ppat (persen), nilaiTanah, kpr, dpPersen, provisi (persen), admin, appraisal, asuransi, notarisKpr }
   */
  function biayaRumah(o) {
    const R = RULES.rumah;
    const harga = Math.max(0, rp(o.harga));
    const baru = o.jenis === 'baru';
    const subsidi = baru && !!o.subsidi;
    // BPHTB
    const npop = Math.max(harga, Math.max(0, rp(o.njop)));
    const npoptkp = o.pertama === false ? 0 : Math.max(0, rp(o.npoptkp));
    const tarifBphtb = Math.min(R.bphtbMaks, Math.max(0, n(o.tarifBphtb)));
    const dasarBphtb = Math.max(0, npop - npoptkp);
    const bphtbPokok = Math.round((dasarBphtb * tarifBphtb) / 100);
    const bebasBphtb = subsidi && o.bebasBphtb !== false;
    const diskonBphtb = bebasBphtb ? bphtbPokok : Math.round((bphtbPokok * Math.min(100, Math.max(0, n(o.diskonBphtb)))) / 100);
    const bphtb = bphtbPokok - diskonBphtb;
    // PPN rumah baru dari pengembang
    let ppn = 0, ppnDtp = 0, dtpBerlaku = false;
    if (baru && !subsidi) {
      ppn = Math.round((harga * R.ppnEfektif) / 100);
      dtpBerlaku = o.ppnDtp !== false && harga <= R.dtpMaksHarga;
      if (dtpBerlaku) ppnDtp = Math.round((Math.min(harga, R.dtpBagian) * R.ppnEfektif) / 100);
    }
    const ppnBayar = ppn - ppnDtp;
    // Akta PPAT dan BPN
    const ppatPersen = Math.min(R.ppat, Math.max(0, n(o.ppat)));
    const ppat = Math.round((harga * ppatPersen) / 100);
    const nilaiTanah = rp(o.nilaiTanah) > 0 ? rp(o.nilaiTanah) : harga;
    const bpnBalikNama = Math.round((nilaiTanah * R.bpnPermil) / 1000) + R.bpnPeralihanTetap;
    const bpnCek = R.bpnCek;
    // KPR
    let k = null;
    if (o.kpr) {
      const dp = Math.round((harga * Math.min(100, Math.max(0, n(o.dpPersen)))) / 100);
      const plafon = Math.max(0, harga - dp);
      k = {
        dp, plafon,
        provisi: Math.round((plafon * Math.max(0, n(o.provisi))) / 100),
        admin: Math.max(0, rp(o.admin)), appraisal: Math.max(0, rp(o.appraisal)),
        asuransi: Math.max(0, rp(o.asuransi)), notaris: Math.max(0, rp(o.notarisKpr)),
        ht: pnbpHakTanggungan(plafon),
      };
      k.total = k.provisi + k.admin + k.appraisal + k.asuransi + k.notaris + k.ht;
    }
    const pajak = bphtb + ppnBayar;
    const transaksi = ppat + bpnBalikNama + bpnCek;
    const pembeli = pajak + transaksi + (k ? k.total : 0);
    const uangAwal = (k ? k.dp : harga) + pembeli;
    const pphPenjual = baru ? 0 : Math.round((harga * R.pphJual) / 100);
    return {
      harga, baru, subsidi, npop, npoptkp, tarifBphtb, dasarBphtb, bphtbPokok, diskonBphtb, bebasBphtb, bphtb,
      ppn, ppnDtp, ppnBayar, dtpBerlaku, ppatPersen, ppat, nilaiTanah, nilaiTanahDiisi: rp(o.nilaiTanah) > 0, bpnBalikNama, bpnCek,
      kpr: k, pajak, transaksi, pembeli, uangAwal, pphPenjual, persenBiaya: harga ? (pembeli / harga) * 100 : 0,
    };
  }

  const api = {
    RULES, STATUSES, ALASAN_PHK, HARI, n, rp, pct, floorK,
    pkb, tarifPkb, tarifSwdkllj, dendaSwdkllj, bulanTelat, tambahBulan, selisihHari, balikNamaKendaraan, biayaRumah, pnbpHakTanggungan,
    waktuSalat, imsakiyah, sekarangDi, tabelImsakiyahHtml, jamMenit, ZONA, WAKTU, cekSpt,
    jadwalBulan, waktuBerikut, arahKiblat, tanggalHijriah, tabelBulanHtml, SHOLAT, NAMA_WAKTU, BULAN_ID, BULAN_HIJRIAH,
    ptkpSetahun, terKategori, terTarif, pph21Ter, progresif, premiPemberiKerja, iuranPekerja, iuranPemberiKerjaLain,
    pph21Setahun, gajiBersih, thr, thrAsn, gajiPns, pensiunPns, pesangon, kompensasiPkwt, lembur, kpr,
    bulanPenuh, geserHari, parseTanggal,
    infoTanggal, hariKerja, tambahHariKerja, liburPanjang, umpDaftar, umkDaftar, zakatPenghasilan, zakatMal, zakatFitrah, terbilang, gayaHuruf,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HK = api;
})(typeof self !== 'undefined' ? self : this);
