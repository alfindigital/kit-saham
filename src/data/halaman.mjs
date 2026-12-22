// Isi halaman depan dan panduan. Contohnya dihitung js/ saat build dari data "Coba contoh",
// jadi angka di panduan tidak bisa berbeda dari hasil di aplikasi.
import * as N from '../../js/naskah.js';
import * as H from '../../js/harga.js';
import * as V from '../../js/dividen.js';
import * as L from '../../js/laporan.js';
import * as A from '../../js/latihan.js';
import * as D from '../../js/desimal.js';
import { SOAL } from '../../js/soal.js';
import { NASKAH_CONTOH, sampleNaskah, sampleHarga, sampleHargaCsv, sampleDividen, sampleLaporan } from '../../js/sample.js';

export const NAMA = 'Kit Saham';
export const IKON_TEKS = 'Kit Saham';
export const SITUS = 'https://kit-saham.pages.dev';
export const WARNA = '#0b3b38';
export const TEMA = 'light dark';
export const KATEGORI = 'FinanceApplication';

const rp = (v) => D.formatUang(v, 'IDR');

const naskah = sampleNaskah();
const angka = N.ambilAngka(naskah.teks);
const cekNaskah = angka.map((f) => [f, naskah.catatan.find((c) => c.start === f.start && c.raw === f.raw)])
  .filter(([f, c]) => c && c.sumber.angka && N.ikutDicek(f, c.pilih))
  .map(([f, c]) => [f.raw, `${c.sumber.angka}${c.sumber.skala === 'jutaan' ? ' (tabel dalam jutaan)' : ''}`, N.HASIL[N.periksa(f, c.pilih, c.sumber).status][0]]);
const klaim = angka.find((f) => f.raw === '25%');
const banding = N.cekBanding(naskah.banding[0], klaim);

const pesan = [];
const sesi = H.buatSesi((m) => pesan.push(m));
sesi({ t: 'muat', buffer: new TextEncoder().encode(sampleHargaCsv()).buffer });
const dimuat = pesan.find((m) => m.t === 'muat');
sesi({ t: 'cek', opsi: { ...sampleHarga(), kolom: dimuat.kolom, hariIni: '2026-12-22' } });
const harga = pesan.at(-1);

const isiDividen = sampleDividen();
const dividen = V.cocokkan(isiDividen, isiDividen.perTanggal);
const laporan = L.banding(sampleLaporan());
const kredit = SOAL.find((s) => s.id === 'kredit');

export const BERANDA = {
  judul: 'Kit Saham: Cek Angka Naskah, Data Harga, dan Dividen',
  deskripsi: 'Lima alat gratis untuk mengecek angka naskah saham, data harga, dividen masuk, dan laporan tahunan, plus latihan arus kas. Tanpa akun dan tanpa unggah.',
  bagian: [
    {
      h2: 'Untuk apa Kit Saham dipakai',
      p: [
        'Kit Saham membantu kamu mengecek angka sebelum dipakai atau dibagikan. Alat ini cocok untuk penulis konten saham, investor ritel, dan kamu yang sedang belajar membaca laporan keuangan.',
        'Aplikasi ini membandingkan angka yang kamu masukkan. Ia tidak menyarankan beli atau jual, tidak menilai saham, dan tidak meramal harga.',
      ],
    },
    {
      h2: 'Cara mulai',
      ol: [
        'Pilih alat di atas. Tiap alat punya tombol "Coba contoh" berisi data karangan.',
        'Tempel, muat, atau ketik datamu sendiri.',
        'Baca hasilnya. Empat alat pertama bisa diunduh sebagai CSV. Lembar cek naskah dan soal latihan bisa dicetak.',
      ],
    },
    {
      h2: 'Batas yang perlu kamu tahu',
      ul: [
        'Tidak membaca PDF, gambar, atau Excel. Simpan sebagai CSV dulu, atau ketik angkanya.',
        'Tidak tahu apakah angka sumber yang kamu ketik itu benar.',
        'Isian tersimpan di browser ini saja. Berkas harga tidak disimpan sama sekali.',
      ],
    },
  ],
  tanyaJawab: [
    ['Apakah Kit Saham memberi rekomendasi saham?', 'Tidak. Kit Saham hanya mengecek dan mencocokkan angka. Keputusan investasi tetap milikmu.'],
    ['Apakah datanya dikirim ke server?', 'Tidak. Semua dihitung di browser perangkatmu. Tidak ada akun, pelacak, atau unggahan.'],
    ['Bisa dipakai tanpa internet?', 'Bisa, sesudah halamannya pernah dibuka sekali dengan internet.'],
  ],
};

