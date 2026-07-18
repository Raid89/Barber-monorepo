import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { UiService } from '../../shared/ui.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
})
export class SettingsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly ui = inject(UiService);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly business = signal({
    name: '',
    slug: '',
    privacyEmail: '',
    privacyPhone: '',
    bookingPrimaryColor: '#17211f',
    bookingAccentColor: '#a24b24',
    bookingBackgroundColor: '#f4f0e8',
    reminderHoursBefore: 24,
  });
  readonly bookingUrl = signal('');
  readonly colorPattern = /^#[0-9A-Fa-f]{6}$/;

  ngOnInit() {
    this.api.currentBusiness().subscribe((business) => {
      this.business.set({
        name: business.name,
        slug: business.slug,
        privacyEmail: business.privacyEmail ?? '',
        privacyPhone: business.privacyPhone ?? '',
        bookingPrimaryColor: business.bookingPrimaryColor ?? '#17211f',
        bookingAccentColor: business.bookingAccentColor ?? '#a24b24',
        bookingBackgroundColor: business.bookingBackgroundColor ?? '#f4f0e8',
        reminderHoursBefore: business.reminderHoursBefore ?? 24,
      });
      this.bookingUrl.set(`${window.location.origin}/reservar/${business.slug}`);
      this.loading.set(false);
    });
  }

  update(
    field: 'privacyEmail' | 'privacyPhone' | 'bookingPrimaryColor' | 'bookingAccentColor' | 'bookingBackgroundColor' | 'reminderHoursBefore',
    value: string | number,
  ) {
    this.business.update((current) => ({ ...current, [field]: value }));
  }

  savePrivacy() {
    const { privacyEmail, privacyPhone } = this.business();
    if (!privacyEmail || !privacyPhone || this.saving()) return;
    this.saving.set(true);
    this.api.updateBusiness({
      privacyEmail,
      privacyPhone,
      bookingPrimaryColor: this.business().bookingPrimaryColor,
      bookingAccentColor: this.business().bookingAccentColor,
      bookingBackgroundColor: this.business().bookingBackgroundColor,
      reminderHoursBefore: this.business().reminderHoursBefore,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.ui.toast('Configuración guardada');
      },
      error: () => {
        this.saving.set(false);
        this.ui.toast('No se pudo guardar', 'Revisa el correo y el teléfono.', 'error');
      },
    });
  }

  saveTheme() {
    const { bookingPrimaryColor, bookingAccentColor, bookingBackgroundColor } = this.business();
    if (this.saving()) return;
    if (![bookingPrimaryColor, bookingAccentColor, bookingBackgroundColor].every((color) => this.colorPattern.test(color))) {
      this.ui.toast('Color inválido', 'Usa formato hexadecimal, por ejemplo #17211f.', 'error');
      return;
    }
    this.saving.set(true);
    this.api.updateBusiness({
      bookingPrimaryColor,
      bookingAccentColor,
      bookingBackgroundColor,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.ui.toast('Colores guardados');
      },
      error: () => {
        this.saving.set(false);
        this.ui.toast('No se pudieron guardar los colores', 'Verifica que todos usen formato #RRGGBB.', 'error');
      },
    });
  }

  saveReminders() {
    const reminderHoursBefore = Number(this.business().reminderHoursBefore);
    if (this.saving()) return;
    if (!Number.isInteger(reminderHoursBefore) || reminderHoursBefore < 1 || reminderHoursBefore > 720) {
      this.ui.toast('Horas inválidas', 'Usa un número entre 1 y 720.', 'error');
      return;
    }
    this.saving.set(true);
    this.api.updateBusiness({ reminderHoursBefore }).subscribe({
      next: () => {
        this.business.update((current) => ({ ...current, reminderHoursBefore }));
        this.saving.set(false);
        this.ui.toast('Recordatorios guardados');
      },
      error: () => {
        this.saving.set(false);
        this.ui.toast('No se pudo guardar', 'Usa un número entre 1 y 720 horas.', 'error');
      },
    });
  }

  async copyLink() {
    await navigator.clipboard.writeText(this.bookingUrl());
    this.ui.toast('Enlace copiado');
  }
}
