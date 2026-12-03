import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  JwtAuthGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { ValidateUpiDto } from './dto/wallet.dto';
import { WalletService } from './wallet.service';

@Controller('wallet')
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  async getMyWallet(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.walletService.getMyWallet(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @Post('upi/validate')
  async validateUpi(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: ValidateUpiDto,
  ) {
    return {
      success: true,
      data: await this.walletService.validateUpiHandle(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ledger')
  async getLedger(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.walletService.getLedger(user.userId),
      timestamp: new Date().toISOString(),
    };
  }
}

