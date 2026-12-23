import { DEMO_COVER_IMAGES } from "./demoRegistry";

export type WebsiteDemoToolType =
  | "cart"
  | "emi"
  | "bmi"
  | "trip"
  | "hotel"
  | "saas_pricing"
  | "event_budget"
  | "construction"
  | "shipping"
  | "ngo_pledge"
  | "checklist"
  | "syllabus"
  | "compare";

export interface DemoCatalogItem {
  id: string;
  name: string;
  tag: string;
  priceInr?: number;
  meta: string;
  desc: string;
}

export interface DemoFaqItem {
  q: string;
  a: string;
}

export interface WebsiteDemoConfig {
  key: string;
  brandName: string;
  tagline: string;
  accent: string;
  surfaceBg: string;
  cardBg: string;
  heroImage: string;
  heroTitle: string;
  heroBody: string;
  primaryCta: string;
  secondaryCta: string;
  navTabs: [string, string, string, string]; // Home, Catalog/Offerings, Interactive Tool, Contact/Book
  metrics: { label: string; value: string }[];
  categories: string[];
  items: DemoCatalogItem[];
  toolType: WebsiteDemoToolType;
  toolHeading: string;
  toolSub: string;
  bookingHeading: string;
  bookingFields: string[];
  faqs: DemoFaqItem[];
  notice: string;
}

