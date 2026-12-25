// Generator PDF 1.4 minimalis tanpa dependency eksternal untuk unduhan resep digital.
function escapePdfText(text) {
  return String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text, maxChars = 76) {
  const out = [];
  for (const rawLine of String(text || '-').split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line) {
      out.push('');
      continue;
    }
    while (line.length > maxChars) {
      let cut = line.lastIndexOf(' ', maxChars);
      if (cut <= 0) cut = maxChars;
      out.push(line.slice(0, cut));
      line = line.slice(cut).trim();
    }
    out.push(line);
  }
  return out;
}

export function buildPrescriptionPdf({ idRecord, tanggal, namaPasien, namaDokter, spesialisasi, diagnosis, tindakan, resep, catatan }) {
  const lines = [
    { text: 'HEALTHCARE MOBILE - RESEP DIGITAL', size: 16, bold: true },
    { text: `No. Rekam Medis: #RM-${idRecord}`, size: 10 },
    { text: `Tanggal Pemeriksaan: ${tanggal}`, size: 10 },
    { text: '--------------------------------------------------------------------------', size: 10 },
    { text: `Pasien   : ${namaPasien}`, size: 11 },
    { text: `Dokter   : ${namaDokter} (${spesialisasi})`, size: 11 },
    { text: '--------------------------------------------------------------------------', size: 10 },
    { text: 'DIAGNOSIS:', size: 11, bold: true },
    ...wrapLines(diagnosis).map((t) => ({ text: t, size: 10 })),
    { text: '', size: 10 },
  ];

  if (tindakan) {
    lines.push({ text: 'TINDAKAN:', size: 11, bold: true });
    lines.push(...wrapLines(tindakan).map((t) => ({ text: t, size: 10 })));
    lines.push({ text: '', size: 10 });
  }

  lines.push({ text: 'RESEP OBAT:', size: 11, bold: true });
  lines.push(...wrapLines(resep || 'Tidak ada resep obat.').map((t) => ({ text: t, size: 11 })));
  lines.push({ text: '', size: 10 });

  if (catatan) {
    lines.push({ text: 'CATATAN DOKTER:', size: 11, bold: true });
    lines.push(...wrapLines(catatan).map((t) => ({ text: t, size: 10 })));
    lines.push({ text: '', size: 10 });
  }

  lines.push({ text: '--------------------------------------------------------------------------', size: 10 });
  lines.push({ text: 'Catatan: Dokumen ini bukan pengganti konsultasi medis langsung.', size: 9 });

  let y = 790;
  const streamParts = ['BT'];
  for (const item of lines) {
    if (y < 60) break;
    const font = item.bold ? '/F2' : '/F1';
    streamParts.push(`${font} ${item.size} Tf`);
    streamParts.push(`1 0 0 1 48 ${y} Tm`);
    streamParts.push(`(${escapePdfText(item.text)}) Tj`);
    y -= item.size + 6;
  }
  streamParts.push('ET');
  const stream = streamParts.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}
