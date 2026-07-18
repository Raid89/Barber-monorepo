import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { toast } from 'ngx-sonner';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'default' | 'danger';
}

@Injectable({ providedIn: 'root' })
export class UiService {
  private readonly dialog = inject(Dialog);

  toast(title: string, message?: string, tone: ToastTone = 'success') {
    const options = message ? { description: message } : undefined;
    if (tone === 'error') {
      toast.error(title, options);
      return;
    }
    if (tone === 'info') {
      toast.info(title, options);
      return;
    }
    toast.success(title, options);
  }

  confirm(options: Omit<ConfirmRequest, 'resolve'>) {
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialogComponent, {
      data: options,
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    return new Promise<boolean>((resolve) => {
      ref.closed.subscribe((confirmed) => resolve(Boolean(confirmed)));
    });
  }
}
