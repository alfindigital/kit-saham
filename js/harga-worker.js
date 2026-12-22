// Pekerja latar: memproses berkas harga supaya halaman tidak macet.
import { buatSesi } from './harga.js';

const terima = buatSesi((m) => self.postMessage(m));
self.onmessage = (e) => terima(e.data);
