import type { Language, PageSeoSettings, ThemeConfig, ThemePresetId } from "../types";

export const THEME_FONT_OPTIONS = [
  "Plus Jakarta Sans",
  "Manrope",
  "Inter",
  "Poppins",
  "Space Grotesk",
  "Outfit",
  "Montserrat",
  "DM Sans",
] as const;

export const THEME_PRESETS: Array<{
  id: ThemePresetId;
  name: string;
  description: string;
  values: Omit<ThemeConfig, "preset" | "updatedAt">;
}> = [
  {
    id: "obsidian-cyan",
    name: "Obsidian Cyan (Default)",
    description: "Official SHAHBAZ TECH LABS dark studio palette.",
    values: {
      primaryColor: "#00D4FF",
      secondaryColor: "#8B5CF6",
      backgroundColor: "#05050A",
      surfaceColor: "#0C0E18",
      textColor: "#F4F6FB",
      mutedColor: "#98A0B8",
      displayFont: "Plus Jakarta Sans",
      bodyFont: "Manrope",
      layoutWidth: "standard",
      borderRadius: "rounded",
      cardStyle: "bordered",
      navbarStyle: "blur",
    },
  },
  {
    id: "midnight-violet",
    name: "Midnight Violet",
    description: "Deep indigo studio canvas with violet & electric sky accents.",
    values: {
      primaryColor: "#A78BFA",
      secondaryColor: "#38BDF8",
      backgroundColor: "#070614",
      surfaceColor: "#110F26",
      textColor: "#F5F3FF",
      mutedColor: "#A5A2C8",
      displayFont: "Space Grotesk",
      bodyFont: "Inter",
      layoutWidth: "standard",
      borderRadius: "rounded",
      cardStyle: "glass",
      navbarStyle: "blur",
    },
  },
  {
    id: "emerald-studio",
    name: "Emerald Studio",
    description: "Crisp dark slate paired with fintech emerald & teal highlights.",
    values: {
      primaryColor: "#10B981",
      secondaryColor: "#06B6D4",
      backgroundColor: "#060D0B",
      surfaceColor: "#0D1A16",
      textColor: "#ECFDF5",
      mutedColor: "#8FB3A7",
      displayFont: "Outfit",
      bodyFont: "DM Sans",
      layoutWidth: "wide",
      borderRadius: "rounded",
      cardStyle: "bordered",
      navbarStyle: "solid",
    },
  },
  {
    id: "amber-noir",
    name: "Amber Noir",
    description: "Executive matte charcoal with warm gold & cyan contrast.",
    values: {
      primaryColor: "#F59E0B",
      secondaryColor: "#00D4FF",
      backgroundColor: "#0A0908",
      surfaceColor: "#161411",
      textColor: "#FAF7F2",
      mutedColor: "#B0A695",
      displayFont: "Poppins",
      bodyFont: "Manrope",
      layoutWidth: "standard",
      borderRadius: "sharp",
      cardStyle: "elevated",
      navbarStyle: "solid",
    },
  },
  {
    id: "clean-slate",
    name: "Clean Slate Blue",
    description: "Modern navy engineering theme with cobalt highlights.",
    values: {
      primaryColor: "#3B82F6",
      secondaryColor: "#14B8A6",
      backgroundColor: "#070C17",
      surfaceColor: "#101828",
      textColor: "#F8FAFC",
      mutedColor: "#94A3B8",
      displayFont: "Montserrat",
      bodyFont: "Inter",
      layoutWidth: "compact",
      borderRadius: "pill",
      cardStyle: "glass",
      navbarStyle: "blur",
    },
  },
];

const RADIUS_MAP: Record<ThemeConfig["borderRadius"], string> = {
  sharp: "4px",
  rounded: "12px",
  pill: "20px",
};

