import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { DayPilot, DayPilotModule } from '@daypilot/daypilot-lite-angular';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faChevronRight, faCalendarPlus, faRotate } from '@fortawesome/free-solid-svg-icons';
import { toast } from 'ngx-sonner';
import { ApiService } from '../../core/api.service';
import { Appointment, Barber, Client, ServiceItem } from '../../core/models';
import {
  AppointmentDialogComponent,
  AppointmentDialogResult,
} from '../appointments/appointment-dialog.component';
import { AppointmentDetailsDialogComponent } from './appointment-details-dialog.component';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [DayPilotModule, FontAwesomeModule],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.css',
})
export class CalendarComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(Dialog);
  private readonly barberPalette = ['#176b87', '#12a594', '#f4b860', '#c2410c', '#7c3aed', '#0f766e', '#db2777', '#2563eb'];

  readonly icons = {
    prev: faChevronLeft,
    next: faChevronRight,
    add: faCalendarPlus,
    refresh: faRotate,
  };
  readonly selectedDate = signal(this.toDateInputValue(new Date()));
  readonly barberQuery = signal('');
  readonly barberPage = signal(0);
  readonly barbersPerPage = 4;
  readonly appointments = signal<Appointment[]>([]);
  readonly clients = signal<Client[]>([]);
  readonly barbers = signal<Barber[]>([]);
  readonly services = signal<ServiceItem[]>([]);
  readonly activeBarbers = computed(() => this.barbers().filter((barber) => barber.isActive));
  readonly filteredBarbers = computed(() => {
    const query = this.barberQuery().trim().toLocaleLowerCase('es');
    return query
      ? this.activeBarbers().filter((barber) => barber.name.toLocaleLowerCase('es').includes(query))
      : this.activeBarbers();
  });
  readonly barberPageCount = computed(() => Math.max(1, Math.ceil(this.filteredBarbers().length / this.barbersPerPage)));
  readonly visibleBarbers = computed(() => {
    const page = Math.min(this.barberPage(), this.barberPageCount() - 1);
    const start = page * this.barbersPerPage;
    return this.filteredBarbers().slice(start, start + this.barbersPerPage);
  });
  readonly calendarHours = computed(() => {
    const dayOfWeek = new Date(`${this.selectedDate()}T12:00:00`).getDay();
    const schedules = this.visibleBarbers().map((barber) =>
      barber.availability?.find((item) => item.dayOfWeek === dayOfWeek) ?? {
        enabled: dayOfWeek !== 0,
        startTime: '09:00',
        endTime: '19:00',
      },
    ).filter((item) => item.enabled);
    if (!schedules.length) return { begins: 8, ends: 20 };
    const begins = Math.min(...schedules.map((item) => Number(item.startTime.split(':')[0])));
    const ends = Math.max(...schedules.map((item) => Math.ceil(Number(item.endTime.split(':')[0]) + Number(item.endTime.split(':')[1]) / 60)));
    return { begins, ends };
  });
  readonly dayAppointments = computed(() => {
    const date = this.selectedDate();
    return this.appointments().filter((appointment) => this.toDateInputValue(new Date(appointment.appointmentDate)) === date);
  });
  readonly visibleAppointments = computed(() => {
    const visibleIds = new Set(this.visibleBarbers().map((barber) => barber.id));
    return this.dayAppointments().filter((appointment) => visibleIds.has(appointment.barberId));
  });
  readonly dayLabel = computed(() => {
    const date = new Date(`${this.selectedDate()}T12:00:00`);
    const label = new Intl.DateTimeFormat('es-CO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(date);
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
  readonly calendarEvents = computed<DayPilot.EventData[]>(() =>
    this.visibleAppointments()
      .filter((appointment) => appointment.status !== 'cancelled')
      .map((appointment) => {
        const start = new Date(appointment.appointmentDate);
        const duration = appointment.service?.durationMinutes ?? this.services().find((service) => service.id === appointment.serviceId)?.durationMinutes ?? 60;
        const end = new Date(start.getTime() + duration * 60_000);
        const color = this.barberColor(appointment.barberId);
        const client = appointment.client?.name ?? 'Cliente';
        const service = appointment.service?.name ?? 'Servicio';
        const status = this.statusLabel(appointment.status);

        return {
          id: appointment.id,
          text: `${client} - ${service}`,
          start: this.toDayPilotDateValue(start),
          end: this.toDayPilotDateValue(end),
          resource: appointment.barberId,
          backColor: color,
          barColor: '#0f172a',
          borderColor: color,
          fontColor: '#ffffff',
          toolTip: `${client} - ${service} (${duration} min)`,
          html: `<div class="calendar-event-time">${this.formatTime(start)} · ${status}</div><div class="calendar-event-title">${client}</div><div class="calendar-event-meta">${service} · ${duration} min</div>`,
          tags: { appointment },
        };
      }),
  );
  readonly calendarConfig = computed<DayPilot.CalendarConfig>(() => ({
    viewType: 'Resources',
    startDate: this.selectedDate(),
    columns: this.visibleBarbers().map((barber) => ({
      id: barber.id,
      name: barber.name,
      html: `<span class="barber-dot" style="background:${this.barberColor(barber.id)}"></span>${barber.name}`,
      toolTip: barber.name,
    })),
    businessBeginsHour: this.calendarHours().begins,
    businessEndsHour: this.calendarHours().ends,
    cellDuration: 30,
    cellHeight: 38,
    durationBarVisible: true,
    eventBorderRadius: 10,
    eventMoveHandling: 'CallBack',
    eventResizeHandling: 'Disabled',
    headerHeight: 54,
    heightSpec: 'BusinessHours',
    locale: 'es-es',
    loadingLabelText: 'Cargando agenda...',
    showToolTip: true,
    snapToGrid: true,
    timeFormat: 'Clock24Hours',
    timeRangeSelectedHandling: 'Enabled',
    useEventBoxes: 'Never',
    onTimeRangeSelected: (args) => this.openRange(args),
    onEventClick: (args) => this.openAppointmentDetails(String(args.e.id())),
    onEventMoved: (args) => this.moveAppointment(String(args.e.id()), String(args.newResource), args.newStart),
  }));

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.clients().subscribe((clients) => this.clients.set(clients));
    this.api.barbers().subscribe((barbers) => this.barbers.set(barbers));
    this.api.services().subscribe((services) => this.services.set(services));
    this.api.appointments().subscribe((appointments) => this.appointments.set(appointments));
  }

  moveDay(offset: number) {
    const date = new Date(`${this.selectedDate()}T00:00:00`);
    date.setDate(date.getDate() + offset);
    this.selectedDate.set(this.toDateInputValue(date));
  }

  setToday() {
    this.selectedDate.set(this.toDateInputValue(new Date()));
  }

  updateBarberQuery(value: string) {
    this.barberQuery.set(value);
    this.barberPage.set(0);
  }

  moveBarberPage(offset: number) {
    const next = Math.min(Math.max(this.barberPage() + offset, 0), this.barberPageCount() - 1);
    this.barberPage.set(next);
  }

  openAppointmentDetails(appointmentId: string) {
    const appointment = this.appointments().find((item) => item.id === appointmentId);
    if (appointment) {
      this.dialog.open(AppointmentDetailsDialogComponent, {
        data: { appointment },
        panelClass: 'app-dialog-panel',
        backdropClass: 'app-dialog-backdrop',
      });
    }
  }

  openRange(args: DayPilot.CalendarTimeRangeSelectedArgs) {
    args.control.clearSelection();
    if (!this.clients().length || !this.services().length) {
      toast.info('Faltan datos para agendar', {
        description: 'Necesitas al menos un cliente y un servicio activos.',
      });
      return;
    }

    const barber = this.activeBarbers().find((item) => item.id === String(args.resource));
    const ref = this.dialog.open<AppointmentDialogResult>(AppointmentDialogComponent, {
      data: {
        clients: this.clients(),
        barbers: this.activeBarbers(),
        services: this.services(),
        initial: {
          barberId: String(args.resource),
          appointmentDate: this.toLocalInputValue(args.start),
        },
      },
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.createAppointment(result).subscribe({
        next: () => {
          toast.success('Cita creada', { description: barber ? `${barber.name} - ${this.formatTime(new Date(result.appointmentDate))}` : undefined });
          this.load();
        },
        error: () => toast.error('Horario no disponible', { description: 'Ese barbero ya tiene una cita que se cruza con ese rango.' }),
      });
    });
  }

  moveAppointment(appointmentId: string, barberId: string, start: DayPilot.Date) {
    const appointment = this.appointments().find((item) => item.id === appointmentId);
    if (!appointment) return;

    this.api
      .updateAppointment(appointmentId, {
        barberId,
        appointmentDate: new Date(this.toLocalInputValue(start)).toISOString(),
      })
      .subscribe({
        next: () => {
          toast.success('Cita reprogramada');
          this.load();
        },
        error: () => {
          toast.error('No se pudo mover la cita', {
            description: 'El nuevo horario se cruza con otra cita del barbero.',
          });
          this.load();
        },
      });
  }

  barberColor(barberId: string) {
    const index = Math.max(
      0,
      this.activeBarbers().findIndex((barber) => barber.id === barberId),
    );
    return this.barberPalette[index % this.barberPalette.length];
  }

  private toDateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private toDayPilotDateValue(date: Date) {
    const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:00`;
    return `${this.toDateInputValue(date)}T${time}`;
  }

  private toLocalInputValue(date: DayPilot.Date) {
    return date.toString('yyyy-MM-ddTHH:mm');
  }

  private formatTime(date: Date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  private statusLabel(status: Appointment['status']) {
    const labels: Record<Appointment['status'], string> = {
      pending: 'Pendiente',
      confirmed: 'Confirmada',
      completed: 'Completada',
      cancelled: 'Cancelada',
    };
    return labels[status];
  }
}
