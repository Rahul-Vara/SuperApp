import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiChatRequestDto } from './dto/ai.dto';

export interface AiSuggestionAction {
  label: string;
  route: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private readonly configService: ConfigService) {}

  private deriveIntentSuggestions(text: string): {
    suggestions: AiSuggestionAction[];
    emergencyNotice?: string;
    fallbackReply: string;
  } {
    const q = text.toLowerCase();

    if (/ambulance|emergency|accident|chest pain|blood|hospital|108|112/.test(q)) {
      return {
        emergencyNotice:
          'For urgent medical or life-safety emergencies in India, call National Emergency 112, Ambulance 108, or Maternal/Child Care 102 immediately.',
        suggestions: [
          { label: 'Healthcare & Helplines', route: '/categories/healthcare' },
          { label: 'Emergency 112 / 108 Info', route: '/categories/ambulance' },
        ],
        fallbackReply:
          'If this is an active medical emergency, please dial 112 (National Emergency) or 108 (Ambulance) immediately rather than waiting on app dispatch. For non-emergency doctor consults, pharmacy orders, or diagnostic lab tests, open the Healthcare hub.',
      };
    }

    if (/ride|cab|taxi|auto|bike|airport|metro|flight|bus|train/.test(q)) {
      return {
        suggestions: [
          { label: 'Book Rides & Transit', route: '/categories/mobility' },
          { label: 'Travel & Holidays', route: '/categories/travel' },
        ],
        fallbackReply:
          'I can help you plan rides or intercity travel. Open Mobility for cabs, autos, bike taxis, and airport transfers, or Travel for buses, trains, flights, and hotels.',
      };
    }

    if (/grocery|milk|veg|fruit|water|zepto|blinkit|food|biryani|pizza|dinner|lunch/.test(q)) {
      return {
        suggestions: [
          { label: '15-Min Grocery', route: '/categories/grocery' },
          { label: 'Food & Dining', route: '/categories/food' },
          { label: 'View Basket', route: '/cart' },
        ],
        fallbackReply:
          'Explore fresh groceries in 15-30 minute delivery slots or top-rated restaurants nearby. You can apply coupons like WELCOME15 or FRESH50 directly in your Cart and Checkout screens.',
      };
    }

    if (/track|order|status|booking|where is/.test(q)) {
      return {
        suggestions: [
          { label: 'Live Tracking', route: '/tracking' },
          { label: 'My Orders', route: '/orders' },
          { label: 'My Bookings', route: '/bookings' },
        ],
        fallbackReply:
          'Check live delivery milestones or service bookings in Orders & Bookings, or enter a reference code (e.g., ORD-100001 or SA-409218) on the Tracking screen.',
      };
    }

    if (/wallet|upi|coupon|plus|membership|refund|pay/.test(q)) {
      return {
        suggestions: [
          { label: 'Wallet & UPI Hub', route: '/wallet' },
          { label: 'SuperApp Plus', route: '/membership' },
          { label: 'Checkout', route: '/checkout' },
        ],
        fallbackReply:
          'Manage UPI handles and gateway transaction ledgers in Wallet, compare zero-delivery-fee perks in SuperApp Plus Membership, or validate promo codes during Checkout.',
      };
    }

    return {
      suggestions: [
        { label: 'Browse All Categories', route: '/categories' },
        { label: 'Track Order', route: '/tracking' },
        { label: 'SuperApp Plus', route: '/membership' },
      ],
      fallbackReply:
        'I am your SuperApp concierge. Ask me to help find groceries, meals, rides, home repair pros, healthcare clinics, coupons, or live order tracking across all 19 ecosystem categories.',
    };
  }

  async chat(dto: AiChatRequestDto) {
    const apiKey = (this.configService.get<string>('GEMINI_API_KEY') ?? '').trim();
    const model = (this.configService.get<string>('GEMINI_MODEL') ?? 'gemini-2.5-flash').trim();
    const { suggestions, emergencyNotice, fallbackReply } = this.deriveIntentSuggestions(dto.message);

    if (!apiKey) {
      return {
        reply: fallbackReply,
        provider: 'superapp-intent-router' as const,
        model: 'intent-router-v1',
        suggestions,
        ...(emergencyNotice ? { emergencyNotice } : {}),
        notice:
          'Server GEMINI_API_KEY is not configured; using built-in SuperApp intent concierge.',
      };
    }

    try {
      const systemPrompt = [
        'You are the SuperApp Concierge inside an Indian multi-service SuperApp (mobility, grocery, food, ecommerce, home services, healthcare, education, travel, automotive, agriculture, wallet, and community feed).',
        dto.city ? `Customer city context: ${dto.city}.` : '',
        dto.categorySlug ? `Active category context: ${dto.categorySlug}.` : '',
        'Rules: Keep answers concise (2-4 sentences). Never fabricate settled bank transactions or guaranteed live ambulance dispatch. If the query mentions a medical emergency, instruct calling 112 or 108 immediately.',
      ]
        .filter(Boolean)
        .join(' ');

      const contents = [
        ...(dto.history ?? []).slice(-6).map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        { role: 'user', parts: [{ text: dto.message }] },
      ];

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 320,
              },
            }),
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error(`Gemini HTTP ${response.status}`);
        }

        const json = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (!text) {
          throw new Error('Gemini returned empty candidate');
        }

        return {
          reply: text,
          provider: 'gemini' as const,
          model,
          suggestions,
          ...(emergencyNotice ? { emergencyNotice } : {}),
        };
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      this.logger.warn(
        `Gemini call failed, falling back to intent router: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      return {
        reply: fallbackReply,
        provider: 'superapp-intent-router' as const,
        model: 'intent-router-fallback',
        suggestions,
        ...(emergencyNotice ? { emergencyNotice } : {}),
      };
    }
  }
}
