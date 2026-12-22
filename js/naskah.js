// Cek Angka Naskah: ambil semua angka dari naskah, lalu cocokkan dengan angka sumber yang kamu ketik.
import * as D from './desimal.js';

export const MAX_NASKAH = 50_000;
export const SKALA = { penuh: 0, ribuan: 3, jutaan: 6, miliaran: 9, triliunan: 12 };
export const JENIS = { uang: 'uang', persen: 'persen', poin: 'poin persen', bps: 'basis poin', kali: 'kali', lembar: 'lembar', lot: 'lot', angka: 'angka' };
const TANPA_SKALA = ['persen', 'poin', 'bps', 'kali'];
const KONTEKS = 30;

const BLN = '(?:jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun[ie]?|jul[iy]?|agu(?:stus)?|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|no[vp](?:ember)?|des(?:ember)?|dec(?:ember)?)';
// Daerah yang angkanya bukan angka yang perlu dicek. Urutannya menentukan alasan yang dipakai.
const AREA = [
  ['label periode', /(?<![A-Za-z0-9])(?:(?:[1-4]Q|[1-4]H|3M|6M|9M|12M)[ '\u2019]?(?:20\d\d|\d\d)|(?:Q[1-4]|H[12]|TW[ -]?[1-4]|FY)(?:[ '\u2019-]?(?:20\d\d|\d\d))?|(?:kuartal|triwulan|semester)[ -](?:ke-)?[1-4](?:[ /-]20\d\d)?)(?![A-Za-z0-9]|[.,]\d)/gi],
  ['tanggal', new RegExp(`(?<![\\d.,])(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}([/.-])\\d{1,2}\\1(?:\\d{4}|\\d{2})|\\d{1,2}[ -]${BLN}(?![A-Za-z])\\.?(?:[ -](?:20\\d\\d|\\d\\d))?|${BLN}[ -](?:\\d{1,2}, ?)?20\\d\\d)(?![\\d]|[.,]\\d)`, 'gi')],
  ['jam', /(?<![\d.,])\d{1,2}[.:]\d{2} ?(?:WIB|WITA|WIT)(?![A-Za-z])/gi],
  ['mirip nomor telepon', /(?<![\w.,])(?:\+62|62|0)(?:[ -]?\d){8,13}(?![\d]|[.,]\d)/g],
];

const SEBELUM = /(\()?[ \t]*(?:(?<![A-Za-z0-9])([-+\u2212])(?=Rp|IDR|US|\$))?(?:(?<![A-Za-z])(Rp\.?|IDR|US\$|USD|\$)[ \t]?)?(?:(?<![A-Za-z0-9.,)])([-+\u2212]))?$/i;
const SKALA_KATA = /^[ \t]?(ribu|rb|juta|jt|miliar|milyar|triliun|trilliun|trilyun|thousand|million|billion|trillion|mn|bn|tn)(?![A-Za-z])/i;
const SKALA_HURUF = /^[ \t]?([MTBKkmt])(?![A-Za-z0-9])/;
const SATUAN = [
  ['poin', /^[ \t]?(poin[ \t]+persen(?:tase)?)(?![A-Za-z])/i],
  ['persen', /^[ \t]?(%|persen(?![A-Za-z])|percent(?![A-Za-z]))/i],
  ['bps', /^[ \t]?(basis[ \t]+poin|bps)(?![A-Za-z])/i],
  ['kali', /^([ \t]?kali(?![A-Za-z])|[x\u00d7](?![A-Za-z0-9])(?![ \t]?\d))/i],
  ['lembar', /^[ \t]?(lembar)(?![A-Za-z])/i],
  ['lot', /^[ \t]?(lot)(?![A-Za-z])/i],
];
const MATA_BELAKANG = /^[ \t]?(rupiah|dolar[ \t]+AS|dolar|dollar|USD|IDR)(?![A-Za-z])/i;
const KATA_EXP = { ribu: 3, rb: 3, thousand: 3, juta: 6, jt: 6, million: 6, mn: 6, miliar: 9, milyar: 9, billion: 9, bn: 9, triliun: 12, trilliun: 12, trilyun: 12, trillion: 12, tn: 12 };
const BUKAN_SATUAN = [0, 'bukan satuan'];
const HURUF = {
  M: [[9, 'miliar'], [6, 'juta (million)'], BUKAN_SATUAN],
  T: [[12, 'triliun'], [3, 'ribu (thousand)'], BUKAN_SATUAN],
  B: [[9, 'miliar (billion)'], BUKAN_SATUAN],
  K: [[3, 'ribu'], BUKAN_SATUAN],
};

