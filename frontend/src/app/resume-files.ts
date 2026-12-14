export interface ResumeAttachment {
  id: string;
  name: string;
  size: number;
  server?: true;
}

export const RESUME_MAX_BYTES = 50_000_000;
export const RESUME_EXTENSIONS = [
  '.pdf', '.doc', '.docx', '.odt', '.rtf', '.txt', '.png', '.jpg', '.jpeg', '.webp',
  '.gif', '.bmp', '.tif', '.tiff', '.heic', '.heif',
];

const storeName = 'files';
const megabytes = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
export const profileFileUrl = (type: 'foto' | 'curriculo', id: string) =>
  '/api/engenheiros/me/' + type + '/' + encodeURIComponent(id);

export function resumeSize(bytes:number):string {
  return bytes<1_000_000?Math.max(1,Math.round(bytes/1_000))+' KB':megabytes.format(bytes/1_000_000)+' MB';
}

async function useResumeStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('elopro-curriculos', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = operation(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

export async function saveResume(file: File): Promise<ResumeAttachment> {
  const attachment = {id:crypto.randomUUID(), name:file.name, size:file.size};
  await useResumeStore('readwrite', store => store.put(file, attachment.id));
  return attachment;
}

export function removeResume(id: string): Promise<undefined> {
  return useResumeStore('readwrite', store => store.delete(id));
}

export async function readResume(attachment: ResumeAttachment, signal?: AbortSignal): Promise<Blob> {
  if (attachment.server) {
    const response = await fetch(profileFileUrl('curriculo', attachment.id), {cache:'no-store', signal});
    if (!response.ok) throw new Error('Não foi possível baixar o currículo salvo na conta.');
    return response.blob();
  }
  const file: Blob | undefined = await useResumeStore('readonly', store => store.get(attachment.id));
  if (!file) throw new Error('Currículo indisponível neste navegador.');
  return file;
}

export async function downloadResume(attachment: ResumeAttachment): Promise<void> {
  const file = await readResume(attachment);
  const url = URL.createObjectURL(file.slice(0, file.size, 'application/octet-stream'));
  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.name;
  document.body.append(link);
  try {link.click();}
  finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
