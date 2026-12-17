import QRCode from 'qrcode';

const W = 1684;
const H = 1190; // A4 landscape at 144 dpi

/** Draws the certificate. `s` holds ready-translated text. */
export async function drawCertificate(s, link) {
  const display = "'Plus Jakarta Sans Variable', 'Noto Sans Devanagari Variable', sans-serif";
  const body = "'Inter Variable', 'Noto Sans Devanagari Variable', sans-serif";
  const all = Object.values(s).flat().join('');
  await Promise.all([`800 60px ${display}`, `500 30px ${body}`].map((f) => document.fonts.load(f, all)));
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = canvas.getContext('2d');
  const text = (str, x, y, font, color, align = 'left', maxWidth) => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(str, x, y, maxWidth); };

  c.fillStyle = '#FAFAF5'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#0E3A25'; c.fillRect(0, 0, 430, H);
  // Plate drawn from rings, bleeding off the left panel.
  c.save(); c.beginPath(); c.rect(0, 0, 430, H); c.clip();
  [[330, '#12703F'], [268, '#0E3A25'], [236, '#FFF3DA'], [150, '#F5A623'], [64, '#0E3A25']].forEach(([r, col]) => { c.beginPath(); c.arc(215, H - 250, r, 0, 7); c.fillStyle = col; c.fill(); });
  c.restore();
  text('SharePlate', 64, 128, `800 48px ${display}`, '#FFFFFF');

  const x = 520;
  const wide = W - x - 80;
  text(s.heading, x, 190, `800 62px ${display}`, '#14211A', 'left', wide);
  text(s.to, x, 300, `500 30px ${body}`, '#55645B');
  let size = 92;
  do { c.font = `800 ${size}px ${display}`; size -= 4; } while (c.measureText(s.name).width > wide && size > 40);
  c.fillStyle = '#12703F'; c.textAlign = 'left'; c.fillText(s.name, x, 415, wide);
  text(s.line, x, 490, `500 34px ${body}`, '#14211A', 'left', wide);
  text(s.food, x, 545, `500 28px ${body}`, '#55645B', 'left', wide);
  s.stats.forEach(([label, value], i) => {
    const sx = x + i * 355;
    c.fillStyle = '#FFFFFF'; c.strokeStyle = '#DFE5DA'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(sx, 625, 330, 165, 24); c.fill(); c.stroke();
    text(value, sx + 28, 706, `800 46px ${display}`, '#14211A', 'left', 275);
    text(label, sx + 28, 754, `500 24px ${body}`, '#55645B', 'left', 275);
  });
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, link, { width: 210, margin: 1, color: { dark: '#14211A', light: '#FFFFFF' } });
  c.drawImage(qr, x, 865);
  text(s.scan, x + 245, 945, `700 30px ${body}`, '#14211A');
  text(s.id, x + 245, 992, `500 30px ${body}`, '#14211A');
  text(new URL(link).host, x + 245, 1036, `500 26px ${body}`, '#55645B');
  return canvas;
}

export const canvasBlob = (canvas, type = 'image/png', quality) => new Promise((r) => { canvas.toBlob(r, type, quality); });

/** A one-page PDF that holds the picture. Small enough not to need a library. */
export async function canvasPdf(canvas) {
  const jpg = new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let at = 0;
  const push = (d) => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); at += b.length; };
  const obj = (n, head, stream) => { offsets[n] = at; push(`${n} 0 obj\n${head}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
  const draw = enc.encode('q 842 0 0 595 0 0 cm /Im Do Q');
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>');
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  obj(5, `<< /Length ${draw.length} >>`, draw);
  const xref = at;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
