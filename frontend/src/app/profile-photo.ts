import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 10 * 1024 * 1024;
const arrowMovement: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

@Component({
  selector: 'elo-profile-photo',
  imports: [DecimalPipe],
  templateUrl: './profile-photo.html',
  styleUrl: './profile-photo.css',
})
export class ProfilePhoto {
  readonly photo = input<string>();
  readonly disabled = input(false);
  readonly photoChange = output<string | undefined>();
  readonly loadingChange = output<boolean>();
  protected readonly photoSize = 384;
  protected readonly loading = signal(false);
  protected readonly zoom = signal(1);
  protected readonly error = signal('');
  protected readonly editorError = signal('');
  private readonly destroyRef = inject(DestroyRef);
  private readonly chooseButton = viewChild<ElementRef<HTMLButtonElement>>('chooseButton');
  private readonly frame = viewChild.required<ElementRef<HTMLDivElement>>('frame');
  private readonly cropCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cropCanvas');
  private readonly preview = viewChild.required<ElementRef<HTMLCanvasElement>>('preview');
  private bitmap?: ImageBitmap;
  private center = { x: 0, y: 0 };
  private pointer?: { id: number; x: number; y: number };

  constructor() {
    this.destroyRef.onDestroy(() => this.releaseImage());
  }

  protected async selectPhoto(picker: HTMLInputElement, editor: HTMLDialogElement) {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file || this.loading() || editor.open) return;
    if (!imageTypes.includes(file.type) || file.size > maxBytes) {
      this.error.set('Escolha uma imagem JPG, PNG ou WebP de até 10 MB.');
      return;
    }
    this.error.set('');
    this.editorError.set('');
    this.loading.set(true);
    this.loadingChange.emit(true);
    try {
      const bitmap = await createImageBitmap(file);
      if (this.destroyRef.destroyed) {
        bitmap.close();
        return;
      }
      this.bitmap = bitmap;
      this.zoom.set(1);
      this.centerImage();
      editor.showModal();
      this.frame().nativeElement.focus({ preventScroll: true });
    } catch {
      if (this.destroyRef.destroyed) return;
      this.releaseImage();
      this.error.set('Não foi possível abrir essa imagem. Escolha outro arquivo.');
      this.loadingChange.emit(false);
    } finally {
      if (!this.destroyRef.destroyed) this.loading.set(false);
    }
  }

  protected centerImage() {
    if (!this.bitmap) return;
    this.center = { x: this.bitmap.width / 2, y: this.bitmap.height / 2 };
    this.drawCrop();
  }

  protected changeZoom(value: number) {
    this.zoom.set(value);
    this.drawCrop();
  }

  protected startDrag(event: PointerEvent, frame: HTMLElement) {
    if (event.button !== 0 || this.pointer) return;
    frame.setPointerCapture(event.pointerId);
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  protected drag(event: PointerEvent, frame: HTMLElement) {
    const pointer = this.pointer;
    if (pointer?.id !== event.pointerId) return;
    const width = frame.getBoundingClientRect().width;
    this.moveImage((event.clientX - pointer.x) / width, (event.clientY - pointer.y) / width);
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  protected stopDrag(event: PointerEvent) {
    if (this.pointer?.id === event.pointerId) this.pointer = undefined;
  }

  protected moveWithKeys(event: KeyboardEvent) {
    const step = arrowMovement[event.key];
    if (!step) return;
    event.preventDefault();
    this.moveImage(step[0] * 0.035, step[1] * 0.035);
  }

  protected applyPhoto(editor: HTMLDialogElement) {
    try {
      const src = this.cropCanvas().nativeElement.toDataURL('image/jpeg', 0.86);
      this.photoChange.emit(src);
      editor.close();
    } catch {
      this.editorError.set('Não foi possível aplicar o enquadramento. Tente novamente.');
    }
  }

  protected closeEditor() {
    this.releaseImage();
    this.loadingChange.emit(false);
    this.chooseButton()?.nativeElement.focus({ preventScroll: true });
  }

  protected removePhoto() {
    this.error.set('');
    this.photoChange.emit(undefined);
  }

  private releaseImage() {
    this.bitmap?.close();
    this.bitmap = undefined;
    this.pointer = undefined;
  }

  private moveImage(x: number, y: number) {
    const bitmap = this.bitmap;
    if (!bitmap) return;
    const side = Math.min(bitmap.width, bitmap.height) / this.zoom();
    this.center.x -= x * side;
    this.center.y -= y * side;
    this.drawCrop();
  }

  private drawCrop() {
    const bitmap = this.bitmap;
    if (!bitmap) return;
    const side = Math.min(bitmap.width, bitmap.height) / this.zoom();
    const half = side / 2;
    this.center.x = Math.min(bitmap.width - half, Math.max(half, this.center.x));
    this.center.y = Math.min(bitmap.height - half, Math.max(half, this.center.y));
    const frame = this.cropCanvas().nativeElement;
    const preview = this.preview().nativeElement;
    const context = frame.getContext('2d', { alpha: false });
    const previewContext = preview.getContext('2d', { alpha: false });
    if (!context || !previewContext) throw new Error('Canvas indisponível.');

    context.fillStyle = '#fff';
    context.fillRect(0, 0, frame.width, frame.height);
    context.drawImage(bitmap, this.center.x - half, this.center.y - half, side, side, 0, 0, frame.width, frame.height);
    previewContext.drawImage(frame, 0, 0, preview.width, preview.height);
  }
}
