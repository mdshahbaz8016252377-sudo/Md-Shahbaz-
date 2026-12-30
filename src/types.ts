export type Language = "en" | "hi";
export type UserRole = "CLIENT" | "ADMIN";
export type BillingCycle = "ONE_TIME" | "MONTHLY" | "CUSTOM";
export type EnquirySource = "CONTACT_FORM" | "CHATBOT" | "DASHBOARD";
export type EnquiryStatus =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "PROPOSAL_SENT"
  | "WON"
  | "LOST";
export type ProjectStatus =
  | "PLANNING"
  | "IN_PROGRESS"
  | "REVIEW"
  | "COMPLETED"
  | "ON_HOLD";
export type MilestoneStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
export type InvoiceStatus =
  | "DRAFT"
  | "UNPAID"
  | "PARTIAL"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";
export type PaymentMethod = "UPI" | "BANK_TRANSFER" | "CASH" | "OTHER";
export type PaymentStatus = "PENDING_VERIFICATION" | "VERIFIED" | "FAILED" | "REJECTED";
export type PaymentSource = "WEBSITE_UPI" | "CLIENT_PORTAL" | "ADMIN_MANUAL";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  designation?: string;
  photoUrl?: string;
  phone: string;
  companyName: string;
  gstNumber: string;
  address: string;
  role: UserRole;
  preferredLang: Language;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
  passwordChangedAt?: string;
  activeSessionCount?: number;
}

export interface SiteSetting {
  key: string;
  labelEn: string;
  labelHi: string;
  valueEn: string;
  valueHi: string;
  group: "brand" | "contact" | "billing" | "social";
  updatedAt: string;
}

export type CmsSectionLayoutVariant =
  | "default"
  | "split-left"
  | "split-right"
  | "centered"
  | "banner"
  | "card";

