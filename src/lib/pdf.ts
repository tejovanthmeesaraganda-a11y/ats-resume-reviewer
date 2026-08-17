import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';

// Use the Vite ?url import to get the worker URL — works in both dev and prod
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: false,
  });

  let pdf: PDFDocumentProxy;
  try {
    pdf = await loadingTask.promise;
  } catch (err) {
    throw new Error(
      `Failed to open PDF: ${err instanceof Error ? err.message : 'corrupt or password-protected file'}`,
    );
  }

  const textParts: string[] = [];

  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ('str' in item ? (item as { str: string }).str : ''))
        .join(' ');
      textParts.push(pageText);
    }
  } finally {
    try {
      await pdf.cleanup();
      await pdf.destroy();
    } catch {
      // ignore cleanup errors
    }
  }

  return textParts.join('\n').replace(/\s+/g, ' ').trim();
}

export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) {
    return extractTextFromPdf(file);
  }
  if (name.endsWith('.txt')) {
    return file.text();
  }
  // Try as text if no recognized extension
  if (!file.type || file.type.startsWith('text/')) {
    return file.text();
  }
  throw new Error('Unsupported file type. Please upload a PDF or TXT file.');
}
