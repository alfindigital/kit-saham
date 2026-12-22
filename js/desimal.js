// Desimal persis: bilangan bulat BigInt plus jumlah angka di belakang koma.
// Semua uang dan jumlah lewat sini, tidak pernah lewat pecahan biner.

export const dec = (v, s = 0) => ({ v: BigInt(v), s });
export const ZERO = dec(0);

// Menerima tulisan baku "-1234.5" (titik desimal, tanpa pemisah ribuan).
export function fromPlain(text) {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!m) throw new Error('Bukan angka: ' + text);
  const frac = m[3] || '';
  return { v: BigInt(m[1] + m[2] + frac), s: frac.length };
}

const pow10 = (n) => 10n ** BigInt(n);
const at = (d, s) => d.v * pow10(s - d.s);
const align = (a, b) => { const s = Math.max(a.s, b.s); return [at(a, s), at(b, s), s]; };

export const add = (a, b) => { const [x, y, s] = align(a, b); return { v: x + y, s }; };
export const sub = (a, b) => { const [x, y, s] = align(a, b); return { v: x - y, s }; };
export const mul = (a, b) => ({ v: a.v * b.v, s: a.s + b.s });
export const sum = (list) => list.reduce(add, ZERO);
export const neg = (a) => ({ v: -a.v, s: a.s });
export const abs = (a) => (a.v < 0n ? neg(a) : a);
export const sign = (a) => (a.v > 0n ? 1 : a.v < 0n ? -1 : 0);
export const cmp = (a, b) => { const [x, y] = align(a, b); return x > y ? 1 : x < y ? -1 : 0; };
export const eq = (a, b) => cmp(a, b) === 0;
export const min = (a, b) => (cmp(a, b) <= 0 ? a : b);
export const isZero = (a) => a.v === 0n;
// geser koma: shift(d, 3) berarti dikali seribu, shift(d, -3) dibagi seribu
export const shift = (a, e) => (a.s - e >= 0 ? { v: a.v, s: a.s - e } : { v: a.v * pow10(e - a.s), s: 0 });

// pembagian BigInt dengan pembulatan setengah menjauhi nol
function divRound(n, d) {
  const negative = (n < 0n) !== (d < 0n);
  const an = n < 0n ? -n : n;
  const ad = d < 0n ? -d : d;
  const q = (an * 2n + ad) / (ad * 2n);
  return negative ? -q : q;
}

export function div(a, b, places) {
  if (b.v === 0n) throw new Error('Tidak bisa membagi dengan nol.');
  const e = places + b.s - a.s;
  const n = e >= 0 ? a.v * pow10(e) : a.v;
  const d = e >= 0 ? b.v : b.v * pow10(-e);
  return { v: divRound(n, d), s: places };
}

// Bulatkan ke kelipatan 10^exp (exp boleh negatif: -2 berarti dua angka di belakang koma).
export function roundTo(a, exp) {
  if (-exp >= a.s) return a;
  const q = divRound(a.v, pow10(exp + a.s));
  return exp >= 0 ? { v: q * pow10(exp), s: 0 } : { v: q, s: -exp };
}

export function toPlain(a) {
  let digits = (a.v < 0n ? -a.v : a.v).toString().padStart(a.s + 1, '0');
  let frac = a.s ? digits.slice(digits.length - a.s).replace(/0+$/, '') : '';
  const whole = a.s ? digits.slice(0, digits.length - a.s) : digits;
  return (a.v < 0n ? '-' : '') + whole + (frac ? '.' + frac : '');
}

// Tampilan Indonesia: titik ribuan, koma desimal.
export function formatId(a, maxPlaces = 6) {
  const [whole, frac] = toPlain(roundTo(a, -maxPlaces)).split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (frac ? ',' + frac : '');
}

export function formatUang(a, mataUang = 'IDR', maxPlaces = 2) {
  const s = formatId(abs(a), maxPlaces);
  const neg_ = sign(roundTo(a, -maxPlaces)) < 0 ? '-' : '';
  return neg_ + (mataUang === 'USD' ? 'US$' : mataUang === 'IDR' ? 'Rp' : '') + s;
}

// Ketikan pengguna di isian aplikasi: gaya Indonesia saja. null = tidak terbaca.
export function parseKetik(text) {
  let s = String(text ?? '').trim().replace(/\s+/g, '').replace(/^rp\.?/i, '');
  let negative = false;
  const paren = /^\((.*)\)$/.exec(s);
  if (paren) { negative = true; s = paren[1]; }
  if (/^[-\u2212]/.test(s)) { negative = !negative; s = s.slice(1); }
  s = s.replace(/^rp\.?/i, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(s) || s.length > 30) return null;
  const d = fromPlain(s.replace(/\./g, '').replace(',', '.'));
  return negative ? neg(d) : d;
}
