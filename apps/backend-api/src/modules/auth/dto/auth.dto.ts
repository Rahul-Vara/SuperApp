import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
  MinLength,
} from 'class-validator';
import { OtpPurpose } from '@prisma/client';
import { UserRole } from '@superapp/types';

export const PROVIDER_SELF_REGISTER_ROLES = [
  UserRole.SERVICE_PROVIDER,
  UserRole.DELIVERY_PARTNER,
  UserRole.RECRUITER,
  UserRole.DOCTOR,
  UserRole.FINANCIAL_SERVICE_PROVIDER,
] as const;

export type ProviderSelfRegisterRole = (typeof PROVIDER_SELF_REGISTER_ROLES)[number];

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

export class RegisterDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  city?: string;
}

export class RegisterVendorDto extends RegisterDto {
  @IsString()
  @MinLength(2)
  businessName!: string;

  @IsString()
  @MinLength(2)
  categorySlug!: string;

  @IsOptional()
  @IsString()
  gstin?: string;
}

export class RegisterProviderDto extends RegisterDto {
  @IsIn(PROVIDER_SELF_REGISTER_ROLES)
  providerRole!: ProviderSelfRegisterRole;

  @IsOptional()
  @IsString()
  @MinLength(2)
  displayName?: string;

  @IsOptional()
  @IsString()
  categorySlug?: string;

  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @IsOptional()
  @IsString()
  headline?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  serviceRadiusKm?: number;
}

export class RequestOtpDto {
  @IsString()
  @MinLength(5)
  identifier!: string;

  @IsOptional()
  @IsEnum(OtpPurpose)
  purpose?: OtpPurpose;
}

export class VerifyOtpDto {
  @IsString()
  @MinLength(5)
  identifier!: string;

  @IsString()
  @Length(6, 6)
  otp!: string;

  @IsOptional()
  @IsEnum(OtpPurpose)
  purpose?: OtpPurpose;
}

export class RequestEmailVerificationDto {
  @IsEmail()
  email!: string;
}

export class VerifyEmailDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(6, 6)
  otp!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(6, 6)
  otp!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(6)
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class RefreshTokenDto {
  @IsOptional()
  @IsString()
  @MinLength(16)
  refreshToken?: string;
}