export interface CmsSection {
  id: string;
  sectionNumber: number; // 1..29+ (custom sections continue numbering)
  key: string;
  page: string; // system page id ("home", "services", ...) or custom page slug
  sortOrder: number;
  isVisible: boolean;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  bodyEn: string;
  bodyHi: string;
  ctaLabelEn: string;
  ctaLabelHi: string;
  imageUrl?: string;
  bannerUrl?: string;
  videoUrl?: string;
  layoutVariant?: CmsSectionLayoutVariant;
  bgAccent?: string;
  bgColor?: string;
  padding?: "compact" | "normal" | "spacious";
  borderStyle?: "default" | "glow" | "none";
  animation?: "none" | "fade-up" | "zoom-in" | "slide-left";
  ctaUrl?: string;
  isCustom?: boolean;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  deliverablesEn: string[];
  deliverablesHi: string[];
  startingPriceInr: number;
  timelineLabelEn: string;
  timelineLabelHi: string;
  isFeatured: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface PricingPlan {
  id: string;
  nameEn: string;
  nameHi: string;
  audienceEn: string;
  audienceHi: string;
  priceInr: number;
  isPlaceholderPrice: boolean;
  billingCycle: BillingCycle;
  featuresEn: string[];
  featuresHi: string[];
  deliveryEn: string;
  deliveryHi: string;
  isPopular: boolean;
  sortOrder: number;
  isActive: boolean;
}

export type PortfolioDemoType = "WEBSITE" | "GAME" | "APP" | "EXTERNAL";
export type CompletedProjectCategory = "Website" | "App" | "Game" | "Other";
export type CompletedProjectStatus =
  | "COMPLETED"
  | "PUBLISHED"
  | "UNPUBLISHED"
  | "PRIVATE";
export type CompletedPaymentStatus = "PENDING" | "PARTIALLY_PAID" | "PAID";

export interface ProjectDeliverableFile {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  url?: string;
  cloudinaryPublicId?: string;
}

export interface PortfolioItem {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  category: string;
  summaryEn: string;
  summaryHi: string;
  techStack: string[];
  liveUrl: string;
  isPlaceholder: boolean;
  isPublished: boolean;
  sortOrder: number;
  demoType?: PortfolioDemoType;
  demoKey?: string;
  thumbnailUrl?: string;
  screenshots?: string[];
  isConceptDemo?: boolean;
  // Admin Completed Project Upload System fields
  isCompletedProject?: boolean;
  customerName?: string;
  projectCategory?: CompletedProjectCategory;
  demoUrl?: string;
  priceInr?: number;
  showPricePublicly?: boolean;
  completionDate?: string;
  paymentStatus?: CompletedPaymentStatus;
  projectStatus?: CompletedProjectStatus;
  isFeatured?: boolean;
  projectFiles?: ProjectDeliverableFile[];
}

export interface CrmActivity {
  id: string;
  authorName: string;
  activityType: "NOTE" | "CALL" | "EMAIL" | "STATUS_CHANGE";
  details: string;
  createdAt: string;
}

export interface EnquiryRecord {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  phone: string;
  company: string;
  serviceInterest: string;
  budgetInr: number | null;
  message: string;
  source: EnquirySource;
  status: EnquiryStatus;
  assignedNotes: string;
  activities: CrmActivity[];
  convertedProjectId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  status: MilestoneStatus;
}

export interface ProjectUpdate {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  description: string;
  status: ProjectStatus;
  progressPercent: number;
  startDate: string;
  targetDate: string;
  repoOrStagingUrl: string;
  milestones: ProjectMilestone[];
  updates: ProjectUpdate[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientCompany: string;
  clientGst: string;
  clientAddress: string;
  projectId: string | null;
  items: InvoiceLineItem[];
  subtotalInr: number;
  taxPercent: number;
  taxAmountInr: number;
  totalInr: number;
  status: InvoiceStatus;
  dueDate: string;
  issuedAt: string;
  updatedAt?: string;
  notes: string;
  // Server-computed ledger fields (never persisted stale)
  paidAmountInr?: number;
  pendingAmountInr?: number;
  balanceDueInr?: number;
  isOverdue?: boolean;
  paymentCount?: number;
}

export interface PaymentRecord {
  id: string;
  orderId?: string;
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  customerEmail?: string;
  customerPhone?: string;
  amountInr: number;
  method: PaymentMethod;
  source?: PaymentSource;
  initiatedApp?: string;
  initiatedAt?: string;
  submittedAt?: string;
  referenceUtr: string;
  proofNote: string;
  status: PaymentStatus;
  paidAt: string;
  verifiedByName: string;
  verifiedAt: string;
  adminRemarks: string;
  // Server-only SHA-256 hashes (never returned by API or serialized to public backups)
  trackingTokenHash?: string;
  attemptTokenHash?: string;
}

export interface NotificationRecord {
  id: string;
  userId: string; // specific user id or "ALL"
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  isRead: boolean;
  readByUserIds: string[];
  createdAt: string;
}

export interface ChatbotKbItem {
  id: string;
  questionEn: string;
  questionHi: string;
  answerEn: string;
  answerHi: string;
  keywords: string;
  isActive: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface PageSeoSettings {
  metaTitleEn: string;
  metaTitleHi: string;
  metaDescriptionEn: string;
  metaDescriptionHi: string;
  keywords: string;
  ogImageUrl: string;
  canonicalUrl: string;
  noIndex: boolean;
}

export type CmsPublishStatus = "DRAFT" | "PUBLISHED";

export interface CmsPage {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  navLabelEn: string;
  navLabelHi: string;
  bodyEn: string;
  bodyHi: string;
  bannerUrl: string;
  videoUrl?: string;
  showInNav: boolean;
  isSystemPage: boolean;
  status: CmsPublishStatus;
  sortOrder: number;
  seo: PageSeoSettings;
  createdAt: string;
  updatedAt: string;
}

export type ThemePresetId =
  | "obsidian-cyan"
  | "midnight-violet"
  | "emerald-studio"
  | "amber-noir"
  | "clean-slate"
  | "custom";

export interface ThemeConfig {
  preset: ThemePresetId;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  displayFont: string;
  bodyFont: string;
  layoutWidth: "compact" | "standard" | "wide";
  borderRadius: "sharp" | "rounded" | "pill";
  cardStyle: "bordered" | "elevated" | "glass";
  navbarStyle: "blur" | "solid" | "transparent";
  spacingDensity?: "compact" | "comfortable" | "spacious";
  borderStyle?: "subtle" | "crisp" | "glow" | "none";
  animationStyle?: "smooth" | "snappy" | "minimal" | "none";
  footerStyle?: "standard" | "minimal" | "centered";
  updatedAt: string;
}

export interface MediaAssetRecord {
  id: string;
  filename: string;
  url: string;
  label: string;
  altText: string;
  tag:
    | "brand"
    | "banner"
    | "section"
    | "portfolio"
    | "seo"
    | "offers"
    | "blog"
    | "testimonials"
    | "video"
    | "general";
  mediaKind?: "image" | "video";
  folder?: string;
  mimeType: string;
  sizeBytes: number;
  isProtected: boolean;
  cloudinaryPublicId?: string;
  createdAt: string;
}

export type DiscountType = "PERCENTAGE" | "FIXED_INR";

export interface OfferRecord {
  id: string;
  titleEn: string;
  titleHi: string;
  badgeEn: string;
  badgeHi: string;
  bannerTextEn: string;
  bannerTextHi: string;
  discountType: DiscountType;
  discountValue: number;
  appliesTo: "ALL" | "SERVICE" | "PLAN";
  targetIds: string[];
  startDate: string; // YYYY-MM-DD or ""
  endDate: string; // YYYY-MM-DD or ""
  showTopBanner: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  descriptionEn: string;
  descriptionHi: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderInr: number;
  maxUses: number; // 0 = unlimited
  usedCount: number;
  expiresAt: string; // YYYY-MM-DD or ""
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TestimonialRecord {
  id: string;
  name: string;
  role: string;
  company: string;
  rating: number; // 1..5
  quoteEn: string;
  quoteHi: string;
  avatarUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface BlogPostRecord {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  excerptEn: string;
  excerptHi: string;
  bodyEn: string;
  bodyHi: string;
  category: string;
  coverImageUrl: string;
  videoUrl: string;
  authorName: string;
  status: CmsPublishStatus;
  publishedAt: string;
  updatedAt: string;
  seo: PageSeoSettings;
}

export interface NavMenuItem {
  id: string;
  labelEn: string;
  labelHi: string;
  targetType: "route" | "page" | "url";
  target: string;
  isVisible: boolean;
  sortOrder: number;
}

export interface FooterConfig {
  taglineEn: string;
  taglineHi: string;
  copyrightEn: string;
  copyrightHi: string;
  noteEn: string;
  noteHi: string;
  showSocials: boolean;
  showLanguageToggle: boolean;
  showDirections: boolean;
}

export interface ProcessStepItem {
  num: string;
  titleEn: string;
  titleHi: string;
  descEn: string;
  descHi: string;
}

export interface StudioImagesConfig {
  capabilityArchUrl: string;
  founderWorkspaceUrl: string;
}

export interface TechStackRow {
  areaEn: string;
  areaHi: string;
  tools: string;
}

export interface ContactFormLabels {
  nameLabelEn: string;
  nameLabelHi: string;
  emailLabelEn: string;
  emailLabelHi: string;
  phoneLabelEn: string;
  phoneLabelHi: string;
  companyLabelEn: string;
  companyLabelHi: string;
  serviceLabelEn: string;
  serviceLabelHi: string;
  budgetLabelEn: string;
  budgetLabelHi: string;
  briefLabelEn: string;
  briefLabelHi: string;
  briefPlaceholderEn: string;
  briefPlaceholderHi: string;
  submitLabelEn: string;
  submitLabelHi: string;
  mapEyebrowEn: string;
  mapEyebrowHi: string;
  mapHeadingEn: string;
  mapHeadingHi: string;
}

export interface PricingEstimatorRates {
  siteBaseInr: number;
  cmsBaseInr: number;
  portalBaseInr: number;
  includedPages: number;
  extraPageInr: number;
  bilingualAddonInr: number;
  aiBotAddonInr: number;
  billingAddonInr: number;
}

export interface CmsRevisionSnapshot {
  sections: CmsSection[];
  pages: CmsPage[];
  theme: ThemeConfig;
  navigation?: NavMenuItem[];
  footer?: FooterConfig;
  offers?: OfferRecord[];
  coupons?: CouponRecord[];
  testimonials?: TestimonialRecord[];
  blogPosts?: BlogPostRecord[];
  services?: ServiceItem[];
  pricingPlans?: PricingPlan[];
}

export interface CmsRevision {
  id: string;
  label: string;
  summary: string;
  actorName: string;
  createdAt: string;
  snapshot?: CmsRevisionSnapshot;
}

export interface CmsDraftState {
  sections: CmsSection[];
  pages: CmsPage[];
  theme: ThemeConfig;
  navigation?: NavMenuItem[];
  footer?: FooterConfig;
  offers?: OfferRecord[];
  coupons?: CouponRecord[];
  testimonials?: TestimonialRecord[];
  blogPosts?: BlogPostRecord[];
  services?: ServiceItem[];
  pricingPlans?: PricingPlan[];
  updatedBy: string;
  updatedAt: string;
}

export interface CmsDraftStatus {
  hasUnpublishedChanges: boolean;
  draftUpdatedAt: string | null;
  draftUpdatedBy: string | null;
  publishedAt: string | null;
}

export interface ServerBackupInfo {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface PublicBootstrapPayload {
  settings: SiteSetting[];
  sections: CmsSection[];
  pages?: CmsPage[];
  theme?: ThemeConfig;
  seoByPage?: Record<string, PageSeoSettings>;
  cmsPublishedAt?: string;
  services: ServiceItem[];
  pricingPlans: PricingPlan[];
  portfolio: PortfolioItem[];
  chatbotKb: ChatbotKbItem[];
  offers?: OfferRecord[];
  testimonials?: TestimonialRecord[];
  blogPosts?: BlogPostRecord[];
  navigation?: NavMenuItem[];
  footer?: FooterConfig;
  authStatus: {
    hasAdmin: boolean;
    envAdminConfigured: boolean;
    aiConfigured: boolean;
  };
}
