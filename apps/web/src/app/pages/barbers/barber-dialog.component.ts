import { Component, inject, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormField, form, minLength, required } from '@angular/forms/signals';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faUserTie } from '@fortawesome/free-solid-svg-icons';
import { Barber, BarberAvailability } from '../../core/models';

export interface BarberDialogData {
  barber?: Barber;
}

export type BarberDialogResult = {
  name: string;
  phone: string;
  isActive: boolean;
  availability: BarberAvailability[];
};

@Component({
  selector: 'app-barber-dialog',
  standalone: true,
  imports: [FormField, FontAwesomeModule],
  templateUrl: './barber-dialog.component.html',
  styleUrl: './barber-dialog.component.css',
})
export class BarberDialogComponent {
  readonly days = [
    { value: 1, label: 'Lunes' },
    { value: 2, label: 'Martes' },
    { value: 3, label: 'Miércoles' },
    { value: 4, label: 'Jueves' },
    { value: 5, label: 'Viernes' },
    { value: 6, label: 'Sábado' },
    { value: 0, label: 'Domingo' },
  ];
  readonly data = inject<BarberDialogData | null>(DIALOG_DATA, { optional: true }) ?? {};
  private readonly dialogRef = inject(DialogRef<BarberDialogResult>);
  readonly icon = faUserTie;

  readonly model = signal({
    name: this.data.barber?.name ?? '',
    phone: this.data.barber?.phone ?? '',
    isActive: this.data.barber?.isActive ?? true,
    availability: this.normalizeAvailability(this.data.barber?.availability),
  });
  readonly barberForm = form(this.model, (path) => {
    required(path.name);
    minLength(path.name, 2);
  });

  close() {
    this.dialogRef.close();
  }

  scheduleFor(dayOfWeek: number) {
    return this.model().availability.find((item) => item.dayOfWeek === dayOfWeek)!;
  }

  updateSchedule(dayOfWeek: number, field: keyof Omit<BarberAvailability, 'dayOfWeek'>, value: string | boolean) {
    this.model.update((current) => ({
      ...current,
      availability: current.availability.map((item) =>
        item.dayOfWeek === dayOfWeek ? { ...item, [field]: value } : item,
      ),
    }));
  }

  submit() {
    if (!this.barberForm().valid() || !this.scheduleIsValid()) return;
    this.dialogRef.close(this.model());
  }


  scheduleIsValid() {
    return this.model().availability.every((item) => !item.enabled || item.startTime < item.endTime);
  }

  private normalizeAvailability(availability?: BarberAvailability[]) {
    return this.days.map(({ value }) => {
      const current = availability?.find((item) => item.dayOfWeek === value);
      return current ?? {
        dayOfWeek: value,
        enabled: value >= 1 && value <= 6,
        startTime: '09:00',
        endTime: '19:00',
      };
    });
  }
}