const ARAH_PERSEN = /(?<![A-Za-z])(naik|kenaikan|tumbuh|pertumbuhan|melonjak|lonjakan|meningkat|peningkatan|melesat|turun|penurunan|anjlok|merosot|menyusut|terpangkas|melemah|minus|negatif)(?![A-Za-z])/gi;
const ARAH_UANG = /(?<![A-Za-z])(rugi|kerugian|merugi|defisit|minus|negatif|laba|untung|keuntungan|surplus)(?![A-Za-z])/gi;
const TURUN = /^(turun|penurunan|anjlok|merosot|menyusut|terpangkas|melemah|minus|negatif|rugi|kerugian|merugi|defisit)$/i;

// Satu pemisah diikuti tiga angka ("1.250") bisa dua arti. Selain itu jelas.
export function bacaInti(core, gaya) {
  const dots = core.split('.').length - 1;
  const commas = core.split(',').length - 1;
  const grup = (s, sep) => new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(s);
  const hasil = (plain, pasti) => ({ plain, pasti });
  if (dots && commas) {
    const decimal = core.lastIndexOf('.') > core.lastIndexOf(',') ? '.' : ',';
    const thousand = decimal === '.' ? ',' : '.';
    const [whole, frac, extra] = core.split(decimal);
    if (extra !== undefined || !grup(whole, thousand)) return null;
    return hasil(whole.split(thousand).join('') + '.' + frac, decimal === ',' ? 'id' : 'en');
  }
  const sep = dots ? '.' : commas ? ',' : '';
  if (!sep) return hasil(core, null);
  if (dots + commas > 1) return grup(core, sep) ? hasil(core.split(sep).join(''), sep === '.' ? 'id' : 'en') : null;
  const [whole, frac] = core.split(sep);
  if (frac.length !== 3 || whole.length > 3 || whole === '0') return hasil(whole + '.' + frac, sep === ',' ? 'id' : 'en');
  const sebagaiRibuan = whole + frac;
  const sebagaiDesimal = whole + '.' + frac;
  if (gaya === 'id') return hasil(sep === '.' ? sebagaiRibuan : sebagaiDesimal, null);
  if (gaya === 'en') return hasil(sep === ',' ? sebagaiRibuan : sebagaiDesimal, null);
  return { plain: null, pasti: null, pilihan: { ribuan: sebagaiRibuan, desimal: sebagaiDesimal } };
}

function areaList(text) {
  const out = [];
  for (const [alasan, re] of AREA) {
    for (const m of text.matchAll(re)) {
      const start = m.index;
      const end = start + m[0].length;
      if (!out.some((a) => start < a.end && end > a.start)) out.push({ start, end, alasan });
    }
  }
  return out;
}

// Kalimat tempat angka berada, dari titik atau baris baru sebelumnya.
function awalKalimat(text, from, floor) {
  const potong = text.slice(floor, from);
  const m = [...potong.matchAll(/[.!?;](?=\s)|\n/g)].pop();
  return floor + (m ? m.index + 1 : 0);
}

