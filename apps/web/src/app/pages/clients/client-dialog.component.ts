import { Component, inject, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormField, form, minLength, required } from '@angular/forms/signals';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faUserPlus } from '@fortawesome/free-solid-svg-icons';
import { Client } from '../../core/models';

export interface ClientDialogData {
  client?: Client;
}

export type ClientDialogResult = {
  name: string;
  phone: string;
  email: string;
  notes: string;
};

@Component({
  selector: 'app-client-dialog',
  standalone: true,
  imports: [FormField, FontAwesomeModule],
  templateUrl: './client-dialog.component.html',
  styleUrl: './client-dialog.component.css',
})
export class ClientDialogComponent {
  readonly data = inject<ClientDialogData | null>(DIALOG_DATA, { optional: true }) ?? {};
  private readonly dialogRef = inject(DialogRef<ClientDialogResult>);
  readonly icon = faUserPlus;

  readonly model = signal({
    name: this.data.client?.name ?? '',
    phone: this.data.client?.phone ?? '',
    email: this.data.client?.email ?? '',
    notes: this.data.client?.notes ?? '',
  });
  readonly clientForm = form(this.model, (path) => {
    required(path.name);
    minLength(path.name, 2);
  });

  close() {
    this.dialogRef.close();
  }

  submit() {
    if (!this.clientForm().valid()) return;
    this.dialogRef.close(this.model());
  }
}
