# Kit Saham

Lima alat kecil untuk **mengecek dan mencocokkan** angka. Cocok buat penulis konten saham, investor ritel, dan kamu yang lagi belajar baca laporan keuangan. Jalan di browser, tanpa akun, tanpa unggah, tanpa iklan.

Aplikasi ini **tidak** menyarankan beli atau jual, tidak menilai saham, dan tidak meramal.

**Coba langsung:** https://kit-saham.pages.dev

## Yang bisa dilakukan

- **Cek Angka Naskah.** Tempel naskah atau takarir. Semua angkanya didaftar (Rp, US$, ribu, juta, miliar, triliun, %, poin persen, kali, lembar, lot). Kamu ketik angka yang tercetak di sumbernya, lalu keluar hasil: cocok, cocok setelah dibulatkan, satuan beda, angka beda, periode beda, mata uang beda, tanda beda, atau belum ada sumber. Ada juga penghitung persen naik atau turun. Lembar ceknya bisa diunduh CSV atau dicetak.
- **Cek Data Harga.** Muat CSV atau TSV harga harian. Dicari baris kembar, tanggal bolong, Sabtu atau Minggu, angka rusak, high di bawah low, satuan harga atau volume yang mirip tercampur, lompatan harga, dan dugaan ganti kode. Hasilnya bisa diunduh, termasuk versi bersih.
- **Cocok Dividen.** Catat hak dividen dan uang yang masuk. Keluar status lunas, kurang, lebih, belum masuk, atau belum jatuh tempo, lengkap dengan total per rekening dan per kode.
- **Beda Laporan Tahunan.** Catat butir dari laporan lama dan baru beserta halamannya. Keluar daftar yang tetap, berubah, baru, hilang, atau mungkin ganti nama.
- **Latihan Arus Kas.** Dua belas soal dari mudah ke sulit, dengan kunci, penjelasan, jurnal, skor, dan versi cetak.

Tiap alat punya "Coba contoh". Semua usaha, kode (CTH1 dan seterusnya), dan angka di contoh itu **karangan**. Contoh tidak pernah menimpa pekerjaanmu.

## Aturan hitung yang perlu kamu tahu

- Uang dan jumlah dihitung persis (bilangan bulat besar), bukan pecahan komputer yang bisa meleset.
- Angka ditulis cara Indonesia: titik untuk ribuan, koma untuk desimal.
- **Naskah:** pembulatan mengikuti cara naskah menulis angkanya. "Rp1,2 miliar" cocok dengan 1.234 juta. Huruf M, T, B, dan K punya lebih dari satu arti, jadi kamu yang memilih. Angka seperti "1.250" tanpa petunjuk lain juga ditanyakan.
- **Naskah:** pada rentang seperti "Rp2-3 miliar", satuan ujungnya berlaku juga untuk angka depan. Angka dalam kurung bisa berarti negatif atau cuma keterangan. Kalau katanya tidak menjelaskan, kamu yang memilih.
- **Naskah:** tahun, tanggal, label kuartal, nomor daftar, dan nomor telepon dilewati. Kamu bisa memasukkannya lagi.
- **Persen:** selisih dibagi angka lama. Kalau angka lama nol atau minus, persentase tidak diberikan. Selisih dua angka persen disebut **poin persen**.
- **Harga:** volume 0 itu wajar untuk saham yang tidak diperdagangkan. Open, high, dan low 0 di hari seperti itu juga bukan kesalahan. Temuan "mirip" hanya dugaan. Harga tidak pernah diubah.
- **Berkas harga bersih:** hanya membuang baris yang persis kembar dan memakai peta kodemu.
- **CSV:** sel teks yang diawali `=`, `+`, `-`, atau `@` diberi tanda kutip tunggal supaya tidak jalan sebagai rumus. Angka negatif tidak disentuh.
- **Dividen:** hak bersih dibulatkan ke Rupiah penuh. Selisih sampai Rp1 dianggap pembulatan. Uang yang masuk sebelum tanggal bayar tidak otomatis dianggap pelunasan. Potongan pajak kamu isi sendiri sesuai bukti dari sekuritas. Aplikasi tidak menetapkan aturan pajak.
- **Latihan:** soal bunga dan dividen **sengaja tidak ada**. Standar akuntansi Indonesia untuk penggolongannya berubah untuk periode mulai 1 Januari 2027 (PSAK 118 beserta perubahan PSAK 207).

## Privasi

- Naskah, catatan, jawaban, dan pengaturan disimpan di `localStorage` browser perangkatmu.
- Berkas harga **tidak disimpan sama sekali**. Sesudah halaman dimuat ulang, muat lagi.
- Tidak ada server, akun, pelacak, atau huruf dari luar. Aplikasi hanya memuat berkasnya sendiri.
- Menu Data menyediakan cadangan dan pemulihan JSON. Data tidak dienkripsi.
- Jangan ketik nomor rekening asli. Pakai nama panggilan.

## Batasan

- Aplikasi tidak membaca PDF, gambar, atau Excel. Simpan sebagai CSV dulu, atau ketik angkanya.
- Aplikasi tidak tahu apakah angka sumber yang kamu ketik itu benar. Ia hanya membandingkan.
- Pengenalan angka di naskah memakai pola. Angka yang ditulis dengan kata ("dua miliar") tidak terbaca. Periksa daftar angkanya.
- "Periode beda" hanya muncul kalau kamu mengisi periode di naskah dan di sumber.
- Cek harga tidak punya kalender libur bursa. Hari tanpa data dari kode mana pun disebut "mungkin libur".
- Tanggal bolong tidak bisa dipastikan kalau berkasnya cuma satu kode.
- Berkas harga maksimal 80 MB. Layar menampilkan paling banyak 100 temuan sekaligus. CSV temuan berisi semuanya.
- Diuji di browser berbasis Chromium di komputer. Safari, Firefox, dan HP asli belum diuji.

## Jalankan di komputer sendiri

Butuh Node.js 22 atau lebih baru. Aplikasinya (`js/`) tanpa dependensi. Halamannya dirakit dengan Astro jadi HTML biasa di `dist/`.

```
git clone https://github.com/alfindigital/kit-saham.git
cd kit-saham
npm ci
npm start        # rakit, lalu buka http://localhost:8080
npm run build    # rakit ke dist/ dan periksa hasilnya
npm test         # rakit, lalu semua tes
```

Service worker hanya aktif lewat `http://localhost` atau HTTPS.

Logika ada di `js/naskah.js`, `js/harga.js`, `js/dividen.js`, `js/laporan.js`, `js/latihan.js`, `js/soal.js`, `js/desimal.js`, `js/tanggal.js`, `js/csv.js`, `js/backup.js`, dan `js/store.js`. Antarmuka di `js/app.js`, `js/ui.js`, dan `js/view-*.js`.

## Mengubah isi

- Judul, penjelasan, dan tanya jawab halaman depan serta panduan ada di `src/data/halaman.mjs`. Angka contohnya dihitung `js/` saat dirakit.
- Teks pembuka aplikasi ada di `js/beranda.js`, dipakai aplikasi dan halaman HTML sekaligus.
- Kalau berkas aplikasi atau daftar halaman berubah, naikkan `VERSI` di `sw.js`.
- `tools/check-dist.mjs` menggagalkan `npm run build` kalau ada tautan putus, halaman tanpa isi, atau daftar offline yang basi.
- Yang dipasang ke Cloudflare Pages adalah `dist/`, bukan folder utama.

## Lisensi

MIT. Lihat berkas `LICENSE`.
