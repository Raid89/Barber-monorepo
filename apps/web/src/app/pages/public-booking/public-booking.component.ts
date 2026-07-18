import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, HostBinding, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { PublicBookingConfig, PublicBookingResult } from '../../core/models';

@Component({
  selector: 'app-public-booking',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './public-booking.component.html',
  styleUrl: './public-booking.component.css',
})
export class PublicBookingComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly slug = this.route.snapshot.paramMap.get('slug') ?? '';
  readonly config = signal<PublicBookingConfig | null>(null);
  readonly loading = signal(true);
  readonly loadingSlots = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly slots = signal<string[]>([]);
  readonly confirmationOpen = signal(false);
  readonly policyOpen = signal(false);
  readonly result = signal<PublicBookingResult | null>(null);
  readonly form = signal({
    name: '',
    phone: '',
    email: '',
    barberId: '',
    serviceId: '',
    date: this.dateValue(new Date(Date.now() + 24 * 60 * 60_000)),
    appointmentDate: '',
    dataConsent: false,
  });
  readonly today = this.dateValue(new Date());
  readonly maxDate = this.dateValue(new Date(Date.now() + 60 * 24 * 60 * 60_000));
  readonly selectedBarber = computed(() => this.config()?.barbers.find((item) => item.id === this.form().barberId));
  readonly selectedService = computed(() => this.config()?.services.find((item) => item.id === this.form().serviceId));
  readonly manageUrl = computed(() => {
    const booking = this.result();
    if (!booking?.publicManageToken) return '';
    return `${window.location.origin}/reservar/${this.slug}/gestionar/${booking.publicManageToken}`;
  });

  @HostBinding('style.--booking-primary')
  get bookingPrimary() {
    return this.config()?.business.bookingPrimaryColor ?? '#17211f';
  }

  @HostBinding('style.--booking-accent')
  get bookingAccent() {
    return this.config()?.business.bookingAccentColor ?? '#a24b24';
  }

  @HostBinding('style.--booking-bg')
  get bookingBackground() {
    return this.config()?.business.bookingBackgroundColor ?? '#f4f0e8';
  }
  readonly valid = computed(() => {
    const value = this.form();
    return value.name.trim().length >= 2 && /^\+?[0-9\s()-]{7,20}$/.test(value.phone.trim()) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()) &&
      !!value.barberId && !!value.serviceId && !!value.appointmentDate && value.dataConsent;
  });

  ngOnInit() {
    this.api.publicBooking(this.slug).subscribe({
      next: (config) => {
        this.config.set(config);
        this.form.update((value) => ({
          ...value,
          barberId: config.barbers[0]?.id ?? '',
          serviceId: config.services[0]?.id ?? '',
        }));
        this.loading.set(false);
        this.loadSlots();
      },
      error: () => {
        this.error.set('No encontramos esta página de reservas.');
        this.loading.set(false);
      },
    });
  }

  update(field: keyof ReturnType<typeof this.form>, value: string | boolean) {
    this.form.update((current) => ({ ...current, [field]: value, ...(field === 'date' || field === 'barberId' || field === 'serviceId' ? { appointmentDate: '' } : {}) }));
    if (field === 'date' || field === 'barberId' || field === 'serviceId') this.loadSlots();
  }

  loadSlots() {
    const { date, barberId, serviceId } = this.form();
    if (!date || !barberId || !serviceId) return;
    this.loadingSlots.set(true);
    this.slots.set([]);
    this.api.publicAvailability(this.slug, date, barberId, serviceId)
      .pipe(finalize(() => this.loadingSlots.set(false)))
      .subscribe({
        next: ({ slots }) => this.slots.set(slots),
        error: () => this.error.set('No pudimos consultar los horarios. Intenta de nuevo.'),
      });
  }

  review() {
    if (this.valid()) this.confirmationOpen.set(true);
  }

  confirm() {
    if (!this.valid() || this.submitting()) return;
    const value = this.form();
    this.submitting.set(true);
    this.error.set('');
    this.api.createPublicBooking(this.slug, {
      name: value.name.trim(),
      phone: value.phone.trim(),
      email: value.email.trim().toLowerCase(),
      barberId: value.barberId,
      serviceId: value.serviceId,
      appointmentDate: value.appointmentDate,
      dataConsent: value.dataConsent,
    }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: (result) => {
        this.confirmationOpen.set(false);
        this.result.set(result);
      },
      error: (response) => {
        this.confirmationOpen.set(false);
        this.error.set(response?.error?.message ?? 'No fue posible agendar. El horario pudo haber sido ocupado.');
        this.loadSlots();
      },
    });
  }

  reset() {
    window.location.reload();
  }

  async copyManageLink() {
    if (!this.manageUrl()) return;
    await navigator.clipboard.writeText(this.manageUrl());
  }

  private dateValue(date: Date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
