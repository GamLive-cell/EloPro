import { Component, input, output, signal } from '@angular/core';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 10 * 1024 * 1024;
const photoSize = 384;

@Component({
  selector: 'elo-profile-photo',
  template: `
    <div class="photo-field" role="group" aria-labelledby="profile-photo-title">
      <div class="avatar">
        @if (photo(); as src) {
          <img [src]="src" alt="Foto de perfil" width="56" height="56">
        } @else {
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>
        }
      </div>
      <div>
        <strong id="profile-photo-title">Foto de perfil</strong>
        <div class="actions">
          <input #picker type="file" hidden accept="image/jpeg,image/png,image/webp" (change)="selectPhoto(picker)">
          <button type="button" [disabled]="loading()" (click)="picker.click()">{{photo()?'Trocar foto':'Adicionar foto'}}</button>
          @if (photo()) { <button type="button" [disabled]="loading()" (click)="removePhoto()">Remover foto</button> }
        </div>
        @if (error()) { <small class="photo-error" role="alert">{{error()}}</small> }
        @else { <small>{{loading()?'Preparando foto…':'Salva neste navegador.'}}</small> }
      </div>
    </div>
  `,
  styles: `
    :host{display:block}
    .photo-field{display:flex;align-items:center;gap:13px;color:var(--deep)}
    .avatar{display:grid;place-items:center;width:56px;height:56px;flex:none;overflow:hidden;border-radius:50%;background:var(--tint);color:var(--action)}
    .avatar img{display:block;object-fit:cover}
    svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}
    strong{font-size:15px}
    small{display:block;font-size:12px;line-height:17px;color:var(--muted)}
    .photo-error{color:var(--error)}
    .actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;margin:4px 0}
    button{min-height:30px;padding:0 9px;border:1px solid var(--border);border-radius:6px;background:white;color:var(--action);font-size:13px;font-weight:650;cursor:pointer}
    button:disabled{cursor:wait;opacity:.65}
    @media(max-width:600px){button{min-height:38px}}
  `,
})
export class ProfilePhoto {
  readonly photo = input<string>();
  readonly photoChange = output<string|undefined>();
  readonly loadingChange = output<boolean>();
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected async selectPhoto(picker: HTMLInputElement) {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    if (!imageTypes.includes(file.type) || file.size > maxBytes) {
      this.error.set('Escolha uma imagem JPG, PNG ou WebP de até 10 MB.');
      return;
    }
    this.error.set('');
    this.loading.set(true);
    this.loadingChange.emit(true);
    let bitmap: ImageBitmap|undefined;
    try {
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = photoSize;
      const context = canvas.getContext('2d', {alpha:false});
      if (!context) throw new Error('Canvas indisponível');
      const size = Math.min(bitmap.width, bitmap.height);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, photoSize, photoSize);
      context.drawImage(bitmap, (bitmap.width-size)/2, (bitmap.height-size)/2, size, size, 0, 0, photoSize, photoSize);
      this.photoChange.emit(canvas.toDataURL('image/jpeg', 0.86));
    } catch {
      this.error.set('Não foi possível abrir essa imagem. Escolha outro arquivo.');
    } finally {
      bitmap?.close();
      this.loading.set(false);
      this.loadingChange.emit(false);
    }
  }

  protected removePhoto() {
    this.error.set('');
    this.photoChange.emit(undefined);
  }
}
