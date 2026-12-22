// Membaca data dari penyimpanan atau berkas cadangan. Bentuk apa pun tidak dipercaya:
// hanya field yang dikenal yang disalin, dan yang tidak sah dilaporkan.
import { MAX_NASKAH, SKALA } from './naskah.js';
import { MAX_BARIS } from './dividen.js';
import { KATEGORI } from './laporan.js';

export const APP = 'kit-saham';
export const MAX_BACKUP_CHARS = 8 * 1024 * 1024;
export const TOOLS = ['naskah', 'harga', 'dividen', 'laporan', 'latihan'];
export const MAX_CATATAN = 600;
export const MAX_BUTIR = 300;

export const emptyTool = {
  naskah: () => ({ draf: '', teks: '', gaya: 'auto', catatan: [], lepas: [], banding: [], nomor: 0 }),
  harga: () => ({ ambang: '40', kodeTunggal: '', peta: [] }),
  dividen: () => ({ hak: [], masuk: [], alokasi: {}, perTanggal: '', nomor: 0 }),
  laporan: () => ({ perusahaan: '', lama: { label: '', items: [] }, baru: { label: '', items: [] }, pasangan: [], dasar: {}, nomor: 0 }),
  latihan: () => ({ jawaban: {} }),
};
export const emptyState = () => Object.fromEntries(TOOLS.map((t) => [t, emptyTool[t]()]));

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const bad = () => { throw new Error('tidak sah'); };
const str = (max) => (v) => (typeof v === 'string' && v.length <= max ? v : bad());
const int = (lo, hi) => (v) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : bad());
const bool = (v) => (typeof v === 'boolean' ? v : bad());
const oneOf = (...list) => (v) => (list.includes(v) ? v : bad());
const list = (check, max) => (v) => (Array.isArray(v) && v.length <= max ? v.map(check) : bad());
const shape = (spec) => (v) => {
  if (!isObj(v)) bad();
  const out = {};
  for (const [key, check] of Object.entries(spec)) out[key] = check(v[key]);
  return out;
};
const id = (v) => (typeof v === 'string' && /^[A-Za-z0-9-]{1,30}$/.test(v) ? v : bad());
const map = (check, max) => (v) => {
  if (!isObj(v) || Object.keys(v).length > max) bad();
  const out = {};
  for (const [k, x] of Object.entries(v)) out[id(k)] = check(x);
  return out;
};

const skala = oneOf(...Object.keys(SKALA));
const uang = oneOf('', 'IDR', 'USD');
const gayaSumber = oneOf('id', 'en');
const catatan = shape({
  id, start: int(0, MAX_NASKAH), raw: str(120), before: str(40), after: str(40),
  pilih: shape({ skala: oneOf('', '0', '3', '6', '9', '12'), angka: oneOf('', 'ribuan', 'desimal'), tanda: oneOf('', 'positif', 'negatif'), periode: str(30), ikut: oneOf('', 'ya', 'tidak') }),
  sumber: shape({ angka: str(40), skala, gaya: gayaSumber, mataUang: uang, periode: str(30), dokumen: str(160), halaman: str(20) }),
});
const sisi = shape({ angka: str(40), skala, gaya: gayaSumber, mataUang: uang });
const butir = shape({
  id, kategori: oneOf(...Object.keys(KATEGORI)), nama: str(160), nilai: str(30), skala: oneOf('', ...Object.keys(SKALA)), mataUang: uang,
  porsi: str(10), halaman: str(20), kutipan: str(400), lalu: str(30),
});

const FIELDS = {
  naskah: {
    draf: str(MAX_NASKAH), teks: str(MAX_NASKAH), gaya: oneOf('auto', 'id', 'en'), catatan: list(catatan, MAX_CATATAN), lepas: list(catatan, MAX_CATATAN),
    banding: list(shape({ id, klaim: str(30), lama: sisi, baru: sisi, jenisNilai: oneOf('angka', 'persen') }), 50), nomor: int(0, 1e9),
  },
  harga: { ambang: str(10), kodeTunggal: str(20), peta: list(shape({ lama: str(20), baru: str(20) }), 200) },
  dividen: {
    hak: list(shape({ id, kode: str(20), tanggal: str(10), rekening: str(60), jumlah: str(20), satuan: oneOf('lembar', 'lot'), dps: str(30), pajakMode: oneOf('persen', 'rupiah'), pajak: str(30) }), MAX_BARIS),
    masuk: list(shape({ id, tanggal: str(10), rekening: str(60), ket: str(200), jumlah: str(30) }), MAX_BARIS),
    alokasi: map(list(shape({ hakId: id, jumlah: str(30) }), 100), MAX_BARIS), perTanggal: str(10), nomor: int(0, 1e9),
  },
  laporan: {
    perusahaan: str(120), lama: shape({ label: str(60), items: list(butir, MAX_BUTIR) }), baru: shape({ label: str(60), items: list(butir, MAX_BUTIR) }),
    pasangan: list(shape({ id, lama: list(id, 50), baru: list(id, 50) }), MAX_BUTIR), dasar: map(oneOf('', 'asli', 'baru'), MAX_BUTIR), nomor: int(0, 1e9),
  },
  latihan: { jawaban: map(shape({ isi: map(str(40), 20), periksa: bool }), 40) },
};

const LABELS = { naskah: 'Cek Angka Naskah', harga: 'Cek Data Harga', dividen: 'Cocok Dividen', laporan: 'Beda Laporan', latihan: 'Latihan Arus Kas' };

// Mengembalikan { state, problems }. problems kosong berarti semua data terbaca utuh.
export function readState(raw) {
  const state = emptyState();
  const problems = [];
  if (!isObj(raw)) return { state, problems: ['Isi data tidak dikenali.'] };
  for (const tool of TOOLS) {
    if (!isObj(raw[tool])) { problems.push(`Bagian ${LABELS[tool]} tidak ada.`); continue; }
    for (const [field, check] of Object.entries(FIELDS[tool])) {
      try { state[tool][field] = check(raw[tool][field]); } catch { problems.push(`${LABELS[tool]}: isian "${field}" tidak sah.`); }
    }
  }
  return { state, problems };
}

export const makeBackup = (state, now = new Date()) => JSON.stringify({ app: APP, version: 1, exportedAt: now.toISOString(), data: state });

// Pemulihan bersifat semua atau tidak sama sekali: berkas yang sebagian rusak ditolak.
export function parseBackup(text) {
  if (text.length > MAX_BACKUP_CHARS) throw new Error('Berkas terlalu besar untuk cadangan Kit Saham.');
  let obj;
  try { obj = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('Berkas ini bukan JSON yang valid.'); }
  if (!isObj(obj) || obj.app !== APP || !isObj(obj.data)) throw new Error('Berkas ini bukan cadangan Kit Saham.');
  if (obj.version !== 1) throw new Error('Versi cadangan ini belum dikenali.');
  const { state, problems } = readState(obj.data);
  if (problems.length) throw new Error(`Cadangan tidak dipulihkan karena ada ${problems.length} data rusak. ${problems[0]}`);
  return state;
}