export const HALAMAN = [
  {
    jalur: '/cek-angka-naskah/',
    h1: 'Cara mengecek angka di naskah saham',
    tanya: 'Apakah angka di naskah sama dengan angka di laporannya?',
    judul: 'Cek Angka Naskah Saham dengan Sumbernya | Kit Saham',
    deskripsi: 'Tempel naskah atau takarir, lalu cocokkan tiap angka dengan laporan keuangan. Ketahuan mana yang cocok, salah satuan, atau angkanya beda.',
    buka: ['Buka Cek Angka Naskah', '#/naskah'],
    bagian: [
      {
        h2: 'Langkahnya',
        ol: [
          'Tempel naskah, lalu tekan "Baca angka". Semua angkanya didaftar otomatis.',
          'Untuk tiap angka, ketik angka persis seperti yang tercetak di laporan.',
          'Pilih skala tabelnya: penuh, ribuan, jutaan, miliaran, atau triliunan.',
          'Lihat hasilnya, lalu unduh lembar ceknya sebagai CSV atau cetak.',
        ],
      },
      { h2: 'Contoh naskah', p: ['Nama usaha dan angka di bawah ini karangan. Tombol "Coba contoh" di aplikasi memakai naskah yang sama.'], pre: NASKAH_CONTOH },
      {
        h2: 'Hasil ceknya',
        tabel: { nama: 'Hasil cek angka naskah contoh', kepala: ['Di naskah', 'Di laporan', 'Hasil'], baris: cekNaskah },
        akhir: [
          'Angka "Rp2 juta" ketahuan salah satuan. Laporannya menulis 2.004 di tabel jutaan, artinya sekitar Rp2 miliar.',
          `Klaim "naik 25%" dihitung ulang dari pendapatan lama ${naskah.banding[0].lama.angka} dan baru ${naskah.banding[0].baru.angka} (jutaan). Hasilnya naik ${D.formatId(banding.persen, 2)}%, bukan 25%.`,
          'Angka yang belum kamu beri sumber ditandai "Belum ada sumber", jadi tidak ada yang terlewat diam-diam.',
        ],
      },
      {
        h2: 'Persen dan poin persen itu beda',
        p: ['Persen adalah selisih dibagi angka lama. Poin persen adalah selisih dua angka persen. Margin dari 20% ke 22% naik 2 poin persen, bukan 2%.'],
      },
    ],
    tanyaJawab: [
      ['Apakah aplikasi mengambil angka dari laporan keuangan sendiri?', 'Tidak. Kamu yang membuka laporan dan mengetik angkanya. Aplikasi hanya membandingkan.'],
      ['Kenapa "Rp1,25 triliun" dianggap cocok dengan 1.247.300 juta?', 'Karena pembulatannya mengikuti cara naskah menulis angka. Naskah memakai dua angka di belakang koma, jadi sumbernya dibulatkan dengan cara yang sama.'],
      ['Kenapa huruf M ditanyakan?', 'Karena M bisa berarti miliar, bisa juga juta. Kamu yang memilih artinya, supaya tidak salah hitung.'],
      ['Apakah angka yang ditulis dengan kata ikut terbaca?', 'Tidak. "Dua miliar" tidak terbaca. Periksa daftar angkanya sebelum selesai.'],
    ],
  },
  {
    jalur: '/cek-data-harga/',
    h1: 'Cara mengecek data harga saham di CSV',
    tanya: 'Apakah berkas harga harianmu bolong, kembar, atau salah satuan?',
    judul: 'Cek Data Harga Saham CSV: Bolong dan Kembar | Kit Saham',
    deskripsi: 'Muat CSV harga harian, lalu temukan baris kembar, tanggal bolong, high di bawah low, dan lompatan harga. Diproses di browser, tidak diunggah.',
    buka: ['Buka Cek Data Harga', '#/harga'],
    bagian: [
      {
        h2: 'Langkahnya',
        ol: [
          'Muat berkas CSV atau TSV berisi tanggal, kode, open, high, low, close, dan volume. Batasnya 80 MB.',
          'Periksa tebakan kolomnya. Ganti kalau ada yang keliru.',
          'Baca temuannya. Kamu bisa menyaring menurut tingkat, jenis, atau kode.',
          'Unduh daftar temuan, atau berkas yang sudah dibersihkan.',
        ],
      },
      {
        h2: 'Contoh temuan',
        p: [`Data contoh berisi ${harga.ringkasan.baris} baris dan ${harga.ringkasan.kode} kode karangan. Cacatnya sengaja ditanam, dan ini yang ditemukan:`],
        tabel: {
          nama: 'Temuan dari data harga contoh', kepala: ['Tingkat', 'Temuan', 'Kode'],
          baris: harga.findings.filter((f) => f.severity !== 'info').map((f) => [H.TINGKAT[f.severity], H.JENIS[f.type], f.code]),
        },
      },
      {
        h2: 'Arti tingkatnya',
        ul: [
          'Pasti salah: isinya tidak mungkin benar, misalnya harga tertinggi di bawah harga terendah.',
          'Perlu dicek: bisa salah, bisa juga wajar. Lompatan harga, misalnya, bisa karena pemecahan saham.',
          'Info: biasanya bukan kesalahan, misalnya volume 0 karena sahamnya tidak diperdagangkan hari itu.',
        ],
      },
    ],
    tanyaJawab: [
      ['Apa isi berkas bersih?', 'Data yang sama, tanpa baris yang persis kembar, dan memakai peta kode yang kamu isi. Harga tidak pernah diubah. Teks yang mirip rumus Excel diberi tanda kutip supaya tidak jalan.'],
      ['Apakah aplikasi tahu hari libur bursa?', 'Tidak. Hari kerja yang kosong di semua kode ditandai "Mungkin libur bursa". Cocokkan sendiri dengan kalender bursa.'],
      ['Apakah aplikasi menyediakan data harga?', 'Tidak. Kamu memuat berkas milikmu sendiri.'],
      ['Kenapa berkasnya hilang saat halaman dimuat ulang?', 'Karena berkas harga sengaja tidak disimpan. Muat lagi kalau masih perlu.'],
    ],
  },
  {
    jalur: '/cocok-dividen/',
    h1: 'Cara mencocokkan dividen yang masuk',
    tanya: 'Apakah dividen yang masuk sudah sesuai hakmu?',
    judul: 'Cocokkan Dividen Masuk dengan Hakmu | Kit Saham',
    deskripsi: 'Catat hak dividen per saham dan uang yang masuk ke rekening. Ketahuan mana yang lunas, kurang, lebih, atau belum masuk. Gratis, tanpa akun.',
    buka: ['Buka Cocok Dividen', '#/dividen'],
    bagian: [
      {
        h2: 'Rumusnya',
        rumus: 'Hak bersih = jumlah lembar x dividen per lembar - potongan pajak',
        p: ['Satu lot sama dengan 100 lembar. Hak bersih dibulatkan ke Rupiah penuh. Selisih sampai Rp1 dianggap pembulatan, jadi tetap lunas.'],
      },
      {
        h2: 'Langkahnya',
        ol: [
          'Catat hakmu: kode, tanggal bayar, rekening, jumlah saham, dan dividen per lembar.',
          'Isi potongan pajak sesuai bukti dari sekuritas. Kosongkan kalau tidak ada.',
          'Catat uang yang masuk satu per satu, atau impor dari CSV.',
          'Lihat statusnya, lengkap dengan total per rekening dan per kode.',
        ],
      },
      {
        h2: 'Contoh hasil',
        p: ['Kode dan angka ini karangan, dihitung per 1 April 2026.'],
        tabel: {
          nama: 'Contoh hasil cocok dividen', kepala: ['Hak', 'Potongan', 'Hak bersih', 'Diterima', 'Status'],
          baris: dividen.hak.map((d) => [`${d.h.kode}, ${d.h.jumlah} ${d.h.satuan} x ${d.h.dps}`, d.h.pajak ? `${d.h.pajak}%` : 'Tidak ada', rp(d.bersih), rp(d.diterima), d.label]),
        },
        akhir: ['CTH3 punya dua pembagian di hari yang sama, dan ada uang masuk Rp80.000. Uang itu tidak dipasangkan otomatis. Kamu yang memilih untuk pembagian yang mana.'],
      },
    ],
    tanyaJawab: [
      ['Berapa pajak dividen yang harus aku isi?', 'Ikuti bukti potong atau catatan dari sekuritasmu. Aplikasi tidak menetapkan aturan pajak.'],
      ['Kenapa uang yang masuk tidak langsung dianggap lunas?', 'Bisa karena ada lebih dari satu kemungkinan, atau uangnya masuk sebelum tanggal bayar. Aplikasi bertanya daripada menebak.'],
      ['Apakah aplikasi terhubung ke rekening sekuritas?', 'Tidak. Semua data kamu catat atau impor sendiri. Pakai nama panggilan, jangan nomor rekening asli.'],
    ],
  },
  {
    jalur: '/beda-laporan-tahunan/',
    h1: 'Cara membandingkan dua laporan tahunan',
    tanya: 'Apa yang berubah dari laporan tahun lalu ke tahun ini?',
    judul: 'Bandingkan Laporan Tahunan Dua Tahun | Kit Saham',
    deskripsi: 'Catat segmen, pelanggan, dan risiko dari dua laporan tahunan. Keluar daftar yang tetap, berubah, baru, atau hilang, lengkap dengan nomor halaman.',
    buka: ['Buka Beda Laporan Tahunan', '#/laporan'],
    bagian: [
      {
        h2: 'Langkahnya',
        ol: [
          'Buka laporan lama dan baru dari satu perusahaan.',
          'Catat butir pentingnya: segmen usaha, pelanggan utama, risiko, atau lainnya. Tulis juga halamannya.',
          'Periksa butir yang ditandai "Mungkin ganti nama", lalu pasangkan sendiri kalau memang sama.',
          'Unduh hasilnya sebagai CSV.',
        ],
      },
      {
        h2: 'Contoh hasil',
        p: ['Perusahaan dan angkanya karangan.'],
        tabel: {
          nama: 'Contoh beda laporan tahunan', kepala: ['Butir', 'Hasil', 'Halaman'],
          baris: laporan.baris.map((r) => [[...new Set([...r.lama, ...r.baru].map((i) => i.nama))].join(' / '), L.STATUS[r.status][0], L.rujukan(r)]),
        },
      },
      {
        h2: 'Hati-hati dengan angka yang disajikan kembali',
        p: ['Laporan baru kadang menulis ulang angka tahun lalu dengan nilai yang berbeda. Aplikasi menandainya dan meminta kamu memilih angka pembanding. Di contoh, itu terjadi pada segmen Perabot rumah.'],
      },
    ],
    tanyaJawab: [
      ['Bisa membaca PDF laporan tahunan?', 'Tidak. Kamu yang membaca dan mencatat butirnya. Aplikasi yang membandingkan.'],
      ['Kalau sebuah risiko hilang, apakah risikonya sudah selesai?', 'Belum tentu. "Hilang" hanya berarti butir itu tidak ada di catatanmu untuk laporan baru. Cek lagi laporannya.'],
      ['Bagaimana kalau satu segmen dipecah jadi dua?', 'Pasangkan satu butir lama dengan beberapa butir baru. Jumlahnya yang dibandingkan.'],
    ],
  },
  {
    jalur: '/latihan-arus-kas/',
    h1: 'Latihan soal arus kas untuk pemula',
    tanya: 'Kapan uang benar-benar bergerak, dan kapan cuma tercatat?',
    judul: 'Latihan Soal Arus Kas dan Jawabannya | Kit Saham',
    deskripsi: 'Dua belas soal arus kas dari mudah ke sulit, lengkap dengan kunci, penjelasan, jurnal, dan skor. Bisa dicetak. Gratis, tanpa akun.',
    buka: ['Mulai latihan', '#/latihan'],
    bagian: [
      {
        h2: 'Contoh soal',
        p: [`${kredit.judul}. ${kredit.cerita}`],
        ol: kredit.tanya.map((t) => `${t.tanya} Jawaban: ${A.teksKunci(t)}.`),
        akhir: [kredit.penjelasan],
      },
      {
        h2: `Daftar ${SOAL.length} soal`,
        tabel: { nama: 'Daftar soal latihan arus kas', kepala: ['Soal', 'Tingkat', 'Pertanyaan'], baris: SOAL.map((s) => [s.judul, s.tingkat, String(s.tanya.length)]) },
      },
      {
        h2: 'Tiga kelompok arus kas',
        ul: [
          'Operasi: uang dari kegiatan usaha sehari-hari, misalnya penjualan tunai dan bayar pemasok.',
          'Investasi: uang untuk membeli atau menjual aset jangka panjang, misalnya peralatan.',
          'Pendanaan: uang dari pemilik atau pinjaman, misalnya utang bank.',
        ],
      },
    ],
    tanyaJawab: [
      ['Kenapa laba bisa naik padahal kas tidak bertambah?', 'Karena penjualan kredit sudah dicatat sebagai pendapatan, sedangkan uangnya belum diterima.'],
      ['Kenapa tidak ada soal bunga dan dividen?', 'Penggolongannya di standar akuntansi Indonesia berubah untuk periode mulai 1 Januari 2027. Soalnya sengaja ditiadakan supaya kamu tidak menghafal aturan yang berganti.'],
      ['Bisa dicetak untuk kelas?', 'Bisa. Ada versi cetak untuk soal dan kuncinya.'],
    ],
  },
];
