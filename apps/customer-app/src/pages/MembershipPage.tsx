import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Crown, Sparkles } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, NoticeBanner, Skeleton } from '@superapp/ui';
import {
  useMembershipPlansQuery,
  useMyMembershipQuery,
  useSubscribeMembershipMutation,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function MembershipPage() {
  const { currentUser } = useCustomerStore();
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [enrollMessage, setEnrollMessage] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const { data: plansResponse, isLoading } = useMembershipPlansQuery();
  const { data: myMembership } = useMyMembershipQuery(Boolean(currentUser));
  const subscribe = useSubscribeMembershipMutation();

  const plans = plansResponse?.data ?? [];

  const handleEnroll = async (planCode: string) => {
    setEnrollMessage(null);
    setEnrollError(null);

    if (!currentUser) {
      setEnrollMessage(
        `Preview selected for ${planCode} (${billingCycle}). Sign in on /login to persist membership preview in PostgreSQL.`,
      );
      return;
    }

    try {
      const res = await subscribe.mutateAsync({ planCode, billingCycle });
      setEnrollMessage(res.data.notice);
    } catch (err) {
      setEnrollError(err instanceof Error ? err.message : 'Unable to save membership preview.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-gradient-to-br from-[#1B141A] via-[#2B1816] to-[#4A1C11] p-7 text-white shadow-elevated sm:p-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Crown className="h-3.5 w-3.5" /> SuperApp Plus Membership
            </div>
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
              Zero delivery fees &amp; priority slots across all 19 ecosystems
            </h1>
            <p className="text-sm text-white/80">
              One unified pass spanning quick commerce, restaurant dining, home technicians, and weekend shows.
            </p>
          </div>

          <div className="inline-flex rounded-2xl border border-white/20 bg-black/25 p-1">
            {(['MONTHLY', 'ANNUAL'] as const).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setBillingCycle(cycle)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  billingCycle === cycle
                    ? 'bg-white text-stone-950'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                {cycle === 'MONTHLY' ? 'Monthly' : 'Annual (Best Value)'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {Boolean(myMembership?.data.subscription) && (
        <NoticeBanner
          title="Active Membership Preview Record"
          description="Your account has a saved membership subscription record in PREVIEW mode."
          tone="success"
        />
      )}
      {enrollMessage && <NoticeBanner title="Membership Enrollment" description={enrollMessage} tone="success" />}
      {enrollError && <NoticeBanner title="Enrollment Notice" description={enrollError} tone="warning" />}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const price = billingCycle === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice;
            const isPopular = plan.code === 'GOLD';
            const tierLabel =
              plan.code === 'FREE'
                ? 'Starter Free'
                : plan.code === 'SILVER'
                  ? 'Everyday Value'
                  : plan.code === 'GOLD'
                    ? 'Most Popular'
                    : plan.code === 'PLATINUM'
                      ? 'Household VIP'
                      : plan.code === 'BUSINESS'
                        ? 'Teams & GST'
                        : 'SuperApp Pass';
            return (
              <Card
                key={plan.id}
                className={`flex flex-col justify-between p-6 ${
                  isPopular ? 'border-orange-400/70 dark:border-orange-500/40' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge variant={isPopular ? 'default' : 'secondary'}>
                      {tierLabel}
                    </Badge>
                    <Sparkles className="h-4 w-4 text-orange-500" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-extrabold">{plan.name}</h2>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {plan.tagline}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-extrabold">
                      {formatCurrency(price)}
                    </span>
                    <span className="text-xs text-stone-500">
                      /{billingCycle === 'ANNUAL' ? 'year' : 'month'}
                    </span>
                  </div>
                  <ul className="space-y-2.5 text-sm">
                    {plan.benefits.map((benefit) => (
                      <li key={benefit} className="flex items-start gap-2.5 text-stone-700 dark:text-stone-200">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 space-y-2 pt-4 border-t border-[#EAE2D6] dark:border-[#2B252E]">
                  <Button
                    className="w-full"
                    disabled={subscribe.isPending}
                    onClick={() => void handleEnroll(plan.code)}
                  >
                    {subscribe.isPending ? 'Recording...' : `Activate ${plan.name} (Preview)`}
                  </Button>
                  {!currentUser && (
                    <Link
                      to="/login"
                      className="block text-center text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
                    >
                      Sign in with cookie auth to save to your profile →
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

