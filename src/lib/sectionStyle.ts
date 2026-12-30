import type { CmsSection } from "../types";
import type { AppRoute } from "../components/Navbar";
import React from "react";

export function getSectionStyleProps(
  sec: CmsSection | undefined,
  options?: { defaultPad?: string }
) {
  const defaultPad = options?.defaultPad ?? "py-16 px-4 sm:px-6 lg:px-8";
  if (!sec) {
    return {
      wrapperClass: defaultPad,
      sectionStyle: {} as React.CSSProperties,
      hasCustomStyle: false,
      padClass: defaultPad,
      borderClass: "border-b border-white/10",
      animClass: "",
      safeBgColor: "",
      accentTextStyle: {} as React.CSSProperties,
      accentBgStyle: {} as React.CSSProperties,
    };
  }

  let padClass = defaultPad;
  if (sec.padding === "compact") padClass = "py-8 px-4";
  else if (sec.padding === "spacious") padClass = "py-24 px-4 sm:px-8 lg:px-12";

  let borderClass = "";
  if (sec.borderStyle === "glow") {
    borderClass = "border border-[#00D4FF]/30 shadow-lg shadow-[#00D4FF]/10 rounded-2xl";
  } else if (sec.borderStyle === "none") {
    borderClass = "";
  } else {
    borderClass = "border-b border-white/10";
  }

  let animClass = "";
  if (sec.animation === "fade-up") animClass = "animate-fade-in";
  else if (sec.animation === "zoom-in") animClass = "animate-zoom-in";

  const wrapperClass = [padClass, borderClass, animClass].filter(Boolean).join(" ");

  const sectionStyle: React.CSSProperties = {};
  if (sec.bgColor) {
    sectionStyle.backgroundColor = sec.bgColor;
  }
  if (sec.bgAccent) {
    sectionStyle.backgroundImage = `radial-gradient(circle at top right, ${sec.bgAccent}15, transparent 60%)`;
  }

  const accentTextStyle: React.CSSProperties = sec.bgAccent ? { color: sec.bgAccent } : {};
  const accentBgStyle: React.CSSProperties = sec.bgAccent ? { backgroundColor: sec.bgAccent } : {};

  return {
    wrapperClass,
    sectionStyle,
    hasCustomStyle: Boolean(sec.bgColor || sec.bgAccent),
    padClass,
    borderClass,
    animClass,
    safeBgColor: sec.bgColor || "",
    accentTextStyle,
    accentBgStyle,
  };
}

export type CtaTarget =
  | { kind: "route"; route: AppRoute }
  | { kind: "custom-page"; slug: string }
  | { kind: "blog-post"; slug: string }
  | { kind: "external"; href: string }
  | { kind: "none"; href: string };

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:", "upi:"]);

export function sanitizeExternalHref(rawUrl: string): string | null {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function resolveCtaTarget(ctaUrl?: string, fallbackRoute: AppRoute = "contact"): CtaTarget {
  const raw = (ctaUrl || "").trim();
  if (!raw) {
    return { kind: "route", route: fallbackRoute };
  }
  const safeExternal = sanitizeExternalHref(raw);
  if (safeExternal) {
    return { kind: "external", href: safeExternal };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !raw.startsWith("page:") && !raw.startsWith("blog:")) {
    return { kind: "route", route: fallbackRoute };
  }
  if (raw.startsWith("page:")) {
    return { kind: "custom-page", slug: raw.replace(/^page:/, "").trim() };
  }
  if (raw.startsWith("blog:")) {
    return { kind: "blog-post", slug: raw.replace(/^blog:/, "").trim() };
  }
  const cleanRoute = raw.replace(/^\//, "").toLowerCase() as AppRoute;
  const validRoutes: AppRoute[] = ["home", "services", "portfolio", "project", "pricing", "about", "contact", "blog", "portal", "admin", "payment", "custom"];
  if ((validRoutes as string[]).includes(cleanRoute)) {
    return { kind: "route", route: cleanRoute };
  }
  return { kind: "custom-page", slug: raw.replace(/^\//, "") };
}

export function triggerCtaNavigation(
  target: CtaTarget,
  handlers: {
    onNavigate?: (route: AppRoute) => void;
    onOpenCustomPage?: (slug: string) => void;
    onOpenBlogPost?: (slug: string) => void;
  }
): void {
  if (target.kind === "route") {
    handlers.onNavigate?.(target.route);
  } else if (target.kind === "custom-page") {
    handlers.onOpenCustomPage?.(target.slug);
  } else if (target.kind === "blog-post") {
    handlers.onOpenBlogPost?.(target.slug);
  } else if (target.kind === "external" || target.kind === "none") {
    const safeUrl = sanitizeExternalHref(target.href);
    if (safeUrl && typeof window !== "undefined") {
      window.open(safeUrl, "_blank", "noopener,noreferrer");
    }
  }
}
