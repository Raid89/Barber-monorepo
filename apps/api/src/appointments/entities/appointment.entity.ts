export class AppointmentEntity {
  id: string;
  businessId: string;
  clientId: string;
  barberId: string;
  serviceId: string;
  appointmentDate: Date;
  status: string;
  price: number;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
