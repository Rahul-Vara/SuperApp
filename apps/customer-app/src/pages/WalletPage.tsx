import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ReceiptText, ShieldAlert, Wallet } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input, NoticeBanner } from '@superapp/ui';
import { FinanceToolsWorkspace } from '@/components/FinanceToolsWorkspace';
import { useValidateUpiMutation, useWalletQuery } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function WalletPage() {
  const { currentUser } = useCustomerStore();
  const { data: walletResponse } = useWalletQuery(Boolean(currentUser));
  const validateUpi = useValidateUpiMutation();

  const [upiHandle, setUpiHandle] = useState(
    walletResponse?.data.account.upiHandle ?? 'aarav.sharma@okaxis',
  );
  const [upiStatus, setUpiStatus] = useState<string | null>(null);
  const [upiError, setUpiError] = useState<string | null>(null);

  const handleValidateUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpiStatus(null);
    setUpiError(null);

    const regexOk = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upiHandle.trim());
    if (!regexOk) {
      setUpiError('Enter a valid UPI handle format (example: name@okaxis).');
      return;
    }

    if (!currentUser) {
      setUpiStatus('Syntax verified locally. Sign in with backend cookies to save your UPI VPA in PostgreSQL.');
      return;
    }

    try {
      const res = await validateUpi.mutateAsync(upiHandle.trim());
      setUpiStatus(res.data.notice);
    } catch (err) {
      setUpiError(err instanceof Error ? err.message : 'Unable to save UPI handle right now.');
    }
  };

  const liveBalance = walletResponse?.data.liveBalanceInr ?? 0;
  const transactions = walletResponse?.data.recentTransactions ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            SuperApp Wallet, UPI &amp; Expense Hub
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Manage UPI handles, gateway transaction ledgers, personal expense tracking, and to-dos.
          </p>
        </div>
        {!currentUser && (
          <Link to="/login">
            <Button variant="outline" size="sm">Sign In to Sync Ledger</Button>
          </Link>
        )}
      </div>

      <NoticeBanner
        title="Payment Gateway & Wallet Compliance"
        description={
          walletResponse?.data.notice ??
          'Wallet balances show ₹0 until authorized RBI/NPCI-compliant payment gateway webhooks (e.g., Razorpay Route / Cashfree) are connected on the backend.'
        }
        tone="warning"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <Wallet className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              Wallet Balance
            </div>
            <Badge variant="warning">
              {walletResponse?.data.settlementMode ?? 'GATEWAY_ADAPTER_REQUIRED'}
            </Badge>
          </div>
          <div className="font-display text-4xl font-extrabold text-stone-900 dark:text-white">
            {formatCurrency(liveBalance)}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Account status: {walletResponse?.data.account.gatewayStatus ?? 'GATEWAY_READY_UNLINKED'}
          </p>
          <div className="flex gap-2">
            <Link to="/membership" className="flex-1">
              <Button variant="outline" className="w-full" size="sm">
                Plus Perks
              </Button>
            </Link>
            <Link to="/checkout" className="flex-1">
              <Button className="w-full" size="sm">
                Go to Checkout
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="p-6 space-y-4 lg:col-span-2">
          <div className="font-display text-base font-bold">Link &amp; Validate UPI Handle</div>
          <form onSubmit={handleValidateUpi} className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={upiHandle}
              onChange={(e) => setUpiHandle(e.target.value)}
              placeholder="yourname@okaxis"
              className="flex-1"
            />
            <Button type="submit" disabled={validateUpi.isPending}>
              {validateUpi.isPending ? 'Validating...' : 'Validate UPI ID'}
            </Button>
          </form>
          {upiStatus && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{upiStatus}</span>
            </div>
          )}
          {upiError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{upiError}</span>
            </div>
          )}

          <div className="border-t border-[#EAE2D6] pt-4 dark:border-[#2B252E]">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
              <ReceiptText className="h-3.5 w-3.5" /> Recent Gateway Intents
            </div>
            {transactions.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                No gateway transactions recorded for this session yet.
              </p>
            ) : (
              <div className="space-y-2">
                {transactions.slice(0, 4).map((raw, i) => {
                  const tx = raw as {
                    id?: string;
                    referenceCode?: string;
                    amount?: number;
                    status?: string;
                  };
                  return (
                    <div
                      key={tx.id ?? i}
                      className="flex items-center justify-between rounded-xl border border-[#EAE2D6] px-3 py-2 text-xs dark:border-[#2B252E]"
                    >
                      <span className="font-mono font-bold">{tx.referenceCode}</span>
                      <Badge variant="secondary">{tx.status}</Badge>
                      <span className="font-bold">{formatCurrency(tx.amount ?? 0)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      <FinanceToolsWorkspace />
    </div>
  );
}

