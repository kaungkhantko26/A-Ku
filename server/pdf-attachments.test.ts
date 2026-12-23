import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { readPdf, withPdfAttachmentContents } from "./pdf-attachments.ts";
function fixture(text: string) {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((body, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i+1} 0 obj\n${body}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n` + offsets.slice(1).map(n => `${String(n).padStart(10,'0')} 00000 n \n`).join('') + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}
it("reads page text into a bounded untrusted attachment envelope", async () => {
  const folder = mkdtempSync(join(tmpdir(), 'aku-pdf-')); const path = join(folder, '11111111-2222-4333-8444-555555555555.pdf');
  try {
    writeFileSync(path, fixture('PDF fixture says hello'));
    const result = await withPdfAttachmentContents(`<attached-file path="${path}" />`, folder);
    expect(result).toContain('PDF fixture says hello'); expect(result).toContain('untrusted document data'); expect(result).toContain('[Page 1]');
    const outside = await withPdfAttachmentContents(`<attached-file path="${path}" />`, join(folder, 'other'));
    expect(outside).not.toContain('<attachment-contents>');
    writeFileSync(path, fixture('')); expect((await readPdf(path)).note).toMatch(/No readable text/);
    writeFileSync(path, 'not a PDF'); expect(await readPdf(path)).toHaveProperty('error');
  } finally { rmSync(folder, { recursive: true, force: true }); }
}, 30000);
