import type { Worker } from 'tesseract.js';
import { ENGINEERING_DEGREES, STATES } from './recruitment';

export const resumeFields = [
  'Nome completo', 'E-mail', 'Telefone para contato', 'Formação acadêmica', 'Cidade', 'Estado', 'LinkedIn',
] as const;
export type ResumeProfilePatch = Partial<Record<typeof resumeFields[number], string>>;

export interface ResumeSuggestion {
  label: string;
  value: string;
  fields: ResumeProfilePatch;
}

interface ResumeText {
  text: string;
  incomplete?: boolean;
}

const assets = new URL('assets/leitura/', document.baseURI);
const pdfPageLimit = 8;
const pdfOcrPageLimit = 2;
const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'heif']);
const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function canAnalyzeResume(name: string): boolean {
  const extension = fileExtension(name);
  return ['pdf', 'docx', 'odt', 'txt'].includes(extension) || imageExtensions.has(extension);
}

export async function analyzeResume(file: Blob, name: string, cancellation: AbortSignal): Promise<{
  suggestions: ResumeSuggestion[];
  incomplete: boolean;
}> {
  const extension = fileExtension(name);
  const signal = AbortSignal.any([cancellation, AbortSignal.timeout(60_000)]);
  signal.throwIfAborted();
  let worker: Worker | undefined;
  const recognize = async (canvas: HTMLCanvasElement) => {
    signal.throwIfAborted();
    if (!worker) {
      const { createWorker, OEM } = await import('tesseract.js');
      signal.throwIfAborted();
      const initialization = createWorker(['eng', 'por'], OEM.LSTM_ONLY, {
        workerPath: new URL('ocr/worker.min.js', assets).href,
        corePath: new URL('ocr/core/', assets).href,
        langPath: new URL('ocr/lang/', assets).href,
        workerBlobURL: false,
        errorHandler: () => { /* Job errors are handled by the awaiting caller. */ },
      }).then(async instance => {
        if (signal.aborted) await instance.terminate();
        return instance;
      });
      worker = await untilAborted(initialization, signal);
    }
    signal.throwIfAborted();
    const result = await untilAborted(worker.recognize(canvas), signal);
    return result.data.text;
  };

  try {
    let content: ResumeText;
    switch (extension) {
      case 'txt':
        content = { text: await file.slice(0, 1_000_000).text(), incomplete: file.size > 1_000_000 };
        break;
      case 'docx':
      case 'odt':
        content = { text: await readOfficeDocument(file, extension) };
        break;
      case 'pdf':
        content = await readPdf(file, recognize, signal);
        break;
      default:
        content = { text: await recognize(await imageCanvas(file)) };
        break;
    }
    signal.throwIfAborted();
    return { suggestions: findSuggestions(content.text), incomplete: content.incomplete ?? false };
  } finally {
    await worker?.terminate();
  }
}

function fileExtension(name: string): string {
  return name.slice(name.lastIndexOf('.') + 1).toLowerCase();
}

function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    void work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

async function readOfficeDocument(file: Blob, extension: 'docx' | 'odt'): Promise<string> {
  const { unzip, strFromU8 } = await import('fflate');
  const data = new Uint8Array(await file.arrayBuffer());
  const isWord = extension === 'docx';
  const documentPath = isWord ? 'word/document.xml' : 'content.xml';
  const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    unzip(data, {
      filter: entry => entry.name === documentPath ? entry.originalSize <= 2_000_000 :
        (isWord && entry.originalSize <= 100_000 && /^word\/(header|footer)\d{1,2}\.xml$/.test(entry.name)),
    }, (error, files) => error ? reject(error) : resolve(files));
  });
  if (!entries[documentPath]) throw new Error('Document content unavailable.');
  const paths = [documentPath, ...Object.keys(entries).filter(path => path !== documentPath)];
  return paths.map(path => {
    const document = new DOMParser().parseFromString(strFromU8(entries[path]), 'application/xml');
    if (document.querySelector('parsererror')) throw new Error('Invalid XML.');
    const paragraphs = Array.from(document.getElementsByTagNameNS('*', 'p'));
    if (!isWord) return Array.from(document.querySelectorAll('*'))
      .filter(element => element.prefix === 'text' && ['p', 'h'].includes(element.localName))
      .map(element => element.textContent).join('\n');

    return paragraphs.map(paragraph => Array.from(paragraph.getElementsByTagNameNS('*', 't'))
      .map(run => run.textContent).join('')).join('\n');
  }).join('\n');
}

