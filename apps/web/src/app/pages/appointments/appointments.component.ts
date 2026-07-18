import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { ApiService } from '../../core/api.service';
import { Appointment, Barber, Client, ServiceItem } from '../../core/models';
import { TooltipDirective } from '../../shared/tooltip.directive';
import { UiService } from '../../shared/ui.service';
import { AppointmentDialogComponent, AppointmentDialogResult } from './appointment-dialog.component';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, TooltipDirective, FontAwesomeModule],
  templateUrl: './appointments.component.html',
  styleUrl: './appointments.component.css',
})
export class AppointmentsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly ui = inject(UiService);
  private readonly dialog = inject(Dialog);

  readonly appointments = signal<Appointment[]>([]);
  readonly icons = { add: faPlus, edit: faPen, delete: faTrash };
  readonly clients = signal<Client[]>([]);
  readonly barbers = signal<Barber[]>([]);
  readonly services = signal<ServiceItem[]>([]);
  readonly searchTerm = signal('');
  readonly statusFilter = signal<'all' | Appointment['status']>('all');
  readonly barberFilter = signal('all');
  readonly serviceFilter = signal('all');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly filteredAppointments = computed(() => {
    const search = this.normalize(this.searchTerm());
    const status = this.statusFilter();
    const barberId = this.barberFilter();
    const serviceId = this.serviceFilter();
    const from = this.dateFrom();
    const to = this.dateTo();

    return this.appointments().filter((appointment) => {
      const appointmentDay = appointment.appointmentDate.slice(0, 10);
      const matchesSearch =
        !search ||
        [
          appointment.client?.name,
          appointment.barber?.name,
          appointment.service?.name,
          appointment.status,
          appointment.notes,
          String(appointment.price),
        ].some((value) => this.normalize(value).includes(search));
      const matchesStatus = status === 'all' || appointment.status === status;
      const matchesBarber = barberId === 'all' || appointment.barberId === barberId;
      const matchesService = serviceId === 'all' || appointment.serviceId === serviceId;
      const matchesDateFrom = !from || appointmentDay >= from;
      const matchesDateTo = !to || appointmentDay <= to;
      return matchesSearch && matchesStatus && matchesBarber && matchesService && matchesDateFrom && matchesDateTo;
    });
  });

  ngOnInit() {
    this.loadReferences();
    this.load();
  }

  loadReferences() {
    this.api.clients().subscribe((clients) => this.clients.set(clients));
    this.api.barbers().subscribe((barbers) => this.barbers.set(barbers));
    this.api.services().subscribe((services) => this.services.set(services));
  }

  load() {
    this.api.appointments().subscribe((appointments) => this.appointments.set(appointments));
  }

  updateSearch(event: Event) {
    this.searchTerm.set(this.inputValue(event));
  }

  updateStatus(event: Event) {
    this.statusFilter.set(this.inputValue(event) as 'all' | Appointment['status']);
  }

  updateBarber(event: Event) {
    this.barberFilter.set(this.inputValue(event));
  }

  updateService(event: Event) {
    this.serviceFilter.set(this.inputValue(event));
  }

  updateDateFrom(event: Event) {
    this.dateFrom.set(this.inputValue(event));
  }

  updateDateTo(event: Event) {
    this.dateTo.set(this.inputValue(event));
  }

  clearFilters() {
    this.searchTerm.set('');
    this.statusFilter.set('all');
    this.barberFilter.set('all');
    this.serviceFilter.set('all');
    this.dateFrom.set('');
    this.dateTo.set('');
  }

  create() {
    const ref = this.dialog.open<AppointmentDialogResult>(AppointmentDialogComponent, {
      data: {
        clients: this.clients(),
        barbers: this.barbers(),
        services: this.services(),
      },
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.createAppointment(result).subscribe({
        next: () => {
          this.ui.toast('Cita creada');
          this.load();
        },
        error: () => this.ui.toast('Bloque no disponible', 'Ese barbero ya tiene una cita en esa hora.', 'error'),
      });
    });
  }

  edit(appointment: Appointment) {
    const ref = this.dialog.open<AppointmentDialogResult>(AppointmentDialogComponent, {
      data: {
        appointment,
        clients: this.clients(),
        barbers: this.barbers(),
        services: this.services(),
      },
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.updateAppointment(appointment.id, result).subscribe({
        next: () => {
          this.ui.toast('Cita actualizada');
          this.load();
        },
        error: () => this.ui.toast('Bloque no disponible', 'Ese barbero ya tiene una cita en esa hora.', 'error'),
      });
    });
  }

  async remove(id: string) {
    const confirmed = await this.ui.confirm({
      title: 'Eliminar cita',
      message: 'La cita saldra del calendario y de los reportes si estaba completada.',
      confirmText: 'Eliminar',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.api.deleteAppointment(id).subscribe({
      next: () => {
        this.ui.toast('Cita eliminada');
        this.load();
      },
      error: () => this.ui.toast('No se pudo eliminar la cita', undefined, 'error'),
    });
  }

  hasFilters() {
    return Boolean(
      this.searchTerm() ||
        this.statusFilter() !== 'all' ||
        this.barberFilter() !== 'all' ||
        this.serviceFilter() !== 'all' ||
        this.dateFrom() ||
        this.dateTo(),
    );
  }

  private inputValue(event: Event) {
    return (event.target as HTMLInputElement).value;
  }

  private normalize(value: string | undefined) {
    return (value || '').trim().toLowerCase();
  }
}
