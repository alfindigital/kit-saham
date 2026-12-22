// Tanggal kalender polos "YYYY-MM-DD". Dihitung sebagai nomor hari (UTC), jadi zona waktu tidak berpengaruh.

const DAY = 86400000;
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const BULAN = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, peb: 2, pebruari: 2, mar: 3, maret: 3, march: 3,
  apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, ags: 8, agus: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oct: 10, oktober: 10, october: 10, nov: 11, nop: 11, november: 11, nopember: 11, des: 12, dec: 12, desember: 12, december: 12,
};

// Mengembalikan "YYYY-MM-DD" atau null kalau tanggalnya tidak ada di kalender.
export function iso(y, m, d) {
  if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const dayNumber = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY;
export const fromDayNumber = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const weekday = (s) => ((dayNumber(s) % 7) + 11) % 7; // 0 = Minggu
export const isWeekend = (s) => { const w = weekday(s); return w === 0 || w === 6; };
export const isIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8)) === s;
export const tampil = (s) => (isIso(s) ? `${+s.slice(8)} ${BULAN_PENDEK[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : s);

export function weekdaysBetween(a, b) {
  const out = [];
  for (let n = dayNumber(a) + 1; n < dayNumber(b); n += 1) {
    const s = fromDayNumber(n);
    if (!isWeekend(s)) out.push(s);
  }
  return out;
}

// Ketikan atau isi CSV yang urutannya sudah jelas: ISO, atau hari/bulan/tahun.
export function parseKetikTanggal(text) {
  const s = String(text ?? '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[\s-]+([a-z]+)\.?[\s-]+(\d{4})$/i.exec(s);
  if (m && BULAN[m[2].toLowerCase()]) return iso(+m[3], BULAN[m[2].toLowerCase()], +m[1]);
  return null;
}
