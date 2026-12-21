import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { eq, or } from 'drizzle-orm';
import { calculateProfileCompletion } from '../common/utils/profile-completion';
import { DRIZZLE_DB, type AppDatabase } from '../database/db.module';
import {
  companyProfiles,
  personalProfiles,
  users,
  type UserRecord,
} from '../database/schema';
import {
  CheckRegisterLinkDto,
  LoginDto,
  RegisterDto,
  RegisterWithOtpDto,
  RequestOtpDto,
  ResetPasswordDto,
  SendEmailOtpDto,
  SendRegisterLinkDto,
  SendRegisterOtpDto,
  VerifyEmailOtpDto,
  VerifyOtpDto,
} from './auth.dto';

function generateSixDigitOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    roles: user.roles,
    primaryLocation: user.primaryLocation,
    industry: user.industry,
    businessStage: user.businessStage,
    interests: user.interests,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    onboardingCompleted: user.onboardingCompleted,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class AuthService {
  private readonly pendingRegisterOtps = new Map<
    string,
    { otp: string; expiresAt: number }
  >();
  private readonly pendingLinkRegistrations = new Map<
    string,
    {
      fullName: string;
      phone: string | null;
      passwordHash: string;
      verified: boolean;
      expiresAt: number;
    }
  >();

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: AppDatabase,
    private readonly jwtService: JwtService,
  ) {}

  private signToken(user: UserRecord): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      phone: user.phone,
    });
  }

  private async findByIdentifier(identifier: string): Promise<UserRecord | undefined> {
    const normalized = identifier.trim().toLowerCase();
    const rows = await this.db
      .select()
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.phone, identifier.trim())))
      .limit(1);
    return rows[0];
  }

  async buildUserBundle(userId: string) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [personal] = await this.db
      .select()
      .from(personalProfiles)
      .where(eq(personalProfiles.userId, userId))
      .limit(1);

    const [company] = await this.db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.ownerId, userId))
      .limit(1);

    return {
      user: sanitizeUser(user),
      personalProfile: personal ?? null,
      companyProfile: company ?? null,
      profileCompletion: calculateProfileCompletion(user, personal, company),
    };
  }

  async register(dto: RegisterDto) {
    const email = dto.email?.trim().toLowerCase() || null;
    const phone = dto.phone?.trim() || null;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone number is required');
    }

    if (email) {
      const existingEmail = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existingEmail.length > 0) {
        throw new ConflictException('Email is already registered');
      }
    }

    if (phone) {
      const existingPhone = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phone, phone))
        .limit(1);
      if (existingPhone.length > 0) {
        throw new ConflictException('Phone number is already registered');
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const otpCode = generateSixDigitOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const [createdUser] = await this.db
      .insert(users)
      .values({
        email,
        phone,
        passwordHash,
        otpCode,
        otpExpiresAt,
      })
      .returning();

    await this.db.insert(personalProfiles).values({
      userId: createdUser.id,
      fullName: dto.fullName.trim(),
    });

    const bundle = await this.buildUserBundle(createdUser.id);
    const accessToken = this.signToken(createdUser);

    return {
      accessToken,
      ...bundle,
      ...(process.env.NODE_ENV === 'test' ? { devOtp: otpCode } : {}),
    };
  }

  async login(dto: LoginDto) {
    const user = await this.findByIdentifier(dto.identifier);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const bundle = await this.buildUserBundle(user.id);
    const accessToken = this.signToken(user);

    return {
      accessToken,
      ...bundle,
    };
  }

  async requestOtp(dto: RequestOtpDto) {
    const user = await this.findByIdentifier(dto.identifier);
    if (!user) {
      throw new NotFoundException('Account not found for identifier');
    }

    const otpCode = generateSixDigitOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await this.db
      .update(users)
      .set({ otpCode, otpExpiresAt, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    return {
      message: 'Verification OTP generated',
      ...(process.env.NODE_ENV === 'test' ? { devOtp: otpCode } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const user = await this.findByIdentifier(dto.identifier);
    if (!user) {
      throw new NotFoundException('Account not found');
    }

    if (
      !user.otpCode ||
      user.otpCode !== dto.otp.trim() ||
      !user.otpExpiresAt ||
      user.otpExpiresAt.getTime() < Date.now()
    ) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    const normalized = dto.identifier.trim().toLowerCase();
    const isEmailTarget = user.email === normalized;

    await this.db
      .update(users)
      .set({
        isEmailVerified: isEmailTarget ? true : user.isEmailVerified,
        isPhoneVerified: !isEmailTarget ? true : user.isPhoneVerified,
        otpCode: null,
        otpExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return this.buildUserBundle(user.id);
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.findByIdentifier(dto.identifier);
    if (!user) {
      throw new NotFoundException('Account not found');
    }

    if (
      !user.otpCode ||
      user.otpCode !== dto.otp.trim() ||
      !user.otpExpiresAt ||
      user.otpExpiresAt.getTime() < Date.now()
    ) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.db
      .update(users)
      .set({
        passwordHash,
        otpCode: null,
        otpExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return { message: 'Password updated successfully' };
  }

  private getSupabaseAuthConfig(): { url: string; key: string } | null {
    if (process.env.NODE_ENV === 'test') {
      return null;
    }
    const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
    const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!url || !key) {
      return null;
    }
    return { url, key };
  }

  private async ensureEmailUser(email: string, fullName?: string): Promise<UserRecord> {
    const existing = await this.findByIdentifier(email);
    if (existing) {
      return existing;
    }

    const randomHash = await bcrypt.hash(
      `${Date.now()}-${Math.random().toString(36)}`,
      10,
    );

    const [created] = await this.db
      .insert(users)
      .values({
        email,
        passwordHash: randomHash,
      })
      .returning();

    const fallbackName = fullName?.trim() || email.split('@')[0] || 'Business Member';
    await this.db.insert(personalProfiles).values({
      userId: created.id,
      fullName: fallbackName,
    });

    return created;
  }

  async sendEmailOtp(dto: SendEmailOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.ensureEmailUser(email, dto.fullName);
    const supabase = this.getSupabaseAuthConfig();

    if (supabase) {
      const response = await fetch(`${supabase.url}/auth/v1/otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.key,
        },
        body: JSON.stringify({
          email,
          create_user: true,
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Failed to send Email OTP via Supabase Auth';
        try {
          const errJson = (await response.json()) as { msg?: string; message?: string };
          errorMessage = errJson.msg || errJson.message || errorMessage;
        } catch {
          // Use default message
        }
        throw new BadRequestException(errorMessage);
      }

      return {
        message: '6-digit OTP sent to your email',
        provider: 'supabase',
      };
    }

    const otpCode = generateSixDigitOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await this.db
      .update(users)
      .set({ otpCode, otpExpiresAt, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    return {
      message: 'Verification OTP generated',
      provider: 'local',
      ...(process.env.NODE_ENV === 'test' ? { devOtp: otpCode } : {}),
    };
  }

  async verifyEmailOtp(dto: VerifyEmailOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const token = dto.otp.trim();
    const user = await this.ensureEmailUser(email, dto.fullName);
    const supabase = this.getSupabaseAuthConfig();

    if (supabase) {
      const response = await fetch(`${supabase.url}/auth/v1/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.key,
        },
        body: JSON.stringify({
          type: 'email',
          email,
          token,
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Invalid or expired Email OTP';
        try {
          const errJson = (await response.json()) as { msg?: string; message?: string };
          errorMessage = errJson.msg || errJson.message || errorMessage;
        } catch {
          // Use default message
        }
        throw new UnauthorizedException(errorMessage);
      }
    } else {
      if (
        !user.otpCode ||
        user.otpCode !== token ||
        !user.otpExpiresAt ||
        user.otpExpiresAt.getTime() < Date.now()
      ) {
        throw new UnauthorizedException('Invalid or expired Email OTP');
      }
    }

    await this.db
      .update(users)
      .set({
        isEmailVerified: true,
        otpCode: null,
        otpExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const bundle = await this.buildUserBundle(user.id);
    const accessToken = this.signToken(user);

    return {
      accessToken,
      ...bundle,
    };
  }

  async sendRegisterOtp(dto: SendRegisterOtpDto) {
    const email = dto.email.trim().toLowerCase();

    const existingEmail = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingEmail.length > 0) {
      throw new ConflictException('Email is already registered');
    }

    const supabase = this.getSupabaseAuthConfig();
    if (supabase) {
      const response = await fetch(`${supabase.url}/auth/v1/otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.key,
        },
        body: JSON.stringify({
          email,
          create_user: true,
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Failed to send verification OTP to email';
        try {
          const errJson = (await response.json()) as { msg?: string; message?: string };
          errorMessage = errJson.msg || errJson.message || errorMessage;
        } catch {
          // Keep default error message
        }
        throw new BadRequestException(errorMessage);
      }

      return {
        message: '6-digit verification code sent to your email',
        provider: 'supabase',
      };
    }

    const otpCode = generateSixDigitOtp();
    this.pendingRegisterOtps.set(email, {
      otp: otpCode,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });

    return {
      message: 'Verification OTP sent',
      provider: 'local',
      ...(process.env.NODE_ENV === 'test' ? { devOtp: otpCode } : {}),
    };
  }

  async registerWithOtp(dto: RegisterWithOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim() || null;
    const token = dto.otp.trim();

    const existingEmail = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingEmail.length > 0) {
      throw new ConflictException('Email is already registered');
    }

    if (phone) {
      const existingPhone = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phone, phone))
        .limit(1);
      if (existingPhone.length > 0) {
        throw new ConflictException('Phone number is already registered');
      }
    }

    const supabase = this.getSupabaseAuthConfig();
    if (supabase) {
      const response = await fetch(`${supabase.url}/auth/v1/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.key,
        },
        body: JSON.stringify({
          type: 'email',
          email,
          token,
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Invalid or expired OTP. Please check your email.';
        try {
          const errJson = (await response.json()) as { msg?: string; message?: string };
          errorMessage = errJson.msg || errJson.message || errorMessage;
        } catch {
          // Keep default message
        }
        throw new UnauthorizedException(errorMessage);
      }
    } else {
      const pending = this.pendingRegisterOtps.get(email);
      if (!pending || pending.otp !== token || pending.expiresAt < Date.now()) {
        throw new UnauthorizedException('Invalid or expired OTP');
      }
      this.pendingRegisterOtps.delete(email);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const [createdUser] = await this.db
      .insert(users)
      .values({
        email,
        phone,
        passwordHash,
        isEmailVerified: true,
      })
      .returning();

    await this.db.insert(personalProfiles).values({
      userId: createdUser.id,
      fullName: dto.fullName.trim(),
    });

    const bundle = await this.buildUserBundle(createdUser.id);
    const accessToken = this.signToken(createdUser);

    return {
      accessToken,
      ...bundle,
    };
  }

  async sendRegisterVerificationLink(dto: SendRegisterLinkDto) {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim() || null;

    const existingEmail = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingEmail.length > 0) {
      throw new ConflictException('Email is already registered');
    }

    if (phone) {
      const existingPhone = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phone, phone))
        .limit(1);
      if (existingPhone.length > 0) {
        throw new ConflictException('Phone number is already registered');
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    this.pendingLinkRegistrations.set(email, {
      fullName: dto.fullName.trim(),
      phone,
      passwordHash,
      verified: false,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });

    const supabase = this.getSupabaseAuthConfig();
    if (supabase) {
      const redirectBase =
        process.env.PUBLIC_API_URL?.trim().replace(/\/$/, '') ||
        `http://localhost:${process.env.PORT || 3000}`;
      const redirectTo = `${redirectBase}/api/v1/auth/email-verified`;

      const response = await fetch(`${supabase.url}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.key,
        },
        body: JSON.stringify({
          email,
          password: dto.password,
          data: { full_name: dto.fullName.trim() },
          email_redirect_to: redirectTo,
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Failed to send verification email';
        try {
          const errJson = (await response.json()) as { msg?: string; message?: string };
          errorMessage = errJson.msg || errJson.message || errorMessage;
        } catch {
          // Keep default message
        }
        throw new BadRequestException(errorMessage);
      }

      const data = (await response.json()) as {
        user?: { identities?: unknown[]; email_confirmed_at?: string | null };
      };
      // Supabase returns empty identities if the email is already registered in Supabase Auth.
      if (
        Array.isArray(data.user?.identities) &&
        data.user!.identities.length === 0
      ) {
        // Trigger resend confirmation in case user previously started signup without confirming.
        await fetch(`${supabase.url}/auth/v1/resend`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabase.key,
          },
          body: JSON.stringify({
            type: 'signup',
            email,
            options: { emailRedirectTo: redirectTo },
          }),
        });
      }
    }

    return {
      message: 'Verification link sent to your email',
      email,
    };
  }

  markTestLinkVerified(email?: string): void {
    if (process.env.NODE_ENV !== 'test' || !email) return;
    const pending = this.pendingLinkRegistrations.get(email.trim().toLowerCase());
    if (pending) {
      pending.verified = true;
    }
  }

  async checkRegisterVerificationLink(dto: CheckRegisterLinkDto) {
    const email = dto.email.trim().toLowerCase();

    const existing = await this.findByIdentifier(email);
    if (existing) {
      const valid = await bcrypt.compare(dto.password, existing.passwordHash);
      if (!valid) {
        throw new ConflictException('Email is already registered');
      }
      const bundle = await this.buildUserBundle(existing.id);
      return {
        verified: true,
        accessToken: this.signToken(existing),
        ...bundle,
      };
    }

    const pending = this.pendingLinkRegistrations.get(email);
    if (!pending || pending.expiresAt < Date.now()) {
      throw new BadRequestException(
        'Registration session expired. Please submit your details again.',
      );
    }

    const supabase = this.getSupabaseAuthConfig();
    if (supabase) {
      const res = await fetch(`${supabase.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabase.key,
        },
        body: JSON.stringify({
          email,
          password: dto.password,
        }),
      });

      if (!res.ok) {
        return { verified: false };
      }

      const tokenData = (await res.json()) as {
        user?: { email_confirmed_at?: string | null };
      };
      if (!tokenData.user?.email_confirmed_at) {
        return { verified: false };
      }
    } else if (!pending.verified) {
      return { verified: false };
    }

    this.pendingLinkRegistrations.delete(email);
    const [createdUser] = await this.db
      .insert(users)
      .values({
        email,
        phone: pending.phone,
        passwordHash: pending.passwordHash,
        isEmailVerified: true,
      })
      .returning();

    await this.db.insert(personalProfiles).values({
      userId: createdUser.id,
      fullName: pending.fullName,
    });

    const bundle = await this.buildUserBundle(createdUser.id);
    const accessToken = this.signToken(createdUser);

    return {
      verified: true,
      accessToken,
      ...bundle,
    };
  }
}
