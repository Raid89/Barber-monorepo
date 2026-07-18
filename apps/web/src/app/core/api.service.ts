import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Appointment, Barber, Business, Client, ManagedBooking, PublicBookingConfig, PublicBookingResult, SalesSummary, ServiceItem } from './models';

const API_URL = environment.apiUrl;

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private readonly http: HttpClient) {}

  clients() {
    return this.http.get<Client[]>(`${API_URL}/clients`);
  }

  createClient(payload: Partial<Client>) {
    return this.http.post<Client>(`${API_URL}/clients`, payload);
  }

  updateClient(id: string, payload: Partial<Client>) {
    return this.http.patch<Client>(`${API_URL}/clients/${id}`, payload);
  }

  deleteClient(id: string) {
    return this.http.delete(`${API_URL}/clients/${id}`);
  }

  barbers() {
    return this.http.get<Barber[]>(`${API_URL}/barbers`);
  }

  createBarber(payload: Partial<Barber>) {
    return this.http.post<Barber>(`${API_URL}/barbers`, payload);
  }

  updateBarber(id: string, payload: Partial<Barber>) {
    return this.http.patch<Barber>(`${API_URL}/barbers/${id}`, payload);
  }

  deleteBarber(id: string) {
    return this.http.delete(`${API_URL}/barbers/${id}`);
  }

  services() {
    return this.http.get<ServiceItem[]>(`${API_URL}/services`);
  }

  createService(payload: Partial<ServiceItem>) {
    return this.http.post<ServiceItem>(`${API_URL}/services`, payload);
  }

  updateService(id: string, payload: Partial<ServiceItem>) {
    return this.http.patch<ServiceItem>(`${API_URL}/services/${id}`, payload);
  }

  deleteService(id: string) {
    return this.http.delete(`${API_URL}/services/${id}`);
  }

  appointments() {
    return this.http.get<Appointment[]>(`${API_URL}/appointments`);
  }

  appointmentAvailability(params: { date: string; barberId: string; serviceId: string; excludeAppointmentId?: string }) {
    return this.http.get<{ slots: string[] }>(`${API_URL}/appointments/availability`, { params });
  }

  createAppointment(payload: Partial<Appointment>) {
    return this.http.post<Appointment>(`${API_URL}/appointments`, payload);
  }

  updateAppointment(id: string, payload: Partial<Appointment>) {
    return this.http.patch<Appointment>(`${API_URL}/appointments/${id}`, payload);
  }

  deleteAppointment(id: string) {
    return this.http.delete(`${API_URL}/appointments/${id}`);
  }

  salesSummary(params?: { from?: string; to?: string }) {
    return this.http.get<SalesSummary>(`${API_URL}/reports/sales-summary`, { params: params ?? {} });
  }

  currentBusiness() {
    return this.http.get<Business>(`${API_URL}/businesses/current`);
  }

  updateBusiness(payload: Partial<Pick<Business, 'privacyEmail' | 'privacyPhone' | 'bookingPrimaryColor' | 'bookingAccentColor' | 'bookingBackgroundColor' | 'reminderHoursBefore'>>) {
    return this.http.patch<Business>(`${API_URL}/businesses/current`, payload);
  }

  publicBooking(slug: string) {
    return this.http.get<PublicBookingConfig>(`${API_URL}/public/booking/${encodeURIComponent(slug)}`);
  }

  publicAvailability(slug: string, date: string, barberId: string, serviceId: string) {
    return this.http.get<{ slots: string[] }>(`${API_URL}/public/booking/${encodeURIComponent(slug)}/availability`, {
      params: { date, barberId, serviceId },
    });
  }

  createPublicBooking(slug: string, payload: {
    name: string;
    phone: string;
    email: string;
    barberId: string;
    serviceId: string;
    appointmentDate: string;
    dataConsent: boolean;
  }) {
    return this.http.post<PublicBookingResult>(`${API_URL}/public/booking/${encodeURIComponent(slug)}`, payload);
  }

  managedBooking(slug: string, token: string) {
    return this.http.get<ManagedBooking>(`${API_URL}/public/booking/${encodeURIComponent(slug)}/manage/${encodeURIComponent(token)}`);
  }

  managedAvailability(slug: string, token: string, date: string) {
    return this.http.get<{ slots: string[] }>(
      `${API_URL}/public/booking/${encodeURIComponent(slug)}/manage/${encodeURIComponent(token)}/availability`,
      { params: { date } },
    );
  }

  reschedulePublicBooking(slug: string, token: string, appointmentDate: string) {
    return this.http.patch<ManagedBooking>(
      `${API_URL}/public/booking/${encodeURIComponent(slug)}/manage/${encodeURIComponent(token)}/reschedule`,
      { appointmentDate },
    );
  }

  confirmPublicBooking(slug: string, token: string) {
    return this.http.patch<ManagedBooking>(
      `${API_URL}/public/booking/${encodeURIComponent(slug)}/manage/${encodeURIComponent(token)}/confirm`,
      {},
    );
  }

  cancelPublicBooking(slug: string, token: string) {
    return this.http.patch<{ cancelled: true }>(
      `${API_URL}/public/booking/${encodeURIComponent(slug)}/manage/${encodeURIComponent(token)}/cancel`,
      {},
    );
  }
}
