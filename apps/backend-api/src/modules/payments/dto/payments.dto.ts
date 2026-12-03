import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';

export class CreatePaymentIntentDto {
  @IsOptional()
  @IsString()
  orderId?: string;

  @IsOptional()
  @IsString()
  bookingId?: string;

  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  /**
   * Optional client-supplied display amount for tamper detection only.
   * Server always computes authoritative amount from the persisted order or booking.
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}

export class GatewayWebhookDto {
  @IsString()
  @MaxLength(128)
  eventId!: string;

  @IsString()
  @MaxLength(128)
  gatewayOrderId!: string;

  @IsString()
  @MaxLength(128)
  gatewayPaymentId!: string;

  @IsIn(['AUTHORIZED', 'CAPTURED', 'FAILED'])
  status!: 'AUTHORIZED' | 'CAPTURED' | 'FAILED';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;
}

export class RefundPaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
