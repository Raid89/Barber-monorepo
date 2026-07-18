export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface User {
  id: string;
  businessId: string;
  name: string;
  email: string;
  role: string;
  business: Business;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  plan: string;
  timezone?: string;
  privacyEmail?: string;
  privacyPhone?: string;
  bookingPrimaryColor?: string;
  bookingAccentColor?: string;
  bookingBackgroundColor?: string;
  reminderHoursBefore?: number;
}

export interface BarberAvailability {
  dayOfWeek: number;
  enabled: boolean;
  startTime: string;
  endTime: string;
}

export interface Client {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
}

export interface Barber {
  id: string;
  name: string;
  phone?: string;
  isActive: boolean;
  availability?: BarberAvailability[];
}

export interface ServiceItem {
  id: string;
  name: string;
  price: number | string;
  durationMinutes: number;
  isActive: boolean;
}

export interface Appointment {
  id: string;
  clientId: string;
  barberId: string;
  serviceId: string;
  appointmentDate: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  price: number | string;
  notes?: string;
  client?: Client;
  barber?: Barber;
  service?: ServiceItem;
}

export interface SalesSummary {
  from: string;
  to: string;
  totalSales: number;
  appointmentCount: number;
  totalAppointments: number;
  averageTicket: number;
  revenueByService: Array<{ serviceId: string; serviceName: string; total: number }>;
  revenueByBarber: Array<{ barberId: string; barberName: string; total: number; appointmentCount: number }>;
  dailyRevenue: Array<{ date: string; revenue: number; appointmentCount: number }>;
  statusCounts: Array<{ status: Appointment['status']; count: number }>;
  topServicesByAppointments: Array<{ serviceId: string; serviceName: string; appointmentCount: number }>;
}

export interface PublicBookingConfig {
  business: Pick<Business, 'name' | 'slug' | 'privacyEmail' | 'privacyPhone' | 'bookingPrimaryColor' | 'bookingAccentColor' | 'bookingBackgroundColor'>;
  barbers: Array<Pick<Barber, 'id' | 'name'>>;
  services: Array<Pick<ServiceItem, 'id' | 'name' | 'price' | 'durationMinutes'>>;
  consentVersion: string;
}

export interface PublicBookingResult {
  id: string;
  appointmentDate: string;
  publicManageToken: string;
  businessName: string;
  barber: { name: string };
  service: { name: string; durationMinutes: number };
}

export interface ManagedBooking {
  id: string;
  appointmentDate: string;
  status: Appointment['status'];
  businessName: string;
  theme: {
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
  };
  canModify: boolean;
  client: { name: string; phone?: string };
  barber: { id: string; name: string };
  service: { id: string; name: string; price: number | string; durationMinutes: number };
}
