import { fileURLToPath } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { existsSync, openSync, fstatSync, readFileSync, closeSync, constants } from 'node:fs';
const packed = new URL('./pdfjs/legacy/build/pdf.mjs', import.meta.url);
try {
  const fd = openSync(workerData.path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  let bytes;
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.size > 20 * 1024 * 1024) throw new Error('PDF exceeds the 20 MB reading limit.');
    bytes = new Uint8Array(readFileSync(fd));
  } finally { closeSync(fd); }
  const library = existsSync(packed) ? packed : new URL('../node_modules/pdfjs-dist/legacy/build/pdf.mjs', import.meta.url);
  const pdfjs = await import(library.href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.mjs', library).href;
  const task = pdfjs.getDocument({ data: bytes, cMapUrl: fileURLToPath(new URL('../../cmaps/', library)), cMapPacked: true, standardFontDataUrl: fileURLToPath(new URL('../../standard_fonts/', library)), isEvalSupported: false, useSystemFonts: false, disableFontFace: true });
  const pdf = await task.promise;
  try {
    let text = '', truncated = false;
    const pages = Math.min(pdf.numPages, 50);
    for (let i = 1; i <= pages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += `\n[Page ${i}]\n` + content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
      page.cleanup();
      if (text.length > 64000) { text = text.slice(0, 64000); truncated = true; break; }
    }
    parentPort.postMessage({ text, pages: pdf.numPages, truncated: truncated || pdf.numPages > pages,
      note: text.replace(/\[Page \d+\]/g, '').trim() ? undefined : 'No readable text was found. This may be a scanned PDF; attach page images for a vision model or use OCR.' });
  } finally { await task.destroy(); }
} catch (error) {
  parentPort.postMessage({ error: error?.name === 'PasswordException' ? 'This PDF is password-protected. Provide an unlocked copy you are authorized to read.' : 'The PDF could not be read. It may be damaged, unsupported, or too large.' });
}
