import { useEffect, useState } from "react";
import { Palette, RotateCcw, Save, Sparkles } from "lucide-react";
import type { Language, ThemeConfig, ThemePresetId } from "../types";
import { pick } from "../lib/format";
import { THEME_FONT_OPTIONS, THEME_PRESETS, applyThemeToDocument } from "../lib/theme";

interface AdminThemePanelProps {
  lang: Language;
  token: string;
  theme: ThemeConfig;
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

export function AdminThemePanel({
  lang,
  token,
  theme,
  onRefresh,
  onMessage,
}: AdminThemePanelProps) {
  const [draft, setDraft] = useState<ThemeConfig>(theme);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(theme);
  }, [theme]);

  function applyPreset(presetId: ThemePresetId) {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft({
      ...draft,
      ...preset.values,
      preset: preset.id,
    });
  }

  function updateColor(
    field:
      | "primaryColor"
      | "secondaryColor"
      | "backgroundColor"
      | "surfaceColor"
      | "textColor"
      | "mutedColor",
    value: string
  ) {
    setDraft({
      ...draft,
      [field]: value,
      preset: "custom",
    });
  }

  async function saveTheme(mode: "live" | "draft") {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...draft, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save theme.", true);
        return;
      }
      if (mode === "live") {
        applyThemeToDocument(data.theme);
        onMessage("Theme & layout applied live across the website.");
      } else {
        onMessage("Theme saved to working draft (not yet live).");
      }
      onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function resetTheme() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/theme/reset", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.theme) {
        setDraft(data.theme);
        applyThemeToDocument(data.theme);
        onMessage("Theme reset to default Obsidian Cyan.");
        onRefresh();
      } else {
        onMessage(data.error || "Failed to reset theme.", true);
      }
    } finally {
      setSaving(false);
    }
  }

  const colorFields: Array<{
    key:
      | "primaryColor"
      | "secondaryColor"
      | "backgroundColor"
      | "surfaceColor"
      | "textColor"
      | "mutedColor";
    label: string;
  }> = [
    { key: "primaryColor", label: "Primary Accent" },
    { key: "secondaryColor", label: "Secondary Accent" },
    { key: "backgroundColor", label: "Page Background" },
    { key: "surfaceColor", label: "Card Surface" },
    { key: "textColor", label: "Primary Text" },
    { key: "mutedColor", label: "Muted Text" },
  ];

  const previewRadius =
    draft.borderRadius === "sharp" ? "4px" : draft.borderRadius === "pill" ? "20px" : "12px";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-white/10 bg-[#0C0E18] p-6">
        <div>
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F4F6FB]">
            <Palette className="h-5 w-5 text-[#00D4FF]" />
            {pick(lang, "Theme, Colors, Fonts & Layout", "थीम, रंग, फ़ॉन्ट और लेआउट")}
          </h2>
          <p className="mt-1 text-xs text-[#98A0B8]">
            Customize brand palette, typography, container width, card style, and navbar finish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void resetTheme()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveTheme("draft")}
            className="cursor-pointer rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3.5 py-2 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveTheme("live")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
          >
            <Save className="h-3.5 w-3.5" />
            Apply Live
          </button>
        </div>
      </div>

      {/* Curated Presets */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F6FB]">
          <Sparkles className="h-3.5 w-3.5 text-[#00D4FF]" />
          One-Click Theme Presets
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_PRESETS.map((preset) => {
            const active = draft.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                  active
                    ? "border-[#00D4FF] bg-[#00D4FF]/10"
                    : "border-white/10 bg-[#05050A] hover:border-white/30"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {[
                    preset.values.backgroundColor,
                    preset.values.surfaceColor,
                    preset.values.primaryColor,
                    preset.values.secondaryColor,
                  ].map((c, idx) => (
                    <span
                      key={idx}
                      className="h-4 w-4 rounded-full border border-white/20"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <p className="mt-2.5 text-xs font-semibold text-[#F4F6FB]">{preset.name}</p>
                <p className="mt-0.5 text-[11px] text-[#98A0B8]">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Colors & Typography */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#F4F6FB]">Color Palette</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {colorFields.map((f) => (
                <label
                  key={f.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#05050A] px-3 py-2 text-xs"
                >
                  <span className="text-[#98A0B8]">{f.label}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft[f.key]}
                      onChange={(e) => updateColor(f.key, e.target.value)}
                      className="h-7 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    <input
                      value={draft[f.key]}
                      onChange={(e) => updateColor(f.key, e.target.value)}
                      className="w-20 rounded border border-white/15 bg-[#0C0E18] px-2 py-1 font-mono text-[11px] text-[#F4F6FB]"
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#F4F6FB]">Typography &amp; Layout</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Display / Heading Font</span>
                <select
                  value={draft.displayFont}
                  onChange={(e) => setDraft({ ...draft, displayFont: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  {THEME_FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Body Font</span>
                <select
                  value={draft.bodyFont}
                  onChange={(e) => setDraft({ ...draft, bodyFont: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  {THEME_FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Container Layout Width</span>
                <select
                  value={draft.layoutWidth}
                  onChange={(e) =>
                    setDraft({ ...draft, layoutWidth: e.target.value as ThemeConfig["layoutWidth"] })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="compact">Compact (1120px)</option>
                  <option value="standard">Standard (1280px)</option>
                  <option value="wide">Wide (1440px)</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Corner Radius</span>
                <select
                  value={draft.borderRadius}
                  onChange={(e) =>
                    setDraft({ ...draft, borderRadius: e.target.value as ThemeConfig["borderRadius"] })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="sharp">Sharp (4px)</option>
                  <option value="rounded">Rounded (12px)</option>
                  <option value="pill">Soft (20px)</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Card Style</span>
                <select
                  value={draft.cardStyle}
                  onChange={(e) =>
                    setDraft({ ...draft, cardStyle: e.target.value as ThemeConfig["cardStyle"] })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="bordered">Bordered Studio</option>
                  <option value="elevated">Elevated Shadow</option>
                  <option value="glass">Glass Translucent</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Navbar Style</span>
                <select
                  value={draft.navbarStyle}
                  onChange={(e) =>
                    setDraft({ ...draft, navbarStyle: e.target.value as ThemeConfig["navbarStyle"] })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="blur">Backdrop Blur</option>
                  <option value="solid">Solid Matte</option>
                  <option value="transparent">Translucent</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Spacing Density</span>
                <select
                  value={draft.spacingDensity || "comfortable"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      spacingDensity: e.target.value as ThemeConfig["spacingDensity"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="compact">Compact</option>
                  <option value="comfortable">Comfortable</option>
                  <option value="spacious">Spacious</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Border Style</span>
                <select
                  value={draft.borderStyle || "subtle"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      borderStyle: e.target.value as ThemeConfig["borderStyle"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="subtle">Subtle</option>
                  <option value="crisp">Crisp Outline</option>
                  <option value="glow">Accent Glow</option>
                  <option value="none">Borderless</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Animations</span>
                <select
                  value={draft.animationStyle || "smooth"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      animationStyle: e.target.value as ThemeConfig["animationStyle"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="smooth">Smooth</option>
                  <option value="snappy">Snappy</option>
                  <option value="minimal">Minimal</option>
                  <option value="none">Disabled</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Footer Layout</span>
                <select
                  value={draft.footerStyle || "standard"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      footerStyle: e.target.value as ThemeConfig["footerStyle"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="standard">Standard 3-Column</option>
                  <option value="minimal">Minimal Compact</option>
                  <option value="centered">Centered Editorial</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Live Preview Card */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-xl border border-white/10 bg-[#0C0E18] p-5 space-y-3">
            <p className="text-xs font-semibold text-[#F4F6FB]">Live Theme Preview</p>
            <div
              className="overflow-hidden border border-white/10 p-5 space-y-4"
              style={{
                backgroundColor: draft.backgroundColor,
                color: draft.textColor,
                borderRadius: previewRadius,
                fontFamily: `"${draft.bodyFont}", system-ui, sans-serif`,
              }}
            >
              <div
                className="flex items-center justify-between border-b border-white/10 pb-3"
                style={{ fontFamily: `"${draft.displayFont}", system-ui, sans-serif` }}
              >
                <span className="text-sm font-bold" style={{ color: draft.primaryColor }}>
                  SHAHBAZ TECH LABS
                </span>
                <span className="text-[11px]" style={{ color: draft.mutedColor }}>
                  Preview
                </span>
              </div>

              <div
                className="space-y-2 border border-white/10 p-4"
                style={{
                  backgroundColor: draft.surfaceColor,
                  borderRadius: previewRadius,
                }}
              >
                <p
                  className="text-base font-bold"
                  style={{ fontFamily: `"${draft.displayFont}", system-ui, sans-serif` }}
                >
                  Innovating Ideas. Building the Future.
                </p>
                <p className="text-xs leading-relaxed" style={{ color: draft.mutedColor }}>
                  This preview demonstrates your live accent colors, typography, and corner radius.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <span
                    className="px-3 py-1.5 text-[11px] font-semibold text-[#05050A]"
                    style={{ backgroundColor: draft.primaryColor, borderRadius: previewRadius }}
                  >
                    Primary CTA
                  </span>
                  <span
                    className="px-3 py-1.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: draft.secondaryColor, borderRadius: previewRadius }}
                  >
                    Secondary Tag
                  </span>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#98A0B8]">
              Active preset: <span className="font-mono text-[#00D4FF]">{draft.preset}</span> ·{" "}
              {draft.displayFont} / {draft.bodyFont}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
