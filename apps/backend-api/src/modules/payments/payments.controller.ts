import { Body, Controller, Get, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import type { RequestWithRawBody } from '../../main';
import {
  CurrentUser,
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
  RateLimit,
  Roles,
  RolesGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { CreatePaymentIntentDto, GatewayWebhookDto, RefundPaymentDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @UseGuards(JwtAuthGuard)
  @RateLimit({ windowSeconds: 60, maxRequests: 25, keyPrefix: 'payment-intent' })
  @Post('intents')
  async createIntent(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: CreatePaymentIntentDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: RequestWithRawBody,
  ) {
    return {
      success: true,
      data: await this.paymentsService.createGatewayIntent(
        user.userId,
        dto,
        idempotencyKey,
        req,
      ),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('intents/:id/cancel')
  async cancelIntent(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: RequestWithRawBody,
  ) {
    return {
      success: true,
      data: await this.paymentsService.cancelGatewayIntent(user.userId, id, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post(':id/refund')
  async refund(
    @Param('id') id: string,
    @Body() dto: RefundPaymentDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: RequestWithRawBody,
  ) {
    return {
      success: true,
      data: await this.paymentsService.refundPayment(id, admin.userId, dto.reason, req),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Verified payment gateway callback webhook.
   * Authenticated exclusively by HMAC-SHA256 signature verification against PAYMENT_WEBHOOK_SECRET.
   */
  @Post('webhooks/gateway')
  async handleWebhook(
    @Headers('x-payment-signature') signatureHeader: string | undefined,
    @Body() dto: GatewayWebhookDto,
    @Req() req: RequestWithRawBody,
  ) {
    return {
      success: true,
      data: await this.paymentsService.handleGatewayWebhook(
        req.rawBody,
        signatureHeader,
        dto,
        req,
      ),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(UserRole.CUSTOMER, UserRole.VENDOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Get('transactions')
  async listTransactions(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.paymentsService.listTransactions(user),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('payments:inspect')
  @Get('admin/ledger')
  async inspectLedger(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.paymentsService.listTransactions(user),
      timestamp: new Date().toISOString(),
    };
  }
}