export const WEBSITE_DEMOS: Record<string, WebsiteDemoConfig> = {
  corporate: {
    key: "corporate",
    brandName: "NORTHSTAR ADVISORY",
    tagline: "Concept Demo · Strategy & Operations",
    accent: "#00D4FF",
    surfaceBg: "#070B14",
    cardBg: "#0F1626",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Clarity for Complex Business Decisions",
    heroBody: "Sample corporate consulting layout featuring practice area tabs, leadership directory, interactive readiness checklist, and consultation scheduling.",
    primaryCta: "Book Strategy Call",
    secondaryCta: "Explore Practices",
    navTabs: ["Home", "Practices", "Readiness Tool", "Consult"],
    metrics: [
      { label: "Demo Divisions", value: "4" },
      { label: "Engagement Type", value: "B2B" },
      { label: "Sample Turnaround", value: "2–6 Wks" },
    ],
    categories: ["All", "Strategy", "Finance", "Digital"],
    items: [
      { id: "c1", name: "Market Entry Blueprint", tag: "Strategy", priceInr: 45000, meta: "4 Weeks", desc: "Structured competitor mapping, ICP sizing, and go-to-market sequencing." },
      { id: "c2", name: "Working Capital Audit", tag: "Finance", priceInr: 38000, meta: "3 Weeks", desc: "Cash cycle diagnostics, margin waterfall, and budgeting playbooks." },
      { id: "c3", name: "ERP & CRM Readiness", tag: "Digital", priceInr: 52000, meta: "5 Weeks", desc: "Workflow mapping, vendor matrix, and phased adoption roadmap." },
      { id: "c4", name: "Board Reporting Pack", tag: "Finance", priceInr: 29000, meta: "2 Weeks", desc: "Automated KPI template covering revenue, retention, and variance." },
    ],
    toolType: "checklist",
    toolHeading: "Operational Readiness Checklist",
    toolSub: "Toggle completed items below to calculate your sample readiness score.",
    bookingHeading: "Schedule a Discovery Consultation",
    bookingFields: ["Full Name", "Work Email", "Company Size"],
    faqs: [
      { q: "Is this a real consulting firm?", a: "No. This is an interactive Concept Demo created by SHAHBAZ TECH LABS to demonstrate a working corporate website." },
      { q: "Can the admin edit services and FAQs?", a: "Yes. Production builds connect all headings, divisions, and pricing to the Admin CMS." },
    ],
    notice: "Fictional Concept Demo — no real advisory bookings are submitted.",
  },

  ecommerce: {
    key: "ecommerce",
    brandName: "KALA & CO.",
    tagline: "Concept Demo · Modern Retail Store",
    accent: "#10B981",
    surfaceBg: "#07100D",
    cardBg: "#0E1C17",
    heroImage: DEMO_COVER_IMAGES.ecommerceRetail,
    heroTitle: "Everyday Essentials, Curated Cleanly",
    heroBody: "Interactive storefront demo with live category filtering, search, working INR cart drawer, coupon code DEMO10, and order confirmation.",
    primaryCta: "Shop Collection",
    secondaryCta: "Open Cart",
    navTabs: ["Store", "Catalog", "Cart & Checkout", "Support"],
    metrics: [
      { label: "Sample SKUs", value: "6" },
      { label: "Demo Coupon", value: "DEMO10" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Workspace", "Apparel", "Lifestyle"],
    items: [
      { id: "e1", name: "Minimal Desk Lamp", tag: "Workspace", priceInr: 2499, meta: "LED Warm", desc: "Matte anodized body with 3-step dimmer and USB-C power." },
      { id: "e2", name: "Heavyweight Cotton Tee", tag: "Apparel", priceInr: 899, meta: "240 GSM", desc: "Pre-shrunk combed cotton relaxed fit in slate charcoal." },
      { id: "e3", name: "Ceramic Pour-Over Set", tag: "Lifestyle", priceInr: 1799, meta: "600 ml", desc: "Hand-glazed dripper and server crafted for daily brewing." },
      { id: "e4", name: "Leather Cable Organizer", tag: "Workspace", priceInr: 1199, meta: "4 Slots", desc: "Compact travel pouch for chargers, adapters, and earbuds." },
      { id: "e5", name: "Insulated Steel Flask", tag: "Lifestyle", priceInr: 1299, meta: "750 ml", desc: "Double-wall vacuum bottle keeps drinks cold or warm." },
      { id: "e6", name: "Structured Canvas Tote", tag: "Apparel", priceInr: 1499, meta: "15\" Laptop", desc: "Water-resistant cotton canvas with reinforced base." },
    ],
    toolType: "cart",
    toolHeading: "Live Shopping Cart & Coupon Demo",
    toolSub: "Add products from the Catalog, adjust quantities, or apply DEMO10 for 10% off.",
    bookingHeading: "Order Support Enquiry",
    bookingFields: ["Your Name", "Email Address", "Order Reference"],
    faqs: [
      { q: "Will my card be charged?", a: "No. Checkout is completely simulated in your browser for demo purposes." },
      { q: "How does coupon DEMO10 work?", a: "Enter DEMO10 inside the Cart tab to see instant 10% subtotal discount math in INR." },
    ],
    notice: "Fictional Concept Demo — no real payments or shipments occur.",
  },

  restaurant: {
    key: "restaurant",
    brandName: "SPICE LOOM KITCHEN",
    tagline: "Concept Demo · Dining & Reservations",
    accent: "#F59E0B",
    surfaceBg: "#120D06",
    cardBg: "#1D150A",
    heroImage: DEMO_COVER_IMAGES.hospitalityFood,
    heroTitle: "Seasonal Plates, Served Warm",
    heroBody: "Interactive hospitality demo with Veg/Non-Veg menu filters, pre-order tray with INR subtotal, chef notes, and instant table reservation preview.",
    primaryCta: "View Menu",
    secondaryCta: "Reserve Table",
    navTabs: ["Home", "Menu", "Order Tray", "Reserve"],
    metrics: [
      { label: "Sample Dishes", value: "6" },
      { label: "Seating Demo", value: "Indoor / Roof" },
      { label: "Hours", value: "12 PM – 11 PM" },
    ],
    categories: ["All", "Veg", "Non-Veg", "Beverage"],
    items: [
      { id: "r1", name: "Smoked Paneer Tikka", tag: "Veg", priceInr: 340, meta: "Starter", desc: "Char-grilled cottage cheese with mint chutney and pickled onion." },
      { id: "r2", name: "Malabar Chicken Curry", tag: "Non-Veg", priceInr: 460, meta: "Main", desc: "Slow-simmered coconut spice gravy served with flaky parotta." },
      { id: "r3", name: "Truffle Mushroom Kulcha", tag: "Veg", priceInr: 390, meta: "Wood-Fired", desc: "Crisp stuffed flatbread brushed with garlic herb butter." },
      { id: "r4", name: "Coastal Prawn Fry", tag: "Non-Veg", priceInr: 520, meta: "Starter", desc: "Pepper-roasted prawns tossed with curry leaves and lime." },
      { id: "r5", name: "Saffron Mango Lassi", tag: "Beverage", priceInr: 180, meta: "Chilled", desc: "House-churned yogurt blended with ripe pulp and cardamom." },
      { id: "r6", name: "Cold Brew Ginger Tonic", tag: "Beverage", priceInr: 220, meta: "Signature", desc: "Single-origin cold brew layered over citrus ginger tonic." },
    ],
    toolType: "cart",
    toolHeading: "Pre-Order Tray (Demo)",
    toolSub: "Build a sample meal order in INR and test coupon DEMO10.",
    bookingHeading: "Reserve a Table",
    bookingFields: ["Guest Name", "Phone / Email", "Party Size & Time"],
    faqs: [
      { q: "Are live kitchen orders sent anywhere?", a: "No. This Concept Demo runs locally inside your preview window." },
      { q: "Can real restaurants link UPI or WhatsApp?", a: "Yes. Production builds can connect WhatsApp ordering or manual UPI checkout." },
    ],
    notice: "Fictional Concept Demo — menu prices and reservations are illustrative.",
  },

  realestate: {
    key: "realestate",
    brandName: "VERDANT ESTATES",
    tagline: "Concept Demo · Residential & Commercial",
    accent: "#38BDF8",
    surfaceBg: "#060D14",
    cardBg: "#0D1A28",
    heroImage: DEMO_COVER_IMAGES.realestateTravel,
    heroTitle: "Find Spaces Designed for Living",
    heroBody: "Filter sample listings by property type, explore specs, calculate monthly INR home-loan EMI, and schedule a demo site visit.",
    primaryCta: "Browse Listings",
    secondaryCta: "EMI Calculator",
    navTabs: ["Overview", "Listings", "EMI Tool", "Site Visit"],
    metrics: [
      { label: "Sample Units", value: "4" },
      { label: "Formats", value: "Apt / Villa / Office" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Apartment", "Villa", "Commercial"],
    items: [
      { id: "re1", name: "Skyline 3BHK Residence", tag: "Apartment", priceInr: 8500000, meta: "1,650 sq.ft", desc: "Corner ventilation, balcony deck, and covered EV parking bay." },
      { id: "re2", name: "Courtyard Duplex Villa", tag: "Villa", priceInr: 14500000, meta: "2,800 sq.ft", desc: "Private garden lawn, solar-ready roof, and double-height lounge." },
      { id: "re3", name: "Tech Park Office Suite", tag: "Commercial", priceInr: 11200000, meta: "2,100 sq.ft", desc: "Plug-and-play conference zone suitable for 25–35 team seats." },
      { id: "re4", name: "Parkview 2BHK Starter", tag: "Apartment", priceInr: 5400000, meta: "1,120 sq.ft", desc: "Efficient layout ideal for first-time buyers near transit." },
    ],
    toolType: "emi",
    toolHeading: "Home Loan EMI Calculator (INR)",
    toolSub: "Adjust principal, annual interest rate, and tenure to preview monthly repayments.",
    bookingHeading: "Book a Site Visit",
    bookingFields: ["Full Name", "Contact Number", "Preferred Date"],
    faqs: [
      { q: "Are these actual properties for sale?", a: "No. Every listing is fictional placeholder content for this Concept Demo." },
      { q: "Is EMI calculation accurate?", a: "It uses the standard reducing-balance EMI formula; bank fees and taxes are excluded." },
    ],
    notice: "Fictional Concept Demo — illustrative listings only.",
  },

  education: {
    key: "education",
    brandName: "BRIGHTPATH ACADEMY",
    tagline: "Concept Demo · Learning Platform",
    accent: "#8B5CF6",
    surfaceBg: "#0A0714",
    cardBg: "#151026",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Structured Skills for Modern Careers",
    heroBody: "Explore demo course tracks, interactively check off syllabus lessons to watch your progress bar fill, and submit enrollment interest.",
    primaryCta: "Browse Courses",
    secondaryCta: "Preview Syllabus",
    navTabs: ["Home", "Courses", "Syllabus Lab", "Enroll"],
    metrics: [
      { label: "Tracks", value: "3" },
      { label: "Format", value: "Live + Recorded" },
      { label: "Language", value: "EN / HI" },
    ],
    categories: ["All", "Development", "Design", "Analytics"],
    items: [
      { id: "ed1", name: "Full-Stack Web Cohort", tag: "Development", priceInr: 18000, meta: "10 Weeks", desc: "React, TypeScript, REST APIs, databases, and deployment practice." },
      { id: "ed2", name: "UI/UX Product Systems", tag: "Design", priceInr: 12000, meta: "6 Weeks", desc: "Wireframes, design tokens, accessible typography, and prototyping." },
      { id: "ed3", name: "Data & SQL Foundations", tag: "Analytics", priceInr: 14500, meta: "8 Weeks", desc: "Spreadsheets, SQL queries, KPI dashboards, and business storytelling." },
    ],
    toolType: "syllabus",
    toolHeading: "Interactive Lesson Progress Tracker",
    toolSub: "Check off sample modules to preview how student LMS progress updates live.",
    bookingHeading: "Course Counseling Request",
    bookingFields: ["Student Name", "Email / Phone", "Preferred Track"],
    faqs: [
      { q: "Does enrolling send real fees?", a: "No. This is an interactive Concept Demo showcasing an LMS-style site." },
      { q: "Can courses support Hindi subtitles?", a: "Yes, bilingual EN/HI metadata is supported throughout SHAHBAZ TECH LABS platforms." },
    ],
    notice: "Fictional Concept Demo — no real student accounts created.",
  },

  healthcare: {
    key: "healthcare",
    brandName: "CLEARVIEW CLINIC",
    tagline: "Concept Demo · Multi-Specialty Care",
    accent: "#14B8A6",
    surfaceBg: "#061010",
    cardBg: "#0E201F",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Compassionate, Appointment-First Care",
    heroBody: "Filter sample clinic departments, prepare your visit checklist, and simulate booking an outpatient consultation slot.",
    primaryCta: "Book Appointment",
    secondaryCta: "Departments",
    navTabs: ["Home", "Departments", "Visit Prep", "Book Slot"],
    metrics: [
      { label: "Departments", value: "4" },
      { label: "Sample Slots", value: "Morning / Eve" },
      { label: "Mode", value: "Demo Only" },
    ],
    categories: ["All", "General", "Dental", "Diagnostics"],
    items: [
      { id: "hc1", name: "General Consultation", tag: "General", priceInr: 500, meta: "20 min", desc: "Routine checkups, fever evaluations, and preventive guidance." },
      { id: "hc2", name: "Dental Hygiene & Scaling", tag: "Dental", priceInr: 1200, meta: "35 min", desc: "Preventive oral screening, polishing, and enamel care plan." },
      { id: "hc3", name: "Full Wellness Blood Panel", tag: "Diagnostics", priceInr: 1850, meta: "Fasting", desc: "Illustrative package covering CBC, lipid, and glucose checks." },
      { id: "hc4", name: "Pediatric Checkup", tag: "General", priceInr: 650, meta: "25 min", desc: "Growth tracking, nutrition guidance, and parent consultation." },
    ],
    toolType: "checklist",
    toolHeading: "Pre-Visit Patient Checklist",
    toolSub: "Sample interactive checklist patients can review before arriving.",
    bookingHeading: "Request Consultation Slot",
    bookingFields: ["Patient Name", "Phone Number", "Department & Slot"],
    faqs: [
      { q: "Is this medical advice or a real clinic?", a: "No. This is strictly a fictional website design Concept Demo." },
      { q: "Can live clinic websites manage doctors?", a: "Yes, via an authenticated Admin panel and appointment queue." },
    ],
    notice: "Fictional Concept Demo — never use for medical emergencies.",
  },

  fitness: {
    key: "fitness",
    brandName: "IRONPULSE CLUB",
    tagline: "Concept Demo · Gym & Conditioning",
    accent: "#EF4444",
    surfaceBg: "#120707",
    cardBg: "#200E0E",
    heroImage: DEMO_COVER_IMAGES.hospitalityFood,
    heroTitle: "Train With Structure & Energy",
    heroBody: "Explore weekly class schedules, calculate your illustrative BMI, compare membership tiers, and reserve a demo trial session.",
    primaryCta: "Try BMI Tool",
    secondaryCta: "Class Schedule",
    navTabs: ["Home", "Classes", "BMI Tool", "Free Trial"],
    metrics: [
      { label: "Classes", value: "4 Formats" },
      { label: "Demo Tool", value: "BMI Calc" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Strength", "Cardio", "Mobility"],
    items: [
      { id: "f1", name: "Compound Strength Lab", tag: "Strength", priceInr: 1800, meta: "Mon/Wed/Fri", desc: "Progressive barbell fundamentals coached in small groups." },
      { id: "f2", name: "HIIT Metabolic Burn", tag: "Cardio", priceInr: 1500, meta: "Tue/Thu", desc: "40-minute interval conditioning designed for stamina." },
      { id: "f3", name: "Mobility & Core Reset", tag: "Mobility", priceInr: 1200, meta: "Sat Morning", desc: "Joint health, breathwork, and posture recovery flows." },
      { id: "f4", name: "All-Access Monthly Pass", tag: "Strength", priceInr: 2999, meta: "30 Days", desc: "Unlimited floor access and scheduled group classes." },
    ],
    toolType: "bmi",
    toolHeading: "Interactive BMI Calculator",
    toolSub: "Enter height (cm) and weight (kg) for an illustrative Body Mass Index readout.",
    bookingHeading: "Book a Free Trial Session",
    bookingFields: ["Name", "Phone / Email", "Goal (Strength / Cardio)"],
    faqs: [
      { q: "Is the BMI result medical advice?", a: "No. It is a standard height/weight ratio formula for demonstration only." },
    ],
    notice: "Fictional Concept Demo — fitness schedules are illustrative.",
  },

  travel: {
    key: "travel",
    brandName: "HORIZON ROUTES",
    tagline: "Concept Demo · Tours & Itineraries",
    accent: "#06B6D4",
    surfaceBg: "#061015",
    cardBg: "#0D1E26",
    heroImage: DEMO_COVER_IMAGES.realestateTravel,
    heroTitle: "Curated Journeys, Transparent Budgets",
    heroBody: "Filter destination packages, estimate travelers × nights INR costs dynamically, and submit a custom itinerary enquiry.",
    primaryCta: "Explore Tours",
    secondaryCta: "Trip Estimator",
    navTabs: ["Home", "Destinations", "Cost Estimator", "Plan Trip"],
    metrics: [
      { label: "Routes", value: "4 Demos" },
      { label: "Pricing", value: "INR / Person" },
      { label: "Style", value: "Custom" },
    ],
    categories: ["All", "Mountains", "Coastal", "Heritage"],
    items: [
      { id: "tr1", name: "Spiti Valley Loop", tag: "Mountains", priceInr: 24500, meta: "6 Nights", desc: "Scenic high-altitude road circuit with homestay stops." },
      { id: "tr2", name: "Goa Quiet South Retreat", tag: "Coastal", priceInr: 16900, meta: "4 Nights", desc: "Boutique beach stay, kayaking morning, and spice farm walk." },
      { id: "tr3", name: "Jaipur–Udaipur Circuit", tag: "Heritage", priceInr: 19800, meta: "5 Nights", desc: "Forts, lakeside sunsets, and curated craft bazaar stroll." },
      { id: "tr4", name: "Coorg Coffee Trails", tag: "Mountains", priceInr: 14200, meta: "3 Nights", desc: "Estate stays, plantation walks, and waterfall viewpoints." },
    ],
    toolType: "trip",
    toolHeading: "Live Trip Budget Estimator (INR)",
    toolSub: "Choose travelers, nights, and comfort tier to calculate an indicative quote.",
    bookingHeading: "Request Custom Itinerary",
    bookingFields: ["Traveler Name", "Email Address", "Destination & Month"],
    faqs: [
      { q: "Do these packages include flights?", a: "Estimates exclude airfare and represent illustrative land-package pricing." },
    ],
    notice: "Fictional Concept Demo — no travel bookings are processed.",
  },

  hotel: {
    key: "hotel",
    brandName: "TERRACE HAVEN STAY",
    tagline: "Concept Demo · Boutique Hospitality",
    accent: "#D97706",
    surfaceBg: "#120D07",
    cardBg: "#21170C",
    heroImage: DEMO_COVER_IMAGES.hospitalityFood,
    heroTitle: "Quiet Comfort Above the City",
    heroBody: "Compare sample room categories, compute live nights × guests tariff in INR with breakfast add-on, and simulate a reservation.",
    primaryCta: "Check Rooms",
    secondaryCta: "Tariff Calculator",
    navTabs: ["Stay", "Rooms", "Tariff Tool", "Book Room"],
    metrics: [
      { label: "Suites", value: "3 Categories" },
      { label: "Check-in", value: "2:00 PM" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Standard", "Suite", "Family"],
    items: [
      { id: "h1", name: "Garden Deluxe Room", tag: "Standard", priceInr: 3800, meta: "2 Guests", desc: "Queen bed, work nook, rain shower, and courtyard window." },
      { id: "h2", name: "Terrace Corner Suite", tag: "Suite", priceInr: 6200, meta: "2–3 Guests", desc: "Private sit-out terrace, soaking tub, and lounge seating." },
      { id: "h3", name: "Connecting Family Loft", tag: "Family", priceInr: 8900, meta: "4 Guests", desc: "Two linked rooms with pantry corner and kids-friendly layout." },
    ],
    toolType: "hotel",
    toolHeading: "Nightly Tariff Calculator (INR)",
    toolSub: "Select room tier, nights, rooms, and optional breakfast add-on.",
    bookingHeading: "Reserve Your Stay",
    bookingFields: ["Guest Name", "Email / Phone", "Check-in Date"],
    faqs: [
      { q: "Are GST taxes included?", a: "The demo shows illustrative base tariff plus 12% sample GST estimate." },
    ],
    notice: "Fictional Concept Demo — no rooms are actually reserved.",
  },

  saas: {
    key: "saas",
    brandName: "FLOWGRID CLOUD",
    tagline: "Concept Demo · B2B SaaS Platform",
    accent: "#6366F1",
    surfaceBg: "#070815",
    cardBg: "#111329",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Automate Repetitive Ops in Minutes",
    heroBody: "Interactive SaaS product showcase with monthly/annual INR pricing toggle, team-size ROI estimator, feature modules, and demo request.",
    primaryCta: "Compare Pricing",
    secondaryCta: "Book Product Tour",
    navTabs: ["Product", "Modules", "Pricing & ROI", "Demo"],
    metrics: [
      { label: "Billing", value: "Monthly / Annual" },
      { label: "Annual Save", value: "20% Off" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Workflow", "Analytics", "Security"],
    items: [
      { id: "s1", name: "Visual Flow Builder", tag: "Workflow", priceInr: 999, meta: "No-Code", desc: "Route approvals, webhooks, and notifications with conditional rules." },
      { id: "s2", name: "Live KPI Workspaces", tag: "Analytics", priceInr: 1499, meta: "Real-Time", desc: "Shareable team dashboards with scheduled CSV exports." },
      { id: "s3", name: "Role & Audit Engine", tag: "Security", priceInr: 1999, meta: "RBAC", desc: "Granular permissions, IP guardrails, and immutable activity logs." },
    ],
    toolType: "saas_pricing",
    toolHeading: "Interactive SaaS Pricing & Seat Calculator",
    toolSub: "Toggle Annual billing (-20%) and drag seat count to estimate monthly INR spend.",
    bookingHeading: "Request a Live Product Walkthrough",
    bookingFields: ["Full Name", "Work Email", "Team Size"],
    faqs: [
      { q: "Is FlowGrid a live SaaS service?", a: "No. It is a functional Concept Demo built for the SHAHBAZ TECH LABS portfolio." },
    ],
    notice: "Fictional Concept Demo — billing math is illustrative.",
  },

  photography: {
    key: "photography",
    brandName: "FRAMEWORK STUDIO",
    tagline: "Concept Demo · Editorial Photography",
    accent: "#EC4899",
    surfaceBg: "#11070D",
    cardBg: "#1F0E18",
    heroImage: DEMO_COVER_IMAGES.ecommerceRetail,
    heroTitle: "Quiet Frames. Honest Moments.",
    heroBody: "Filter sample shoot galleries, inspect frames in an interactive modal viewer, review INR package tiers, and check date availability.",
    primaryCta: "View Gallery",
    secondaryCta: "Check Dates",
    navTabs: ["Studio", "Gallery", "Packages", "Book Shoot"],
    metrics: [
      { label: "Sets", value: "4 Genres" },
      { label: "Delivery", value: "Digital + Print" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Portrait", "Product", "Events"],
    items: [
      { id: "ph1", name: "Minimal Portrait Session", tag: "Portrait", priceInr: 8500, meta: "2 Hours", desc: "Studio lighting setup with 20 edited high-resolution frames." },
      { id: "ph2", name: "E-Commerce Lookbook", tag: "Product", priceInr: 14000, meta: "Up to 15 SKUs", desc: "Consistent backdrop lighting styled for storefronts and social." },
      { id: "ph3", name: "Intimate Celebration Coverage", tag: "Events", priceInr: 22000, meta: "Full Day", desc: "Candid documentary storytelling with private online gallery." },
      { id: "ph4", name: "Architectural Interiors", tag: "Product", priceInr: 16500, meta: "1 Location", desc: "Balanced daylight compositions for studios, hotels, and villas." },
    ],
    toolType: "cart",
    toolHeading: "Build a Sample Shoot Package",
    toolSub: "Add shoot options to preview a combined INR estimate.",
    bookingHeading: "Inquire About Shoot Date",
    bookingFields: ["Client Name", "Email / Phone", "Event Date & City"],
    faqs: [
      { q: "Are these real client shoots?", a: "No. Replace with your own photography assets inside the Admin CMS." },
    ],
    notice: "Fictional Concept Demo — bookings are simulated.",
  },

  events: {
    key: "events",
    brandName: "UTSAV EVENTS LAB",
    tagline: "Concept Demo · Weddings & Corporate",
    accent: "#F43F5E",
    surfaceBg: "#12070A",
    cardBg: "#210E14",
    heroImage: DEMO_COVER_IMAGES.hospitalityFood,
    heroTitle: "Moments Planned Down to Every Cue",
    heroBody: "Interactive event planner demo with decor/catering package builder, guest-count INR budget estimator, and RSVP form.",
    primaryCta: "Budget Builder",
    secondaryCta: "Send RSVP",
    navTabs: ["Home", "Packages", "Budget Tool", "RSVP"],
    metrics: [
      { label: "Formats", value: "Social / Corp" },
      { label: "Estimator", value: "Per Guest INR" },
      { label: "Mode", value: "Concept Demo" },
    ],
    categories: ["All", "Decor", "Catering", "Production"],
    items: [
      { id: "ev1", name: "Floral Stage & Lighting", tag: "Decor", priceInr: 65000, meta: "Custom Theme", desc: "Modular backdrop, warm uplights, and welcome signage." },
      { id: "ev2", name: "Regional Tasting Buffet", tag: "Catering", priceInr: 1450, meta: "Per Guest", desc: "Curated multi-course live counters and dessert bar." },
      { id: "ev3", name: "Sound, Stage & AV Crew", tag: "Production", priceInr: 42000, meta: "Full Event", desc: "PA system, wireless mics, LED screen, and tech operator." },
    ],
    toolType: "event_budget",
    toolHeading: "Live Event Budget Estimator (INR)",
    toolSub: "Toggle modules and adjust guest count to calculate total indicative cost.",
    bookingHeading: "Submit Event Brief / RSVP",
    bookingFields: ["Host Name", "Contact Details", "Event Date & Guests"],
    faqs: [
      { q: "Are vendor rates live?", a: "No. All numbers are sample placeholders for interactive demonstration." },
    ],
    notice: "Fictional Concept Demo — no actual vendor booking is made.",
  },

  salon: {
    key: "salon",
    brandName: "SERENE ATELIER",
    tagline: "Concept Demo · Hair, Skin & Spa",
    accent: "#A855F7",
    surfaceBg: "#0E0714",
    cardBg: "#1A0F26",
    heroImage: DEMO_COVER_IMAGES.ecommerceRetail,
    heroTitle: "Calm Rituals, Effortless Booking",
    heroBody: "Select hair, skin, or spa treatments into a live INR appointment tray and request a preferred studio time slot.",
    primaryCta: "Service Menu",
    secondaryCta: "Book Slot",
    navTabs: ["Studio", "Services", "Booking Tray", "Reserve"],
    metrics: [
      { label: "Services", value: "5 Demos" },
      { label: "Duration", value: "30–75 min" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Hair", "Skin", "Spa"],
    items: [
      { id: "sl1", name: "Signature Haircut & Style", tag: "Hair", priceInr: 950, meta: "45 min", desc: "Consultation wash, precision cut, and heat-protected finish." },
      { id: "sl2", name: "Hydra Glow Facial", tag: "Skin", priceInr: 2200, meta: "60 min", desc: "Gentle exfoliation, soothing serum mask, and SPF finish." },
      { id: "sl3", name: "Aroma De-Stress Massage", tag: "Spa", priceInr: 2600, meta: "75 min", desc: "Full-body relaxation therapy with warm botanical oils." },
      { id: "sl4", name: "Botanical Hair Spa", tag: "Hair", priceInr: 1650, meta: "50 min", desc: "Deep conditioning steam ritual for dry or stressed hair." },
    ],
    toolType: "cart",
    toolHeading: "Selected Treatment Tray (INR)",
    toolSub: "Add multiple salon services to calculate combined estimate (try DEMO10).",
    bookingHeading: "Pick Preferred Appointment Slot",
    bookingFields: ["Your Name", "Phone Number", "Preferred Day & Time"],
    faqs: [
      { q: "Is this a real salon?", a: "No. It is a fictional Concept Demo for testing interactive booking UI." },
    ],
    notice: "Fictional Concept Demo — bookings stay local.",
  },

  legal: {
    key: "legal",
    brandName: "CIVIC & COUNSEL",
    tagline: "Concept Demo · Law & Tax Advisory",
    accent: "#94A3B8",
    surfaceBg: "#080B10",
    cardBg: "#121722",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Structured Counsel. Clear Compliance.",
    heroBody: "Explore practice areas, run through a sample business filing document checklist, and send a confidential demo enquiry.",
    primaryCta: "Practice Areas",
    secondaryCta: "Doc Checklist",
    navTabs: ["Firm", "Practice", "Checklist", "Consult"],
    metrics: [
      { label: "Practices", value: "4 Areas" },
      { label: "Checklist", value: "Interactive" },
      { label: "Notice", value: "Demo Only" },
    ],
    categories: ["All", "Corporate", "Tax", "Contracts"],
    items: [
      { id: "lg1", name: "Entity Setup Advisory", tag: "Corporate", priceInr: 15000, meta: "Checklist", desc: "Sample workflow covering LLP/Pvt Ltd documentation prep." },
      { id: "lg2", name: "GST Filing Review", tag: "Tax", priceInr: 6500, meta: "Monthly", desc: "Reconciliation walkthrough and compliance calendar preview." },
      { id: "lg3", name: "MSA & NDA Drafting", tag: "Contracts", priceInr: 9500, meta: "Template", desc: "Plain-language clause review for vendor and client agreements." },
      { id: "lg4", name: "IP & Trademark Search", tag: "Corporate", priceInr: 8000, meta: "Initial", desc: "Preliminary name screening and class identification brief." },
    ],
    toolType: "checklist",
    toolHeading: "Sample Compliance Document Checklist",
    toolSub: "Tick off items ready for filing to see progress update live.",
    bookingHeading: "Confidential Consultation Request",
    bookingFields: ["Full Name", "Email Address", "Matter Category"],
    faqs: [
      { q: "Does this provide legal advice?", a: "No. This is strictly a fictional website template Concept Demo." },
    ],
    notice: "Fictional Concept Demo — not legal or tax advice.",
  },

  construction: {
    key: "construction",
    brandName: "APEX BUILDWORKS",
    tagline: "Concept Demo · Architecture & Civil",
    accent: "#F97316",
    surfaceBg: "#120B06",
    cardBg: "#21140B",
    heroImage: DEMO_COVER_IMAGES.realestateTravel,
    heroTitle: "Durable Spaces Built With Precision",
    heroBody: "Review architecture concepts, estimate sq-ft × finish-grade construction budgets in INR, and request a site feasibility call.",
    primaryCta: "Cost Estimator",
    secondaryCta: "Projects",
    navTabs: ["Home", "Services", "Sq-Ft Estimator", "Quote"],
    metrics: [
      { label: "Grades", value: "3 Finishes" },
      { label: "Formula", value: "Sq-Ft × Rate" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Residential", "Commercial", "Interiors"],
    items: [
      { id: "cn1", name: "Turnkey Residence Build", tag: "Residential", priceInr: 1850, meta: "Per sq.ft", desc: "Structural shell, MEP systems, flooring, and exterior finish." },
      { id: "cn2", name: "Office Fit-Out Package", tag: "Commercial", priceInr: 1450, meta: "Per sq.ft", desc: "Acoustic partitions, lighting grid, cabling, and workstations." },
      { id: "cn3", name: "Minimalist Interior Design", tag: "Interiors", priceInr: 950, meta: "Per sq.ft", desc: "3D concept views, modular millwork, and material schedule." },
    ],
    toolType: "construction",
    toolHeading: "Sq-Ft Construction Cost Estimator (INR)",
    toolSub: "Enter plot area and choose finish grade to preview an indicative budget.",
    bookingHeading: "Request Feasibility Visit",
    bookingFields: ["Owner Name", "Phone / Email", "City & Plot Area"],
    faqs: [
      { q: "Are these binding contractor rates?", a: "No. Real costs depend on soil tests, steel prices, and local approvals." },
    ],
    notice: "Fictional Concept Demo — rates are illustrative placeholders.",
  },

  automotive: {
    key: "automotive",
    brandName: "VELOCE MOTORS",
    tagline: "Concept Demo · EV & Auto Showroom",
    accent: "#00D4FF",
    surfaceBg: "#060B12",
    cardBg: "#0E1726",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Electric Mobility, Built Clean",
    heroBody: "Compare sample vehicle trims side by side, estimate monthly INR loan EMI, and schedule a demo showroom test drive.",
    primaryCta: "Compare Models",
    secondaryCta: "Test Drive",
    navTabs: ["Showroom", "Models", "Compare / EMI", "Test Drive"],
    metrics: [
      { label: "Lineup", value: "3 Concepts" },
      { label: "Tool", value: "Trim Compare" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "EV Hatch", "SUV", "Sedan"],
    items: [
      { id: "au1", name: "Volt Urban E1", tag: "EV Hatch", priceInr: 1150000, meta: "340 km Range", desc: "City-ready fast-charge hatchback with regenerative braking." },
      { id: "au2", name: "Horizon X5 AWD", tag: "SUV", priceInr: 1980000, meta: "480 km Range", desc: "Dual-motor utility cabin with panoramic glass and ADAS suite." },
      { id: "au3", name: "Aero S4 Touring", tag: "Sedan", priceInr: 1620000, meta: "520 km Range", desc: "Low-drag highway cruiser with calm minimalist cockpit." },
    ],
    toolType: "compare",
    toolHeading: "Side-by-Side Trim Comparison & EMI",
    toolSub: "Compare sample vehicle specs and preview illustrative monthly INR payment.",
    bookingHeading: "Schedule a Test Drive",
    bookingFields: ["Driver Name", "Phone / Email", "Model & City"],
    faqs: [
      { q: "Are these real vehicles for sale?", a: "No. All model names, specs, and prices are fictional Concept Demo data." },
    ],
    notice: "Fictional Concept Demo — no showroom bookings occur.",
  },

  newsblog: {
    key: "newsblog",
    brandName: "PULSE JOURNAL",
    tagline: "Concept Demo · Editorial & Tech Blog",
    accent: "#3B82F6",
    surfaceBg: "#070B14",
    cardBg: "#0F172A",
    heroImage: DEMO_COVER_IMAGES.ecommerceRetail,
    heroTitle: "Signal Over Noise in Tech & Design",
    heroBody: "Search and filter editorial articles by topic, open clean reader previews, and save bookmarks locally inside the demo.",
    primaryCta: "Read Articles",
    secondaryCta: "Newsletter",
    navTabs: ["Front Page", "Articles", "Saved Topics", "Subscribe"],
    metrics: [
      { label: "Articles", value: "4 Demos" },
      { label: "Search", value: "Instant" },
      { label: "Mode", value: "Concept Demo" },
    ],
    categories: ["All", "Engineering", "Design", "Business"],
    items: [
      { id: "nb1", name: "Why Open-Source Stacks Win Long Term", tag: "Engineering", meta: "4 min read", desc: "Avoiding lock-in while keeping hosting lean for growing teams." },
      { id: "nb2", name: "Typography Clarity in Bilingual EN/HI Apps", tag: "Design", meta: "5 min read", desc: "Pairing clean Latin and Devanagari fonts with balanced spacing." },
      { id: "nb3", name: "Manual UPI Verification for Agencies", tag: "Business", meta: "3 min read", desc: "Simple zero-commission billing workflows for Indian clients." },
      { id: "nb4", name: "Building Responsive Layouts Without Clutter", tag: "Design", meta: "4 min read", desc: "Practical spacing rules across 390px, 768px, and 1440px screens." },
    ],
    toolType: "checklist",
    toolHeading: "Reading List & Topic Preferences",
    toolSub: "Check topics you want highlighted in your sample daily digest.",
    bookingHeading: "Subscribe to Demo Digest",
    bookingFields: ["Your Name", "Email Address", "Preferred Language (EN/HI)"],
    faqs: [
      { q: "Do newsletter emails actually send?", a: "No. Form submission displays a local confirmation message only." },
    ],
    notice: "Fictional Concept Demo — articles are sample demo copy.",
  },

  ngo: {
    key: "ngo",
    brandName: "SAHYOG FOUNDATION",
    tagline: "Concept Demo · Community Initiatives",
    accent: "#22C55E",
    surfaceBg: "#06110A",
    cardBg: "#0D2114",
    heroImage: DEMO_COVER_IMAGES.realestateTravel,
    heroTitle: "Local Action. Transparent Impact.",
    heroBody: "Illustrative non-profit site featuring active campaign cards, simulated INR pledge calculator (no real payments), and volunteer signup.",
    primaryCta: "View Drives",
    secondaryCta: "Volunteer",
    navTabs: ["Mission", "Campaigns", "Pledge Demo", "Volunteer"],
    metrics: [
      { label: "Campaigns", value: "3 Demos" },
      { label: "Payments", value: "Simulated Only" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Education", "Health", "Environment"],
    items: [
      { id: "ng1", name: "Weekend Learning Kits", tag: "Education", priceInr: 750, meta: "Per Kit", desc: "Illustrative notebooks and study materials drive." },
      { id: "ng2", name: "Clean Water Filter Drive", tag: "Health", priceInr: 2500, meta: "Per Unit", desc: "Sample community filtration installation campaign." },
      { id: "ng3", name: "Urban Shade Tree Planting", tag: "Environment", priceInr: 500, meta: "Per Sapling", desc: "Illustrative neighborhood greening and care initiative." },
    ],
    toolType: "ngo_pledge",
    toolHeading: "Simulated Pledge Calculator (No Real Charge)",
    toolSub: "Choose an amount or enter custom INR to preview how a donation flow works.",
    bookingHeading: "Join as a Volunteer",
    bookingFields: ["Full Name", "Email / Phone", "City & Interest Area"],
    faqs: [
      { q: "Are real donations accepted here?", a: "NO. This is a fictional Concept Demo — zero money is collected or processed." },
    ],
    notice: "Fictional Concept Demo — no real charity or payment exists here.",
  },

  logistics: {
    key: "logistics",
    brandName: "SWIFTGRID CARGO",
    tagline: "Concept Demo · Freight & Courier",
    accent: "#FACC15",
    surfaceBg: "#110F05",
    cardBg: "#1F1B09",
    heroImage: DEMO_COVER_IMAGES.corporateSaas,
    heroTitle: "Track Every Parcel With Clarity",
    heroBody: "Test interactive demo tracking IDs (STL-101, STL-202, STL-303), calculate weight × zone INR shipping rates, and request a pickup.",
    primaryCta: "Track Shipment",
    secondaryCta: "Rate Calculator",
    navTabs: ["Home", "Services", "Track & Rates", "Pickup"],
    metrics: [
      { label: "Demo IDs", value: "STL-101/202/303" },
      { label: "Zones", value: "Local / Nat'l" },
      { label: "Currency", value: "INR ₹" },
    ],
    categories: ["All", "Express", "Surface", "Warehousing"],
    items: [
      { id: "lo1", name: "Next-Day Air Express", tag: "Express", priceInr: 220, meta: "Base / kg", desc: "Priority metro-to-metro document and parcel dispatch." },
      { id: "lo2", name: "Economy Surface Freight", tag: "Surface", priceInr: 75, meta: "Base / kg", desc: "Cost-effective multi-box shipments across highway corridors." },
      { id: "lo3", name: "Short-Term Fulfillment Hub", tag: "Warehousing", priceInr: 4500, meta: "Per Pallet/Mo", desc: "Sample pick-pack storage preview for growing D2C brands." },
    ],
    toolType: "shipping",
    toolHeading: "Live Demo Tracker & Shipping Rate Estimator",
    toolSub: "Enter STL-101, STL-202, or STL-303 to trace a mock parcel, plus compute INR rates.",
    bookingHeading: "Schedule Sample Pickup",
    bookingFields: ["Sender Name", "Phone Number", "Pickup City & Weight"],
    faqs: [
      { q: "Which tracking numbers work?", a: "Try STL-101 (In Transit), STL-202 (Out for Delivery), or STL-303 (Delivered)." },
    ],
    notice: "Fictional Concept Demo — parcel statuses are simulated.",
  },

  freelancer: {
    key: "freelancer",
    brandName: "CREATOR PROFILE",
    tagline: "Concept Demo · Independent Consultant",
    accent: "#C4B5FD",
    surfaceBg: "#0B0814",
    cardBg: "#151026",
    heroImage: DEMO_COVER_IMAGES.mobileApps,
    heroTitle: "Minimal Site for Independent Makers",
    heroBody: "Clean personal portfolio template showing filterable case tiles, engagement checklist, transparent INR day-rate options, and contact form.",
    primaryCta: "Selected Work",
    secondaryCta: "Contact Me",
    navTabs: ["Profile", "Work", "Checklist", "Hire Me"],
    metrics: [
      { label: "Layout", value: "Editorial" },
      { label: "Sections", value: "4 Tabs" },
      { label: "Mode", value: "Concept Demo" },
    ],
    categories: ["All", "UI Design", "Frontend", "Strategy"],
    items: [
      { id: "fr1", name: "Landing Page Sprint", tag: "UI Design", priceInr: 12000, meta: "1 Week", desc: "Responsive marketing page concept with clear conversion flow." },
      { id: "fr2", name: "React Component Library", tag: "Frontend", priceInr: 25000, meta: "2 Weeks", desc: "Reusable accessible buttons, cards, tables, and form inputs." },
      { id: "fr3", name: "Product Audit Workshop", tag: "Strategy", priceInr: 9000, meta: "2 Days", desc: "Annotated review of usability, hierarchy, and mobile ergonomics." },
    ],
    toolType: "checklist",
    toolHeading: "Project Kickoff Brief Checklist",
    toolSub: "Interactive scope checklist prospective clients can complete before messaging.",
    bookingHeading: "Send a Project Inquiry",
    bookingFields: ["Your Name", "Email Address", "Timeline & Brief"],
    faqs: [
      { q: "Is this MD SHAHBAZ's final personal bio?", a: "No. This is a standalone template Concept Demo; official founder details stay on the About page." },
    ],
    notice: "Fictional Concept Demo — template profile placeholder.",
  },
};
