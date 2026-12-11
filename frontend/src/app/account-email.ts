import { DestroyRef, Injectable, inject, signal } from '@angular/core';

export type AccountRole = 'engineer' | 'company';

export interface EmailAccount {
  id?: string;
  role: AccountRole;
  email: string;
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
const storagePrefix = 'elopro-email-verificado:';

@Injectable({ providedIn: 'root' })
export class EmailVerification {
  private readonly confirmations = signal<ReadonlyMap<string, boolean>>(new Map());

  constructor() {
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;
      if (!event.key) this.confirmations.set(new Map());
      else if (event.key.startsWith(storagePrefix)) this.set(event.key, event.newValue === '1');
    };
    window.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', sync));
  }

  isVerified(account: EmailAccount | null): boolean {
    if (!account) return false;
    const key = this.key(account);
    const remembered = this.confirmations().get(key);
    if (remembered !== undefined) return remembered;
    try { return localStorage.getItem(key) === '1'; }
    catch { return false; }
  }

  confirm(account: EmailAccount): void {
    const key = this.key(account);
    try { localStorage.setItem(key, '1'); }
    catch { /* Keep the verification available for this page if storage is blocked. */ }
    this.set(key, true);
  }

  private key(account: EmailAccount): string {
    return `${storagePrefix}${account.role}:${account.id ?? normalizeEmail(account.email)}`;
  }

  private set(key: string, verified: boolean): void {
    this.confirmations.update(current => new Map(current).set(key, verified));
  }
}
