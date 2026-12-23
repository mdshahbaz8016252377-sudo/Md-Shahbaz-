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
export type PaymentStatus = "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";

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

export interface CmsSection {
  id: string;
  sectionNumber: number; // 1..29
  key: string;
  page: "home" | "services" | "portfolio" | "pricing" | "about" | "contact" | "portal";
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
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  amountInr: number;
  method: PaymentMethod;
  referenceUtr: string;
  proofNote: string;
  status: PaymentStatus;
  paidAt: string;
  verifiedByName: string;
  verifiedAt: string;
  adminRemarks: string;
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

export interface PublicBootstrapPayload {
  settings: SiteSetting[];
  sections: CmsSection[];
  services: ServiceItem[];
  pricingPlans: PricingPlan[];
  portfolio: PortfolioItem[];
  chatbotKb: ChatbotKbItem[];
  authStatus: {
    hasAdmin: boolean;
    envAdminConfigured: boolean;
    aiConfigured: boolean;
  };
}
