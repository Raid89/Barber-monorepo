import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const slug = this.slugify(dto.businessName);
    const passwordHash = await bcrypt.hash(dto.password, 10);

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const business = await tx.business.create({
          data: {
            name: dto.businessName,
            slug,
            plan: 'starter',
            privacyEmail: dto.email.toLowerCase(),
            privacyPhone: dto.phone,
          },
        });

        return tx.user.create({
          data: {
            businessId: business.id,
            name: dto.name,
            email: dto.email.toLowerCase(),
            passwordHash,
            role: UserRole.owner,
          },
          include: { business: true },
        });
      });

      return this.authResponse(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('El negocio o email ya existe');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: { business: true },
    });

    if (!user || !user.isActive || !user.business.isActive) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    const validPassword = await bcrypt.compare(dto.password, user.passwordHash);
    if (!validPassword) throw new UnauthorizedException('Credenciales invalidas');

    return this.authResponse(user);
  }

  async me(userId: string, businessId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, businessId, isActive: true },
      include: { business: true },
    });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    return this.safeUser(user);
  }

  private authResponse(user: {
    id: string;
    businessId: string;
    name: string;
    email: string;
    role: UserRole;
    business: { id: string; name: string; slug: string; plan: string };
  }) {
    const token = this.jwt.sign({
      sub: user.id,
      businessId: user.businessId,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken: token,
      user: this.safeUser(user),
    };
  }

  private safeUser(user: {
    id: string;
    businessId: string;
    name: string;
    email: string;
    role: UserRole;
    business: { id: string; name: string; slug: string; plan: string };
  }) {
    return {
      id: user.id,
      businessId: user.businessId,
      name: user.name,
      email: user.email,
      role: user.role,
      business: user.business,
    };
  }

  private slugify(value: string) {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
  }
}
