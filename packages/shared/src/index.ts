export type UserRole = 'owner' | 'admin' | 'barber';
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface AuthUser {
  id: string;
  businessId: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface SalesSummary {
  totalSales: number;
  appointmentCount: number;
  revenueByService: Array<{ serviceId: string; serviceName: string; total: number }>;
  revenueByBarber: Array<{ barberId: string; barberName: string; total: number }>;
}
