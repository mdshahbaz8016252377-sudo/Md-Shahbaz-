import type { Language, SiteSetting } from "../types";
import {
  getSettingValue,
  isSettingEnabled,
  pick,
  safeWhatsAppHref,
} from "../lib/format";

interface FloatingWhatsAppButtonProps {
  settings: SiteSetting[];
  lang: Language;
}

const DEFAULT_WHATSAPP_NUMBER = "+91 8016252377";
const DEFAULT_WELCOME_MESSAGE =
  "Hello! I want to know more about your website development services.";

export function FloatingWhatsAppButton({
  settings,
  lang,
}: FloatingWhatsAppButtonProps) {
  const enabled = isSettingEnabled(settings, "whatsapp_floating_enabled", true);
  if (!enabled) return null;

  const phone = getSettingValue(
    settings,
    "whatsapp_number",
    lang,
    DEFAULT_WHATSAPP_NUMBER
  );
  const welcomeMessage = getSettingValue(
    settings,
    "whatsapp_welcome_message",
    lang,
    DEFAULT_WELCOME_MESSAGE
  );

  const href = safeWhatsAppHref(phone, welcomeMessage);
  if (!href) return null;

  const tooltipText = pick(
    lang,
    "Chat with us on WhatsApp",
    "WhatsApp पर हमसे चैट करें"
  );

  return (
    <div className="no-print fixed right-4 bottom-[4.75rem] z-40 sm:right-6 sm:bottom-[5.25rem]">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={tooltipText}
        title={tooltipText}
        className="group relative flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200/35 bg-[#25D366] text-white shadow-[0_10px_28px_rgba(37,211,102,0.38)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-105 hover:bg-[#20BD5A] hover:shadow-[0_14px_34px_rgba(37,211,102,0.5)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05050A] motion-reduce:transform-none sm:h-[52px] sm:w-[52px]"
      >
        <span
          role="tooltip"
          className="pointer-events-none absolute right-full top-1/2 mr-3 hidden max-w-[calc(100vw-6.5rem)] -translate-y-1/2 translate-x-1.5 truncate rounded-lg border border-white/15 bg-[#0C0E18]/95 px-3 py-1.5 text-xs font-medium text-[#F4F6FB] opacity-0 shadow-xl backdrop-blur-md transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 sm:block"
        >
          {tooltipText}
        </span>

        <svg
          aria-hidden="true"
          viewBox="0 0 32 32"
          className="h-6 w-6 fill-current sm:h-7 sm:w-7"
        >
          <path d="M16.01 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.73a12.76 12.76 0 0 0 6.33 1.67h.01c7.06 0 12.8-5.74 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05A12.72 12.72 0 0 0 16.01 3.2Zm7.44 18.18c-.31.88-1.82 1.68-2.53 1.79-.64.1-1.46.14-2.36-.15-.55-.18-1.26-.41-2.16-.8-3.8-1.64-6.28-5.48-6.47-5.73-.19-.25-1.54-2.05-1.54-3.92 0-1.86.97-2.78 1.32-3.16.34-.38.75-.48 1-.48h.72c.23 0 .54-.09.85.64.31.76 1.07 2.61 1.16 2.8.1.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.39.39-.17.77.22.38.98 1.61 2.1 2.61 1.44 1.29 2.66 1.69 3.04 1.88.38.19.6.16.82-.1.22-.25.95-1.1 1.2-1.48.25-.38.51-.31.85-.19.34.13 2.19 1.03 2.57 1.22.38.19.63.28.72.44.1.16.1.91-.21 1.79Z" />
        </svg>
      </a>
    </div>
  );
}
