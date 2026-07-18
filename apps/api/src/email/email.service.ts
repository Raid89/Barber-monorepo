import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

export interface BookingEmailPayload {
  to?: string | null;
  clientName: string;
  businessName: string;
  appointmentDate: Date | string;
  barberName: string;
  serviceName: string;
  serviceDurationMinutes: number;
  manageUrl: string;
  confirmUrl?: string;
  cancelUrl?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
    const fromEmail = this.config.get<string>('MAIL_FROM_EMAIL') ?? 'reservas@example.com';
    const fromName = this.config.get<string>('MAIL_FROM_NAME') ?? 'Reservas';
    this.from = `${fromName} <${fromEmail}>`;
  }

  sendBookingConfirmed(payload: BookingEmailPayload) {
    return this.sendBookingEmail({
      ...payload,
      subject: `Reserva confirmada en ${payload.businessName}`,
      title: 'Reserva confirmada',
      intro: `Hola ${payload.clientName}, tu cita quedó confirmada.`,
      actionLabel: 'Gestionar mi reserva',
      showDecisionActions: true,
    });
  }

  sendBookingRescheduled(payload: BookingEmailPayload) {
    return this.sendBookingEmail({
      ...payload,
      subject: `Tu reserva fue reprogramada en ${payload.businessName}`,
      title: 'Reserva reprogramada',
      intro: `Hola ${payload.clientName}, tu cita fue reprogramada correctamente.`,
      actionLabel: 'Ver o modificar reserva',
      showDecisionActions: true,
    });
  }

  sendBookingCancelled(payload: BookingEmailPayload) {
    return this.sendBookingEmail({
      ...payload,
      subject: `Reserva cancelada en ${payload.businessName}`,
      title: 'Reserva cancelada',
      intro: `Hola ${payload.clientName}, tu cita fue cancelada.`,
      actionLabel: 'Agendar de nuevo',
    });
  }

  sendBookingReminder(payload: BookingEmailPayload & { hoursBefore: number }) {
    return this.sendBookingEmail({
      ...payload,
      subject: `Recordatorio de tu cita en ${payload.businessName}`,
      title: 'Tu cita se acerca',
      intro: `Hola ${payload.clientName}, te recordamos tu cita en ${payload.businessName}.`,
      actionLabel: 'Ver o modificar reserva',
      note: `Este recordatorio se envía ${payload.hoursBefore} hora${payload.hoursBefore === 1 ? '' : 's'} antes de la cita.`,
      showDecisionActions: true,
    });
  }

  private async sendBookingEmail(payload: BookingEmailPayload & {
    subject: string;
    title: string;
    intro: string;
    actionLabel: string;
    note?: string;
    showDecisionActions?: boolean;
  }): Promise<boolean> {
    if (!payload.to) {
      this.logger.warn('No se envió correo: la reserva no tiene email de cliente');
      return false;
    }
    if (!this.resend) {
      this.logger.warn('No se envió correo: RESEND_API_KEY no está configurado');
      return false;
    }

    const html = this.bookingHtml(payload);
    const text = this.bookingText(payload);
    const replyTo = this.config.get<string>('MAIL_REPLY_TO') || undefined;

    try {
      const { error } = await this.resend.emails.send({
        from: this.from,
        to: payload.to,
        replyTo,
        subject: payload.subject,
        html,
        text,
      });
      if (error) {
        this.logger.error(`Resend rechazó el correo: ${error.message}`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error('No se pudo enviar el correo de reserva', error as Error);
      return false;
    }
  }

  private bookingHtml(payload: BookingEmailPayload & {
    title: string;
    intro: string;
    actionLabel: string;
    note?: string;
    showDecisionActions?: boolean;
  }) {
    const date = this.formatDate(payload.appointmentDate);
    return `
      <div style="background:#f5f7f8;padding:24px;font-family:Arial,sans-serif;color:#17211f">
        <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;border:1px solid #e4e9ef">
          <p style="margin:0 0 8px;color:#6b7785;font-size:13px;font-weight:700">${this.escape(payload.businessName)}</p>
          <h1 style="margin:0 0 12px;font-size:28px;line-height:1.15">${this.escape(payload.title)}</h1>
          <p style="margin:0 0 20px;color:#4d5c66;font-size:16px;line-height:1.55">${this.escape(payload.intro)}</p>
          <div style="border:1px solid #e4e9ef;border-radius:12px;overflow:hidden;margin-bottom:20px">
            ${this.row('Fecha y hora', date)}
            ${this.row('Barbero', payload.barberName)}
            ${this.row('Servicio', `${payload.serviceName} (${payload.serviceDurationMinutes} min)`)}
          </div>
          ${payload.note ? `<p style="margin:0 0 18px;color:#6b7785;font-size:14px;line-height:1.5">${this.escape(payload.note)}</p>` : ''}
          ${payload.showDecisionActions ? this.decisionActions(payload) : ''}
          <a href="${this.escapeAttribute(payload.manageUrl)}" style="display:inline-block;background:#17211f;color:#ffffff;text-decoration:none;border-radius:999px;padding:12px 18px;font-weight:700">${this.escape(payload.actionLabel)}</a>
          <p style="margin:18px 0 0;color:#6b7785;font-size:13px;line-height:1.5">También puedes copiar este enlace en tu navegador:<br><a href="${this.escapeAttribute(payload.manageUrl)}" style="color:#176b87">${this.escape(payload.manageUrl)}</a></p>
        </div>
      </div>
    `;
  }

  private bookingText(payload: BookingEmailPayload & {
    title: string;
    intro: string;
    actionLabel: string;
    note?: string;
    showDecisionActions?: boolean;
  }) {
    return [
      payload.title,
      '',
      payload.intro,
      '',
      `Fecha y hora: ${this.formatDate(payload.appointmentDate)}`,
      `Barbero: ${payload.barberName}`,
      `Servicio: ${payload.serviceName} (${payload.serviceDurationMinutes} min)`,
      payload.note ? `Nota: ${payload.note}` : '',
      payload.confirmUrl ? `Confirmar cita: ${payload.confirmUrl}` : '',
      payload.cancelUrl ? `Cancelar cita: ${payload.cancelUrl}` : '',
      '',
      `${payload.actionLabel}: ${payload.manageUrl}`,
    ].filter((line) => line !== undefined).join('\n');
  }

  private decisionActions(payload: BookingEmailPayload) {
    if (!payload.confirmUrl || !payload.cancelUrl) return '';
    return `
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin:0 0 18px">
        <a href="${this.escapeAttribute(payload.confirmUrl)}" style="display:inline-block;background:#247052;color:#ffffff;text-decoration:none;border-radius:999px;padding:12px 18px;font-weight:700">Confirmar</a>
        <a href="${this.escapeAttribute(payload.cancelUrl)}" style="display:inline-block;background:#b55335;color:#ffffff;text-decoration:none;border-radius:999px;padding:12px 18px;font-weight:700">Cancelar</a>
      </div>
    `;
  }

  private row(label: string, value: string) {
    return `
      <div style="display:flex;justify-content:space-between;gap:16px;padding:12px 14px;border-bottom:1px solid #e4e9ef">
        <span style="color:#6b7785;font-size:13px">${this.escape(label)}</span>
        <strong style="font-size:14px;text-align:right">${this.escape(value)}</strong>
      </div>
    `;
  }

  private formatDate(value: Date | string) {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(value));
  }

  private escape(value: string) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private escapeAttribute(value: string) {
    return this.escape(value).replace(/`/g, '&#096;');
  }
}
