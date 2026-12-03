import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, ExternalLink, Send, Sparkles, X } from 'lucide-react';
import { Button, Input } from '@superapp/ui';
import { useAiChatMutation, useCategoryCatalog } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface DrawerMessage {
  role: 'assistant' | 'user';
  text: string;
  suggestions?: Array<{ label: string; route: string }>;
}

export function AiAssistantDrawer() {
  const navigate = useNavigate();
  const { aiOpen, setAiOpen, selectedLocation } = useCustomerStore();
  const aiChat = useAiChatMutation();
  const { categories, isDemoFallback } = useCategoryCatalog();
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<DrawerMessage[]>([
    {
      role: 'assistant',
      text: 'Hi! I am your SuperApp AI Concierge. Ask for rides, groceries, meals, doctors, coupons, or live tracking.',
    },
  ]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? prompt).trim();
    if (!query || aiChat.isPending) return;

    const priorHistory = messages.slice(-6).map((m) => ({
      role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      text: m.text,
    }));

    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setPrompt('');

    try {
      const res = await aiChat.mutateAsync({
        message: query,
        city: selectedLocation.city,
        history: priorHistory,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.data.reply,
          suggestions: res.data.suggestions,
        },
      ]);
    } catch {
      const match = categories
        .flatMap((category) => [category, ...(category.children ?? [])])
        .find(
          (category) =>
            query.toLowerCase().includes(category.name.toLowerCase()) ||
            query.toLowerCase().includes(category.slug.replace('-', ' ')),
        );
      const matchPrefix = isDemoFallback ? 'Demo category match' : 'Category match';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: match
            ? `${matchPrefix} — ${match.name}: ${match.description}`
            : `Offline intent fallback: search "${query}" in Universal Search.`,
          suggestions: match
            ? [{ label: match.name, route: `/categories/${match.slug}` }]
            : [{ label: 'Open Search', route: `/search?q=${encodeURIComponent(query)}` }],
        },
      ]);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAiOpen(!aiOpen)}
        aria-label="Open SuperApp AI Assistant"
        className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-600 via-rose-600 to-fuchsia-700 px-4 py-3 text-sm font-semibold text-white shadow-elevated transition hover:scale-[1.03] active:scale-[0.98] lg:bottom-6 lg:right-6"
      >
        <Sparkles className="h-4 w-4" />
        <span className="hidden sm:inline">AI Assistant</span>
      </button>

      <AnimatePresence>
        {aiOpen && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed bottom-36 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] shadow-elevated dark:border-[#2B252E] dark:bg-[#171419] lg:bottom-20 lg:right-6"
          >
            <div className="flex items-center justify-between border-b border-stone-800 bg-gradient-to-r from-stone-900 to-[#241B29] px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-orange-400" />
                <div>
                  <div className="text-sm font-bold">SuperApp AI Concierge</div>
                  <div className="text-[10px] text-stone-300">Gemini &amp; Intent Router</div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to="/chat"
                  onClick={() => setAiOpen(false)}
                  title="Open full chat page"
                  className="rounded-lg p-1 text-stone-300 hover:bg-white/10 hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setAiOpen(false)}
                  aria-label="Close AI assistant"
                  className="rounded-lg p-1 text-stone-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="max-h-64 space-y-2.5 overflow-y-auto p-4 text-xs">
              {messages.map((m, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div
                    className={`rounded-xl p-2.5 leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-8 bg-gradient-to-r from-orange-600 to-rose-600 text-white'
                        : 'mr-6 border border-[#EAE2D6] bg-[#FAF7F2] text-stone-700 dark:border-[#2B252E] dark:bg-[#1F1B24] dark:text-stone-200'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-1">
                      {m.suggestions.map((s) => (
                        <button
                          key={s.route}
                          type="button"
                          onClick={() => {
                            setAiOpen(false);
                            navigate(s.route);
                          }}
                          className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-bold text-orange-700 hover:bg-orange-100 dark:bg-orange-500/15 dark:text-orange-300"
                        >
                          {s.label} →
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {aiChat.isPending && (
                <div className="mr-8 rounded-xl border border-[#EAE2D6] bg-[#FAF7F2] px-3 py-2 text-[11px] text-stone-500 dark:border-[#2B252E] dark:bg-[#1F1B24] dark:text-stone-400">
                  Thinking...
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-[#EAE2D6] bg-[#FAF7F2] px-4 py-2 dark:border-[#2B252E] dark:bg-[#141118]">
              {[
                { label: 'Healthcare', slug: 'healthcare' },
                { label: 'Wallet', route: '/wallet' },
                { label: 'Track Order', route: '/tracking' },
                { label: 'Plus Pass', route: '/membership' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    if (chip.route) {
                      setAiOpen(false);
                      navigate(chip.route);
                    } else if (chip.slug) {
                      void handleSend(chip.label);
                    }
                  }}
                  className="rounded-full border border-[#EAE2D6] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:border-orange-300 hover:text-orange-600 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-200 dark:hover:border-orange-500/40 dark:hover:text-orange-300"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex items-center gap-2 border-t border-[#EAE2D6] p-3 dark:border-[#2B252E]"
            >
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask anything across SuperApp..."
                className="h-9 text-xs"
              />
              <Button type="submit" size="icon" disabled={aiChat.isPending} className="h-9 w-9 shrink-0">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
