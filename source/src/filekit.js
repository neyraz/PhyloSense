/* FileKit – files written in the browser without any library:
 *   zip(files)            -> Blob (application/zip); files: [{ name: 'folder/file.txt', data: string | Uint8Array | Blob }]
 *   pdfDoc(opts)          -> a small PDF writer: A4 pages with text (Helvetica, regular and bold), lines, boxes and images
 *   csv(rows, sep)        -> text of a table (cells quoted when needed); csvFile adds a BOM so Excel reads UTF-8
 * Compression uses the browser's CompressionStream (deflate); without it, files are stored uncompressed.
 */
(function (root) {
  'use strict';
  const enc = new TextEncoder();

  // ---------- CRC-32 (the checksum ZIP files use) ----------
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  async function toBytes(x) {
    if (x instanceof Uint8Array) return x;
    if (typeof x === 'string') return enc.encode(x);
    if (typeof Blob !== 'undefined' && x instanceof Blob) return new Uint8Array(await x.arrayBuffer());
    if (x instanceof ArrayBuffer) return new Uint8Array(x);
    return enc.encode(String(x == null ? '' : x));
  }
  async function compress(bytes, format) {          // 'deflate-raw' (ZIP) or 'deflate' (zlib, for PDF); null if not possible
    if (typeof CompressionStream !== 'function') return null;
    try {
      const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream(format));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch (e) { return null; }
  }

  // ---------- ZIP ----------
  async function zip(files, opts = {}) {
    const parts = [], central = [];
    let offset = 0;
    const when = opts.date || new Date();
    const dosTime = (d) => ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (d) => (((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    const seen = new Set();
    for (const f of files) {
      let nm = String(f.name).replace(/\\/g, '/').replace(/^\/+/, '');
      for (let k = 2; seen.has(nm); k++) nm = String(f.name).replace(/(\.[^./]*)?$/, `_${k}$1`);   // never two files with one name
      seen.add(nm);
      const name = enc.encode(nm), raw = await toBytes(f.data), crc = crc32(raw);
      let method = 0, body = raw;
      if (raw.length > 100 && opts.compress !== false) { const d = await compress(raw, 'deflate-raw'); if (d && d.length < raw.length) { method = 8; body = d; } }
      const t = dosTime(f.date || when), d = dosDate(f.date || when);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, method, true);
      lh.setUint16(10, t, true); lh.setUint16(12, d, true); lh.setUint32(14, crc, true); lh.setUint32(18, body.length, true);
      lh.setUint32(22, raw.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, body);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, method, true); ch.setUint16(12, t, true); ch.setUint16(14, d, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, body.length, true); ch.setUint32(24, raw.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + body.length;
    }
    const cdSize = central.reduce((a, c) => a + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }

  // ---------- CSV ----------
  function csv(rows, sep = ',') {
    const cell = (v) => {
      const s = v == null ? '' : String(v);
      return s.includes(sep) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return rows.map((r) => r.map(cell).join(sep)).join('\r\n') + '\r\n';
  }
  const csvFile = (rows, sep = ',') => '﻿' + csv(rows, sep);

  // ---------- PDF ----------
  // Widths of Helvetica (1/1000 em) for the characters 32–126, from Adobe's font metrics; other letters count as 556.
  const HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556,
    333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const HELV_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611,
    389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  // characters outside ASCII: WinAnsi codes, or a plain replacement
  const WINANSI = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '•': 0x95, '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '™': 0x99 };
  const PLAIN = { '≥': '>=', '≤': '<=', '→': '->', '←': '<-', '≈': '~', '×': 'x', 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'Δ': 'delta', 'µ': 'u', ' ': ' ', ' ': ' ', ' ': ' ' };
  function winAnsi(str) {                         // text -> array of single-byte codes the standard fonts understand
    const out = [];
    for (const ch of String(str).normalize('NFC')) {
      const code = ch.codePointAt(0);
      if (code >= 32 && code < 127) out.push(code);
      else if (WINANSI[ch]) out.push(WINANSI[ch]);
      else if (code === 0xA0) out.push(32);
      else if (code > 0xA0 && code <= 0xFF) out.push(code);           // Latin-1 letters (é, ö, ×, µ…) are the same in WinAnsi
      else if (code === 9) out.push(32);
      else if (PLAIN[ch]) for (const c of PLAIN[ch]) out.push(c.charCodeAt(0));
      else out.push(63);                                               // ?
    }
    return out;
  }
  function textWidth(str, size, bold) {           // width in points
    const t = bold ? HELV_BOLD : HELV;
    let w = 0;
    for (const c of winAnsi(str)) w += c >= 32 && c <= 126 ? t[c - 32] : 556;
    return w * size / 1000;
  }
  function wrap(str, size, bold, maxW) {          // lines of a paragraph that fit maxW points
    const lines = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const word of para.split(/(\s+)/)) {
        if (!word) continue;
        const next = line + word;
        if (!line || textWidth(next.trimEnd(), size, bold) <= maxW) { line = next; continue; }
        lines.push(line.trimEnd()); line = word.trimStart();
        while (textWidth(line, size, bold) > maxW && line.length > 1) {   // a single word longer than the line
          let k = line.length - 1; while (k > 1 && textWidth(line.slice(0, k), size, bold) > maxW) k--;
          lines.push(line.slice(0, k)); line = line.slice(k);
        }
      }
      lines.push(line.trimEnd());
    }
    return lines;
  }
  const pdfStr = (codes) => '(' + codes.map((c) => (c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c))).join('') + ')';
  const num = (v) => String(Math.round(v * 100) / 100);
  // text for the document information (title, producer): UTF-16 with a byte-order mark, written in hex
  const utf16 = (s) => '<FEFF' + [...String(s)].map((ch) => { const c = ch.codePointAt(0); const u = c > 0xFFFF ? [0xD800 + ((c - 0x10000) >> 10), 0xDC00 + ((c - 0x10000) & 0x3FF)] : [c]; return u.map((x) => x.toString(16).toUpperCase().padStart(4, '0')).join(''); }).join('') + '>';
  const rgb = (hex) => { const h = String(hex || '#000000').replace('#', ''); const v = h.length === 3 ? [...h].map((x) => parseInt(x + x, 16)) : [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return v.map((x) => num((isFinite(x) ? x : 0) / 255)).join(' '); };

  function pdfDoc(opts = {}) {
    const W = opts.width || 595.28, H = opts.height || 841.89;  // A4 in points
    const pages = [], images = [];
    let page = null;
    const doc = {
      width: W, height: H, textWidth, wrap,
      addPage() { page = { ops: [], images: [] }; pages.push(page); return doc; },
      // y is measured from the top of the page (like a screen); x, y in points; y is the text baseline
      text(x, y, str, o = {}) {
        if (!page) doc.addPage();
        const size = o.size || 10, f = o.bold ? 'F2' : 'F1';
        let xx = x;
        if (o.align === 'right') xx = x - textWidth(str, size, o.bold); else if (o.align === 'center') xx = x - textWidth(str, size, o.bold) / 2;
        page.ops.push(`BT /${f} ${num(size)} Tf ${rgb(o.color)} rg ${num(xx)} ${num(H - y)} Td ${pdfStr(winAnsi(str))} Tj ET`);
        return doc;
      },
      line(x1, y1, x2, y2, o = {}) {
        if (!page) doc.addPage();
        page.ops.push(`${rgb(o.color || '#999999')} RG ${num(o.width || 0.5)} w ${num(x1)} ${num(H - y1)} m ${num(x2)} ${num(H - y2)} l S`);
        return doc;
      },
      rect(x, y, w, h, o = {}) {
        if (!page) doc.addPage();
        const path = `${num(x)} ${num(H - y - h)} ${num(w)} ${num(h)} re`;
        if (o.fill && o.stroke) page.ops.push(`${rgb(o.fill)} rg ${rgb(o.stroke)} RG ${num(o.width || 0.5)} w ${path} B`);
        else if (o.fill) page.ops.push(`${rgb(o.fill)} rg ${path} f`);
        else page.ops.push(`${rgb(o.stroke || '#999999')} RG ${num(o.width || 0.5)} w ${path} S`);
        return doc;
      },
      // img: { width, height, rgb: Uint8Array of width*height*3 bytes }, drawn into the box (x, y, w, h)
      image(x, y, w, h, img) {
        if (!page) doc.addPage();
        const id = 'Im' + (images.length + 1);
        images.push(Object.assign({ id }, img));
        page.images.push(id);
        page.ops.push(`q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(H - y - h)} cm /${id} Do Q`);
        return doc;
      },
      async blob() {
        if (!pages.length) doc.addPage();
        const chunks = [], offsets = [];
        let pos = 0;
        const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); pos += b.length; };
        const objs = [];                      // [number, () => parts]
        let n = 0;
        const newObj = () => ++n;
        const catalog = newObj(), pagesObj = newObj(), f1 = newObj(), f2 = newObj();
        const imgObj = new Map();
        for (const im of images) imgObj.set(im.id, newObj());
        const pageObjs = pages.map(() => ({ page: newObj(), content: newObj() }));
        const write = (id, body) => { offsets[id] = pos; push(`${id} 0 obj\n`); for (const b of [].concat(body)) push(b); push('\nendobj\n'); };
        push('%PDF-1.4\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));   // the second line marks the file as binary
        write(catalog, `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`);
        write(pagesObj, `<< /Type /Pages /Kids [${pageObjs.map((p) => p.page + ' 0 R').join(' ')}] /Count ${pages.length} >>`);
        write(f1, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
        write(f2, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        for (const im of images) {
          let data = im.rgb, filter = '';
          const z = await compress(im.rgb, 'deflate');
          if (z) { data = z; filter = ' /Filter /FlateDecode'; }
          write(imgObj.get(im.id), [`<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${filter} /Length ${data.length} >>\nstream\n`, data, '\nendstream']);
        }
        pages.forEach((pg, i) => {
          const ids = pageObjs[i];
          const res = `/Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>` + (pg.images.length ? ` /XObject << ${pg.images.map((id) => `/${id} ${imgObj.get(id)} 0 R`).join(' ')} >>` : '');
          write(ids.page, `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${num(W)} ${num(H)}] /Resources << ${res} >> /Contents ${ids.content} 0 R >>`);
          const content = enc.encode(pg.ops.join('\n'));
          write(ids.content, [`<< /Length ${content.length} >>\nstream\n`, content, '\nendstream']);
        });
        const xref = pos;
        let x = `xref\n0 ${n + 1}\n0000000000 65535 f \n`;
        for (let i = 1; i <= n; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
        push(x + `trailer\n<< /Size ${n + 1} /Root ${catalog} 0 R /Info << /Producer ${utf16(opts.producer || 'FileKit')} /Title ${utf16(opts.title || '')} >> >>\nstartxref\n${xref}\n%%EOF\n`);
        return new Blob(chunks, { type: 'application/pdf' });
      },
    };
    return doc;
  }

  const api = { zip, crc32, csv, csvFile, pdfDoc, pdfTextWidth: textWidth, pdfWrap: wrap, winAnsi };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FileKit = api;
})(typeof self !== 'undefined' ? self : this);
