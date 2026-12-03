import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, PhoneCall, Send, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Input, NoticeBanner } from '@superapp/ui';
import { useAiChatMutation } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface ChatBubble {
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  suggestions?: Array<{ label: string; route: string }>;
  emergencyNotice?: string;
}

const QUICK_TOPICS = [
  'Order morning vegetables and A2 milk',
  'Book an airport cab for tomorrow morning',
  'Where can I track order SA-409218?',
  'Show coupons and SuperApp Plus savings',
  'Need medical help and emergency ambulance numbers',
];

export function ChatPage() {
  const navigate = useNavigate();
  const { selectedLocation } = useCustomerStore();
  const aiChat = useAiChatMutation();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      role: 'assistant',
      text: `Hello! I am the SuperApp Concierge for ${selectedLocation.city}. Ask about rides, groceries, food, doctors, coupons, wallet setup, or live order tracking.`,
      provider: 'ready',
      suggestions: [
        { label: 'Explore Categories', route: '/categories' },
        { label: 'Wallet & UPI', route: '/wallet' },
        { label: 'Track Order', route: '/tracking' },
      ],
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || aiChat.isPending) return;

    const history = messages.slice(-6).map((m) => ({
      role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      text: m.text,
    }));

    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setInput('');

    try {
      const res = await aiChat.mutateAsync({
        message: query,
        city: selectedLocation.city,
        history,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.data.reply,
          provider: `${res.data.provider} (${res.data.model})`,
          suggestions: res.data.suggestions,
          emergencyNotice: res.data.emergencyNotice,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Backend AI endpoint is currently unreachable. Browse categories or search "${query}" using Universal Search.`,
          provider: 'offline-fallback',
          suggestions: [{ label: 'Open Search', route: `/search?q=${encodeURIComponent(query)}` }],
        },
      ]);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
              AI &amp; Customer Care Concierge
            </h1>
            <Badge>POST /api/v1/ai/chat</Badge>
          </div>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Powered by server-side Gemini integration (when configured) with safe intent routing.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          <PhoneCall className="h-4 w-4" /> Medical Emergency: Dial 112 or 108
        </div>
      </div>

      <NoticeBanner
        title="Concierge Safety & Privacy"
        description="API keys stay strictly on apps/backend-api. For urgent medical or ambulance emergencies, always dial free official helplines 112 / 108 directly."
      />

      <Card className="flex flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE2D6] bg-gradient-to-r from-stone-900 to-[#241B29] px-5 py-3.5 text-white dark:border-[#2B252E]">
          <div className="flex items-center gap-2.5">
            <Bot className="h-5 w-5 text-orange-400" />
            <div>
              <div className="text-sm font-bold">SuperApp Support &amp; Discovery Desk</div>
              <div className="text-[11px] text-stone-300">City context: {selectedLocation.city}</div>
            </div>
          </div>
          <Sparkles className="h-4 w-4 text-amber-300" />
        </div>

        <div className="min-h-[340px] max-h-[480px] space-y-4 overflow-y-auto p-5">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white'
                    : 'border border-[#EAE2D6] bg-[#FAF7F2] text-stone-800 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-100'
                }`}
              >
                <div>{m.text}</div>
                {m.emergencyNotice && (
                  <div className="mt-2 rounded-xl border border-rose-300 bg-rose-50 p-2 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
                    {m.emergencyNotice}
                  </div>
                )}
              </div>
              {m.provider && (
                <span className="mt-1 px-1 text-[10px] text-stone-400">Engine: {m.provider}</span>
              )}
              {m.suggestions && m.suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.suggestions.map((s) => (
                    <button
                      key={s.route}
                      type="button"
                      onClick={() => navigate(s.route)}
                      className="rounded-full border border-orange-300 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 hover:bg-orange-100 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-300"
                    >
                      {s.label} →
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-[#EAE2D6] bg-[#FAF7F2] px-5 py-3 dark:border-[#2B252E] dark:bg-[#141118]">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => void sendMessage(topic)}
              className="rounded-full border border-[#EAE2D6] bg-[#FFFDF9] px-3 py-1 text-xs font-medium text-stone-700 hover:border-orange-400 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-200"
            >
              {topic}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex gap-2 border-t border-[#EAE2D6] p-4 dark:border-[#2B252E]"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about services, groceries, order tracking, wallet, or support..."
          />
          <Button type="submit" disabled={aiChat.isPending}>
            <Send className="h-4 w-4" /> Send
          </Button>
        </form>
      </Card>
    </div>
  );
}

