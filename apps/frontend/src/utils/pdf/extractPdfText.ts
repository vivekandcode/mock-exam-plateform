import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedPdfImage {
  id: string;
  token: string;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
}

export interface ExtractedPdfPage {
  pageNumber: number;
  lines: string[];
  text: string;
  images: ExtractedPdfImage[];
}

export interface PdfExtractionResult {
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  pages: ExtractedPdfPage[];
  imagesByToken: Record<string, ExtractedPdfImage>;
  totalImages: number;
  fullText: string;
  totalChars: number;
  totalWords: number;
  isLikelyScanned: boolean;
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  isImageToken?: boolean;
}

type Matrix = [number, number, number, number, number, number];

function multiplyMatrices(m1: Matrix, m2: Matrix): Matrix {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

interface PdfImageObject {
  width: number;
  height: number;
  data?: Uint8ClampedArray | Uint8Array;
  kind?: number;
  bitmap?: ImageBitmap;
}

function imageObjectToDataUrl(imgObj: PdfImageObject): string | null {
  try {
    const w = imgObj.width;
    const h = imgObj.height;
    if (!w || !h) return null;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (imgObj.bitmap) {
      ctx.drawImage(imgObj.bitmap, 0, 0);
      return canvas.toDataURL('image/png');
    }

    if (!imgObj.data) return null;

    const rgba = new Uint8ClampedArray(w * h * 4);
    const data = imgObj.data;
    const pixelCount = w * h;

    if (data.length === pixelCount * 4) {
      rgba.set(data);
    } else if (data.length === pixelCount * 3) {
      for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
        rgba[j] = data[i]!;
        rgba[j + 1] = data[i + 1]!;
        rgba[j + 2] = data[i + 2]!;
        rgba[j + 3] = 255;
      }
    } else if (data.length === pixelCount) {
      for (let i = 0, j = 0; i < data.length; i++, j += 4) {
        const v = data[i]!;
        rgba[j] = v;
        rgba[j + 1] = v;
        rgba[j + 2] = v;
        rgba[j + 3] = 255;
      }
    } else if (imgObj.kind === 1) {
      // 1-bit grayscale mask
      for (let i = 0; i < pixelCount; i++) {
        const byte = data[i >> 3] ?? 0;
        const bit = (byte >> (7 - (i & 7))) & 1;
        const v = bit ? 255 : 0;
        const j = i * 4;
        rgba[j] = v;
        rgba[j + 1] = v;
        rgba[j + 2] = v;
        rgba[j + 3] = 255;
      }
    } else {
      return null;
    }

    ctx.putImageData(new ImageData(rgba, w, h), 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export const CORRECT_OPTION_MARKER = '[[CORRECT]]';

function classifyTickOrCrossIcon(imgObj: PdfImageObject): 'correct' | 'wrong' | null {
  try {
    const w = imgObj.width;
    const h = imgObj.height;
    if (!w || !h) return null;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (imgObj.bitmap) {
      ctx.drawImage(imgObj.bitmap, 0, 0);
    } else if (imgObj.data) {
      const pixelCount = w * h;
      const rgba = new Uint8ClampedArray(pixelCount * 4);
      if (imgObj.data.length === pixelCount * 4) {
        rgba.set(imgObj.data);
      } else if (imgObj.data.length === pixelCount * 3) {
        for (let i = 0, j = 0; i < imgObj.data.length; i += 3, j += 4) {
          rgba[j] = imgObj.data[i]!;
          rgba[j + 1] = imgObj.data[i + 1]!;
          rgba[j + 2] = imgObj.data[i + 2]!;
          rgba[j + 3] = 255;
        }
      } else {
        return null;
      }
      ctx.putImageData(new ImageData(rgba, w, h), 0, 0);
    } else {
      return null;
    }

    const pixels = ctx.getImageData(0, 0, w, h).data;
    let greenCount = 0;
    let redCount = 0;

    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i]!;
      const g = pixels[i + 1]!;
      const b = pixels[i + 2]!;
      const a = pixels[i + 3]!;
      if (a < 80) continue; // ignore transparent pixels

      // Green tick pixel (clearly greener than red and blue)
      if (g > 80 && g > r + 25 && g > b + 15) {
        greenCount++;
      } else if (r > 110 && r > g + 35 && r > b + 35) {
        // Red cross pixel
        redCount++;
      }
    }

    const minPixels = Math.max(3, Math.floor(w * h * 0.02));
    if (greenCount >= minPixels && greenCount > redCount * 1.5) return 'correct';
    if (redCount >= minPixels && redCount > greenCount * 1.5) return 'wrong';
    return null;
  } catch {
    return null;
  }
}

async function resolvePageImage(
  page: pdfjsLib.PDFPageProxy,
  name: string
): Promise<PdfImageObject | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 500);
    try {
      const store = page.objs.has(name) ? page.objs : page.commonObjs;
      store.get(name, (obj: unknown) => {
        clearTimeout(timer);
        if (obj && typeof obj === 'object' && 'width' in obj && 'height' in obj) {
          resolve(obj as PdfImageObject);
        } else {
          resolve(null);
        }
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/**
 * Groups pdf.js text items and extracted image tokens into visual lines
 * using Y-coordinate proximity and sorts tokens left-to-right by X-coordinate.
 */
function reconstructLines(items: PositionedTextItem[]): string[] {
  const nonEmpty = items.filter((item) => item.str.trim().length > 0);
  if (nonEmpty.length === 0) return [];

  // PDF coordinates grow bottom-to-top, so sort descending by Y
  nonEmpty.sort((a, b) => {
    if (Math.abs(a.y - b.y) <= 8) return a.x - b.x;
    return b.y - a.y;
  });

  const rows: PositionedTextItem[][] = [];
  for (const item of nonEmpty) {
    const lastRow = rows[rows.length - 1];
    // Allow a slightly looser Y tolerance when merging an image token with its label/option ID
    const tolerance =
      item.isImageToken || lastRow?.some((r) => r.isImageToken) ? 10 : 3;
    if (lastRow && Math.abs(lastRow[0]!.y - item.y) <= tolerance) {
      lastRow.push(item);
    } else {
      rows.push([item]);
    }
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = '';
      for (let i = 0; i < row.length; i++) {
        const curr = row[i]!;
        if (i === 0) {
          line = curr.str;
          continue;
        }
        const prev = row[i - 1]!;
        const gap = curr.x - (prev.x + prev.width);
        const needsSpace =
          (gap > 2 || curr.isImageToken || prev.isImageToken) &&
          !line.endsWith(' ') &&
          !curr.str.startsWith(' ');
        line += (needsSpace ? ' ' : '') + curr.str;
      }
      return line.replace(/\s+/g, ' ').trim();
    })
    .filter((line) => line.length > 0);
}

export async function extractPdfText(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pages: ExtractedPdfPage[] = [];
  const imagesByToken: Record<string, ExtractedPdfImage> = {};
  let imageCounter = 0;

  const { OPS } = pdfjsLib;

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const positioned: PositionedTextItem[] = [];
    for (const rawItem of content.items) {
      if ('str' in rawItem && typeof rawItem.str === 'string') {
        positioned.push({
          str: rawItem.str,
          x: Number(rawItem.transform[4] ?? 0),
          y: Number(rawItem.transform[5] ?? 0),
          width: Number(rawItem.width ?? 0),
        });
      }
    }

    // Extract embedded images and their coordinates via operator list
    const pageImages: ExtractedPdfImage[] = [];
    try {
      const opList = await page.getOperatorList();
      const stack: Matrix[] = [];
      let ctm: Matrix = [1, 0, 0, 1, 0, 0];

      for (let i = 0; i < opList.fnArray.length; i++) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i];

        if (fn === OPS.save) {
          stack.push([...ctm] as Matrix);
        } else if (fn === OPS.restore) {
          ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
        } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
          ctm = multiplyMatrices(ctm, args as Matrix);
        } else if (
          fn === OPS.paintImageXObject ||
          fn === OPS.paintInlineImageXObject ||
          fn === OPS.paintImageXObjectRepeat
        ) {
          const width = Math.hypot(ctm[0], ctm[1]);
          const height = Math.hypot(ctm[2], ctm[3]);

          // Check tiny square-ish icons (green checkmark = correct answer, red cross = wrong)
          const isSmallIcon = width >= 5 && width <= 28 && height >= 5 && height <= 28;
          if (isSmallIcon) {
            let iconObj: PdfImageObject | null = null;
            if (fn === OPS.paintInlineImageXObject && args?.[0]) {
              iconObj = args[0] as PdfImageObject;
            } else if (typeof args?.[0] === 'string') {
              iconObj = await resolvePageImage(page, args[0]);
            }
            if (iconObj) {
              const iconType = classifyTickOrCrossIcon(iconObj);
              if (iconType === 'correct') {
                positioned.push({
                  str: CORRECT_OPTION_MARKER,
                  x: ctm[4],
                  y: ctm[5] + height / 2,
                  width,
                  isImageToken: true,
                });
              }
            }
            continue;
          }

          // Skip any other tiny decorative icons
          if (width < 22 || height < 14) continue;

          let imgObj: PdfImageObject | null = null;
          if (fn === OPS.paintInlineImageXObject && args?.[0]) {
            imgObj = args[0] as PdfImageObject;
          } else if (typeof args?.[0] === 'string') {
            imgObj = await resolvePageImage(page, args[0]);
          }

          if (!imgObj) continue;
          const dataUrl = imageObjectToDataUrl(imgObj);
          if (!dataUrl) continue;

          imageCounter++;
          const id = `img_p${pageNumber}_${imageCounter}`;
          const token = `[[IMG:${id}]]`;
          const entry: ExtractedPdfImage = {
            id,
            token,
            pageNumber,
            x: ctm[4],
            // Anchor at the vertical midpoint of the drawn image (PDF images grow up from ctm[5])
            y: ctm[5] + height / 2,
            width,
            height,
            dataUrl,
          };

          pageImages.push(entry);
          imagesByToken[token] = entry;
          positioned.push({
            str: token,
            x: ctm[4],
            y: ctm[5] + height / 2,
            width,
            isImageToken: true,
          });
        }
      }
    } catch {
      // Keep text extraction working even if operator list fails on a quirky page
    }

    const lines = reconstructLines(positioned);
    pages.push({
      pageNumber,
      lines,
      text: lines.join('\n'),
      images: pageImages,
    });

    onProgress?.(pageNumber, pdf.numPages);
  }

  const fullText = pages
    .map((p) => p.text)
    .filter((t) => t.length > 0)
    .join('\n\n');

  const textWithoutTokens = fullText
    .replace(/\[\[IMG:[^\]]+\]\]/g, '')
    .replace(/\[\[CORRECT\]\]/g, '')
    .trim();
  const totalChars = textWithoutTokens.length;
  const totalWords = textWithoutTokens
    ? textWithoutTokens.split(/\s+/).filter(Boolean).length
    : 0;

  const avgCharsPerPage = pdf.numPages > 0 ? totalChars / pdf.numPages : 0;
  const isLikelyScanned = totalChars === 0 || avgCharsPerPage < 25;

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    pageCount: pdf.numPages,
    pages,
    imagesByToken,
    totalImages: imageCounter,
    fullText,
    totalChars,
    totalWords,
    isLikelyScanned,
  };
}
