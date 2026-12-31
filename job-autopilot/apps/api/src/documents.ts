import mammoth from 'mammoth';
import PDFDocument from 'pdfkit';
import { PDFParse } from 'pdf-parse';
import type { Materials, Profile } from '@ja/core';

export async function extractText(buf: Buffer): Promise<string> {
  if (buf.subarray(0, 4).toString() === '%PDF') {
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try { return (await parser.getText()).text; } finally { await parser.destroy(); }
  }
  if (buf.subarray(0, 2).toString() === 'PK') return (await mammoth.extractRawText({ buffer: buf })).value;
  throw Object.assign(new Error('Upload a PDF or DOCX file'), { status: 400 });
}

export function renderPdf(profile: Profile, m: Materials, kind: 'resume' | 'coverLetter'): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `${profile.name} - ${kind}` } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
  });
  const contact = [profile.email, profile.phone, profile.links.linkedin, profile.links.github].filter(Boolean).join('  |  ');
  doc.font('Helvetica-Bold').fontSize(18).text(profile.name);
  doc.font('Helvetica').fontSize(9).text(contact).moveDown();
  if (kind === 'coverLetter') {
    doc.fontSize(11).text(m.coverLetter);
  } else {
    const heading = (t: string) => doc.moveDown(0.6).font('Helvetica-Bold').fontSize(12).text(t.toUpperCase()).font('Helvetica').fontSize(10);
    heading('Summary'); doc.text(m.summary);
    heading('Skills'); doc.text(m.skills.join(', '));
    heading('Experience');
    for (const e of m.experience) {
      doc.moveDown(0.3).font('Helvetica-Bold').text(`${e.title}, ${e.company}`).font('Helvetica').text(`${e.start} - ${e.end}`);
      if (e.bullets.length) doc.list(e.bullets, { bulletRadius: 1.5, textIndent: 10 });
    }
    if (profile.education.length) { heading('Education'); doc.text(profile.education.join('\n')); }
  }
  doc.end();
  return done;
}