const WIDTH_MAP: Record<ThemeConfig["layoutWidth"], string> = {
  compact: "1120px",
  standard: "1280px",
  wide: "1440px",
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function applyThemeToDocument(theme?: ThemeConfig | null): void {
  if (!theme || typeof document === "undefined") return;
  const root = document.documentElement;
  if (HEX_RE.test(theme.primaryColor)) {
    root.style.setProperty("--stl-primary", theme.primaryColor);
    root.style.setProperty("--color-electric", theme.primaryColor);
  }
  if (HEX_RE.test(theme.secondaryColor)) {
    root.style.setProperty("--stl-secondary", theme.secondaryColor);
    root.style.setProperty("--color-violet", theme.secondaryColor);
  }
  if (HEX_RE.test(theme.backgroundColor)) {
    root.style.setProperty("--stl-bg", theme.backgroundColor);
    root.style.setProperty("--color-obsidian", theme.backgroundColor);
    document.body.style.backgroundColor = theme.backgroundColor;
  }
  if (HEX_RE.test(theme.surfaceColor)) {
    root.style.setProperty("--stl-surface", theme.surfaceColor);
    root.style.setProperty("--color-surface", theme.surfaceColor);
  }
  if (HEX_RE.test(theme.textColor)) {
    root.style.setProperty("--stl-text", theme.textColor);
    root.style.setProperty("--color-ink", theme.textColor);
    document.body.style.color = theme.textColor;
  }
  if (HEX_RE.test(theme.mutedColor)) {
    root.style.setProperty("--stl-muted", theme.mutedColor);
    root.style.setProperty("--color-muted", theme.mutedColor);
  }

  root.style.setProperty("--stl-radius", RADIUS_MAP[theme.borderRadius] || "12px");
  root.style.setProperty("--stl-max-width", WIDTH_MAP[theme.layoutWidth] || "1280px");
  root.style.setProperty(
    "--stl-space-unit",
    theme.spacingDensity === "compact"
      ? "0.85"
      : theme.spacingDensity === "spacious"
        ? "1.18"
        : "1"
  );
  root.dataset.stlCardStyle = theme.cardStyle;
  root.dataset.stlNavStyle = theme.navbarStyle;
  root.dataset.stlDensity = theme.spacingDensity || "comfortable";
  root.dataset.stlBorder = theme.borderStyle || "subtle";
  root.dataset.stlMotion = theme.animationStyle || "smooth";
  root.dataset.stlFooterStyle = theme.footerStyle || "standard";

  if (theme.displayFont) {
    root.style.setProperty(
      "--font-display",
      `"${theme.displayFont}", "Noto Sans Devanagari", system-ui, sans-serif`
    );
  }
  if (theme.bodyFont) {
    root.style.setProperty(
      "--font-sans",
      `"${theme.bodyFont}", "Noto Sans Devanagari", system-ui, sans-serif`
    );
  }

  // Dynamically load selected Google Fonts if not already loaded
  const fontsToLoad = Array.from(new Set([theme.displayFont, theme.bodyFont])).filter(
    (f) => f && f !== "Plus Jakarta Sans" && f !== "Manrope"
  );
  if (fontsToLoad.length > 0) {
    const query = fontsToLoad
      .map((f) => `family=${encodeURIComponent(f)}:wght@400;500;600;700;800`)
      .join("&");
    const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
    let link = document.getElementById("stl-dynamic-fonts") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = "stl-dynamic-fonts";
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    if (link.href !== href) {
      link.href = href;
    }
  }
}

export interface SeoApplyOptions {
  ogType?: "website" | "article";
  canonicalFallbackPath?: string;
  jsonLd?: Record<string, unknown> | null;
}

export function applySeoMetadata(
  seo: PageSeoSettings | undefined,
  lang: Language,
  fallbackTitle = "SHAHBAZ TECH LABS | Web Development Agency in India",
  options?: SeoApplyOptions
): void {
  if (typeof document === "undefined") return;
  const title =
    (lang === "hi" ? seo?.metaTitleHi || seo?.metaTitleEn : seo?.metaTitleEn) || fallbackTitle;
  document.title = title;

  const setMeta = (selector: string, attrName: string, attrVal: string, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector);
    if (!content) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute("content", content);
  };

  const origin = window.location.origin;
  const toAbsoluteUrl = (raw?: string): string => {
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith("/")) return `${origin}${raw}`;
    return "";
  };

  const isNoIndex = Boolean(seo?.noIndex);
  const desc = (lang === "hi" ? seo?.metaDescriptionHi || seo?.metaDescriptionEn : seo?.metaDescriptionEn) || "";
  const defaultOgImg = `${origin}/assets/aistudio/IMG_20261223_213523_c17af352.jpg`;
  const ogImage = toAbsoluteUrl(seo?.ogImageUrl) || defaultOgImg;
  const ogType = options?.ogType || "website";

  let resolvedCanonical = "";
  if (!isNoIndex) {
    if (seo?.canonicalUrl && /^https?:\/\//i.test(seo.canonicalUrl)) {
      resolvedCanonical = seo.canonicalUrl;
    } else if (options?.canonicalFallbackPath) {
      resolvedCanonical = `${origin}${options.canonicalFallbackPath}`;
    } else {
      const cleanPath = window.location.pathname.replace(/\/+$/, "") || "/";
      resolvedCanonical = `${origin}${cleanPath}`;
    }
  }

  setMeta('meta[name="description"]', "name", "description", desc);
  setMeta('meta[name="keywords"]', "name", "keywords", isNoIndex ? "" : seo?.keywords || "");
  setMeta('meta[name="robots"]', "name", "robots", isNoIndex ? "noindex, nofollow" : "index, follow");

  setMeta('meta[property="og:site_name"]', "property", "og:site_name", "SHAHBAZ TECH LABS");
  setMeta('meta[property="og:type"]', "property", "og:type", ogType);
  setMeta('meta[property="og:locale"]', "property", "og:locale", lang === "hi" ? "hi_IN" : "en_IN");
  setMeta('meta[property="og:url"]', "property", "og:url", resolvedCanonical);
  setMeta('meta[property="og:title"]', "property", "og:title", title);
  setMeta('meta[property="og:description"]', "property", "og:description", desc);
  setMeta('meta[property="og:image"]', "property", "og:image", ogImage);

  setMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
  setMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
  setMeta('meta[name="twitter:description"]', "name", "twitter:description", desc);
  setMeta('meta[name="twitter:image"]', "name", "twitter:image", ogImage);

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (resolvedCanonical) {
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = resolvedCanonical;
  } else if (canonical) {
    canonical.remove();
  }

  // Update dynamic structured data (JSON-LD) only when provided on indexable public pages
  const existingLd = document.getElementById("stl-jsonld") as HTMLScriptElement | null;
  if (options && "jsonLd" in options) {
    if (options.jsonLd && !isNoIndex) {
      const ldEl = existingLd || document.createElement("script");
      ldEl.id = "stl-jsonld";
      ldEl.type = "application/ld+json";
      ldEl.textContent = JSON.stringify(options.jsonLd);
      if (!existingLd) document.head.appendChild(ldEl);
    } else if (existingLd) {
      existingLd.remove();
    }
  }
}

export function getSafeVideoEmbed(rawUrl: string): { kind: "iframe" | "video"; src: string } | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (/^\/uploads\/[a-zA-Z0-9._-]+\.(?:mp4|webm|ogg)$/i.test(trimmed)) {
    return { kind: "video", src: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname.startsWith("/embed/")) {
        const id = parsed.pathname.split("/")[2];
        if (id && /^[a-zA-Z0-9_-]{6,15}$/.test(id)) {
          return { kind: "iframe", src: `https://www.youtube.com/embed/${id}` };
        }
      }
      const v = parsed.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{6,15}$/.test(v)) {
        return { kind: "iframe", src: `https://www.youtube.com/embed/${v}` };
      }
    }
    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      if (id && /^[a-zA-Z0-9_-]{6,15}$/.test(id)) {
        return { kind: "iframe", src: `https://www.youtube.com/embed/${id}` };
      }
    }
    if (host === "vimeo.com") {
      const id = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      if (id && /^\d+$/.test(id)) {
        return { kind: "iframe", src: `https://player.vimeo.com/video/${id}` };
      }
    }
    if (/\.(mp4|webm|ogg)$/i.test(parsed.pathname)) {
      return { kind: "video", src: parsed.toString() };
    }
  } catch {
    return null;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
