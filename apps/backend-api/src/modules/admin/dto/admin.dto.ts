import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { DiscountType } from '@prisma/client';
import { UserRole } from '@superapp/types';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class CreateCouponDto {
  @IsString()
  code!: string;

  @IsString()
  title!: string;

  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @IsNumber()
  @Min(1)
  discountValue!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minOrderAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscount?: number;

  @IsDateString()
  validUntil!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsesPerUser?: number;
}

export class AssignRoleDto {
  @IsString()
  userId!: string;

  @IsEnum(UserRole)
  role!: UserRole;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class VerifyProviderAccountDto {
  @IsIn(['APPROVED', 'SUSPENDED'])
  status!: 'APPROVED' | 'SUSPENDED';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class AuditLogsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsString()
  entityType?: string;
}