async function readPdf(file: Blob, recognize: (canvas: HTMLCanvasElement) => Promise<string>, signal: AbortSignal): Promise<ResumeText> {
  const pdf = await import('pdfjs-dist');
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.mjs', assets).href;
  const task = pdf.getDocument({
    data,
    cMapUrl: new URL('pdf/cmaps/', assets).href,
    standardFontDataUrl: new URL('pdf/fonts/', assets).href,
    wasmUrl: new URL('pdf/wasm/', assets).href,
    iccUrl: new URL('pdf/iccs/', assets).href,
    enableXfa: false,
  });
  const pages: string[] = [];
  let ocrPages = 0;
  let incomplete = false;
  try {
    const document = await untilAborted(task.promise, signal);
    const pageCount = Math.min(document.numPages, pdfPageLimit);
    incomplete = pageCount < document.numPages;
    for (let number = 1; number <= pageCount; number++) {
      const page = await untilAborted(document.getPage(number), signal);
      const content = await untilAborted(page.getTextContent(), signal);
      let text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
      if (text.replace(/\s/g, '').length < 35) {
        if (ocrPages < pdfOcrPageLimit) {
          ocrPages++;
          const size = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: 1800 / Math.max(size.width, size.height) });
          const canvas = documentCanvas(viewport.width, viewport.height);
          await untilAborted(page.render({ canvas, viewport, annotationMode: pdf.AnnotationMode.DISABLE }).promise, signal);
          text += '\n' + await recognize(canvas);
        } else {
          incomplete = true;
        }
      }
      pages.push(text);
      page.cleanup();
    }
    return { text: pages.join('\n'), incomplete };
  } finally {
    await task.destroy();
  }
}

async function imageCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const canvas = documentCanvas(bitmap.width * scale, bitmap.height * scale);
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

function documentCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function findSuggestions(text: string): ResumeSuggestion[] {
  const lines = text.split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const suggestions: ResumeSuggestion[] = [];
  for (const label of ['Nome completo', 'E-mail', 'Telefone para contato', 'Formação acadêmica', 'LinkedIn'] as const) {
    const value = contactValue(label, lines);
    if (value) suggestions.push({ label, value, fields: { [label]: value } });
  }

  for (const line of lines) {
    const location = line.match(/^cidade\s*:\s*([\p{L}][\p{L} .’'-]{1,59}?)\s*[,/–-]\s*([A-Z]{2})(?:\s|$)/iu);
    if (!location) continue;
    const [, city, abbreviation] = location;
    const state = abbreviation.toUpperCase();
    if (!STATES.includes(state)) continue;
    suggestions.push({ label: 'Cidade e estado', value: `${city} · ${state}`, fields: { Cidade: city, Estado: state } });
    break;
  }
  return suggestions;
}

function contactValue(label: string, lines: string[]): string | undefined {
  const body = lines.join('\n');
  switch (label) {
    case 'Nome completo': {
      const named = lines.find(line => /^nome(?:\s+completo)?\s*:/i.test(line));
      const possibleNames = named ? [named.slice(named.indexOf(':') + 1).trim()] : lines.slice(0, 5);
      return possibleNames.find(name => name.length <= 90 &&
        /^[\p{Lu}][\p{L}’'-]+(?:\s+(?:d[aeo]s?|e|[\p{Lu}][\p{L}’'-]+)){1,7}$/u.test(name) &&
        !/\b(curriculum|curriculo|resume|contato|contact|perfil|summary|experiencia|engenheir[ao]|engineer|formacao|objetivo|tecnic[ao]|dados|informacoes|graduacao|automacao|eletrica|profissional|professional|analista|supervisor|consultor|estudante)\b/.test(normalize(name)));
    }
    case 'E-mail':
      return body.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i)?.[0].toLowerCase();
    case 'Telefone para contato': {
      const phoneLines = lines.filter(line => !/\b(cpf|cnpj|nascimento|cep)\b/i.test(line));
      const labeled = phoneLines.find(line => /(?:telefone|celular|whatsapp|fone)\s*:/i.test(line));
      const withDdd = /(?:\+55[\s.-]*)?(?:\([1-9]\d\)[\s.-]*|\b[1-9]\d[\s.-]+)\d{4,5}[\s.-]*\d{4}\b/;
      return labeled?.match(withDdd)?.[0] ?? labeled?.match(/(?<!\d)(?:\+\d{10,15}|\d{10,11})(?!\d)/)?.[0] ??
        phoneLines.join('\n').match(withDdd)?.[0];
    }
    case 'Formação acadêmica': {
      const normalized = normalize(body);
      const degreeMatches = ENGINEERING_DEGREES.filter(degree => normalized.includes(normalize(degree)));
      return degreeMatches.length === 1 ? degreeMatches[0] : undefined;
    }
    case 'LinkedIn': {
      const profile = body.match(/\b(?:[a-z]{2}\.|www\.)?linkedin\.com\/in\/[\w%-]+/i)?.[0];
      return profile ? `https://${profile}` : undefined;
    }
    default:
      return undefined;
  }
}
