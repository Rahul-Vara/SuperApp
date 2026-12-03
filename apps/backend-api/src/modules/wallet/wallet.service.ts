import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { decimalToNumber } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { ValidateUpiDto } from './dto/wallet.dto';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  private ensureDb() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'Database connection required for wallet ledger operations',
      );
    }
  }

  async getMyWallet(userId: string) {
    this.ensureDb();
    const account = await this.prisma.walletAccount.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        gatewayStatus: 'GATEWAY_READY_UNLINKED',
      },
    });

    const recentTransactions = await this.prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    const serializedAccount = {
      ...account,
      balance: decimalToNumber(account.balance),
      reservedBalance: decimalToNumber(account.reservedBalance),
    };

    return {
      account: serializedAccount,
      liveBalanceInr: serializedAccount.balance,
      settlementMode: 'GATEWAY_ADAPTER_REQUIRED',
      notice:
        'Wallet top-ups and payouts require a live RBI/NPCI-compliant payment gateway webhook. Balances remain ₹0 until real gateway capture is enabled.',
      recentTransactions: recentTransactions.map((t) => ({
        ...t,
        amount: decimalToNumber(t.amount),
        commissionAmount: decimalToNumber(t.commissionAmount),
        netAmount: decimalToNumber(t.netAmount),
      })),
    };
  }

  async validateUpiHandle(userId: string, dto: ValidateUpiDto) {
    this.ensureDb();
    const normalizedHandle = dto.upiHandle.trim().toLowerCase();
    const updated = await this.prisma.walletAccount.upsert({
      where: { userId },
      update: {
        upiHandle: normalizedHandle,
        gatewayStatus: 'UPI_FORMAT_VALID_PSP_PENDING',
      },
      create: {
        userId,
        upiHandle: normalizedHandle,
        gatewayStatus: 'UPI_FORMAT_VALID_PSP_PENDING',
      },
    });

    return {
      account: {
        ...updated,
        balance: decimalToNumber(updated.balance),
        reservedBalance: decimalToNumber(updated.reservedBalance),
      },
      syntaxValid: true,
      pspVerified: false,
      notice:
        'UPI VPA syntax validated and saved. Live bank account verification requires PSP VPA lookup credentials on server.',
    };
  }

  async getLedger(userId: string) {
    this.ensureDb();
    const rows = await this.prisma.transaction.findMany({
      where: { userId },
      include: { payment: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return rows.map((t) => ({
      ...t,
      amount: decimalToNumber(t.amount),
      commissionAmount: decimalToNumber(t.commissionAmount),
      netAmount: decimalToNumber(t.netAmount),
      payment: t.payment
        ? {
            ...t.payment,
            amount: decimalToNumber(t.payment.amount),
          }
        : null,
    }));
  }
}
