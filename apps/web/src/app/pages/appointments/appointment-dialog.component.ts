import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormField, form, min, required } from '@angular/forms/signals';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faCalendarPlus } from '@fortawesome/free-solid-svg-icons';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Appointment, Barber, Client, ServiceItem } from '../../core/models';

export interface AppointmentDialogData {
  appointment?: Appointment;
  initial?: Partial<AppointmentDialogResult>;
  clients: Client[];
  barbers: Barber[];
  services: ServiceItem[];
}

export type AppointmentDialogResult = {
  clientId: string;
  barberId: string;
  serviceId: string;
  appointmentDate: string;
  status: Appointment['status'];
  price: number;
  notes: string;
};

@Component({
  selector: 'app-appointment-dialog',
  standalone: true,
  imports: [FormField, FontAwesomeModule, DatePipe],
  templateUrl: './appointment-dialog.component.html',
  styleUrl: './appointment-dialog.component.css',
})
export class AppointmentDialogComponent implements OnInit {
  readonly data = inject<AppointmentDialogData>(DIALOG_DATA);
  private readonly api = inject(ApiService);
  private readonly dialogRef = inject(DialogRef<AppointmentDialogResult>);
  readonly icon = faCalendarPlus;
  readonly date = signal(this.dateValue(this.data.appointment?.appointmentDate ?? this.data.initial?.appointmentDate));
  readonly slots = signal<string[]>([]);
  readonly loadingSlots = signal(false);
  readonly slotError = signal('');

  readonly model = signal({
    clientId: this.data.appointment?.clientId ?? this.data.initial?.clientId ?? '',
    barberId: this.data.appointment?.barberId ?? this.data.initial?.barberId ?? '',
    serviceId: this.data.appointment?.serviceId ?? this.data.initial?.serviceId ?? '',
    appointmentDate: this.data.appointment?.appointmentDate ?? this.data.initial?.appointmentDate ?? '',
    status: this.data.appointment?.status ?? this.data.initial?.status ?? 'pending',
    price: Number(this.data.appointment?.price ?? this.data.initial?.price ?? 0),
    notes: this.data.appointment?.notes ?? this.data.initial?.notes ?? '',
  } satisfies AppointmentDialogResult);
  readonly appointmentForm = form(this.model, (path) => {
    required(path.clientId);
    required(path.barberId);
    required(path.serviceId);
    required(path.appointmentDate);
    required(path.status);
    required(path.price);
    min(path.price, 0);
  });

  ngOnInit() {
    this.loadSlots();
  }

  onBarberChange(barberId: string) {
    this.model.update((value) => ({ ...value, barberId }));
    this.clearSelectedSlot();
    this.loadSlots();
  }

  onServiceChange(serviceId: string) {
    this.model.update((value) => ({ ...value, serviceId }));
    this.syncPrice();
    this.clearSelectedSlot();
    this.loadSlots();
  }

  onDateChange(event: Event) {
    this.date.set((event.target as HTMLInputElement).value);
    this.clearSelectedSlot();
    this.loadSlots();
  }

  selectSlot(slot: string) {
    this.model.update((value) => ({ ...value, appointmentDate: slot }));
  }

  syncPrice() {
    const service = this.data.services.find((item) => item.id === this.model().serviceId);
    if (service) {
      this.model.update((value) => ({ ...value, price: Number(service.price) }));
    }
  }

  close() {
    this.dialogRef.close();
  }

  submit() {
    if (!this.appointmentForm().valid()) return;
    const value = this.model();
    this.dialogRef.close({
      ...value,
      appointmentDate: new Date(value.appointmentDate).toISOString(),
    });
  }

  private loadSlots() {
    const { barberId, serviceId } = this.model();
    const date = this.date();
    if (!barberId || !serviceId || !date) {
      this.slots.set([]);
      return;
    }

    this.loadingSlots.set(true);
    this.slotError.set('');
    this.api.appointmentAvailability({
      date,
      barberId,
      serviceId,
      excludeAppointmentId: this.data.appointment?.id,
    }).pipe(finalize(() => this.loadingSlots.set(false))).subscribe({
      next: ({ slots }) => this.slots.set(this.includeCurrentSlot(slots)),
      error: () => {
        this.slots.set([]);
        this.slotError.set('No pudimos consultar la disponibilidad para este barbero.');
      },
    });
  }

  private includeCurrentSlot(slots: string[]) {
    const current = this.model().appointmentDate;
    if (!current || this.dateValue(current) !== this.date()) return slots;
    const normalized = new Date(current).toISOString();
    return slots.includes(normalized) ? slots : [normalized, ...slots].sort();
  }

  private clearSelectedSlot() {
    this.model.update((value) => ({ ...value, appointmentDate: '' }));
  }

  private dateValue(value?: string) {
    const date = value ? new Date(value) : new Date(Date.now() + 24 * 60 * 60_000);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
