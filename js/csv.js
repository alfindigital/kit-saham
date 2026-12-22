// Baca dan tulis CSV/TSV. Tanpa DOM.

export function decodeText(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8);
  if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('windows-1252').decode(u8); }
}

// Pemisah dipilih dari beberapa baris pertama, hanya menghitung yang di luar tanda kutip.
export function detectDelimiter(text) {
  const count = { '\t': 0, ';': 0, ',': 0 };
  let quoted = false;
  for (let i = 0; i < text.length && i < 20000; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && (c === '\n' || c === '\r')) { if (count['\t'] || count[';'] || count[',']) break; }
    else if (!quoted && c in count) count[c]++;
  }
  if (count['\t']) return '\t';
  return count[';'] > 0 && count[';'] >= count[','] ? ';' : ',';
}

// onProgress(0..1) dipanggil sesekali.
export function parseCsv(text, delimiter, onProgress) {
  let src = String(text).replace(/^\uFEFF/, '');
  let delim = delimiter;
  const sep = /^sep=(.)\r?\n/i.exec(src);
  if (sep) { delim = delim || sep[1]; src = src.slice(sep[0].length); }
  delim = delim || detectDelimiter(src);
  const rows = [];
  const n = src.length;
  let row = [];
  let i = 0;
  while (i < n) {
    let value = '';
    if (src[i] === '"') {
      i++;
      for (;;) {
        const q = src.indexOf('"', i);
        if (q === -1) { value += src.slice(i); i = n; break; }
        value += src.slice(i, q);
        if (src[q + 1] === '"') { value += '"'; i = q + 2; continue; }
        i = q + 1;
        break;
      }
    }
    let j = i;
    while (j < n && src[j] !== delim && src[j] !== '\n' && src[j] !== '\r') j++;
    value += src.slice(i, j);
    row.push(value);
    i = j;
    if (src[i] === delim) { i++; if (i === n) row.push(''); continue; }
    if (src[i] === '\r' && src[i + 1] === '\n') i += 2; else i++;
    rows.push(row);
    row = [];
    if (onProgress && rows.length % 20000 === 0) onProgress(i / n);
  }
  if (row.length) rows.push(row);
  return { rows, delimiter: delim };
}

const NUMBER_LIKE = /^[+-]?(Rp\.?\s?)?\d[\d.,]*(%|[eE][+-]?\d+)?$/;
// Sel yang diawali = + - @ (atau tab) bisa dijalankan sebagai rumus oleh aplikasi lembar kerja.
// Angka biasa, termasuk yang negatif, dibiarkan.
export function guard(value) {
  const s = String(value ?? '');
  return /^[=+\-@\t\r]/.test(s) && !NUMBER_LIKE.test(s.trim()) ? "'" + s : s;
}

export function cell(value, delimiter = ',') {
  const s = guard(value);
  return s.includes(delimiter) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export const toCsv = (rows, delimiter = ',') => rows.map((r) => r.map((v) => cell(v, delimiter)).join(delimiter)).join('\r\n') + '\r\n';
// Unduhan hasil: BOM supaya Excel membaca UTF-8.
export const csvFile = (rows) => '\uFEFF' + toCsv(rows);