export function ambilAngka(text, gayaPilihan = 'auto') {
  const areas = areaList(text);
  const items = [];
  const seenArea = new Set();
  const re = /\d+(?:[.,]\d+)*/g;
  let m;
  while ((m = re.exec(text))) {
    let core = m[0];
    const s = m.index;
    const area = areas.find((a) => s >= a.start && s < a.end);
    if (area) {
      if (!seenArea.has(area)) {
        seenArea.add(area);
        items.push({ start: area.start, end: area.end, core: text.slice(area.start, area.end), skip: area.alasan });
      }
      continue;
    }
    let e = s + core.length;
    const pre = SEBELUM.exec(text.slice(Math.max(0, s - 14), s));
    let start = s - (pre ? pre[0].replace(/^[ \t]+/, '').length : 0);
    const paren = Boolean(pre && pre[1]);
    const currencyRaw = pre && pre[3];
    const signRaw = pre && (pre[4] || pre[2]);
    let rest = text.slice(e, e + 40);
    let skala = null;
    let huruf = null;
    let jenis = null;
    let mata = currencyRaw ? (/rp|idr/i.test(currencyRaw) ? 'IDR' : 'USD') : null;
    const makan = (len) => { e += len; rest = rest.slice(len); };
    const kata = SKALA_KATA.exec(rest);
    if (kata) {
      skala = { exp: KATA_EXP[kata[1].toLowerCase()], kata: kata[1] };
      makan(kata[0].length);
      // "1,5 ribu triliun"
      const kedua = skala.exp === 3 && /^[ \t]?(miliar|milyar|triliun|trilliun|trilyun)(?![A-Za-z])/i.exec(rest);
      if (kedua) { skala = { exp: 3 + KATA_EXP[kedua[1].toLowerCase()], kata: `${kata[1]} ${kedua[1]}` }; makan(kedua[0].length); }
    } else {
      const h = SKALA_HURUF.exec(rest);
      // huruf kecil m dan t hanya dianggap satuan kalau angkanya berupa uang
      if (h && (/[MTBKk]/.test(h[1]) || currencyRaw)) { huruf = h[1].toUpperCase(); makan(h[0].length); }
    }
    for (const [nama, pola] of SATUAN) {
      const u = pola.exec(rest);
      if (u) { jenis = nama; makan(u[0].length); break; }
    }
    const belakang = MATA_BELAKANG.exec(rest);
    if (belakang && !jenis) { mata = mata || (/rupiah|idr/i.test(belakang[1]) ? 'IDR' : 'USD'); makan(belakang[0].length); }
    let negatifKurung = false;
    if (paren && rest.startsWith(')')) { negatifKurung = true; makan(1); } else if (paren) start += 1;
    while (/\s/.test(text[start])) start += 1;

    const bare = !currencyRaw && !skala && !huruf && !jenis && !mata;
    let skip = null;
    const lineStart = text.lastIndexOf('\n', s - 1) + 1;
    const prev = text[s - 1] || '';
    if (!currencyRaw && /[A-Za-z_#]/.test(prev)) skip = 'bagian dari kata atau kode';
    else if (bare && /(?<![A-Za-z])ke-$/i.test(text.slice(Math.max(0, s - 4), s))) skip = 'urutan';
    else if (!skala && !huruf && !jenis && /^[A-Za-z_]/.test(text.slice(e))) skip = 'bagian dari kata atau kode';
    else if (bare && /^\s*$/.test(text.slice(lineStart, s)) && /^[.)](\s|$)/.test(text.slice(e))) skip = 'nomor daftar';
    else if (bare && /^\d{1,2}$/.test(core) && /^\/(\d{1,2}(?![\d.,])|\s|$)/.test(text.slice(e))) skip = 'nomor urut';
    else if (bare && /\d{1,2}\/$/.test(text.slice(Math.max(0, s - 3), s))) skip = 'nomor urut';
    else if (bare && /^(19|20)\d\d$/.test(core)) skip = 'tahun';

    items.push({
      start, end: e, core, skip, mata, huruf, negatifKurung,
      tandaTulis: negatifKurung || (signRaw && signRaw !== '+') ? -1 : signRaw === '+' ? 1 : 0,
      jenis: jenis || (mata ? 'uang' : 'angka'),
      skalaExp: skala ? skala.exp : 0,
      skalaKata: skala ? skala.kata : huruf,
      pilihanSkala: huruf ? HURUF[huruf] : null,
    });
    re.lastIndex = Math.max(re.lastIndex, e);
  }

  // Rentang "Rp2-3 miliar" atau "10 sampai 15%": satuan ujungnya berlaku juga untuk angka depannya.
  for (let i = 0; i + 1 < items.length; i++) {
    const a = items[i];
    const b = items[i + 1];
    if (a.skip || b.skip || !/^ ?(?:-|\u2013|s\/d|sampai|hingga) ?$/i.test(text.slice(a.end, b.start))) continue;
    if (a.skalaExp || a.huruf || !['uang', 'angka'].includes(a.jenis) || (b.mata && a.mata !== b.mata)) continue;
    // "Rp500.000 - 1 juta": angka depan sudah utuh, jadi tidak ikut satuan ujungnya
    const kecil = (x) => (/^\d{1,3}([.,]\d{1,2})?$/.test(x.core) ? Number(x.core.replace(',', '.')) : NaN);
    if ((b.skalaExp || b.huruf) && !(kecil(a) < kecil(b))) continue;
    if (!b.skalaExp && !b.huruf && ['uang', 'angka'].includes(b.jenis)) { if (a.mata && !b.mata) { b.mata = a.mata; b.jenis = 'uang'; } continue; }
    if (a.mata && !['uang', 'angka'].includes(b.jenis)) continue;
    Object.assign(a, { skalaExp: b.skalaExp, skalaKata: b.skalaKata, huruf: b.huruf, pilihanSkala: b.pilihanSkala, rentang: true });
    if (a.mata) { b.mata = a.mata; b.jenis = 'uang'; } else a.jenis = b.jenis;
  }

  // Gaya pemisah angka naskah dilihat dari angka yang hanya punya satu arti.
  const bukti = new Set();
  for (const f of items) if (!f.skip) bukti.add(bacaInti(f.core, 'auto')?.pasti);
  bukti.delete(null);
  bukti.delete(undefined);
  const gaya = gayaPilihan !== 'auto' ? gayaPilihan : bukti.size === 1 ? [...bukti][0] : 'auto';

  let lantai = 0;
  return items.map((f, i) => {
    f.no = i + 1;
    f.raw = text.slice(f.start, f.end);
    f.before = text.slice(Math.max(0, f.start - KONTEKS), f.start);
    f.after = text.slice(f.end, f.end + KONTEKS);
    const k = awalKalimat(text, f.start, Math.max(0, f.start - 200));
    const akhir = text.slice(f.end).search(/[.!?;](\s|$)|\n/);
    f.kalimat = text.slice(k, akhir === -1 ? text.length : f.end + akhir + 1).trim().slice(0, 240);
    const label = areas.filter((a) => a.alasan === 'label periode' && a.start >= k && a.end <= f.end + (akhir === -1 ? 80 : akhir + 1));
    f.labelPeriode = label.length ? text.slice(label[label.length - 1].start, label[label.length - 1].end) : '';
    if (/^label|^tanggal|^jam|telepon/.test(f.skip || '')) return f;

    const dekat = text.slice(Math.max(k, lantai), f.start);
    const arah = [...dekat.matchAll(f.jenis === 'uang' || f.jenis === 'angka' ? ARAH_UANG : ARAH_PERSEN)].pop();
    f.arah = arah ? arah[1].toLowerCase() : null;
    if (!f.skip) lantai = f.end;

    const inti = bacaInti(f.core, gaya);
    if (!inti) { f.skip = f.skip || 'susunan titik dan koma tidak terbaca'; f.plain = null; return f; }
    f.plain = inti.plain;
    f.pilihanAngka = inti.pilihan || null;
    return f;
  });
}

export const gayaTerbaca = (text) => {
  const bukti = new Set(ambilAngka(text).filter((f) => !f.skip).map((f) => bacaInti(f.core, 'auto')?.pasti).filter(Boolean));
  return bukti.size === 1 ? [...bukti][0] : bukti.size ? 'campur' : '';
};

export const sumberKosong = () => ({ angka: '', skala: 'penuh', gaya: 'id', mataUang: '', periode: '', dokumen: '', halaman: '' });
export const pilihKosong = () => ({ skala: '', angka: '', tanda: '', periode: '', ikut: '' });
export const bandingKosong = () => ({ angka: '', skala: 'penuh', gaya: 'id', mataUang: '' });

// Apakah angka ini ikut dicek? Yang dilewati bisa diikutkan, yang diikutkan bisa dilewati.
export const ikutDicek = (f, pilih) => (pilih?.ikut === 'ya' ? true : pilih?.ikut === 'tidak' ? false : !f.skip);

// Nilai angka di naskah setelah pilihan pengguna. { nilai } atau { perlu: 'alasan' }.
export function nilaiNaskah(f, pilih = pilihKosong()) {
  let plain = f.plain;
  if (plain === null || plain === undefined) {
    if (f.skip && !f.pilihanAngka) {
      const inti = bacaInti(f.core, 'id');
      if (!inti) return { perlu: 'Angka ini tidak bisa dibaca.' };
      plain = inti.plain;
    } else {
      plain = f.pilihanAngka?.[pilih.angka];
      if (!plain) return { perlu: `Pilih dulu arti "${f.core}": ribuan atau desimal.` };
    }
  }
  let exp = f.skalaExp || 0;
  if (f.pilihanSkala) {
    if (pilih.skala === '') return { perlu: `Pilih dulu arti huruf "${f.huruf}".` };
    exp = Number(pilih.skala);
  }
  // Kurung di kalimat sering cuma keterangan ("naik (25%)"), jadi arahnya diambil dari kata di dekatnya atau ditanyakan.
  if (f.negatifKurung && !pilih.tanda && (!f.arah || /^(laba|untung|keuntungan|surplus)$/.test(f.arah))) return { perlu: `Pilih dulu tanda "${f.raw}". Kurung bisa berarti negatif, bisa juga cuma keterangan.` };
  let negatif = f.tandaTulis === -1 && !f.negatifKurung;
  if ((!f.tandaTulis || f.negatifKurung) && f.arah && TURUN.test(f.arah)) negatif = true;
  if (pilih.tanda === 'positif') negatif = false;
  if (pilih.tanda === 'negatif') negatif = true;
  const desimal = (plain.split('.')[1] || '').length;
  const mutlak = D.shift(D.fromPlain(plain), exp);
  return { nilai: negatif ? D.neg(mutlak) : mutlak, langkah: exp - desimal, exp };
}

export function bacaSumber(sumber, pakaiSkala = true) {
  let s = String(sumber.angka ?? '').trim().replace(/\s+/g, '');
  if (!s) return { kosong: true };
  let negatif = false;
  const paren = /^\((.*)\)$/.exec(s);
  if (paren) { negatif = true; s = paren[1]; }
  s = s.replace(/^(rp\.?|idr|us\$|usd|\$)/i, '');
  if (/^[-\u2212]/.test(s)) { negatif = !negatif; s = s.slice(1); }
  s = s.replace(/^(rp\.?|idr|us\$|usd|\$)/i, '').replace(/(%|x)$/i, '');
  const [ribu, koma] = sumber.gaya === 'en' ? [',', '.'] : ['.', ','];
  if (!new RegExp(`^(\\d{1,3}(\\${ribu}\\d{3})+|\\d+)(\\${koma}\\d+)?$`).test(s) || s.length > 30) return { rusak: true };
  const d = D.shift(D.fromPlain(s.split(ribu).join('').replace(koma, '.')), pakaiSkala ? SKALA[sumber.skala] || 0 : 0);
  return { nilai: negatif ? D.neg(d) : d };
}

export function normalPeriode(p) {
  return String(p ?? '').toUpperCase().replace(/[\s'\u2019.-]/g, '')
    .replace(/(?:KUARTAL|TRIWULAN|TW)(?:KE)?([1-4])/, '$1Q').replace(/SEMESTER([12])/, '$1H')
    .replace(/^Q([1-4])/, '$1Q').replace(/^H([12])/, '$1H').replace(/20(\d\d)$/, '$1');
}

export const HASIL = {
  cocok: ['Cocok', 'ok'], bulat: ['Cocok setelah dibulatkan', 'ok'], satuan: ['Satuan beda', 'bad'], angka: ['Angka beda', 'bad'],
  periode: ['Periode beda', 'bad'], mata_uang: ['Mata uang beda', 'bad'], tanda: ['Tanda beda', 'bad'],
  kosong: ['Belum ada sumber', 'wait'], pilih: ['Perlu kamu pilih dulu', 'wait'], rusak: ['Sumber tidak terbaca', 'wait'],
};

export function periksa(f, pilih = pilihKosong(), sumber = sumberKosong()) {
  const r = (status, alasan) => ({ status, alasan });
  const n = nilaiNaskah(f, pilih);
  if (n.perlu) return r('pilih', n.perlu);
  const pakaiSkala = !TANPA_SKALA.includes(f.jenis);
  const src = bacaSumber(sumber, pakaiSkala);
  if (src.kosong) return r('kosong', 'Ketik angka persis seperti yang tercetak di sumber.');
  if (src.rusak) return r('rusak', `"${sumber.angka}" tidak terbaca dengan gaya ${sumber.gaya === 'en' ? 'Inggris (koma ribuan, titik desimal)' : 'Indonesia (titik ribuan, koma desimal)'}.`);
  if (f.mata && sumber.mataUang && f.mata !== sumber.mataUang) return r('mata_uang', `Naskah ${f.mata}, sumber ${sumber.mataUang}. Angkanya tidak bisa dibandingkan langsung.`);
  if (pilih.periode && sumber.periode && normalPeriode(pilih.periode) !== normalPeriode(sumber.periode)) return r('periode', `Naskah bicara ${pilih.periode}, sumber ${sumber.periode}.`);

  const a = D.abs(n.nilai);
  const b = D.abs(src.nilai);
  const tulis = (v) => D.formatId(v, 6);
  const bedaTanda = !D.isZero(a) && D.sign(n.nilai) !== D.sign(src.nilai);
  const sama = D.eq(a, b);
  const bulat = !sama && D.eq(D.roundTo(b, n.langkah), a);
  if (sama || bulat) {
    if (bedaTanda) {
      return r('tanda', `Besarnya sama, tandanya beda: naskah ${D.sign(n.nilai) < 0 ? 'negatif' : 'positif'}, sumber ${D.sign(src.nilai) < 0 ? 'negatif' : 'positif'}. Negatif artinya rugi atau turun. Angka dalam kurung di laporan berarti negatif.`);
    }
    return sama ? r('cocok', `Sama persis: ${tulis(n.nilai)}.`) : r('bulat', `Sumber ${tulis(src.nilai)}, dibulatkan sesuai cara naskah menulisnya jadi ${tulis(n.nilai)}.`);
  }
  if (pakaiSkala && !D.isZero(a) && !D.isZero(b)) {
    for (const k of [1, -1, 2, -2, 3, -3, 4, -4]) {
      if (D.eq(D.roundTo(D.shift(b, 3 * k), n.langkah), a)) {
        const kali = D.formatId(D.dec('1' + '000'.repeat(Math.abs(k))));
        return r('satuan', `Angka depannya sama, tapi naskah ${kali} kali lebih ${k > 0 ? 'besar' : 'kecil'}. Naskah ${tulis(a)}, sumber ${tulis(b)}. Cek ribu, juta, miliar, dan skala tabel sumber.`);
      }
    }
  }
  return r('angka', `Naskah ${tulis(n.nilai)}, sumber ${tulis(src.nilai)}. Selisih ${tulis(D.abs(D.sub(n.nilai, src.nilai)))}${bedaTanda ? ', tandanya juga beda' : ''}.`);
}

// Perubahan dari angka lama ke angka baru. Awal nol atau minus tidak punya persentase yang bermakna.
export function perubahan(lama, baru) {
  const selisih = D.sub(baru, lama);
  if (D.sign(lama) === 0) return { selisih, persen: null, alasan: 'Angka awalnya nol, jadi persentase tidak bisa dihitung.' };
  if (D.sign(lama) < 0) return { selisih, persen: null, alasan: 'Angka awalnya minus, jadi persentase menyesatkan. Sebutkan angka awal dan akhirnya saja.' };
  return { selisih, persen: D.div(D.shift(selisih, 2), lama, 12), alasan: '' };
}

// Hitung perubahan dari dua angka sumber, dan bandingkan dengan klaim di naskah kalau dihubungkan.
export function cekBanding(b, klaim = null, pilih = pilihKosong()) {
  const lama = bacaSumber(b.lama, b.jenisNilai !== 'persen');
  const baru = bacaSumber(b.baru, b.jenisNilai !== 'persen');
  if (lama.kosong || baru.kosong) return { pesan: 'Isi angka lama dan angka baru.' };
  if (lama.rusak || baru.rusak) return { pesan: 'Salah satu angka tidak terbaca. Cek titik dan komanya.' };
  if (b.lama.mataUang && b.baru.mataUang && b.lama.mataUang !== b.baru.mataUang) return { pesan: 'Mata uang angka lama dan baru beda. Tidak dihitung.' };
  const h = perubahan(lama.nilai, baru.nilai);
  const arah = D.sign(h.selisih) > 0 ? 'naik' : D.sign(h.selisih) < 0 ? 'turun' : 'tetap';
  const persenNilai = b.jenisNilai === 'persen';
  const baris = [];
  if (persenNilai) baris.push(`Selisihnya ${D.formatId(h.selisih, 4)} poin persen (poin persen: selisih dua angka persen).`);
  else baris.push(`Selisihnya ${D.formatId(h.selisih, 4)}.`);
  baris.push(h.persen ? `Perubahannya ${D.formatId(h.persen, 2)}% (persen: selisih dibagi angka lama).` : h.alasan);
  const out = { arah, baris, selisih: h.selisih, persen: h.persen, peringatan: [] };
  if (!klaim) return out;
  const n = nilaiNaskah(klaim, pilih);
  if (n.perlu) { out.peringatan.push(n.perlu); return out; }
  const naik = n.nilai.v > 0n && klaim.arah && !TURUN.test(klaim.arah) && !['laba', 'untung', 'keuntungan', 'surplus'].includes(klaim.arah);
  const turun = klaim.arah ? /^(turun|penurunan|anjlok|merosot|menyusut|terpangkas|melemah)$/.test(klaim.arah) : klaim.tandaTulis === -1 && !klaim.negatifKurung;
  const bilangNaik = naik || (!klaim.arah && klaim.tandaTulis === 1) || pilih.tanda === 'positif';
  if (turun && arah === 'naik') out.peringatan.push('Naskah bilang turun, padahal angkanya naik.');
  if (bilangNaik && arah === 'turun') out.peringatan.push('Naskah bilang naik, padahal angkanya turun.');
  const sebulat = (v) => D.eq(D.roundTo(D.abs(v), n.langkah), D.abs(n.nilai));
  if (klaim.jenis === 'persen') {
    if (!h.persen) out.peringatan.push('Klaim persen ini tidak bisa dibuktikan dari dua angka itu.');
    else if (sebulat(h.persen)) out.cocok = true;
    else if (persenNilai && sebulat(h.selisih)) out.peringatan.push('Angka klaim cocok sebagai poin persen, bukan persen. Tulis "poin persen".');
    else out.peringatan.push(`Klaim ${klaim.raw}, hitungannya ${D.formatId(h.persen, 2)}%.`);
  } else if (klaim.jenis === 'poin') {
    if (!persenNilai) out.peringatan.push('Poin persen hanya berlaku kalau yang dibandingkan dua angka persen.');
    else if (sebulat(h.selisih)) out.cocok = true;
    else out.peringatan.push(`Klaim ${klaim.raw}, selisihnya ${D.formatId(h.selisih, 4)} poin persen.`);
  }
  return out;
}

// ---------- menjaga sumber tetap menempel saat naskah diedit ----------

const ekor = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; };
const awal = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
export const mirip = (c, f) => ekor(c.before, f.before) + awal(c.after, f.after);
export const tempel = (c, f) => ({ ...c, start: f.start, raw: f.raw, before: f.before, after: f.after });

// catatan = isian per angka (dikenali lewat start + raw). Yang tidak pasti masuk "lepas".
export function pasangUlang(catatan, teksLama, teksBaru, gaya = 'auto') {
  const lamaAngka = ambilAngka(teksLama, gaya);
  const baruAngka = ambilAngka(teksBaru, gaya);
  const terpakai = new Set();
  const pasang = [];
  const sisa = [];
  const ambil = (c, f) => { terpakai.add(f); pasang.push(tempel(c, f)); };
  const bebas = (c) => baruAngka.filter((f) => f.raw === c.raw && !terpakai.has(f));
  const persis = (c, f) => f.before === c.before && f.after === c.after;
  const nanti = [];
  for (const c of catatan) {
    const sama = bebas(c).filter((f) => persis(c, f));
    if (sama.length === 1 && catatan.filter((x) => x.raw === c.raw && persis(x, sama[0])).length === 1) ambil(c, sama[0]);
    else nanti.push(c);
  }
  for (const c of nanti) {
    const lama = lamaAngka.filter((f) => f.raw === c.raw);
    const baru = baruAngka.filter((f) => f.raw === c.raw);
    let kena = null;
    if (lama.length === 1 && baru.length === 1) {
      if (!terpakai.has(baru[0]) && mirip(c, baru[0]) >= 3) kena = baru[0];
    } else if (lama.length === baru.length) {
      const k = lama.findIndex((f) => f.start === c.start);
      const calon = baru[k];
      if (calon && !terpakai.has(calon) && mirip(c, calon) >= 10 && baru.every((f) => f === calon || mirip(c, f) < mirip(c, calon))) kena = calon;
    }
    if (kena) ambil(c, kena); else sisa.push(c);
  }
  return { catatan: pasang, lepas: sisa };
}

// Calon tempat untuk catatan yang lepas: angka yang tulisannya sama, atau konteksnya mirip.
export const calonPasang = (c, angka, sudah) => angka.filter((f) => !sudah.has(f.start) && (f.raw === c.raw || mirip(c, f) >= 8))
  .sort((x, y) => (y.raw === c.raw) - (x.raw === c.raw) || mirip(c, y) - mirip(c, x)).slice(0, 4);

export function lembarCek(angka, ambilCatatan) {
  const rows = [['No', 'Angka di naskah', 'Kalimat', 'Hasil', 'Alasan', 'Angka di sumber', 'Skala tabel sumber', 'Mata uang', 'Periode naskah', 'Periode sumber', 'Dokumen', 'Halaman']];
  for (const f of angka) {
    const c = ambilCatatan(f);
    if (!ikutDicek(f, c?.pilih)) continue;
    const sumber = c?.sumber || sumberKosong();
    const hasil = periksa(f, c?.pilih || pilihKosong(), sumber);
    rows.push([String(f.no), f.raw, f.kalimat, HASIL[hasil.status][0], hasil.alasan, sumber.angka, sumber.angka ? sumber.skala : '', sumber.mataUang,
      c?.pilih.periode || '', sumber.periode, sumber.dokumen, sumber.halaman]);
  }
  return rows;
}
