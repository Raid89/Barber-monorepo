import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, HostBinding, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ManagedBooking } from '../../core/models';

@Component({
  selector: 'app-public-booking-manage',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './public-booking-manage.component.html',
  styleUrl: './public-booking.component.css',
})
export class PublicBookingManageComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly slug = this.route.snapshot.paramMap.get('slug') ?? '';
  readonly token = this.route.snapshot.paramMap.get('token') ?? '';
  readonly loading = signal(true);
  readonly loadingSlots = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly booking = signal<ManagedBooking | null>(null);
  readonly date = signal(this.dateValue(new Date(Date.now() + 24 * 60 * 60_000)));
  readonly slots = signal<string[]>([]);
  readonly selectedSlot = signal('');
  private actionHandled = false;
  readonly today = this.dateValue(new Date());
  readonly maxDate = this.dateValue(new Date(Date.now() + 60 * 24 * 60 * 60_000));
  readonly canSubmit = computed(() => Boolean(this.booking()?.canModify && this.selectedSlot() && !this.submitting()));

  @HostBinding('style.--booking-primary')
  get bookingPrimary() {
    return this.booking()?.theme.primaryColor ?? '#17211f';
  }

  @HostBinding('style.--booking-accent')
  get bookingAccent() {
    return this.booking()?.theme.accentColor ?? '#a24b24';
  }

  @HostBinding('style.--booking-bg')
  get bookingBackground() {
    return this.booking()?.theme.backgroundColor ?? '#f4f0e8';
  }

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.managedBooking(this.slug, this.token).subscribe({
      next: (booking) => {
        this.booking.set(booking);
        this.date.set(this.dateValue(new Date(booking.appointmentDate)));
        this.loading.set(false);
        this.runQueryAction();
        if (booking.canModify) this.loadSlots();
      },
      error: () => {
        this.error.set('No encontramos esta reserva o el enlace ya no está disponible.');
        this.loading.set(false);
      },
    });
  }

  updateDate(value: string) {
    this.date.set(value);
    this.selectedSlot.set('');
    this.loadSlots();
  }

  loadSlots() {
    if (!this.booking()?.canModify || !this.date()) return;
    this.loadingSlots.set(true);
    this.slots.set([]);
    this.api.managedAvailability(this.slug, this.token, this.date())
      .pipe(finalize(() => this.loadingSlots.set(false)))
      .subscribe({
        next: ({ slots }) => this.slots.set(slots),
        error: () => this.error.set('No pudimos consultar horarios disponibles.'),
      });
  }

  reschedule() {
    if (!this.canSubmit()) return;
    this.submitting.set(true);
    this.error.set('');
    this.success.set('');
    this.api.reschedulePublicBooking(this.slug, this.token, this.selectedSlot())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (booking) => {
          this.booking.set(booking);
          this.selectedSlot.set('');
          this.success.set('Tu cita fue reprogramada correctamente.');
          this.loadSlots();
        },
        error: (response) => {
          this.error.set(response?.error?.message ?? 'No fue posible reprogramar. El horario pudo haber sido ocupado.');
          this.loadSlots();
        },
      });
  }

  cancel() {
    const booking = this.booking();
    if (!booking?.canModify || this.submitting()) return;
    const confirmed = window.confirm('¿Seguro que quieres cancelar esta cita?');
    if (!confirmed) return;
    this.submitting.set(true);
    this.error.set('');
    this.success.set('');
    this.api.cancelPublicBooking(this.slug, this.token)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.booking.update((current) => current ? { ...current, status: 'cancelled', canModify: false } : current);
          this.success.set('Tu cita fue cancelada.');
          this.slots.set([]);
        },
        error: (response) => this.error.set(response?.error?.message ?? 'No fue posible cancelar la cita.'),
      });
  }

  confirm() {
    const booking = this.booking();
    if (!booking?.canModify || this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    this.success.set('');
    this.api.confirmPublicBooking(this.slug, this.token)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (booking) => {
          this.booking.set(booking);
          this.success.set('Tu cita fue confirmada.');
        },
        error: (response) => this.error.set(response?.error?.message ?? 'No fue posible confirmar la cita.'),
      });
  }

  private runQueryAction() {
    if (this.actionHandled) return;
    this.actionHandled = true;
    const action = this.route.snapshot.queryParamMap.get('accion');
    if (action === 'confirmar') this.confirm();
    if (action === 'cancelar') this.cancelFromLink();
  }

  private cancelFromLink() {
    const booking = this.booking();
    if (!booking?.canModify || this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    this.success.set('');
    this.api.cancelPublicBooking(this.slug, this.token)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.booking.update((current) => current ? { ...current, status: 'cancelled', canModify: false } : current);
          this.success.set('Tu cita fue cancelada.');
          this.slots.set([]);
        },
        error: (response) => this.error.set(response?.error?.message ?? 'No fue posible cancelar la cita.'),
      });
  }

  private dateValue(date: Date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
