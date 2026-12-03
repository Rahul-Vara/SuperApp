export interface MembershipPlanSeedDef {
  id: string;
  code: 'FREE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'BUSINESS';
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  benefits: string[];
  isActive: boolean;
}

export const MEMBERSHIP_TIER_DEFINITIONS: MembershipPlanSeedDef[] = [
  {
    id: 'plan-free',
    code: 'FREE',
    name: 'Free',
    tagline: 'Standard pay-as-you-go access across all 28 service categories',
    monthlyPrice: 0,
    annualPrice: 0,
    benefits: [
      'Full access to One Super Search and local discovery across cities',
      'Standard checkout, order tracking, and preview appointment booking',
      'Access to public platform promo codes and seasonal festival deals',
    ],
    isActive: true,
  },
  {
    id: 'plan-silver',
    code: 'SILVER',
    name: 'Silver',
    tagline: 'Everyday savings on grocery baskets, dining, and express bookings',
    monthlyPrice: 149,
    annualPrice: 1499,
    benefits: [
      'Free express delivery on grocery & essentials orders ₹199+',
      '5% member savings on home services and appliance maintenance',
      'Zero convenience fee on movie and event ticket previews',
    ],
    isActive: true,
  },
  {
    id: 'plan-gold',
    code: 'GOLD',
    name: 'Gold',
    tagline: 'Zero delivery fees plus priority ride & healthcare slot access',
    monthlyPrice: 299,
    annualPrice: 2999,
    benefits: [
      'Everything in Silver plus zero delivery fee above ₹99 across food & grocery',
      '10% member discount on diagnostics, salon, and home deep cleaning',
      'Priority rush-hour mobility dispatch and doctor queue priority',
    ],
    isActive: true,
  },
  {
    id: 'plan-platinum',
    code: 'PLATINUM',
    name: 'Platinum',
    tagline: 'Unlimited lifestyle & wellness concierge with household sharing',
    monthlyPrice: 599,
    annualPrice: 5999,
    benefits: [
      'Everything in Gold for up to 4 linked household member profiles',
      'Annual preventive health checkup voucher at partner labs',
      'Zero cancellation fees, dedicated concierge, and 2x cashback rewards',
    ],
    isActive: true,
  },
  {
    id: 'plan-business',
    code: 'BUSINESS',
    name: 'Business',
    tagline: 'Multi-seat GST-invoiced workspace perks for teams and enterprises',
    monthlyPrice: 1499,
    annualPrice: 14999,
    benefits: [
      'Centralized corporate employee allowances and GST invoice exports',
      'Discounted rates on courier/logistics dispatches and business travel',
      'Dedicated enterprise account support with SLA-backed fulfillment',
    ],
    isActive: true,
  },
];

