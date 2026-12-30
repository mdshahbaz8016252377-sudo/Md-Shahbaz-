import { useState, type FormEvent } from "react";
import { MessageSquare, Send, X, ArrowRight } from "lucide-react";
import type { ChatbotKbItem, Language } from "../types";
import { pick } from "../lib/format";

interface ChatMessage {
  id: string;
  sender: "user" | "bot" | "notice";
  text: string;
}

interface ChatWidgetProps {
  lang: Language;
  kb: ChatbotKbItem[];
  aiConfigured: boolean;
  onGoContact: () => void;
}

export function ChatWidget({
  lang,
  kb,
  aiConfigured,
  onGoContact,
}: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: pick(
        lang,
        "Hello. Ask about SHAHBAZ TECH LABS services, indicative INR pricing, Hindi/English support, or manual UPI billing.",
        "नमस्ते। शहबाज़ टेक लैब्स की सेवाओं, INR मूल्य, अंग्रेजी/हिंदी समर्थन या मैन्युअल UPI बिलिंग के बारे में पूछें।"
      ),
    },
  ]);

  async function askQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      sender: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, language: lang }),
      });
      const data = await res.json();

      if (res.ok && data.reply) {
        setMessages((prev) => [
          ...prev,
          { id: `b_${Date.now()}`, sender: "bot", text: data.reply },
        ]);
      } else {
        const noticeText =
          data.error ||
          pick(
            lang,
            "AI assistant is currently unavailable.",
            "AI सहायक अभी उपलब्ध नहीं है।"
          );
        setMessages((prev) => [
          ...prev,
          { id: `n_${Date.now()}`, sender: "notice", text: noticeText },
          ...(data.kbSuggestion
            ? [
                {
                  id: `kb_${Date.now()}`,
                  sender: "bot" as const,
                  text: data.kbSuggestion,
                },
              ]
            : []),
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          sender: "notice",
          text: pick(
            lang,
            "Network error reaching assistant. Please use the Contact form.",
            "नेटवर्क त्रुटि। कृपया संपर्क फ़ॉर्म का उपयोग करें।"
          ),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void askQuestion(input);
  }

  return (
    <div className="no-print fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={pick(lang, "Open assistant", "सहायक खोलें")}
          className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border border-[#00D4FF]/40 bg-[#0C0E18] px-5 text-sm font-medium text-[#F4F6FB] transition-colors hover:border-[#00D4FF] hover:text-[#00D4FF] focus-electric"
        >
          <MessageSquare className="h-4 w-4 text-[#00D4FF]" />
          <span className="whitespace-nowrap">
            {pick(lang, "Assistant", "सहायक")}
          </span>
        </button>
      ) : (
        <div className="flex h-[min(520px,80dvh)] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18]">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p className="font-display truncate text-sm font-semibold text-[#F4F6FB]">
                {pick(lang, "SHAHBAZ TECH LABS Assistant", "शहबाज़ टेक लैब्स सहायक")}
              </p>
              <p className="truncate text-[11px] text-[#98A0B8]">
                {aiConfigured
                  ? pick(lang, "Gemini AI · EN/HI", "Gemini AI · EN/HI")
                  : pick(lang, "FAQ Knowledge Base", "FAQ नॉलेज बेस")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A0B8] hover:bg-white/5 hover:text-[#F4F6FB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
            {messages.map((m) => (
              <div
                key={m.id}
                className={
                  m.sender === "user"
                    ? "ml-6 break-words rounded-xl bg-[#00D4FF]/15 px-3.5 py-2.5 text-[#F4F6FB] sm:ml-8"
                    : m.sender === "notice"
                      ? "mr-2 break-words rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 sm:mr-4"
                      : "mr-4 break-words rounded-xl bg-white/5 px-3.5 py-2.5 text-[#F4F6FB]/90 sm:mr-6"
                }
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <p className="text-xs text-[#98A0B8]">
                {pick(lang, "Thinking...", "उत्तर तैयार हो रहा है...")}
              </p>
            )}

            {messages.length <= 2 && kb.length > 0 && (
              <div className="space-y-1.5 pt-2">
                <p className="text-[11px] text-[#98A0B8]">
                  {pick(lang, "Quick questions", "त्वरित प्रश्न")}
                </p>
                <div className="flex flex-col gap-1.5">
                  {kb.slice(0, 3).map((item) => {
                    const q = pick(lang, item.questionEn, item.questionHi);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void askQuestion(q)}
                        className="cursor-pointer rounded-lg border border-white/10 bg-[#05050A]/60 px-3 py-2 text-left text-xs text-[#F4F6FB]/85 transition-colors hover:border-[#00D4FF]/50 hover:text-[#00D4FF]"
                      >
                        {q}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-white/10 px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onGoContact();
              }}
              className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#00D4FF] hover:underline"
            >
              {pick(lang, "Send a formal project enquiry", "औपचारिक प्रोजेक्ट पूछताछ भेजें")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={pick(
                  lang,
                  "Ask about services, INR pricing...",
                  "सेवाओं या INR मूल्य के बारे में पूछें..."
                )}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] placeholder:text-[#98A0B8]/70 focus:border-[#00D4FF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#00D4FF] text-[#05050A] transition-opacity disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
