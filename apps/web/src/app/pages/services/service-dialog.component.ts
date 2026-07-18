import { Component, inject, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormField, form, min, minLength, required } from '@angular/forms/signals';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faScissors } from '@fortawesome/free-solid-svg-icons';
import { ServiceItem } from '../../core/models';

export interface ServiceDialogData {
  service?: ServiceItem;
}

export type ServiceDialogResult = {
  name: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
};

@Component({
  selector: 'app-service-dialog',
  standalone: true,
  imports: [FormField, FontAwesomeModule],
  templateUrl: './service-dialog.component.html',
  styleUrl: './service-dialog.component.css',
})
export class ServiceDialogComponent {
  readonly data = inject<ServiceDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<ServiceDialogResult>);
  readonly icon = faScissors;

  readonly model = signal({
    name: this.data?.service?.name ?? '',
    price: Number(this.data?.service?.price ?? 0),
    durationMinutes: this.data?.service?.durationMinutes ?? 30,
    isActive: this.data?.service?.isActive ?? true,
  });
  readonly serviceForm = form(this.model, (path) => {
    required(path.name);
    minLength(path.name, 2);
    required(path.price);
    min(path.price, 0);
    required(path.durationMinutes);
    min(path.durationMinutes, 1);
  });

  close() {
    this.dialogRef.close();
  }

  submit() {
    if (!this.serviceForm().valid()) return;
    this.dialogRef.close(this.model());
  }
}
