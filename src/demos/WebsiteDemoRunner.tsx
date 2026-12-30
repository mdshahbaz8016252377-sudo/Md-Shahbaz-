import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { WEBSITE_DEMOS, type DemoCatalogItem } from "./websiteDemosData";
import { DemoVisualArt } from "./DemoVisualArt";
import { DemoCredit } from "./DemoCredit";
import { formatINR } from "../lib/format";

interface WebsiteDemoRunnerProps {
  demoKey: string;
}

const DEMO_TRACKING: Record<string, { status: string; eta: string; steps: string[] }> = {
  "STL-101": {
    status: "In Transit",
    eta: "2 Days (Demo)",
    steps: ["Picked up at Origin Hub", "Departed Regional Sort Center", "En route to Destination City"],
  },
  "STL-202": {
    status: "Out for Delivery",
    eta: "Today by 6 PM (Demo)",
    steps: ["Picked up at Origin Hub", "Arrived Local Depot", "Assigned to Courier Partner"],
  },
  "STL-303": {
    status: "Delivered",
    eta: "Completed (Demo)",
    steps: ["Picked up at Origin Hub", "Cleared Transit Hub", "Signed & Delivered at Reception"],
  },
};

export function WebsiteDemoRunner({ demoKey }: WebsiteDemoRunnerProps) {
  const cfg = WEBSITE_DEMOS[demoKey] || WEBSITE_DEMOS.corporate;
  const isLight = cfg.isLight !== false;

  // High-contrast theme tokens so every single one of the 20 websites reads clearly
  const t = {
    text: isLight ? "text-slate-900" : "text-white",
    muted: isLight ? "text-slate-600" : "text-slate-300",
    border: isLight ? "border-slate-200" : "border-white/15",
    subtleBg: isLight ? "bg-slate-100" : "bg-white/10",
    panelBg: isLight ? "bg-slate-50" : "bg-white/[0.06]",
    input: isLight
      ? "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400"
      : "border-white/20 bg-white/10 text-white placeholder:text-slate-400",
    headerBg: isLight ? "rgba(255,255,255,0.92)" : `${cfg.surfaceBg}EB`,
    ctaText:
      cfg.accent === "#F59E0B" || cfg.accent === "#38BDF8" || cfg.accent === "#22D3EE" || cfg.accent === "#F472B6"
        ? "#0F172A"
        : "#FFFFFF",
    ghostBtn: isLight
      ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
      : "border-white/25 bg-white/10 text-white hover:bg-white/15",
    badgeBg: isLight ? "bg-slate-100 border-slate-200" : "bg-white/10 border-white/20",
    footerBg: isLight ? "bg-slate-100/80 border-slate-200 text-slate-600" : "bg-black/20 border-white/10 text-slate-300",
  };

  const [activeTab, setActiveTab] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedItem, setSelectedItem] = useState<DemoCatalogItem | null>(null);

  // Cart state (ecommerce, restaurant, salon, photography)
  const [cart, setCart] = useState<Record<string, number>>(() => ({
    [cfg.items[0]?.id || "x"]: 1,
  }));
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [checkoutDone, setCheckoutDone] = useState(false);

  // Booking/contact form state
  const [formValues, setFormValues] = useState<string[]>(["", "", ""]);
  const [formNote, setFormNote] = useState("");
  const [formSubmitted, setFormSubmitted] = useState(false);

  // EMI calculator state
  const [emiPrincipal, setEmiPrincipal] = useState(demoKey === "automotive" ? 1200000 : 5000000);
  const [emiRate, setEmiRate] = useState(8.5);
  const [emiYears, setEmiYears] = useState(demoKey === "automotive" ? 5 : 15);

  // BMI state
  const [heightCm, setHeightCm] = useState(172);
  const [weightKg, setWeightKg] = useState(70);

  // Trip estimator state
  const [travelers, setTravelers] = useState(2);
  const [nights, setNights] = useState(4);
  const [tripTier, setTripTier] = useState<"standard" | "comfort" | "luxury">("comfort");

  // Hotel tariff state
  const [hotelRoomIdx, setHotelRoomIdx] = useState(0);
  const [hotelNights, setHotelNights] = useState(2);
  const [hotelRooms, setHotelRooms] = useState(1);
  const [breakfastAddon, setBreakfastAddon] = useState(true);

  // SaaS pricing state
  const [annualBilling, setAnnualBilling] = useState(true);
  const [seats, setSeats] = useState(8);

  // Event budget state
  const [eventGuests, setEventGuests] = useState(120);
  const [eventToggles, setEventToggles] = useState<Record<string, boolean>>({
    ev1: true,
    ev2: true,
    ev3: false,
  });

  // Construction estimator state
  const [plotSqft, setPlotSqft] = useState(1500);
  const [finishGrade, setFinishGrade] = useState<"standard" | "premium" | "signature">("premium");

  // Shipping tracker + rate estimator
  const [trackCode, setTrackCode] = useState("STL-101");
  const [shipWeight, setShipWeight] = useState(3);
  const [shipZone, setShipZone] = useState<"local" | "regional" | "national">("regional");

  // NGO pledge state
  const [pledgeAmt, setPledgeAmt] = useState(1500);
  const [pledgeDone, setPledgeDone] = useState(false);

  // Checklist / syllabus state
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({ 0: true });

  // Reset demo-local UI cleanly when switching between demos without remount
  useEffect(() => {
    const nextCfg = WEBSITE_DEMOS[demoKey] || WEBSITE_DEMOS.corporate;
    setActiveTab(0);
    setMobileMenuOpen(false);
    setCategory("All");
    setQuery("");
    setOpenFaq(0);
    setSelectedItem(null);
    setCart({ [nextCfg.items[0]?.id || "x"]: 1 });
    setCouponInput("");
    setCouponApplied(false);
    setCheckoutDone(false);
    setFormValues(["", "", ""]);
    setFormNote("");
    setFormSubmitted(false);
    setEmiPrincipal(demoKey === "automotive" ? 1200000 : 5000000);
    setEmiYears(demoKey === "automotive" ? 5 : 15);
    setHotelRoomIdx(0);
    setPledgeDone(false);
    setCheckedMap({ 0: true });
  }, [demoKey]);

  const filteredItems = useMemo(() => {
    return cfg.items.filter((item) => {
      const catOk = category === "All" || item.tag === category;
      const q = query.trim().toLowerCase();
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [cfg.items, category, query]);

  const cartEntries = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = cfg.items.find((i) => i.id === id);
      return item ? { item, qty } : null;
    })
    .filter((x): x is { item: DemoCatalogItem; qty: number } => Boolean(x));

  const cartCount = cartEntries.reduce((sum, e) => sum + e.qty, 0);
  const cartSubtotal = cartEntries.reduce((sum, e) => sum + (e.item.priceInr || 0) * e.qty, 0);
  const cartDiscount = couponApplied ? Math.round(cartSubtotal * 0.1) : 0;
  const cartTotal = Math.max(0, cartSubtotal - cartDiscount);

  const monthlyRate = emiRate / 12 / 100;
  const emiMonths = emiYears * 12;
  const monthlyEmi =
    monthlyRate > 0 && emiMonths > 0
      ? Math.round(
          (emiPrincipal * monthlyRate * Math.pow(1 + monthlyRate, emiMonths)) /
            (Math.pow(1 + monthlyRate, emiMonths) - 1)
        )
      : Math.round(emiPrincipal / Math.max(emiMonths, 1));

  const bmiValue = useMemo(() => {
    const m = heightCm / 100;
    if (m <= 0) return 0;
    return Number((weightKg / (m * m)).toFixed(1));
  }, [heightCm, weightKg]);

  const bmiLabel =
    bmiValue < 18.5
      ? "Underweight (illustrative)"
      : bmiValue < 25
        ? "Normal range (illustrative)"
        : bmiValue < 30
          ? "Overweight (illustrative)"
          : "Elevated (illustrative)";

  const checklistItems =
    cfg.toolType === "syllabus"
      ? [
          "Module 01: Core Concepts & Orientation",
          "Module 02: Hands-on Practical Exercise",
          "Module 03: Guided Mini-Project Build",
          "Module 04: Review, Feedback & Capstone",
        ]
      : [
          "Define goals, audience, and target timeline",
          "Prepare core copy, brand marks, and sample data",
          "Confirm priority modules and INR budget range",
          "Review checklist and schedule discovery call",
        ];

  const checklistDoneCount = checklistItems.filter((_, i) => checkedMap[i]).length;

  function addToCart(id: string) {
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    setCheckoutDone(false);
  }

  function adjustCart(id: string, delta: number) {
    setCart((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + delta) }));
    setCheckoutDone(false);
  }

  const tripPerNight = tripTier === "standard" ? 2800 : tripTier === "comfort" ? 4900 : 8800;
  const tripEstimate = travelers * nights * tripPerNight;

  const selectedRoom = cfg.items[hotelRoomIdx] || cfg.items[0];
  const hotelBase = (selectedRoom?.priceInr || 3800) * hotelNights * hotelRooms;
  const hotelBreakfast = breakfastAddon ? 450 * hotelNights * hotelRooms * 2 : 0;
  const hotelGst = Math.round((hotelBase + hotelBreakfast) * 0.12);
  const hotelTotal = hotelBase + hotelBreakfast + hotelGst;

  const saasUnit = annualBilling ? 799 : 999;
  const saasMonthly = saasUnit * seats;

  const eventTotal = cfg.items.reduce((sum, item) => {
    if (!eventToggles[item.id]) return sum;
    if (item.meta.toLowerCase().includes("guest")) {
      return sum + (item.priceInr || 0) * eventGuests;
    }
    return sum + (item.priceInr || 0);
  }, 0);

  const sqFtRate = finishGrade === "standard" ? 1650 : finishGrade === "premium" ? 2250 : 3100;
  const constructionTotal = plotSqft * sqFtRate;

  const zoneRate = shipZone === "local" ? 55 : shipZone === "regional" ? 95 : 145;
  const shippingCost = Math.round(60 + shipWeight * zoneRate);
  const trackInfo = DEMO_TRACKING[trackCode.trim().toUpperCase()] || null;

  const renderCardHeader = (item: DemoCatalogItem, idx: number) => {
    const tint = isLight
      ? `${cfg.accent}${idx % 2 === 0 ? "18" : "24"}`
      : `${cfg.accent}${idx % 2 === 0 ? "30" : "42"}`;
    return (
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-3"
        style={{ backgroundColor: tint, borderColor: isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.12)" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-sm"
            style={{ backgroundColor: cfg.accent, color: t.ctaText }}
          >
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-[11px] font-bold uppercase tracking-wide" style={{ color: isLight ? "#0F172A" : "#FFFFFF" }}>
            {item.tag}
          </span>
        </div>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
            isLight ? "bg-white/90 text-slate-700" : "bg-black/30 text-white"
          }`}
        >
          {item.meta}
        </span>
      </div>
    );
  };

  return (
    <div
      className={`min-h-[580px] transition-colors ${t.text}`}
      style={{ backgroundColor: cfg.surfaceBg }}
    >
      {/* Demo Website Navbar */}
      <header
        className={`sticky top-0 z-20 border-b backdrop-blur-md ${t.border}`}
        style={{ backgroundColor: t.headerBg }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 @md:px-6">
          <button
            type="button"
            onClick={() => setActiveTab(0)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
          >
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold shadow-sm"
              style={{ backgroundColor: cfg.accent, color: t.ctaText }}
            >
              {cfg.brandName.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className={`font-display text-xs font-extrabold tracking-wider @md:text-sm truncate ${t.text}`}>
                {cfg.brandName}
              </p>
              <p className={`text-[10px] truncate ${t.muted}`}>{cfg.tagline}</p>
            </div>
          </button>

          {/* Desktop nav - visible on container >= 672px */}
          <nav className="hidden items-center gap-1 @2xl:flex">
            {cfg.navTabs.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setActiveTab(idx)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === idx
                    ? "shadow-sm"
                    : isLight
                      ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`}
                style={activeTab === idx ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
              >
                {label}
                {cfg.toolType === "cart" && idx === 2 && cartCount > 0 ? ` (${cartCount})` : ""}
              </button>
            ))}
          </nav>

          {/* Mobile menu toggle - visible on container < 672px */}
          <div className="flex shrink-0 items-center gap-2 @2xl:hidden">
            {cfg.toolType === "cart" && (
              <button
                type="button"
                onClick={() => setActiveTab(2)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${t.border}`}
                style={{ color: cfg.accent }}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                {cartCount}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`cursor-pointer rounded-lg border p-1.5 ${t.border} ${t.text}`}
              aria-label="Toggle demo navigation"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className={`border-t px-4 py-2 @2xl:hidden flex flex-col gap-1 ${t.border}`}>
            {cfg.navTabs.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setActiveTab(idx);
                  setMobileMenuOpen(false);
                }}
                className={`cursor-pointer rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                  activeTab === idx ? "" : t.text
                }`}
                style={activeTab === idx ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main content per tab */}
      <main className="mx-auto max-w-6xl px-4 py-7 @md:px-6 space-y-8">
        {/* TAB 0: HOME / OVERVIEW */}
        {activeTab === 0 && (
          <>
            <section
              className={`overflow-hidden rounded-2xl border shadow-lg ${t.border}`}
              style={{ backgroundColor: cfg.cardBg }}
            >
              <div className="grid @3xl:grid-cols-12">
                <div className="flex flex-col justify-center p-5 @md:p-8 @3xl:p-10 @3xl:col-span-6">
                  <span
                    className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${t.badgeBg}`}
                    style={{ color: cfg.accent }}
                  >
                    <Sparkles className="h-3 w-3" />
                    Concept Demo
                  </span>
                  <h1 className={`font-display mt-4 text-xl font-extrabold leading-tight @sm:text-2xl @md:text-3xl @3xl:text-4xl ${t.text}`}>
                    {cfg.heroTitle}
                  </h1>
                  <p className={`mt-3 max-w-xl text-xs leading-relaxed @md:text-sm ${t.muted}`}>
                    {cfg.heroBody}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab(1)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-bold shadow-sm transition-transform hover:scale-[1.02]"
                      style={{ backgroundColor: cfg.accent, color: t.ctaText }}
                    >
                      {cfg.primaryCta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab(2)}
                      className={`cursor-pointer rounded-lg border px-5 py-2.5 text-xs font-semibold ${t.ghostBtn}`}
                    >
                      {cfg.secondaryCta}
                    </button>
                  </div>
                </div>

                {/* Bespoke SVG + CSS Visual Art Hero Panel — ALWAYS renders visibly */}
                <div className="relative min-h-[260px] @3xl:min-h-[320px] @3xl:col-span-6 overflow-hidden">
                  <DemoVisualArt
                    demoKey={cfg.key}
                    demoType="WEBSITE"
                    accentHex={cfg.accent}
                    brandTag={cfg.brandName}
                    className="min-h-[260px]"
                  />
                  <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg border border-white/30 bg-slate-900/80 px-3 py-1.5 text-[11px] font-bold text-white shadow-md backdrop-blur-sm">
                    <span className="font-mono" style={{ color: isLight ? "#38BDF8" : cfg.accent }}>
                      {cfg.metrics[0]?.value}
                    </span>{" "}
                    <span className="font-normal text-slate-200">{cfg.metrics[0]?.label}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick metrics strip */}
            <section className="grid gap-3 @sm:grid-cols-3">
              {cfg.metrics.map((m) => (
                <div
                  key={m.label}
                  className={`rounded-xl border p-5 shadow-sm ${t.border}`}
                  style={{ backgroundColor: cfg.cardBg }}
                >
                  <div className="mb-2 h-1 w-10 rounded-full" style={{ backgroundColor: cfg.accent }} />
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>{m.label}</p>
                  <p className="font-display mt-1 text-2xl font-extrabold" style={{ color: cfg.accent }}>
                    {m.value}
                  </p>
                </div>
              ))}
            </section>

            {/* Preview cards with rich visual header strips */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className={`font-display text-lg font-extrabold ${t.text}`}>Featured Highlights</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab(1)}
                  className="cursor-pointer text-xs font-bold hover:underline"
                  style={{ color: cfg.accent }}
                >
                  Open All ({cfg.items.length}) →
                </button>
              </div>
              <div className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3">
                {cfg.items.slice(0, 3).map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-xl border shadow-sm transition-shadow hover:shadow-md ${t.border}`}
                    style={{ backgroundColor: cfg.cardBg }}
                  >
                    <div>
                      {renderCardHeader(item, idx)}
                      <div className="p-5">
                        <h3 className={`font-display text-base font-bold ${t.text}`}>{item.name}</h3>
                        <p className={`mt-1.5 text-xs leading-relaxed ${t.muted}`}>{item.desc}</p>
                      </div>
                    </div>
                    <div className={`flex items-center justify-between border-t px-5 py-3 ${t.border} ${t.panelBg}`}>
                      <span className={`font-mono text-sm font-extrabold ${t.text}`}>
                        {item.priceInr ? formatINR(item.priceInr) : "Interactive"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className="cursor-pointer text-xs font-bold hover:underline"
                        style={{ color: cfg.accent }}
                      >
                        Inspect →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* FAQ Accordion */}
            <section
              className={`rounded-xl border p-6 shadow-sm ${t.border}`}
              style={{ backgroundColor: cfg.cardBg }}
            >
              <h2 className={`font-display text-lg font-extrabold ${t.text}`}>Demo FAQ</h2>
              <div className={`mt-4 divide-y ${isLight ? "divide-slate-200" : "divide-white/10"}`}>
                {cfg.faqs.map((faq, idx) => (
                  <div key={faq.q} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-4 text-left text-xs font-bold @md:text-sm ${t.text}`}
                    >
                      <span>{faq.q}</span>
                      {openFaq === idx ? (
                        <ChevronUp className="h-4 w-4 shrink-0" style={{ color: cfg.accent }} />
                      ) : (
                        <ChevronDown className={`h-4 w-4 shrink-0 ${t.muted}`} />
                      )}
                    </button>
                    {openFaq === idx && (
                      <p className={`mt-2 text-xs leading-relaxed ${t.muted}`}>{faq.a}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB 1: FILTERABLE CATALOG */}
        {activeTab === 1 && (
          <section className="space-y-6">
            <div className="flex flex-col gap-4 @md:flex-row @md:items-center @md:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {cfg.categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      category === cat ? "shadow-sm" : `border ${t.border} ${t.muted}`
                    }`}
                    style={category === cat ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="relative w-full @md:w-64">
                <Search className={`pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 ${t.muted}`} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search items..."
                  className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs ${t.input}`}
                />
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div
                className={`rounded-xl border p-10 text-center text-xs ${t.border} ${t.muted}`}
                style={{ backgroundColor: cfg.cardBg }}
              >
                No matching items found. Try clearing your filter.
              </div>
            ) : (
              <div className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3">
                {filteredItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-xl border shadow-sm ${t.border}`}
                    style={{ backgroundColor: cfg.cardBg }}
                  >
                    <div>
                      {renderCardHeader(item, idx)}
                      <div className="p-5">
                        <h3 className={`font-display text-base font-bold ${t.text}`}>{item.name}</h3>
                        <p className={`mt-2 text-xs leading-relaxed ${t.muted}`}>{item.desc}</p>
                      </div>
                    </div>
                    <div className={`flex items-center justify-between gap-2 border-t px-5 py-3.5 ${t.border} ${t.panelBg}`}>
                      <span className={`font-mono text-sm font-extrabold ${t.text}`}>
                        {item.priceInr ? formatINR(item.priceInr) : "Sample"}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${t.ghostBtn}`}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (cfg.toolType === "cart") {
                              addToCart(item.id);
                              setActiveTab(2);
                            } else {
                              setActiveTab(3);
                            }
                          }}
                          className="cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-bold shadow-sm"
                          style={{ backgroundColor: cfg.accent, color: t.ctaText }}
                        >
                          {cfg.toolType === "cart" ? "Add" : "Select"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: INTERACTIVE TOOL */}
        {activeTab === 2 && (
          <section
            className={`rounded-2xl border p-5 @md:p-8 space-y-6 shadow-md ${t.border}`}
            style={{ backgroundColor: cfg.cardBg }}
          >
            <div>
              <h2 className={`font-display text-xl font-extrabold ${t.text}`}>{cfg.toolHeading}</h2>
              <p className={`mt-1 text-xs ${t.muted}`}>{cfg.toolSub}</p>
            </div>

            {cfg.toolType === "cart" && (
              <div className="grid gap-6 @3xl:grid-cols-12">
                <div className="@3xl:col-span-7 space-y-3">
                  {cartEntries.length === 0 ? (
                    <div className={`rounded-xl border p-8 text-center text-xs ${t.border} ${t.panelBg} ${t.muted}`}>
                      Your demo tray is empty. Go to the catalog tab to add items.
                    </div>
                  ) : (
                    cartEntries.map(({ item, qty }) => (
                      <div key={item.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${t.border} ${t.panelBg}`}>
                        <div>
                          <p className={`text-sm font-bold ${t.text}`}>{item.name}</p>
                          <p className={`font-mono text-xs ${t.muted}`}>{formatINR(item.priceInr || 0)} each</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => adjustCart(item.id, -1)} className={`cursor-pointer rounded border p-1 ${t.border} ${t.text}`}>
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className={`w-6 text-center font-mono text-xs font-bold ${t.text}`}>{qty}</span>
                          <button type="button" onClick={() => adjustCart(item.id, 1)} className={`cursor-pointer rounded border p-1 ${t.border} ${t.text}`}>
                            <Plus className="h-3 w-3" />
                          </button>
                          <button type="button" onClick={() => adjustCart(item.id, -qty)} className="ml-2 cursor-pointer text-rose-500">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className={`@3xl:col-span-5 rounded-xl border p-5 space-y-4 h-fit ${t.border} ${t.panelBg}`}>
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon (try DEMO10)"
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setCouponApplied(couponInput.trim().toUpperCase() === "DEMO10")}
                      className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold ${t.ghostBtn}`}
                    >
                      Apply
                    </button>
                  </div>
                  <div className={`space-y-1.5 border-t pt-3 text-xs ${t.border}`}>
                    <div className={`flex justify-between ${t.muted}`}>
                      <span>Subtotal</span>
                      <span className="font-mono">{formatINR(cartSubtotal)}</span>
                    </div>
                    {couponApplied && (
                      <div className={`flex justify-between font-semibold ${isLight ? "text-emerald-700" : "text-emerald-300"}`}>
                        <span>Coupon DEMO10 (10%)</span>
                        <span className="font-mono">-{formatINR(cartDiscount)}</span>
                      </div>
                    )}
                    <div className={`flex justify-between border-t pt-2 text-sm font-extrabold ${t.border} ${t.text}`}>
                      <span>Demo Total</span>
                      <span className="font-mono" style={{ color: cfg.accent }}>{formatINR(cartTotal)}</span>
                    </div>
                  </div>
                  {checkoutDone ? (
                    <div className={`rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-medium flex items-center gap-2 ${isLight ? "text-emerald-700" : "text-emerald-200"}`}>
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Simulated order confirmed! No payment was charged.
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={cartEntries.length === 0}
                      onClick={() => setCheckoutDone(true)}
                      className="w-full cursor-pointer rounded-lg py-2.5 text-xs font-bold shadow-sm disabled:opacity-40"
                      style={{ backgroundColor: cfg.accent, color: t.ctaText }}
                    >
                      Confirm Demo Order
                    </button>
                  )}
                </div>
              </div>
            )}

            {(cfg.toolType === "emi" || cfg.toolType === "compare") && (
              <div className="space-y-6">
                {cfg.toolType === "compare" && (
                  <div className={`overflow-x-auto rounded-xl border ${t.border}`}>
                    <table className="w-full text-left text-xs">
                      <thead className={`${t.subtleBg} ${t.muted}`}>
                        <tr>
                          <th className="px-4 py-3 font-bold">Model</th>
                          <th className="px-4 py-3 font-bold">Type</th>
                          <th className="px-4 py-3 font-bold">Spec</th>
                          <th className="px-4 py-3 text-right font-bold">Indicative INR</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-white/10"}`}>
                        {cfg.items.map((item) => (
                          <tr key={item.id}>
                            <td className={`px-4 py-3 font-bold ${t.text}`}>{item.name}</td>
                            <td className={`px-4 py-3 ${t.muted}`}>{item.tag}</td>
                            <td className={`px-4 py-3 ${t.muted}`}>{item.meta}</td>
                            <td className="px-4 py-3 text-right font-mono font-bold" style={{ color: cfg.accent }}>
                              {formatINR(item.priceInr || 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="grid gap-6 @2xl:grid-cols-2">
                  <div className="space-y-4">
                    <label className="block text-xs">
                      <span className={t.muted}>Loan Amount: <strong className={`font-mono ${t.text}`}>{formatINR(emiPrincipal)}</strong></span>
                      <input type="range" min={200000} max={15000000} step={100000} value={emiPrincipal} onChange={(e) => setEmiPrincipal(Number(e.target.value))} className="mt-2 w-full" />
                    </label>
                    <label className="block text-xs">
                      <span className={t.muted}>Interest Rate: <strong className={`font-mono ${t.text}`}>{emiRate}% p.a.</strong></span>
                      <input type="range" min={6} max={15} step={0.25} value={emiRate} onChange={(e) => setEmiRate(Number(e.target.value))} className="mt-2 w-full" />
                    </label>
                    <label className="block text-xs">
                      <span className={t.muted}>Tenure: <strong className={`font-mono ${t.text}`}>{emiYears} Years</strong></span>
                      <input type="range" min={1} max={30} value={emiYears} onChange={(e) => setEmiYears(Number(e.target.value))} className="mt-2 w-full" />
                    </label>
                  </div>
                  <div className={`rounded-xl border p-6 flex flex-col justify-center ${t.border} ${t.panelBg}`}>
                    <p className={`text-xs font-semibold ${t.muted}`}>Estimated Monthly EMI</p>
                    <p className="font-mono mt-1 text-3xl font-extrabold" style={{ color: cfg.accent }}>{formatINR(monthlyEmi)}</p>
                    <p className={`mt-3 text-xs ${t.muted}`}>
                      Total Payable: <span className={`font-mono font-bold ${t.text}`}>{formatINR(monthlyEmi * emiMonths)}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {cfg.toolType === "bmi" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className="space-y-4">
                  <label className="block text-xs">
                    <span className={`font-semibold ${t.muted}`}>Height (cm)</span>
                    <input type="number" min={100} max={230} value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-sm ${t.input}`} />
                  </label>
                  <label className="block text-xs">
                    <span className={`font-semibold ${t.muted}`}>Weight (kg)</span>
                    <input type="number" min={25} max={220} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value) || 0)} className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-sm ${t.input}`} />
                  </label>
                </div>
                <div className={`rounded-xl border p-6 flex flex-col justify-center ${t.border} ${t.panelBg}`}>
                  <p className={`text-xs font-semibold ${t.muted}`}>Calculated BMI</p>
                  <p className="font-mono mt-1 text-4xl font-extrabold" style={{ color: cfg.accent }}>{bmiValue}</p>
                  <p className={`mt-2 text-xs font-semibold ${t.text}`}>{bmiLabel}</p>
                </div>
              </div>
            )}

            {cfg.toolType === "trip" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className="space-y-4">
                  <label className="block text-xs">
                    <span className={t.muted}>Travelers: <strong className={`font-mono ${t.text}`}>{travelers}</strong></span>
                    <input type="range" min={1} max={10} value={travelers} onChange={(e) => setTravelers(Number(e.target.value))} className="mt-2 w-full" />
                  </label>
                  <label className="block text-xs">
                    <span className={t.muted}>Nights: <strong className={`font-mono ${t.text}`}>{nights}</strong></span>
                    <input type="range" min={2} max={12} value={nights} onChange={(e) => setNights(Number(e.target.value))} className="mt-2 w-full" />
                  </label>
                  <div className="flex gap-2">
                    {(["standard", "comfort", "luxury"] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setTripTier(tier)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${tripTier === tier ? "shadow-sm" : `border ${t.border} ${t.muted}`}`}
                        style={tripTier === tier ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={`rounded-xl border p-6 flex flex-col justify-center ${t.border} ${t.panelBg}`}>
                  <p className={`text-xs font-semibold ${t.muted}`}>Indicative Package Estimate</p>
                  <p className="font-mono mt-1 text-3xl font-extrabold" style={{ color: cfg.accent }}>{formatINR(tripEstimate)}</p>
                  <p className={`mt-2 text-xs ${t.muted}`}>{formatINR(tripPerNight)} / traveler / night (excl. flights)</p>
                </div>
              </div>
            )}

            {cfg.toolType === "hotel" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {cfg.items.map((r, i) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setHotelRoomIdx(i)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${hotelRoomIdx === i ? "shadow-sm" : `border ${t.border} ${t.muted}`}`}
                        style={hotelRoomIdx === i ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs">
                      <span className={t.muted}>Nights</span>
                      <input type="number" min={1} max={14} value={hotelNights} onChange={(e) => setHotelNights(Math.max(1, Number(e.target.value) || 1))} className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs ${t.input}`} />
                    </label>
                    <label className="block text-xs">
                      <span className={t.muted}>Rooms</span>
                      <input type="number" min={1} max={5} value={hotelRooms} onChange={(e) => setHotelRooms(Math.max(1, Number(e.target.value) || 1))} className={`mt-1 w-full rounded-lg border px-3 py-2 font-mono text-xs ${t.input}`} />
                    </label>
                  </div>
                  <label className={`inline-flex cursor-pointer items-center gap-2 text-xs ${t.text}`}>
                    <input type="checkbox" checked={breakfastAddon} onChange={(e) => setBreakfastAddon(e.target.checked)} />
                    Include daily breakfast add-on
                  </label>
                </div>
                <div className={`rounded-xl border p-6 space-y-2 text-xs ${t.border} ${t.panelBg}`}>
                  <div className={`flex justify-between ${t.muted}`}><span>Room Tariff</span><span className="font-mono">{formatINR(hotelBase)}</span></div>
                  <div className={`flex justify-between ${t.muted}`}><span>Breakfast</span><span className="font-mono">{formatINR(hotelBreakfast)}</span></div>
                  <div className={`flex justify-between ${t.muted}`}><span>Sample GST (12%)</span><span className="font-mono">{formatINR(hotelGst)}</span></div>
                  <div className={`flex justify-between border-t pt-2 text-base font-extrabold ${t.border} ${t.text}`}>
                    <span>Total Estimate</span>
                    <span className="font-mono" style={{ color: cfg.accent }}>{formatINR(hotelTotal)}</span>
                  </div>
                </div>
              </div>
            )}

            {cfg.toolType === "saas_pricing" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className="space-y-4">
                  <div className={`inline-flex rounded-lg border p-1 ${t.border} ${t.panelBg}`}>
                    <button type="button" onClick={() => setAnnualBilling(false)} className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold ${!annualBilling ? `${t.subtleBg} ${t.text}` : t.muted}`}>Monthly</button>
                    <button type="button" onClick={() => setAnnualBilling(true)} className={`cursor-pointer rounded px-3 py-1.5 text-xs font-bold ${annualBilling ? "shadow-sm" : t.muted}`} style={annualBilling ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}>Annual (-20%)</button>
                  </div>
                  <label className="block text-xs">
                    <span className={t.muted}>Active Seats: <strong className={`font-mono ${t.text}`}>{seats}</strong></span>
                    <input type="range" min={1} max={50} value={seats} onChange={(e) => setSeats(Number(e.target.value))} className="mt-2 w-full" />
                  </label>
                </div>
                <div className={`rounded-xl border p-6 ${t.border} ${t.panelBg}`}>
                  <p className={`text-xs font-semibold ${t.muted}`}>Estimated Monthly Plan</p>
                  <p className="font-mono mt-1 text-3xl font-extrabold" style={{ color: cfg.accent }}>{formatINR(saasMonthly)}<span className={`text-sm font-normal ${t.muted}`}>/mo</span></p>
                  <p className={`mt-2 text-xs ${t.muted}`}>{formatINR(saasUnit)} per seat · {annualBilling ? "billed annually" : "billed monthly"}</p>
                </div>
              </div>
            )}

            {cfg.toolType === "event_budget" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className="space-y-3">
                  <label className="block text-xs">
                    <span className={t.muted}>Guest Count: <strong className={`font-mono ${t.text}`}>{eventGuests}</strong></span>
                    <input type="range" min={30} max={500} step={10} value={eventGuests} onChange={(e) => setEventGuests(Number(e.target.value))} className="mt-2 w-full" />
                  </label>
                  {cfg.items.map((item) => (
                    <label key={item.id} className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-xs ${t.border} ${t.panelBg}`}>
                      <span className={`flex items-center gap-2 font-medium ${t.text}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(eventToggles[item.id])}
                          onChange={(e) => setEventToggles((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                        />
                        {item.name}
                      </span>
                      <span className={`font-mono ${t.muted}`}>{formatINR(item.priceInr || 0)}</span>
                    </label>
                  ))}
                </div>
                <div className={`rounded-xl border p-6 flex flex-col justify-center ${t.border} ${t.panelBg}`}>
                  <p className={`text-xs font-semibold ${t.muted}`}>Estimated Event Budget</p>
                  <p className="font-mono mt-1 text-3xl font-extrabold" style={{ color: cfg.accent }}>{formatINR(eventTotal)}</p>
                  <p className={`mt-2 text-xs ${t.muted}`}>For ~{eventGuests} guests (indicative only).</p>
                </div>
              </div>
            )}

            {cfg.toolType === "construction" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className="space-y-4">
                  <label className="block text-xs">
                    <span className={t.muted}>Built-up Area: <strong className={`font-mono ${t.text}`}>{plotSqft.toLocaleString("en-IN")} sq.ft</strong></span>
                    <input type="range" min={500} max={5000} step={100} value={plotSqft} onChange={(e) => setPlotSqft(Number(e.target.value))} className="mt-2 w-full" />
                  </label>
                  <div className="flex gap-2">
                    {(["standard", "premium", "signature"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setFinishGrade(g)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${finishGrade === g ? "shadow-sm" : `border ${t.border} ${t.muted}`}`}
                        style={finishGrade === g ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={`rounded-xl border p-6 ${t.border} ${t.panelBg}`}>
                  <p className={`text-xs font-semibold ${t.muted}`}>Indicative Build Cost</p>
                  <p className="font-mono mt-1 text-3xl font-extrabold" style={{ color: cfg.accent }}>{formatINR(constructionTotal)}</p>
                  <p className={`mt-2 text-xs ${t.muted}`}>Rate: {formatINR(sqFtRate)} / sq.ft ({finishGrade} grade)</p>
                </div>
              </div>
            )}

            {cfg.toolType === "shipping" && (
              <div className="grid gap-6 @2xl:grid-cols-2">
                <div className={`rounded-xl border p-5 space-y-4 ${t.border} ${t.panelBg}`}>
                  <h3 className={`text-sm font-bold ${t.text}`}>Track Demo Parcel</h3>
                  <input value={trackCode} onChange={(e) => setTrackCode(e.target.value)} placeholder="STL-101 / STL-202 / STL-303" className={`w-full rounded-lg border px-3 py-2 font-mono text-xs ${t.input}`} />
                  {trackInfo ? (
                    <div className="space-y-2 text-xs">
                      <p className="font-bold" style={{ color: cfg.accent }}>{trackInfo.status} · ETA: {trackInfo.eta}</p>
                      <ul className={`space-y-1.5 ${t.muted}`}>
                        {trackInfo.steps.map((s) => (
                          <li key={s} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {s}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-rose-500">Try sample IDs: STL-101, STL-202, or STL-303.</p>
                  )}
                </div>

                <div className={`rounded-xl border p-5 space-y-4 ${t.border} ${t.panelBg}`}>
                  <h3 className={`text-sm font-bold ${t.text}`}>Shipping Rate Estimator</h3>
                  <label className="block text-xs">
                    <span className={t.muted}>Weight (kg): <strong className={`font-mono ${t.text}`}>{shipWeight} kg</strong></span>
                    <input type="range" min={1} max={30} value={shipWeight} onChange={(e) => setShipWeight(Number(e.target.value))} className="mt-2 w-full" />
                  </label>
                  <div className="flex gap-2">
                    {(["local", "regional", "national"] as const).map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setShipZone(z)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${shipZone === z ? "shadow-sm" : `border ${t.border} ${t.muted}`}`}
                        style={shipZone === z ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
                      >
                        {z}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-2xl font-extrabold" style={{ color: cfg.accent }}>{formatINR(shippingCost)}</p>
                </div>
              </div>
            )}

            {cfg.toolType === "ngo_pledge" && (
              <div className="max-w-lg space-y-4">
                <div className="flex flex-wrap gap-2">
                  {[500, 1500, 2500, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => { setPledgeAmt(amt); setPledgeDone(false); }}
                      className={`cursor-pointer rounded-lg px-4 py-2 font-mono text-xs font-bold ${pledgeAmt === amt ? "shadow-sm" : `border ${t.border} ${t.text}`}`}
                      style={pledgeAmt === amt ? { backgroundColor: cfg.accent, color: t.ctaText } : undefined}
                    >
                      {formatINR(amt)}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={100}
                  value={pledgeAmt}
                  onChange={(e) => { setPledgeAmt(Math.max(0, Number(e.target.value) || 0)); setPledgeDone(false); }}
                  className={`w-full rounded-lg border px-3 py-2 font-mono text-sm ${t.input}`}
                />
                {pledgeDone ? (
                  <p className={`rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-medium ${isLight ? "text-emerald-700" : "text-emerald-200"}`}>
                    Simulated pledge of {formatINR(pledgeAmt)} recorded locally — no real money was charged.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPledgeDone(true)}
                    className="cursor-pointer rounded-lg px-5 py-2.5 text-xs font-bold shadow-sm"
                    style={{ backgroundColor: cfg.accent, color: t.ctaText }}
                  >
                    Simulate Pledge ({formatINR(pledgeAmt)})
                  </button>
                )}
              </div>
            )}

            {(cfg.toolType === "checklist" || cfg.toolType === "syllabus") && (
              <div className="space-y-4">
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${t.subtleBg}`}>
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.round((checklistDoneCount / checklistItems.length) * 100)}%`,
                      backgroundColor: cfg.accent,
                    }}
                  />
                </div>
                <p className={`font-mono text-xs font-semibold ${t.muted}`}>
                  Progress: {checklistDoneCount}/{checklistItems.length} ({Math.round((checklistDoneCount / checklistItems.length) * 100)}%)
                </p>
                <div className="space-y-2">
                  {checklistItems.map((label, idx) => (
                    <label key={label} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-xs font-medium ${t.border} ${t.panelBg} ${t.text}`}>
                      <input
                        type="checkbox"
                        checked={Boolean(checkedMap[idx])}
                        onChange={(e) => setCheckedMap((prev) => ({ ...prev, [idx]: e.target.checked }))}
                      />
                      <span className={checkedMap[idx] ? `line-through ${t.muted}` : ""}>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: BOOKING / CONTACT FORM */}
        {activeTab === 3 && (
          <section
            className={`mx-auto max-w-2xl rounded-2xl border p-5 @md:p-8 space-y-5 shadow-md ${t.border}`}
            style={{ backgroundColor: cfg.cardBg }}
          >
            <div>
              <h2 className={`font-display text-xl font-extrabold ${t.text}`}>{cfg.bookingHeading}</h2>
              <p className={`mt-1 text-xs ${t.muted}`}>{cfg.notice}</p>
            </div>
            {formSubmitted ? (
              <div className={`rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-5 text-sm space-y-2 ${isLight ? "text-emerald-700" : "text-emerald-200"}`}>
                <p className="font-bold flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Demo Submission Received</p>
                <p className="text-xs opacity-90">This form runs strictly inside the Concept Demo preview. No external message was sent.</p>
                <button
                  type="button"
                  onClick={() => { setFormSubmitted(false); setFormValues(["", "", ""]); setFormNote(""); }}
                  className="mt-2 cursor-pointer rounded-lg border border-emerald-600/40 px-3 py-1.5 text-xs font-semibold"
                >
                  Submit Another Test
                </button>
              </div>
            ) : (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFormSubmitted(true);
                }}
              >
                {cfg.bookingFields.map((label, idx) => (
                  <label key={label} className="block space-y-1 text-xs">
                    <span className={`font-semibold ${t.muted}`}>{label}</span>
                    <input
                      required
                      value={formValues[idx] || ""}
                      onChange={(e) => {
                        const next = [...formValues];
                        next[idx] = e.target.value;
                        setFormValues(next);
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </label>
                ))}
                <label className="block space-y-1 text-xs">
                  <span className={`font-semibold ${t.muted}`}>Notes (Optional)</span>
                  <textarea
                    rows={3}
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                  />
                </label>
                <button
                  type="submit"
                  className="cursor-pointer rounded-lg px-5 py-2.5 text-xs font-bold shadow-sm"
                  style={{ backgroundColor: cfg.accent, color: t.ctaText }}
                >
                  Send Demo Request
                </button>
              </form>
            )}
          </section>
        )}
      </main>

      {/* Item detail modal inside demo */}
      {selectedItem && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4" onClick={() => setSelectedItem(null)}>
          <div
            className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border p-4 space-y-4 shadow-2xl sm:p-6 ${t.border}`}
            style={{ backgroundColor: cfg.cardBg }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: cfg.accent }}>{selectedItem.tag} · {selectedItem.meta}</p>
                <h3 className={`font-display mt-1 text-lg font-extrabold ${t.text}`}>{selectedItem.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedItem(null)} className={`cursor-pointer ${t.muted}`}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`text-sm leading-relaxed ${t.muted}`}>{selectedItem.desc}</p>
            <div className={`flex items-center justify-between border-t pt-4 ${t.border}`}>
              <span className={`font-mono text-base font-extrabold ${t.text}`}>
                {selectedItem.priceInr ? formatINR(selectedItem.priceInr) : "Interactive Demo"}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (cfg.toolType === "cart") {
                    addToCart(selectedItem.id);
                    setActiveTab(2);
                  } else {
                    setActiveTab(3);
                  }
                  setSelectedItem(null);
                }}
                className="cursor-pointer rounded-lg px-4 py-2 text-xs font-bold shadow-sm"
                style={{ backgroundColor: cfg.accent, color: t.ctaText }}
              >
                {cfg.toolType === "cart" ? "Add to Tray" : "Request Info"}
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className={`mt-10 border-t px-4 py-5 text-center text-[11px] space-y-2 ${t.footerBg}`}>
        <p>{cfg.notice} · Interactive Concept Demo by SHAHBAZ TECH LABS</p>
        <DemoCredit tone={isLight ? "light" : "dark"} compact />
      </footer>
    </div>
  );
}
