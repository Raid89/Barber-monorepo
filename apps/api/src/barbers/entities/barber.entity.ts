export class BarberEntity {
  id: string;
  businessId: string;
  name: string;
  phone?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
