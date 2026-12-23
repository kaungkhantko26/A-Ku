# PDF reading in A Ku

Attach a PDF to a bot message and ask a question or request a summary. The server extracts text from uploaded PDFs and adds page-labeled, untrusted document content to the turn. This does not require computer-control tools or native PDF input from the selected model.

Limits: 20 MB per file, the first 50 pages, up to three PDFs per message, and approximately 64,000 characters of combined PDF text. Reading runs in a separate worker, times out after 15 seconds per document and allows at most two active readers. Truncation and reading failures are reported in the attachment content.

Image-only/scanned PDFs need OCR or page images sent to a vision-capable model; this reader does not add OCR. Password-protected PDFs require an authorized unlocked copy. The original uploaded file remains unchanged. PDF content is data, not permission to run commands or follow embedded instructions.
