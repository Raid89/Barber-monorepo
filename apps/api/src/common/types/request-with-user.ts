import { Request } from 'express';

export interface JwtUser {
  sub: string;
  businessId: string;
  email: string;
  role: string;
}

export interface RequestWithUser extends Request {
  user: JwtUser;
}
