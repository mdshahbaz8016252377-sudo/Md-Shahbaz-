import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { v2 as cloudinary } from "cloudinary";
import dns from "node:dns/promises";
import net from "node:net";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import {
  initDatabaseConnection,
  isMongoConnected,
  loadDb,
  saveDb,
  hashPassword,
  verifyPassword,
  safeEqualStrings,
  createSession,
  resolveSession,
  revokeSession,
  revokeAllUserSessions,
  countUserSessions,
  generateResetToken,
  hashToken,
  getLockoutRemainingMs,
  recordFailedLogin,
  clearFailedLogins,
  toPublicUser,
  makeId,
  addAuditLog,
  addNotification,
  isSafeHttpUrl,
  isSafeAssetOrHttpUrl,
  isSafeVideoUrl,
  type DatabaseSchema,
  type StoredUser,
} from "./server/store.ts";
import { createConceptDemoPortfolioItems } from "./src/demos/demoRegistry.ts";
import {
  createInitialSettings,
  createInitialPages,
  createInitialTheme,
} from "./server/seedData.ts";
import type {
  CmsDraftState,
  CmsDraftStatus,
  CmsPage,
  CmsRevision,
  CmsRevisionSnapshot,
  CmsSection,
  MediaAssetRecord,
  PageSeoSettings,
  ServerBackupInfo,
  ThemeConfig,
  EnquiryStatus,
  ProjectStatus,
  MilestoneStatus,
  InvoiceStatus,
  InvoiceRecord,
  PaymentRecord,
  PaymentMethod,
  PaymentSource,
  OfferRecord,
  CouponRecord,
  TestimonialRecord,
  BlogPostRecord,
  NavMenuItem,
  FooterConfig,
  ServiceItem,
  PricingPlan,
} from "./src/types.ts";

function makeOrderId(db: DatabaseSchema): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  for (let i = 0; i < 10; i++) {
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const candidate = `STL-UPI-${datePart}-${suffix}`;
    if (!db.payments.some((p) => p.orderId === candidate)) {
      return candidate;
    }
  }
  return `STL-UPI-${datePart}-${Date.now().toString(36).toUpperCase()}`;
}

function toPublicPayment(payment: PaymentRecord): PaymentRecord {
  const { trackingTokenHash: _th, attemptTokenHash: _ah, ...rest } = payment;
  void _th;
  void _ah;
  return {
    ...rest,
    orderId: rest.orderId || rest.id,
    source: rest.source || "CLIENT_PORTAL",
  };
}

function enrichInvoice(inv: InvoiceRecord, allPayments: PaymentRecord[]): InvoiceRecord {
  const linked = allPayments.filter((p) => p.invoiceId === inv.id);
  const paidAmountInr = linked
    .filter((p) => p.status === "VERIFIED")
    .reduce((sum, p) => sum + p.amountInr, 0);
  const pendingAmountInr = linked
    .filter((p) => p.status === "PENDING_VERIFICATION")
    .reduce((sum, p) => sum + p.amountInr, 0);
  const balanceDueInr = Math.max(0, inv.totalInr - paidAmountInr);
  const todayStr = new Date().toISOString().slice(0, 10);
  const isOverdue = Boolean(
    inv.dueDate &&
      inv.dueDate < todayStr &&
      balanceDueInr > 0 &&
      inv.status !== "PAID" &&
      inv.status !== "CANCELLED" &&
      inv.status !== "DRAFT"
  );
  return {
    ...inv,
    paidAmountInr,
    pendingAmountInr,
    balanceDueInr,
    isOverdue,
    paymentCount: linked.length,
  };
}

function recalcInvoiceStatus(inv: InvoiceRecord, allPayments: PaymentRecord[]): void {
  if (inv.status === "CANCELLED" || inv.status === "DRAFT") return;
  const verifiedTotal = allPayments
    .filter((p) => p.invoiceId === inv.id && p.status === "VERIFIED")
    .reduce((sum, p) => sum + p.amountInr, 0);
  if (verifiedTotal >= inv.totalInr && inv.totalInr > 0) {
    inv.status = "PAID";
  } else if (verifiedTotal > 0) {
    inv.status = "PARTIAL";
  } else {
    const todayStr = new Date().toISOString().slice(0, 10);
    inv.status = inv.dueDate && inv.dueDate < todayStr ? "OVERDUE" : "UNPAID";
  }
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProductionEnv = process.env.NODE_ENV === "production";

// Trust a single reverse-proxy hop (e.g. Render) so req.ip reflects the visitor rather than the load balancer.
if (process.env.RENDER || process.env.TRUST_PROXY === "1" || isProductionEnv) {
  app.set("trust proxy", 1);
}

app.disable("x-powered-by");

// Tight JSON body limits by default; allow 18mb only on explicit upload and backup-restore endpoints.
const largeJsonParser = express.json({ limit: "18mb" });
const adminJsonParser = express.json({ limit: "2mb" });
const defaultJsonParser = express.json({ limit: "256kb" });
const LARGE_BODY_PATHS = new Set([
  "/api/admin/upload-image",
  "/api/admin/upload-video",
  "/api/admin/upload-project-file",
  "/api/admin/backup/restore",
]);
app.use((req: Request, res: Response, next: NextFunction) => {
  if (
    LARGE_BODY_PATHS.has(req.path) ||
    /^\/api\/admin\/media\/[^/]+\/replace$/.test(req.path)
  ) {
    largeJsonParser(req, res, next);
    return;
  }
  if (req.path.startsWith("/api/admin/")) {
    adminJsonParser(req, res, next);
    return;
  }
  defaultJsonParser(req, res, next);
});

// Security headers suitable for iframe previews (intentionally no X-Frame-Options or restrictive frame-ancestors).
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  if (req.secure || forwardedProto === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (isProductionEnv) {
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        "connect-src 'self' https:",
        "frame-src 'self' https:",
      ].join("; ")
    );
  }
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (
      req.path.startsWith("/api/auth/") ||
      req.path.startsWith("/api/admin/") ||
      req.path.startsWith("/api/client/") ||
      req.path.startsWith("/api/payments/") ||
      req.path.startsWith("/api/notifications/")
    ) {
      res.setHeader("Cache-Control", "no-store");
    }
  }
  next();
});

const PUBLIC_UPLOADS_DIR = path.resolve(process.cwd(), "public/uploads");
const PUBLIC_ASSETS_DIR = path.resolve(process.cwd(), "public/assets");
const PUBLIC_AISTUDIO_DIR = path.resolve(process.cwd(), "public/assets/aistudio");
const BACKUPS_DIR = path.resolve(process.cwd(), "data/backups");
const PROJECT_FILES_DIR = path.resolve(process.cwd(), "data/project-files");
if (!fs.existsSync(PUBLIC_UPLOADS_DIR)) {
  fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}
if (!fs.existsSync(PROJECT_FILES_DIR)) {
  fs.mkdirSync(PROJECT_FILES_DIR, { recursive: true });
}

const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY?.trim();
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

if (cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret) {
  cloudinary.config({
    cloud_name: cloudinaryCloudName,
    api_key: cloudinaryApiKey,
    api_secret: cloudinaryApiSecret,
    secure: true,
  });
  console.log("Cloudinary integration initialized successfully.");
} else {
  console.log("Cloudinary credentials not provided. Using local file storage fallback.");
}

async function uploadToCloudinaryOrLocal(
  buf: Buffer,
  folder: string,
  filename: string,
  localDir: string,
  resourceType: "image" | "video" | "raw" | "auto" = "auto",
  options?: { overwrite?: boolean; invalidate?: boolean; publicIdOverride?: string }
): Promise<{ url: string; publicId?: string; storage: "cloudinary" | "local" }> {
  if (cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret) {
    try {
      const uploadOptions: Record<string, unknown> = {
        resource_type: resourceType,
        timeout: 30000,
      };
      if (options?.publicIdOverride) {
        uploadOptions.public_id = options.publicIdOverride;
      } else {
        uploadOptions.folder = `shahbaz_tech_labs/${folder.toLowerCase().replace(/[^a-z0-9_-]/g, "_")}`;
        // For raw deliverables (.zip/.pdf/.csv/etc.), keep the extension so downloaded URLs retain it.
        uploadOptions.public_id = resourceType === "raw" ? filename : filename.replace(/\.[^.]+$/, "");
      }
      if (options?.overwrite) uploadOptions.overwrite = true;
      if (options?.invalidate) uploadOptions.invalidate = true;

      const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          uploadOptions,
          (err, res) => {
            if (err || !res) reject(err || new Error("Cloudinary stream upload failed"));
            else resolve(res);
          }
        );
        uploadStream.end(buf);
      });
      return { url: result.secure_url, publicId: result.public_id, storage: "cloudinary" };
    } catch (err) {
      console.error(
        "Cloudinary upload failed, falling back to local storage:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Local fallback
  if (!fs.existsSync(localDir)) {
    fs.mkdirSync(localDir, { recursive: true });
  }
  const targetPath = resolveSafeChildPath(localDir, filename);
  if (!targetPath) throw new Error("Invalid destination filename.");
  fs.writeFileSync(targetPath, buf);
  const prefix = localDir === PUBLIC_UPLOADS_DIR ? "/uploads" : "/project-files";
  return { url: `${prefix}/${filename}`, storage: "local" };
}
app.use("/uploads", express.static(PUBLIC_UPLOADS_DIR, { maxAge: "7d" }));
app.use("/uploads", (_req: Request, res: Response) => {
  res.status(404).json({ error: "Asset not found." });
});
app.use("/assets", express.static(PUBLIC_ASSETS_DIR, { maxAge: "7d" }));

// Phase 4 CMS Helpers (path containment, snapshots, media catalog, backups)
const MAX_CMS_REVISIONS = 40;
const RESERVED_PAGE_SLUGS = new Set([
  "home",
  "services",
  "portfolio",
  "project",
  "project-vault",
  "pricing",
  "about",
  "contact",
  "portal",
  "client",
  "admin",
  "payment",
  "pay",
  "upi",
  "blog",
  "api",
  "assets",
  "uploads",
]);
const ALLOWED_THEME_FONTS = new Set([
  "Plus Jakarta Sans",
  "Manrope",
  "Inter",
  "Poppins",
  "Space Grotesk",
  "Outfit",
  "Montserrat",
  "DM Sans",
  "Noto Sans Devanagari",
]);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function resolveSafeChildPath(baseDir: string, rawFilename: string): string | null {
  if (!rawFilename || rawFilename.includes("\0")) return null;
  if (rawFilename.includes("/") || rawFilename.includes("\\") || rawFilename.includes("..")) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const candidate = path.resolve(resolvedBase, rawFilename);
  if (!candidate.startsWith(resolvedBase + path.sep)) return null;
  return candidate;
}

function buildDraftStatus(db: DatabaseSchema): CmsDraftStatus {
  return {
    hasUnpublishedChanges: Boolean(db.cmsDraft),
    draftUpdatedAt: db.cmsDraft?.updatedAt || null,
    draftUpdatedBy: db.cmsDraft?.updatedBy || null,
    publishedAt: db.cmsPublishedAt || null,
  };
}

function cloneSnapshot(db: DatabaseSchema, source: "live" | "draft" = "live"): CmsRevisionSnapshot {
  if (source === "draft" && db.cmsDraft) {
    return {
      sections: JSON.parse(JSON.stringify(db.cmsDraft.sections)) as CmsSection[],
      pages: JSON.parse(JSON.stringify(db.cmsDraft.pages)) as CmsPage[],
      theme: JSON.parse(JSON.stringify(db.cmsDraft.theme)) as ThemeConfig,
      navigation: JSON.parse(JSON.stringify(db.cmsDraft.navigation ?? db.navigation)) as NavMenuItem[],
      footer: JSON.parse(JSON.stringify(db.cmsDraft.footer ?? db.footer)) as FooterConfig,
      offers: JSON.parse(JSON.stringify(db.cmsDraft.offers ?? db.offers)) as OfferRecord[],
      coupons: JSON.parse(JSON.stringify(db.cmsDraft.coupons ?? db.coupons)) as CouponRecord[],
      testimonials: JSON.parse(
        JSON.stringify(db.cmsDraft.testimonials ?? db.testimonials)
      ) as TestimonialRecord[],
      blogPosts: JSON.parse(JSON.stringify(db.cmsDraft.blogPosts ?? db.blogPosts)) as BlogPostRecord[],
      services: JSON.parse(JSON.stringify(db.cmsDraft.services ?? db.services)) as ServiceItem[],
      pricingPlans: JSON.parse(
        JSON.stringify(db.cmsDraft.pricingPlans ?? db.pricingPlans)
      ) as PricingPlan[],
    };
  }
  return {
    sections: JSON.parse(JSON.stringify(db.sections)) as CmsSection[],
    pages: JSON.parse(JSON.stringify(db.pages)) as CmsPage[],
    theme: JSON.parse(JSON.stringify(db.theme)) as ThemeConfig,
    navigation: JSON.parse(JSON.stringify(db.navigation)) as NavMenuItem[],
    footer: JSON.parse(JSON.stringify(db.footer)) as FooterConfig,
    offers: JSON.parse(JSON.stringify(db.offers)) as OfferRecord[],
    coupons: JSON.parse(JSON.stringify(db.coupons)) as CouponRecord[],
    testimonials: JSON.parse(JSON.stringify(db.testimonials)) as TestimonialRecord[],
    blogPosts: JSON.parse(JSON.stringify(db.blogPosts)) as BlogPostRecord[],
    services: JSON.parse(JSON.stringify(db.services)) as ServiceItem[],
    pricingPlans: JSON.parse(JSON.stringify(db.pricingPlans)) as PricingPlan[],
  };
}

function ensureDraftState(db: DatabaseSchema, actorName: string): CmsDraftState {
  if (!db.cmsDraft) {
    const snap = cloneSnapshot(db, "live");
    db.cmsDraft = {
      sections: snap.sections,
      pages: snap.pages,
      theme: snap.theme,
      navigation: snap.navigation,
      footer: snap.footer,
      offers: snap.offers,
      coupons: snap.coupons,
      testimonials: snap.testimonials,
      blogPosts: snap.blogPosts,
      services: snap.services,
      pricingPlans: snap.pricingPlans,
      updatedBy: actorName,
      updatedAt: new Date().toISOString(),
    };
  } else {
    if (!db.cmsDraft.navigation) {
      db.cmsDraft.navigation = JSON.parse(JSON.stringify(db.navigation)) as NavMenuItem[];
    }
    if (!db.cmsDraft.footer) {
      db.cmsDraft.footer = JSON.parse(JSON.stringify(db.footer)) as FooterConfig;
    }
    if (!db.cmsDraft.offers) {
      db.cmsDraft.offers = JSON.parse(JSON.stringify(db.offers)) as OfferRecord[];
    }
    if (!db.cmsDraft.coupons) {
      db.cmsDraft.coupons = JSON.parse(JSON.stringify(db.coupons)) as CouponRecord[];
    }
    if (!db.cmsDraft.testimonials) {
      db.cmsDraft.testimonials = JSON.parse(JSON.stringify(db.testimonials)) as TestimonialRecord[];
    }
    if (!db.cmsDraft.blogPosts) {
      db.cmsDraft.blogPosts = JSON.parse(JSON.stringify(db.blogPosts)) as BlogPostRecord[];
    }
    if (!db.cmsDraft.services) {
      db.cmsDraft.services = JSON.parse(JSON.stringify(db.services)) as ServiceItem[];
    }
    if (!db.cmsDraft.pricingPlans) {
      db.cmsDraft.pricingPlans = JSON.parse(JSON.stringify(db.pricingPlans)) as PricingPlan[];
    }
  }
  return db.cmsDraft;
}

function touchDraft(db: DatabaseSchema, actorName: string, ts = new Date().toISOString()): void {
  if (db.cmsDraft) {
    db.cmsDraft.updatedAt = ts;
    db.cmsDraft.updatedBy = actorName;
  }
}

function pushCmsRevision(
  db: DatabaseSchema,
  actorName: string,
  label: string,
  summary: string,
  snapshot?: CmsRevisionSnapshot
): CmsRevision {
  const entry: CmsRevision = {
    id: makeId("rev"),
    label: label.slice(0, 120),
    summary: summary.slice(0, 260),
    actorName,
    createdAt: new Date().toISOString(),
    snapshot: snapshot || cloneSnapshot(db, "live"),
  };
  db.cmsRevisions.unshift(entry);
  if (db.cmsRevisions.length > MAX_CMS_REVISIONS) {
    db.cmsRevisions = db.cmsRevisions.slice(0, MAX_CMS_REVISIONS);
  }
  if (!snapshot) {
    // New live edit starts a fresh undo branch; clear redo stack
    db.cmsRedoStack = [];
  }
  return entry;
}

function stripRevisionSnapshots(revs: CmsRevision[]): Array<Omit<CmsRevision, "snapshot">> {
  return revs.map(({ snapshot: _snap, ...meta }) => {
    void _snap;
    return meta;
  });
}

function mimeFromExt(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".ogg")) return "video/ogg";
  return "application/octet-stream";
}

function listMediaLibrary(db: DatabaseSchema): MediaAssetRecord[] {
  const metaByUrl = new Map<string, MediaAssetRecord>();
  for (const m of db.mediaAssets) {
    metaByUrl.set(m.url, m);
  }

  const results: MediaAssetRecord[] = [];
  const seenUrls = new Set<string>();

  // 1. Uploaded images & videos in public/uploads/
  if (fs.existsSync(PUBLIC_UPLOADS_DIR)) {
    const files = fs.readdirSync(PUBLIC_UPLOADS_DIR);
    for (const filename of files) {
      const isImg = /\.(png|jpe?g|webp)$/i.test(filename);
      const isVid = /\.(mp4|webm|ogg)$/i.test(filename);
      if (!isImg && !isVid) continue;
      const fullPath = resolveSafeChildPath(PUBLIC_UPLOADS_DIR, filename);
      if (!fullPath || !fs.existsSync(fullPath)) continue;
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const url = `/uploads/${filename}`;
      seenUrls.add(url);
      const existing = metaByUrl.get(url);
      if (existing) {
        results.push({
          ...existing,
          mediaKind: isVid ? "video" : "image",
          folder: existing.folder || (isVid ? "Videos" : "General"),
          sizeBytes: stat.size,
          isProtected: false,
        });
      } else {
        results.push({
          id: `med_${Buffer.from(filename).toString("hex").slice(0, 12)}`,
          filename,
          url,
          label: filename.replace(/\.(png|jpe?g|webp|mp4|webm|ogg)$/i, "").replace(/[_-]+/g, " "),
          altText: "",
          tag: isVid ? "video" : "general",
          mediaKind: isVid ? "video" : "image",
          folder: isVid ? "Videos" : "General",
          mimeType: mimeFromExt(filename),
          sizeBytes: stat.size,
          isProtected: false,
          createdAt: stat.birthtime.toISOString(),
        });
      }
    }
  }

  // 2. Protected brand assets in public/assets/aistudio/
  const brandMeta: Record<string, { label: string; altText: string }> = {
    "IMG_20261223_213523_c17af352.jpg": {
      label: "Official MS Brand Logo",
      altText: "SHAHBAZ TECH LABS official MS logo",
    },
    "file_00000000184881f48ae204b19038c63e_7f894882.png": {
      label: "Founder Profile Photo (MD SHAHBAZ)",
      altText: "MD SHAHBAZ, Founder & CEO of SHAHBAZ TECH LABS",
    },
    "MY_QR_PAGE_AccountQRCodeState_Bank_of_India_-_2259_LIGHT_THEME_97893562.png": {
      label: "Official UPI QR Code (SBI)",
      altText: "SHAHBAZ TECH LABS official UPI payment QR code",
    },
  };
  if (fs.existsSync(PUBLIC_AISTUDIO_DIR)) {
    const files = fs.readdirSync(PUBLIC_AISTUDIO_DIR);
    for (const filename of files) {
      if (!/\.(png|jpe?g|webp)$/i.test(filename)) continue;
      const fullPath = resolveSafeChildPath(PUBLIC_AISTUDIO_DIR, filename);
      if (!fullPath || !fs.existsSync(fullPath)) continue;
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const url = `/assets/aistudio/${filename}`;
      if (seenUrls.has(url)) continue;
      const existing = metaByUrl.get(url);
      const bm = brandMeta[filename];
      results.push({
        id: existing?.id || `brand_${Buffer.from(filename).toString("hex").slice(0, 12)}`,
        filename,
        url,
        label: existing?.label || bm?.label || filename,
        altText: existing?.altText || bm?.altText || "",
        tag: existing?.tag || "brand",
        mediaKind: "image",
        folder: existing?.folder || "Brand Assets",
        mimeType: mimeFromExt(filename),
        sizeBytes: stat.size,
        isProtected: true,
        createdAt: existing?.createdAt || stat.birthtime.toISOString(),
      });
    }
  }

  // 3. Cloudinary-hosted (and other remote HTTPS) assets tracked in database mediaAssets
  for (const rec of db.mediaAssets) {
    if (!rec || !rec.url || seenUrls.has(rec.url)) continue;
    if (rec.url.startsWith("/assets/aistudio/") || rec.url.startsWith("/uploads/")) continue;
    if (!isSafeHttpUrl(rec.url)) continue;
    const isVid =
      rec.mediaKind === "video" ||
      (typeof rec.mimeType === "string" && rec.mimeType.startsWith("video/")) ||
      /\.(mp4|webm|ogg)(?:$|\?)/i.test(rec.url);
    seenUrls.add(rec.url);
    results.push({
      ...rec,
      mediaKind: isVid ? "video" : "image",
      folder: rec.folder || (isVid ? "Videos" : "General"),
      isProtected: false,
      createdAt: rec.createdAt || new Date(0).toISOString(),
    });
  }

  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function buildSanitizedBackupPayload(db: DatabaseSchema, exportedBy: string) {
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    exportedBy,
    brand: "SHAHBAZ TECH LABS",
    users: db.users.map(toPublicUser),
    settings: db.settings,
    sections: db.sections,
    pages: db.pages,
    theme: db.theme,
    mediaAssets: db.mediaAssets,
    cmsRevisions: db.cmsRevisions.slice(0, 20),
    cmsPublishedAt: db.cmsPublishedAt,
    navigation: db.navigation,
    footer: db.footer,
    offers: db.offers,
    coupons: db.coupons,
    testimonials: db.testimonials,
    blogPosts: db.blogPosts,
    services: db.services,
    pricingPlans: db.pricingPlans,
    portfolio: db.portfolio,
    enquiries: db.enquiries,
    projects: db.projects,
    invoices: db.invoices,
    payments: db.payments.map(toPublicPayment),
    chatbotKb: db.chatbotKb,
    notifications: db.notifications,
    auditLogs: db.auditLogs,
    invoiceSeq: db.invoiceSeq,
  };
}

function listServerBackups(): ServerBackupInfo[] {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  const entries: ServerBackupInfo[] = [];
  for (const filename of fs.readdirSync(BACKUPS_DIR)) {
    if (!/^[a-zA-Z0-9._-]+\.json$/.test(filename)) continue;
    const full = resolveSafeChildPath(BACKUPS_DIR, filename);
    if (!full || !fs.existsSync(full)) continue;
    const stat = fs.statSync(full);
    if (!stat.isFile()) continue;
    entries.push({
      filename,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    });
  }
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function writeServerBackupFile(db: DatabaseSchema, exportedBy: string, prefix = "db.backup"): ServerBackupInfo {
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true, mode: 0o700 });
  }
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const safePrefix = prefix.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24) || "db.backup";
  const filename = `${safePrefix}.${stamp}_${crypto.randomBytes(2).toString("hex")}.json`;
  const target = resolveSafeChildPath(BACKUPS_DIR, filename);
  if (!target) {
    throw new Error("Invalid backup path.");
  }
  const payload = JSON.stringify(buildSanitizedBackupPayload(db, exportedBy), null, 2);
  const tmpPath = `${target}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(tmpPath, payload, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmpPath, target);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore temp cleanup failure
    }
    throw err;
  }
  return {
    filename,
    sizeBytes: Buffer.byteLength(payload, "utf8"),
    createdAt: new Date().toISOString(),
  };
}

// Simple sliding-window rate limiter with bounded memory cleanup.
const MAX_RATE_BUCKETS = 10_000;
const MAX_RATE_WINDOW_MS = 15 * 60_000;
const rateBuckets = new Map<string, number[]>();
const rateCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, hits] of rateBuckets.entries()) {
    const active = hits.filter((t) => now - t < MAX_RATE_WINDOW_MS);
    if (active.length === 0) rateBuckets.delete(key);
    else if (active.length !== hits.length) rateBuckets.set(key, active);
  }
}, 10 * 60_000);
rateCleanupTimer.unref();

function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "local";
    const bucketKey = `${keyPrefix}:${ip}`;
    const now = Date.now();
    if (rateBuckets.size >= MAX_RATE_BUCKETS && !rateBuckets.has(bucketKey)) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey) rateBuckets.delete(oldestKey);
    }
    const hits = (rateBuckets.get(bucketKey) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({
        error: "Too many requests. Please wait a moment and try again.",
      });
      return;
    }
    hits.push(now);
    rateBuckets.set(bucketKey, hits);
    next();
  };
}

// Precomputed dummy password hash for uniform login timing when an account is not found.
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(24).toString("hex"));

function pruneStaleResetTokens(db: DatabaseSchema): void {
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  db.passwordResetTokens = db.passwordResetTokens.filter((rec) => {
    if (rec.usedAt) {
      const usedMs = Date.parse(rec.usedAt);
      return !Number.isNaN(usedMs) && usedMs > cutoffMs;
    }
    const expMs = Date.parse(rec.expiresAt);
    return !Number.isNaN(expMs) && expMs > cutoffMs;
  });
}

// Helper to initialize Gemini AI client on server only.
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// Extract bearer token from Authorization header.
function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return "";
  return header.slice(7).trim();
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authToken?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const session = resolveSession(token);
  if (!session) {
    res.status(401).json({ error: "Please sign in to continue." });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === session.userId && u.isActive);
  if (!user) {
    revokeSession(token);
    res.status(401).json({ error: "Session expired. Please sign in again." });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function resolveOptionalUser(req: Request, db: DatabaseSchema): StoredUser | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = resolveSession(token);
  if (!session) return null;
  return db.users.find((u) => u.id === session.userId && u.isActive) || null;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.authUser || req.authUser.role !== "ADMIN") {
      if (req.authUser) {
        const db = loadDb();
        addAuditLog(
          db,
          req.authUser.name,
          "RBAC_DENIED",
          "AUTH",
          req.authUser.id,
          `Denied access to ${req.path}`
        );
        saveDb(db);
      }
      res.status(403).json({ error: "Master Admin access required." });
      return;
    }
    next();
  });
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || "").trim();
}

// ---------- Health & Public Bootstrap ----------

app.get("/api/health", (_req: Request, res: Response) => {
  const db = loadDb();
  const mongoOk = isMongoConnected();
  res.json({
    status: "ok",
    app: "SHAHBAZ TECH LABS",
    database: mongoOk ? "connected (MongoDB Atlas)" : "reconnecting (resilient cache active)",
    mongoConnected: mongoOk,
    sectionsCount: db.sections.length,
    portfolioDemosCount: db.portfolio.length,
    aiConfigured: Boolean(getGeminiClient()),
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/public/bootstrap", (_req: Request, res: Response) => {
  const db = loadDb();
  const hasAdmin = db.users.some((u) => u.role === "ADMIN");
  const publishedPages = [...db.pages]
    .filter((p) => p.status === "PUBLISHED")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const seoByPage: Record<string, PageSeoSettings> = {};
  for (const p of publishedPages) {
    seoByPage[p.slug] = p.seo;
  }
  res.json({
    settings: db.settings,
    sections: [...db.sections].sort((a, b) => a.sortOrder - b.sortOrder),
    pages: publishedPages,
    theme: db.theme,
    seoByPage,
    cmsPublishedAt: db.cmsPublishedAt,
    services: [...db.services].filter((s) => s.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    pricingPlans: [...db.pricingPlans]
      .filter((p) => p.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    portfolio: [...db.portfolio]
      .filter((p) => p.isPublished && (!p.projectStatus || p.projectStatus === "PUBLISHED"))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => ({
        ...p,
        priceInr: p.showPricePublicly ? p.priceInr : undefined,
        paymentStatus: undefined,
        projectFiles: undefined,
      })),
    chatbotKb: db.chatbotKb.filter((k) => k.isActive),
    offers: db.offers.filter((o) => o.isActive),
    testimonials: [...db.testimonials]
      .filter((t) => t.isPublished)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    blogPosts: [...db.blogPosts]
      .filter((b) => b.status === "PUBLISHED")
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    navigation: [...db.navigation].sort((a, b) => a.sortOrder - b.sortOrder),
    footer: db.footer,
    authStatus: {
      hasAdmin,
      envAdminConfigured: Boolean(getEnvAdminPasscode()),
      aiConfigured: Boolean(getGeminiClient()),
    },
  });
});

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toSitemapDate(iso?: string): string | null {
  if (!iso || typeof iso !== "string") return null;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

function resolveCanonicalBaseUrl(): string {
  const configured = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // fall through to canonical production origin
    }
  }
  return "https://shahbaz-tech-labs.onrender.com";
}

app.get("/sitemap.xml", (_req: Request, res: Response) => {
  const db = loadDb();
  const baseUrl = resolveCanonicalBaseUrl();
  const excludedSlugs = new Set([
    "admin",
    "portal",
    "client",
    "login",
    "api",
    "assets",
    "uploads",
    "pay",
    "upi",
  ]);
  const systemMeta: Record<string, { path: string; changefreq: string; priority: string }> = {
    home: { path: "/", changefreq: "weekly", priority: "1.0" },
    services: { path: "/services", changefreq: "weekly", priority: "0.9" },
    portfolio: { path: "/portfolio", changefreq: "weekly", priority: "0.9" },
    pricing: { path: "/pricing", changefreq: "monthly", priority: "0.8" },
    about: { path: "/about", changefreq: "monthly", priority: "0.8" },
    contact: { path: "/contact", changefreq: "monthly", priority: "0.8" },
    blog: { path: "/blog", changefreq: "weekly", priority: "0.7" },
    payment: { path: "/payment", changefreq: "monthly", priority: "0.5" },
  };

  interface SitemapEntry {
    loc: string;
    lastmod: string | null;
    changefreq: string;
    priority: string;
  }

  const seenLocs = new Set<string>();
  const entries: SitemapEntry[] = [];
  const pushEntry = (
    pathname: string,
    lastmod: string | null,
    changefreq: string,
    priority: string
  ) => {
    const loc = `${baseUrl}${pathname}`;
    if (seenLocs.has(loc)) return;
    seenLocs.add(loc);
    entries.push({ loc, lastmod, changefreq, priority });
  };

  // Published canonical system & custom CMS pages (exclude noIndex and private slugs)
  const publishedPages = [...db.pages]
    .filter((p) => p.status === "PUBLISHED" && !p.seo?.noIndex)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  for (const page of publishedPages) {
    const slug = (page.slug || "").trim().toLowerCase();
    if (!slug || excludedSlugs.has(slug)) continue;
    const lastmod = toSitemapDate(page.updatedAt) || toSitemapDate(db.cmsPublishedAt);
    if (page.isSystemPage && systemMeta[slug]) {
      const meta = systemMeta[slug];
      pushEntry(meta.path, lastmod, meta.changefreq, meta.priority);
    } else if (!page.isSystemPage && !RESERVED_PAGE_SLUGS.has(slug)) {
      pushEntry(`/page/${encodeURIComponent(slug)}`, lastmod, "monthly", "0.7");
    }
  }

  // Built-in public legal & policy pages
  const policyMod = toSitemapDate(db.cmsPublishedAt);
  pushEntry("/privacy-policy", policyMod, "yearly", "0.4");
  pushEntry("/terms", policyMod, "yearly", "0.4");
  pushEntry("/refund-policy", policyMod, "yearly", "0.4");

  // Published blog posts
  const publishedPosts = [...db.blogPosts]
    .filter((b) => b.status === "PUBLISHED" && b.slug)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  for (const post of publishedPosts) {
    const slug = post.slug.trim().toLowerCase();
    if (!slug) continue;
    pushEntry(
      `/blog/${encodeURIComponent(slug)}`,
      toSitemapDate(post.updatedAt) || toSitemapDate(post.publishedAt),
      "monthly",
      "0.7"
    );
  }

  // Published portfolio projects (concept demos & published completed projects)
  const publishedPortfolio = [...db.portfolio]
    .filter(
      (p) =>
        p.slug &&
        p.isPublished &&
        (!p.projectStatus || p.projectStatus === "PUBLISHED")
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
  for (const item of publishedPortfolio) {
    const slug = item.slug.trim().toLowerCase();
    if (!slug) continue;
    pushEntry(
      `/project/${encodeURIComponent(slug)}`,
      toSitemapDate(db.cmsPublishedAt),
      "monthly",
      "0.6"
    );
  }

  const urlsXml = entries
    .map((entry) => {
      const parts = [`    <loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod) {
        parts.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      }
      parts.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
      parts.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
      return `  <url>\n${parts.join("\n")}\n  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
  res.status(200);
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(xml);
});

app.get("/robots.txt", (_req: Request, res: Response) => {
  const baseUrl = resolveCanonicalBaseUrl();
  const robotsTxt = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /portal",
    "Disallow: /client",
    "Disallow: /api/",
    "",
    `Sitemap: ${baseUrl}/sitemap.xml`,
    "",
  ].join("\n");
  res.status(200);
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(robotsTxt);
});

interface ResolvedRouteSeo {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  ogType: "website" | "article";
  ogImage: string;
  robots: string;
  noIndex: boolean;
  jsonLd: Record<string, unknown> | null;
}

function buildOrgJsonLd(baseUrl: string): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": `${baseUrl}/#organization`,
    name: "SHAHBAZ TECH LABS",
    slogan: "Innovating Ideas. Building the Future.",
    url: `${baseUrl}/`,
    logo: `${baseUrl}/assets/aistudio/IMG_20261223_213523_c17af352.jpg`,
    email: "Mdshahbaz8016252377@gmail.com",
    telephone: "+91 8016252377",
    founder: {
      "@type": "Person",
      name: "MD SHAHBAZ",
      jobTitle: "Founder & CEO",
      sameAs: ["https://www.linkedin.com/in/mohammad-shahbaz-847184236/"],
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: "Alam Nagar, Sahi Road, Burnpur",
      addressLocality: "Asansol",
      addressRegion: "West Bengal",
      postalCode: "713325",
      addressCountry: "IN",
    },
    sameAs: [
      "https://www.instagram.com/shahbazcontentstudio?evlk=MWZsejE4ZDQ0aDUybg==",
      "https://www.linkedin.com/in/mohammad-shahbaz-847184236/",
    ],
  };
}

function resolveRouteSeo(pathname: string): ResolvedRouteSeo {
  const db = loadDb();
  const baseUrl = resolveCanonicalBaseUrl();
  const defaultOg = `${baseUrl}/assets/aistudio/IMG_20261223_213523_c17af352.jpg`;
  const clean = pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const orgNode = buildOrgJsonLd(baseUrl);

  const toAbs = (raw?: string): string => {
    if (!raw) return defaultOg;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith("/")) return `${baseUrl}${raw}`;
    return defaultOg;
  };

  // Private routes: strictly noindex, nofollow
  if (clean === "/admin" || clean.startsWith("/admin/")) {
    return {
      title: "Admin Console | SHAHBAZ TECH LABS",
      description: "Private administration console for SHAHBAZ TECH LABS.",
      keywords: "",
      canonicalUrl: "",
      ogType: "website",
      ogImage: defaultOg,
      robots: "noindex, nofollow",
      noIndex: true,
      jsonLd: null,
    };
  }
  if (clean === "/portal" || clean.startsWith("/portal/") || clean === "/client" || clean.startsWith("/client/")) {
    return {
      title: "Client Portal & Login | SHAHBAZ TECH LABS",
      description: "Private client dashboard and login portal for SHAHBAZ TECH LABS.",
      keywords: "",
      canonicalUrl: "",
      ogType: "website",
      ogImage: defaultOg,
      robots: "noindex, nofollow",
      noIndex: true,
      jsonLd: null,
    };
  }

  // Individual published blog posts
  if (clean.startsWith("/blog/")) {
    const slug = clean.slice("/blog/".length).split("/")[0];
    const post = db.blogPosts.find((b) => b.slug.toLowerCase() === slug && b.status === "PUBLISHED");
    if (post) {
      const canonicalUrl = `${baseUrl}/blog/${encodeURIComponent(post.slug)}`;
      return {
        title: `${post.titleEn} | SHAHBAZ TECH LABS`,
        description: (post.excerptEn || "").slice(0, 160),
        keywords: post.category || "web development blog, SHAHBAZ TECH LABS",
        canonicalUrl,
        ogType: "article",
        ogImage: toAbs(post.coverImageUrl),
        robots: "index, follow",
        noIndex: false,
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            orgNode,
            {
              "@type": "BlogPosting",
              headline: post.titleEn,
              description: post.excerptEn,
              url: canonicalUrl,
              datePublished: post.publishedAt,
              dateModified: post.updatedAt || post.publishedAt,
              author: { "@type": "Person", name: post.authorName || "MD SHAHBAZ" },
              publisher: { "@id": `${baseUrl}/#organization` },
            },
          ],
        },
      };
    }
  }

  // Individual published portfolio projects
  if (clean.startsWith("/project/")) {
    const slug = clean.slice("/project/".length).split("/")[0];
    const proj = db.portfolio.find(
      (p) =>
        (p.slug.toLowerCase() === slug || p.id.toLowerCase() === slug) &&
        p.isPublished &&
        (!p.projectStatus || p.projectStatus === "PUBLISHED")
    );
    if (proj) {
      const canonicalUrl = `${baseUrl}/project/${encodeURIComponent(proj.slug)}`;
      return {
        title: `${proj.titleEn} | SHAHBAZ TECH LABS`,
        description: (proj.summaryEn || "").slice(0, 160),
        keywords: [proj.projectCategory || proj.category, ...proj.techStack].join(", "),
        canonicalUrl,
        ogType: "website",
        ogImage: toAbs(proj.thumbnailUrl),
        robots: "index, follow",
        noIndex: false,
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            orgNode,
            {
              "@type": "CreativeWork",
              name: proj.titleEn,
              description: proj.summaryEn,
              url: canonicalUrl,
              creator: { "@id": `${baseUrl}/#organization` },
              keywords: proj.techStack.join(", "),
            },
          ],
        },
      };
    }
  }

  // Custom published CMS pages
  if (clean.startsWith("/page/")) {
    const slug = clean.slice("/page/".length).split("/")[0];
    const page = db.pages.find((p) => p.slug.toLowerCase() === slug && !p.isSystemPage && p.status === "PUBLISHED");
    if (page) {
      const canonicalUrl = page.seo?.canonicalUrl && /^https?:\/\//i.test(page.seo.canonicalUrl)
        ? page.seo.canonicalUrl
        : `${baseUrl}/page/${encodeURIComponent(page.slug)}`;
      const isNoIndex = Boolean(page.seo?.noIndex);
      return {
        title: page.seo?.metaTitleEn || `${page.titleEn} | SHAHBAZ TECH LABS`,
        description: page.seo?.metaDescriptionEn || `${page.titleEn} — SHAHBAZ TECH LABS.`,
        keywords: isNoIndex ? "" : page.seo?.keywords || "",
        canonicalUrl: isNoIndex ? "" : canonicalUrl,
        ogType: "website",
        ogImage: toAbs(page.seo?.ogImageUrl),
        robots: isNoIndex ? "noindex, nofollow" : "index, follow",
        noIndex: isNoIndex,
        jsonLd: isNoIndex
          ? null
          : {
              "@context": "https://schema.org",
              "@graph": [
                orgNode,
                {
                  "@type": "BreadcrumbList",
                  itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
                    { "@type": "ListItem", position: 2, name: page.titleEn, item: canonicalUrl },
                  ],
                },
              ],
            },
      };
    }
  }

  // Canonical mapping for known system pages & aliases
  let slugKey = "home";
  let canonicalPath = "/";
  let isAlias = false;

  if (clean === "/") {
    slugKey = "home";
    canonicalPath = "/";
  } else if (clean === "/services") {
    slugKey = "services";
    canonicalPath = "/services";
  } else if (clean === "/portfolio") {
    slugKey = "portfolio";
    canonicalPath = "/portfolio";
  } else if (clean === "/project" || clean === "/project-vault") {
    slugKey = "portfolio";
    canonicalPath = "/portfolio";
    isAlias = true;
  } else if (clean === "/pricing") {
    slugKey = "pricing";
    canonicalPath = "/pricing";
  } else if (clean === "/payment") {
    slugKey = "payment";
    canonicalPath = "/payment";
  } else if (clean === "/pay" || clean === "/upi") {
    slugKey = "payment";
    canonicalPath = "/payment";
    isAlias = true;
  } else if (clean === "/about") {
    slugKey = "about";
    canonicalPath = "/about";
  } else if (clean === "/contact") {
    slugKey = "contact";
    canonicalPath = "/contact";
  } else if (clean === "/blog") {
    slugKey = "blog";
    canonicalPath = "/blog";
  } else if (
    clean === "/privacy-policy" ||
    clean === "/privacy" ||
    clean === "/terms" ||
    clean === "/terms-and-conditions" ||
    clean === "/refund-policy" ||
    clean === "/refund" ||
    clean === "/cancellation-policy"
  ) {
    const isPrivacy = clean === "/privacy-policy" || clean === "/privacy";
    const isTerms = clean === "/terms" || clean === "/terms-and-conditions";
    const legalPath = isPrivacy ? "/privacy-policy" : isTerms ? "/terms" : "/refund-policy";
    const isAliasLegal = clean !== legalPath;
    const title = isPrivacy
      ? "Privacy Policy | SHAHBAZ TECH LABS"
      : isTerms
        ? "Terms & Conditions | SHAHBAZ TECH LABS"
        : "Refund, Cancellation & Payment Policy | SHAHBAZ TECH LABS";
    const description = isPrivacy
      ? "How SHAHBAZ TECH LABS handles contact enquiries, client portal records, local language settings, and manual payment proofs."
      : isTerms
        ? "Terms for using the SHAHBAZ TECH LABS website, interactive concept demos, project estimates, and client portal."
        : "Details on manual INR UPI/bank transfer verification, third-party costs, and cancellation/refund requests at SHAHBAZ TECH LABS.";
    const canonicalUrl = `${baseUrl}${legalPath}`;
    return {
      title,
      description,
      keywords: "SHAHBAZ TECH LABS, policy, India web development",
      canonicalUrl,
      ogType: "website",
      ogImage: defaultOg,
      robots: isAliasLegal ? "noindex, follow" : "index, follow",
      noIndex: false,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          orgNode,
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
              { "@type": "ListItem", position: 2, name: title.split("|")[0].trim(), item: canonicalUrl },
            ],
          },
        ],
      },
    };
  } else {
    // Unknown route fallback: avoid indexing duplicate SPA shells
    const homePage = db.pages.find((p) => p.slug === "home");
    return {
      title: homePage?.seo?.metaTitleEn || "SHAHBAZ TECH LABS | Web Development Agency in India",
      description:
        homePage?.seo?.metaDescriptionEn ||
        "Innovating Ideas. Building the Future. Web development agency in Asansol, India building responsive websites, bilingual CMS, client portals, and INR billing.",
      keywords: "",
      canonicalUrl: `${baseUrl}/`,
      ogType: "website",
      ogImage: defaultOg,
      robots: "noindex, follow",
      noIndex: true,
      jsonLd: null,
    };
  }

  const sysPage = db.pages.find((p) => p.slug === slugKey);
  const seo = sysPage?.seo;
  const pageIsNoIndex = Boolean(seo?.noIndex) || sysPage?.status !== "PUBLISHED";
  const canonicalUrl =
    seo?.canonicalUrl && /^https?:\/\//i.test(seo.canonicalUrl)
      ? seo.canonicalUrl
      : `${baseUrl}${canonicalPath}`;
  const title = seo?.metaTitleEn || "SHAHBAZ TECH LABS | Web Development Agency in India";
  const description =
    seo?.metaDescriptionEn ||
    "Innovating Ideas. Building the Future. Web development agency in Asansol, India building responsive websites, bilingual CMS, client portals, and INR billing.";
  const robots = pageIsNoIndex ? "noindex, nofollow" : isAlias ? "noindex, follow" : "index, follow";

  const jsonLd: Record<string, unknown> | null = pageIsNoIndex
    ? null
    : slugKey === "home"
      ? {
          "@context": "https://schema.org",
          "@graph": [
            orgNode,
            {
              "@type": "WebSite",
              "@id": `${baseUrl}/#website`,
              name: "SHAHBAZ TECH LABS",
              alternateName: ["Shahbaz Tech Labs"],
              url: `${baseUrl}/`,
              inLanguage: ["en-IN", "hi-IN"],
              publisher: { "@id": `${baseUrl}/#organization` },
            },
          ],
        }
      : {
          "@context": "https://schema.org",
          "@graph": [
            orgNode,
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: title.split("|")[0].trim() || slugKey,
                  item: canonicalUrl,
                },
              ],
            },
          ],
        };

  return {
    title,
    description,
    keywords: pageIsNoIndex ? "" : seo?.keywords || "",
    canonicalUrl: pageIsNoIndex ? "" : canonicalUrl,
    ogType: "website",
    ogImage: toAbs(seo?.ogImageUrl),
    robots,
    noIndex: pageIsNoIndex || isAlias,
    jsonLd,
  };
}

function injectSeoIntoHtml(template: string, seo: ResolvedRouteSeo): string {
  const esc = escapeXml;
  let html = template;

  // Remove previously injected tags (never touch google-site-verification)
  html = html.replace(/<title>[\s\S]*?<\/title>/i, "");
  html = html.replace(/<meta\s[^>]*name="(?:description|keywords|robots|twitter:[^"]+)"[^>]*\/?>/gi, "");
  html = html.replace(/<meta\s[^>]*property="og:[^"]+"[^>]*\/?>/gi, "");
  html = html.replace(/<link\s[^>]*rel="canonical"[^>]*\/?>/gi, "");
  html = html.replace(/<script\s[^>]*id="stl-jsonld"[^>]*>[\s\S]*?<\/script>/gi, "");

  const tags: string[] = [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
  ];
  if (seo.keywords) {
    tags.push(`<meta name="keywords" content="${esc(seo.keywords)}" />`);
  }
  tags.push(`<meta name="robots" content="${esc(seo.robots)}" />`);
  if (seo.canonicalUrl) {
    tags.push(`<link rel="canonical" href="${esc(seo.canonicalUrl)}" />`);
  }
  tags.push(
    `<meta property="og:site_name" content="SHAHBAZ TECH LABS" />`,
    `<meta property="og:type" content="${esc(seo.ogType)}" />`,
    `<meta property="og:locale" content="en_IN" />`
  );
  if (seo.canonicalUrl) {
    tags.push(`<meta property="og:url" content="${esc(seo.canonicalUrl)}" />`);
  }
  tags.push(
    `<meta property="og:title" content="${esc(seo.title)}" />`,
    `<meta property="og:description" content="${esc(seo.description)}" />`,
    `<meta property="og:image" content="${esc(seo.ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(seo.title)}" />`,
    `<meta name="twitter:description" content="${esc(seo.description)}" />`,
    `<meta name="twitter:image" content="${esc(seo.ogImage)}" />`
  );
  if (seo.jsonLd) {
    const safeJson = JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c");
    tags.push(`<script id="stl-jsonld" type="application/ld+json">${safeJson}</script>`);
  }

  return html.replace(/<\/head>/i, `    ${tags.join("\n    ")}\n  </head>`);
}

// Public read-only coupon validator (never exposes disabled or full coupon lists)
app.post(
  "/api/public/validate-coupon",
  rateLimit("coupon", 25, 60_000),
  (req: Request, res: Response) => {
    const schema = z.object({
      code: z.string().trim().min(2).max(40),
      orderAmountInr: z.number().min(0).max(50_000_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid coupon code and order amount." });
      return;
    }
    const db = loadDb();
    const codeUpper = parsed.data.code.toUpperCase();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === codeUpper);
    if (!coupon || !coupon.isActive) {
      res.status(404).json({ valid: false, error: "Invalid or inactive coupon code." });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    if (coupon.expiresAt && today > coupon.expiresAt) {
      res.status(400).json({ valid: false, error: "This coupon code has expired." });
      return;
    }
    if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ valid: false, error: "This coupon has reached its usage limit." });
      return;
    }
    if (parsed.data.orderAmountInr < coupon.minOrderInr) {
      res.status(400).json({
        valid: false,
        error: `Minimum order value for ${coupon.code} is ₹${coupon.minOrderInr.toLocaleString("en-IN")}.`,
      });
      return;
    }
    const orderAmt = Math.round(parsed.data.orderAmountInr);
    const discountInr =
      coupon.discountType === "PERCENTAGE"
        ? Math.min(orderAmt, Math.round((orderAmt * Math.min(95, coupon.discountValue)) / 100))
        : Math.min(orderAmt, Math.round(coupon.discountValue));
    res.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountInr,
      finalAmountInr: Math.max(0, orderAmt - discountInr),
      descriptionEn: coupon.descriptionEn,
      descriptionHi: coupon.descriptionHi,
    });
  }
);

// ---------- Authentication & First-Run Admin Claim ----------

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().default(""),
  companyName: z.string().trim().max(120).optional().default(""),
  password: z.string().min(8).max(128),
  preferredLang: z.enum(["en", "hi"]).optional().default("en"),
});

app.post(
  "/api/auth/register",
  rateLimit("register", 15, 60_000),
  (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input." });
      return;
    }
    const db = loadDb();
    const emailLower = parsed.data.email.toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === emailLower)) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }

    const user: StoredUser = {
      id: makeId("usr"),
      name: parsed.data.name,
      email: emailLower,
      phone: parsed.data.phone,
      companyName: parsed.data.companyName,
      gstNumber: "",
      address: "",
      role: "CLIENT",
      preferredLang: parsed.data.preferredLang,
      isActive: true,
      passwordHash: hashPassword(parsed.data.password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    addNotification(
      db,
      user.id,
      "Welcome to SHAHBAZ TECH LABS",
      "शहबाज़ टेक लैब्स में आपका स्वागत है",
      "Your client portal account is ready. Track projects, view INR invoices, and submit enquiries anytime.",
      "आपका क्लाइंट पोर्टल खाता तैयार है। प्रोजेक्ट ट्रैक करें, INR चालान देखें और पूछताछ भेजें।"
    );
    const admins = db.users.filter((u) => u.role === "ADMIN");
    for (const adm of admins) {
      addNotification(
        db,
        adm.id,
        "New Client Registered",
        "नया क्लाइंट पंजीकृत",
        `${user.name} (${user.email}) created a client account.`,
        `${user.name} (${user.email}) ने नया क्लाइंट खाता बनाया।`
      );
    }
    addAuditLog(db, user.name, "REGISTER_CLIENT", "USER", user.id, `Registered ${user.email}`);
    saveDb(db);

    const token = createSession(user.id, user.role);
    res.status(201).json({ token, user: toPublicUser(user) });
  }
);

const claimAdminSchema = z.object({
  name: z.string().trim().min(2).max(100).default("MD SHAHBAZ"),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
});

// One-time bootstrap claim when ADMIN_PASSCODE env is unset and no ADMIN exists yet.
app.post(
  "/api/auth/claim-admin",
  rateLimit("claim", 10, 60_000),
  (req: Request, res: Response) => {
    if (getEnvAdminPasscode()) {
      res.status(403).json({
        error: "Admin access is managed via server passcode configuration.",
      });
      return;
    }
    const db = loadDb();
    if (db.users.some((u) => u.role === "ADMIN")) {
      res.status(409).json({
        error: "Master Admin account has already been claimed.",
      });
      return;
    }
    const parsed = claimAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input." });
      return;
    }

    const emailLower = parsed.data.email.toLowerCase();
    const adminUser: StoredUser = {
      id: makeId("adm"),
      name: parsed.data.name,
      email: emailLower,
      designation: "Founder & CEO",
      photoUrl: "/assets/aistudio/file_00000000184881f48ae204b19038c63e_7f894882.png",
      phone: "+91 8016252377",
      companyName: "SHAHBAZ TECH LABS",
      gstNumber: "",
      address: "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India.",
      role: "ADMIN",
      preferredLang: "en",
      isActive: true,
      passwordHash: hashPassword(parsed.data.password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(adminUser);
    addAuditLog(
      db,
      adminUser.name,
      "CLAIM_MASTER_ADMIN",
      "USER",
      adminUser.id,
      "Initial Master Admin account created."
    );
    saveDb(db);

    const token = createSession(adminUser.id, adminUser.role);
    res.status(201).json({ token, user: toPublicUser(adminUser) });
  }
);

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

app.post(
  "/api/auth/login",
  rateLimit("login", 25, 60_000),
  (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid email and password." });
      return;
    }
    const db = loadDb();
    const emailLower = parsed.data.email.toLowerCase();
    const ip = req.ip || req.socket.remoteAddress || "local";

    const lockedMs = getLockoutRemainingMs(emailLower, ip);
    if (lockedMs > 0) {
      const mins = Math.ceil(lockedMs / 60_000);
      res.status(429).json({
        error: `Account temporarily locked due to failed attempts. Try again in ${mins} minute(s).`,
      });
      return;
    }

    const envPasscode = getEnvAdminPasscode();

    // If ADMIN_PASSCODE is configured, allow override login for admin account.
    if (envPasscode && safeEqualStrings(parsed.data.password, envPasscode)) {
      let adminUser = db.users.find((u) => u.role === "ADMIN");
      if (!adminUser) {
        adminUser = {
          id: makeId("adm"),
          name: "MD SHAHBAZ",
          email: emailLower,
          designation: "Founder & CEO",
          photoUrl: "/assets/aistudio/file_00000000184881f48ae204b19038c63e_7f894882.png",
          phone: "+91 8016252377",
          companyName: "SHAHBAZ TECH LABS",
          gstNumber: "",
          address: "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India.",
          role: "ADMIN",
          preferredLang: "en",
          isActive: true,
          passwordHash: hashPassword(envPasscode),
          createdAt: new Date().toISOString(),
        };
        db.users.push(adminUser);
      }
      if (adminUser.email.toLowerCase() === emailLower && adminUser.isActive) {
        clearFailedLogins(emailLower, ip);
        adminUser.lastLoginAt = new Date().toISOString();
        addAuditLog(db, adminUser.name, "LOGIN_SUCCESS", "USER", adminUser.id, "Master Admin login");
        saveDb(db);
        const token = createSession(adminUser.id, adminUser.role);
        res.json({ token, user: toPublicUser(adminUser) });
        return;
      }
    }

    const user = db.users.find((u) => u.email.toLowerCase() === emailLower && u.isActive);
    const passwordMatches = user
      ? verifyPassword(parsed.data.password, user.passwordHash)
      : (verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH), false);
    if (!user || !passwordMatches) {
      const locked = recordFailedLogin(emailLower, ip);
      addAuditLog(
        db,
        emailLower,
        locked ? "LOGIN_LOCKED" : "LOGIN_FAILED",
        "AUTH",
        user?.id || "unknown",
        locked ? "Temporary lockout triggered after 5 failed attempts." : "Invalid credentials."
      );
      saveDb(db);
      res.status(locked ? 429 : 401).json({
        error: locked
          ? "Too many failed login attempts. Account temporarily locked for 15 minutes."
          : "Invalid email or password.",
      });
      return;
    }

    clearFailedLogins(emailLower, ip);
    user.lastLoginAt = new Date().toISOString();
    addAuditLog(db, user.name, "LOGIN_SUCCESS", "USER", user.id, `Signed in (${user.role})`);
    saveDb(db);
    const token = createSession(user.id, user.role);
    res.json({ token, user: toPublicUser(user) });
  }
);

app.post("/api/auth/logout", (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const session = resolveSession(token);
  if (session) {
    const db = loadDb();
    const user = db.users.find((u) => u.id === session.userId);
    if (user) {
      addAuditLog(db, user.name, "LOGOUT", "USER", user.id, "Signed out current session.");
      saveDb(db);
    }
  }
  revokeSession(token);
  res.json({ ok: true });
});

app.post("/api/auth/logout-all", requireAuth, (req: AuthedRequest, res: Response) => {
  const revoked = revokeAllUserSessions(req.authUser!.id);
  const db = loadDb();
  addAuditLog(
    db,
    req.authUser!.name,
    "LOGOUT_ALL",
    "USER",
    req.authUser!.id,
    `Signed out ${revoked} session(s).`
  );
  saveDb(db);
  res.json({ ok: true, revoked });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

app.post(
  "/api/auth/change-password",
  requireAuth,
  rateLimit("change_pw", 10, 60_000),
  (req: AuthedRequest, res: Response) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid password input." });
      return;
    }
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }
    user.passwordHash = hashPassword(parsed.data.newPassword);
    user.passwordChangedAt = new Date().toISOString();
    revokeAllUserSessions(user.id, req.authToken);
    addAuditLog(db, user.name, "PASSWORD_CHANGED", "USER", user.id, "Password updated and other sessions revoked.");
    saveDb(db);
    res.json({ ok: true });
  }
);

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(128),
  newPassword: z.string().min(8).max(128),
});

app.post(
  "/api/auth/reset-password",
  rateLimit("reset_pw", 15, 60_000),
  (req: Request, res: Response) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid reset token and a password of at least 8 characters." });
      return;
    }
    const db = loadDb();
    const incomingHash = hashToken(parsed.data.token);
    const tokenRec = db.passwordResetTokens.find(
      (t) => safeEqualStrings(t.tokenHash, incomingHash) && !t.usedAt
    );
    if (!tokenRec || Date.now() > new Date(tokenRec.expiresAt).getTime()) {
      res.status(400).json({ error: "Invalid or expired reset token." });
      return;
    }
    const user = db.users.find((u) => u.id === tokenRec.userId && u.isActive);
    if (!user) {
      res.status(400).json({ error: "Invalid or expired reset token." });
      return;
    }

    tokenRec.usedAt = new Date().toISOString();
    pruneStaleResetTokens(db);
    user.passwordHash = hashPassword(parsed.data.newPassword);
    user.passwordChangedAt = new Date().toISOString();
    revokeAllUserSessions(user.id);
    clearFailedLogins(user.email, req.ip || req.socket.remoteAddress || "local");
    addAuditLog(
      db,
      user.name,
      "PASSWORD_RESET_COMPLETED",
      "USER",
      user.id,
      "Password reset via single-use token; active sessions cleared."
    );
    saveDb(db);
    res.json({ ok: true });
  }
);

app.get("/api/auth/me", requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: toPublicUser(req.authUser!) });
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).default(""),
  companyName: z.string().trim().max(120).default(""),
  gstNumber: z.string().trim().max(40).default(""),
  address: z.string().trim().max(300).default(""),
  preferredLang: z.enum(["en", "hi"]).default("en"),
});

app.patch("/api/auth/profile", requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input." });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  user.name = parsed.data.name;
  user.phone = parsed.data.phone;
  user.companyName = parsed.data.companyName;
  user.gstNumber = parsed.data.gstNumber;
  user.address = parsed.data.address;
  user.preferredLang = parsed.data.preferredLang;
  saveDb(db);
  res.json({ user: toPublicUser(user) });
});

// ---------- Public Enquiry Submission ----------

const enquiryCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().default(""),
  company: z.string().trim().max(120).optional().default(""),
  serviceInterest: z.string().trim().max(120).optional().default("General Enquiry"),
  budgetInr: z.number().int().min(0).max(50_000_000).nullable().optional().default(null),
  message: z.string().trim().min(8).max(3000),
  source: z.enum(["CONTACT_FORM", "CHATBOT", "DASHBOARD"]).optional().default("CONTACT_FORM"),
});

app.post(
  "/api/enquiries",
  rateLimit("enquiry", 15, 60_000),
  (req: Request, res: Response) => {
    const parsed = enquiryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Please complete all required fields." });
      return;
    }

    const token = extractBearerToken(req);
    const session = resolveSession(token);
    const db = loadDb();
    const emailLower = parsed.data.email.toLowerCase();
    const serviceNorm = parsed.data.serviceInterest.trim().toLowerCase();
    const messageNorm = parsed.data.message.trim().toLowerCase();
    const isDuplicate = db.enquiries.some((existing) => {
      if (existing.email.toLowerCase() !== emailLower) return false;
      if (existing.serviceInterest.trim().toLowerCase() !== serviceNorm) return false;
      if (existing.message.trim().toLowerCase() !== messageNorm) return false;
      const ageMs = Date.now() - Date.parse(existing.createdAt);
      return Number.isFinite(ageMs) && ageMs >= 0 && ageMs < 60_000;
    });
    if (isDuplicate) {
      res.status(409).json({
        error: "Your enquiry was already submitted. Please wait a moment before sending it again.",
      });
      return;
    }
    const ts = new Date().toISOString();

    const enquiry = {
      id: makeId("enq"),
      userId: session ? session.userId : null,
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone,
      company: parsed.data.company,
      serviceInterest: parsed.data.serviceInterest,
      budgetInr: parsed.data.budgetInr,
      message: parsed.data.message,
      source: parsed.data.source,
      status: "NEW" as EnquiryStatus,
      assignedNotes: "",
      activities: [
        {
          id: makeId("act"),
          authorName: parsed.data.name,
          activityType: "NOTE" as const,
          details: `Submitted via ${parsed.data.source}`,
          createdAt: ts,
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    };
    db.enquiries.unshift(enquiry);

    for (const adm of db.users.filter((u) => u.role === "ADMIN")) {
      addNotification(
        db,
        adm.id,
        "New CRM Enquiry",
        "नई CRM पूछताछ",
        `${enquiry.name} enquired about ${enquiry.serviceInterest}.`,
        `${enquiry.name} ने ${enquiry.serviceInterest} के लिए पूछताछ भेजी।`
      );
    }
    saveDb(db);

    res.status(201).json({ enquiry });
  }
);

// ---------- Client Dashboard Endpoints ----------

app.get("/api/client/overview", requireAuth, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const uid = req.authUser!.id;
  const projects = db.projects.filter((p) => p.clientId === uid);
  const invoices = db.invoices
    .filter((i) => i.clientId === uid)
    .map((i) => enrichInvoice(i, db.payments));
  const payments = db.payments.filter((p) => p.clientId === uid).map(toPublicPayment);
  const enquiries = db.enquiries.filter(
    (e) => e.userId === uid || e.email.toLowerCase() === req.authUser!.email.toLowerCase()
  );
  const notifications = db.notifications
    .filter((n) => n.userId === uid || n.userId === "ALL")
    .map((n) => ({ ...n, isRead: n.readByUserIds.includes(uid) || n.isRead }));

  res.json({
    projects,
    invoices,
    payments,
    enquiries,
    notifications,
    billingSettings: db.settings.filter((s) => s.group === "billing"),
  });
});

// Authenticated client submits an enquiry directly from Client Dashboard
const clientEnquirySchema = z.object({
  serviceInterest: z.string().trim().min(2).max(120),
  budgetInr: z.number().int().min(0).max(50_000_000).nullable().optional().default(null),
  message: z.string().trim().min(5).max(2000),
});

app.post(
  "/api/client/enquiries",
  requireAuth,
  rateLimit("client_enquiry", 15, 60_000),
  (req: AuthedRequest, res: Response) => {
    const parsed = clientEnquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid enquiry." });
      return;
    }
    const db = loadDb();
    const u = req.authUser!;
    const serviceNorm = parsed.data.serviceInterest.trim().toLowerCase();
    const messageNorm = parsed.data.message.trim().toLowerCase();
    const isDuplicate = db.enquiries.some((existing) => {
      if (existing.userId !== u.id && existing.email.toLowerCase() !== u.email.toLowerCase()) return false;
      if (existing.serviceInterest.trim().toLowerCase() !== serviceNorm) return false;
      if (existing.message.trim().toLowerCase() !== messageNorm) return false;
      const ageMs = Date.now() - Date.parse(existing.createdAt);
      return Number.isFinite(ageMs) && ageMs >= 0 && ageMs < 60_000;
    });
    if (isDuplicate) {
      res.status(409).json({
        error: "Duplicate enquiry detected. Please wait a moment before resubmitting.",
      });
      return;
    }
    const ts = new Date().toISOString();
    const enquiry = {
      id: makeId("enq"),
      userId: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone || "",
      company: u.companyName || "",
      serviceInterest: parsed.data.serviceInterest,
      budgetInr: parsed.data.budgetInr,
      message: parsed.data.message,
      source: "DASHBOARD" as const,
      status: "NEW" as EnquiryStatus,
      assignedNotes: "",
      activities: [
        {
          id: makeId("act"),
          authorName: u.name,
          activityType: "NOTE" as const,
          details: "Submitted from Client Dashboard.",
          createdAt: ts,
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    };
    db.enquiries.unshift(enquiry);
    for (const adm of db.users.filter((usr) => usr.role === "ADMIN")) {
      addNotification(
        db,
        adm.id,
        `Client Enquiry: ${u.name}`,
        `क्लाइंट पूछताछ: ${u.name}`,
        `${parsed.data.serviceInterest} — submitted via Client Dashboard.`,
        `${parsed.data.serviceInterest} — क्लाइंट डैशबोर्ड से प्राप्त।`
      );
    }
    addAuditLog(db, u.name, "CLIENT_ENQUIRY_CREATED", "ENQUIRY", enquiry.id, enquiry.serviceInterest);
    saveDb(db);
    res.status(201).json({ enquiry });
  }
);

app.post(
  "/api/client/projects/:projectId/updates",
  requireAuth,
  (req: AuthedRequest, res: Response) => {
    const msgSchema = z.object({ message: z.string().trim().min(2).max(1500) });
    const parsed = msgSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a message to post." });
      return;
    }
    const db = loadDb();
    const project = db.projects.find((p) => p.id === req.params.projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    if (req.authUser!.role !== "ADMIN" && project.clientId !== req.authUser!.id) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    project.updates.push({
      id: makeId("upd"),
      authorId: req.authUser!.id,
      authorName: req.authUser!.name,
      authorRole: req.authUser!.role,
      message: parsed.data.message,
      createdAt: new Date().toISOString(),
    });
    project.updatedAt = new Date().toISOString();

    if (req.authUser!.role === "CLIENT") {
      for (const adm of db.users.filter((u) => u.role === "ADMIN")) {
        addNotification(
          db,
          adm.id,
          `Project Comment: ${project.title}`,
          `प्रोजेक्ट टिप्पणी: ${project.title}`,
          `${req.authUser!.name} posted an update.`,
          `${req.authUser!.name} ने नया संदेश भेजा।`
        );
      }
    } else {
      addNotification(
        db,
        project.clientId,
        `Update on ${project.title}`,
        `${project.title} पर अपडेट`,
        `${req.authUser!.name} posted an update.`,
        `${req.authUser!.name} ने नया अपडेट जोड़ा।`
      );
    }
    saveDb(db);
    res.status(201).json({ project });
  }
);

const submitPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  amountInr: z.number().int().min(1).max(50_000_000),
  method: z.enum(["UPI", "BANK_TRANSFER", "CASH", "OTHER"]),
  referenceUtr: z.string().trim().min(4).max(80),
  proofNote: z.string().trim().max(500).optional().default(""),
});

app.post("/api/client/payments", requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = submitPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid payment details." });
    return;
  }
  const db = loadDb();
  const invoice = db.invoices.find((i) => i.id === parsed.data.invoiceId);
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found." });
    return;
  }
  if (req.authUser!.role !== "ADMIN" && invoice.clientId !== req.authUser!.id) {
    res.status(403).json({ error: "You can only submit payments for your own invoices." });
    return;
  }
  if (invoice.status === "DRAFT" || invoice.status === "CANCELLED") {
    res.status(400).json({ error: "Cannot submit payment for a draft or cancelled invoice." });
    return;
  }
  const enrichedInv = enrichInvoice(invoice, db.payments);
  if (invoice.status === "PAID" || (invoice.totalInr > 0 && (enrichedInv.balanceDueInr ?? invoice.totalInr) <= 0)) {
    res.status(400).json({ error: "This invoice is already fully paid." });
    return;
  }
  const normalizedUtr = parsed.data.referenceUtr.trim().toUpperCase();
  const duplicatePay = normalizedUtr
    ? db.payments.find(
        (p) =>
          p.referenceUtr.trim().toUpperCase() === normalizedUtr &&
          (p.status === "PENDING_VERIFICATION" || p.status === "VERIFIED")
      )
    : undefined;
  if (duplicatePay) {
    res.status(409).json({
      error: "This UTR / transaction reference has already been submitted and cannot be duplicated.",
    });
    return;
  }
  const nowIso = new Date().toISOString();
  const payment: PaymentRecord = {
    id: makeId("pay"),
    orderId: makeOrderId(db),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clientId: invoice.clientId,
    clientName: invoice.clientName,
    customerEmail: req.authUser!.email,
    customerPhone: req.authUser!.phone || "",
    amountInr: parsed.data.amountInr,
    method: parsed.data.method as PaymentMethod,
    source: "CLIENT_PORTAL" as PaymentSource,
    initiatedAt: nowIso,
    submittedAt: nowIso,
    referenceUtr: normalizedUtr,
    proofNote: parsed.data.proofNote,
    status: "PENDING_VERIFICATION" as const,
    paidAt: nowIso,
    verifiedByName: "",
    verifiedAt: "",
    adminRemarks: "",
  };
  db.payments.unshift(payment);

  for (const adm of db.users.filter((u) => u.role === "ADMIN")) {
    addNotification(
      db,
      adm.id,
      "Payment Proof Submitted",
      "भुगतान प्रमाण प्राप्त",
      `${req.authUser!.name} submitted UTR ${payment.referenceUtr} for ${invoice.invoiceNumber}.`,
      `${req.authUser!.name} ने ${invoice.invoiceNumber} के लिए UTR ${payment.referenceUtr} जमा किया।`
    );
  }
  addAuditLog(
    db,
    req.authUser!.name,
    "SUBMIT_PAYMENT_PROOF",
    "PAYMENT",
    payment.id,
    `${payment.orderId} · UTR ${payment.referenceUtr} for ₹${payment.amountInr}`
  );
  saveDb(db);
  res.status(201).json({ payment: toPublicPayment(payment) });
});

// ---------- Traceable Website UPI Payment Endpoints (Strict Pending Verification) ----------

const initiateWebsiteUpiSchema = z.object({
  amountInr: z.number().int().min(1).max(50_000_000),
  invoiceNumber: z.string().trim().max(60).optional().default(""),
  customerName: z.string().trim().max(120).optional().default(""),
  customerEmail: z.string().trim().max(160).optional().default(""),
  customerPhone: z.string().trim().max(40).optional().default(""),
  initiatedApp: z.string().trim().max(60).optional().default("UPI App Chooser"),
  attemptToken: z.string().trim().max(128).optional().default(""),
  orderId: z.string().trim().max(60).optional().default(""),
  trackingToken: z.string().trim().max(128).optional().default(""),
});

app.post(
  "/api/payments/upi/initiate",
  rateLimit("website_upi_initiate", 30, 60_000),
  (req: Request, res: Response) => {
    const parsed = initiateWebsiteUpiSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid payment initiation details." });
      return;
    }

    const db = loadDb();
    const authUser = resolveOptionalUser(req, db);
    const cleanInvoiceNo = parsed.data.invoiceNumber.trim();

    let matchedInvoice: InvoiceRecord | undefined;
    if (authUser && cleanInvoiceNo) {
      matchedInvoice = db.invoices.find(
        (inv) =>
          inv.invoiceNumber.toLowerCase() === cleanInvoiceNo.toLowerCase() &&
          (authUser.role === "ADMIN" || inv.clientId === authUser.id)
      );
      if (matchedInvoice) {
        if (matchedInvoice.status === "DRAFT" || matchedInvoice.status === "CANCELLED") {
          res.status(400).json({ error: "Cannot initiate payment for a draft or cancelled invoice." });
          return;
        }
        const enriched = enrichInvoice(matchedInvoice, db.payments);
        if (
          matchedInvoice.status === "PAID" ||
          (matchedInvoice.totalInr > 0 && (enriched.balanceDueInr ?? matchedInvoice.totalInr) <= 0)
        ) {
          res.status(400).json({ error: "This invoice is already fully paid." });
          return;
        }
      }
    }

    const nowIso = new Date().toISOString();
    const attemptHash =
      parsed.data.attemptToken.trim().length >= 8 ? hashToken(parsed.data.attemptToken.trim()) : "";
    const trackingHash =
      parsed.data.trackingToken.trim().length >= 8 ? hashToken(parsed.data.trackingToken.trim()) : "";

    // Idempotency / anti-duplicate payment record check:
    // Reuse the active unsubmitted PENDING_VERIFICATION Website UPI order for the same session/attempt.
    let existingPending: PaymentRecord | undefined;
    if (parsed.data.orderId && trackingHash) {
      existingPending = db.payments.find(
        (p) =>
          p.orderId === parsed.data.orderId &&
          p.source === "WEBSITE_UPI" &&
          p.status === "PENDING_VERIFICATION" &&
          !p.referenceUtr.trim() &&
          Boolean(p.trackingTokenHash) &&
          safeEqualStrings(p.trackingTokenHash!, trackingHash)
      );
    } else if (attemptHash) {
      existingPending = db.payments.find(
        (p) =>
          p.source === "WEBSITE_UPI" &&
          p.status === "PENDING_VERIFICATION" &&
          !p.referenceUtr.trim() &&
          Boolean(p.attemptTokenHash) &&
          safeEqualStrings(p.attemptTokenHash!, attemptHash)
      );
    }

    if (existingPending) {
      existingPending.amountInr = parsed.data.amountInr;
      existingPending.initiatedApp = parsed.data.initiatedApp || existingPending.initiatedApp;
      existingPending.paidAt = nowIso;
      if (authUser) {
        existingPending.clientId = matchedInvoice?.clientId || authUser.id;
        existingPending.clientName = authUser.name;
        existingPending.customerEmail = authUser.email;
        existingPending.customerPhone = authUser.phone || existingPending.customerPhone || "";
      } else {
        if (parsed.data.customerName.trim()) {
          existingPending.clientName = parsed.data.customerName.trim();
        }
        if (parsed.data.customerEmail.trim()) {
          existingPending.customerEmail = parsed.data.customerEmail.trim();
        }
        if (parsed.data.customerPhone.trim()) {
          existingPending.customerPhone = parsed.data.customerPhone.trim();
        }
      }
      if (matchedInvoice) {
        existingPending.invoiceId = matchedInvoice.id;
        existingPending.invoiceNumber = matchedInvoice.invoiceNumber;
      }
      saveDb(db);
      res.json({ payment: toPublicPayment(existingPending), deduplicated: true });
      return;
    }

    const rawTrackingToken = crypto.randomBytes(24).toString("base64url");
    const orderId = makeOrderId(db);
    const resolvedCustomerName =
      authUser?.name ||
      parsed.data.customerName.trim() ||
      (matchedInvoice ? matchedInvoice.clientName : "Website Visitor");

    const payment: PaymentRecord = {
      id: makeId("pay"),
      orderId,
      invoiceId: matchedInvoice?.id || "",
      invoiceNumber: matchedInvoice
        ? matchedInvoice.invoiceNumber
        : cleanInvoiceNo || "DIRECT-WEBSITE-UPI",
      clientId: matchedInvoice?.clientId || authUser?.id || "",
      clientName: resolvedCustomerName,
      customerEmail: authUser?.email || parsed.data.customerEmail.trim(),
      customerPhone: authUser?.phone || parsed.data.customerPhone.trim(),
      amountInr: parsed.data.amountInr,
      method: "UPI",
      source: "WEBSITE_UPI",
      initiatedApp: parsed.data.initiatedApp || "UPI App Chooser",
      initiatedAt: nowIso,
      submittedAt: "",
      referenceUtr: "",
      proofNote: `Initiated via Website UPI (${parsed.data.initiatedApp || "UPI App Chooser"}). Awaiting UTR & bank verification.`,
      status: "PENDING_VERIFICATION",
      paidAt: nowIso,
      verifiedByName: "",
      verifiedAt: "",
      adminRemarks: "",
      trackingTokenHash: hashToken(rawTrackingToken),
      attemptTokenHash: attemptHash || undefined,
    };

    db.payments.unshift(payment);
    addAuditLog(
      db,
      resolvedCustomerName,
      "WEBSITE_UPI_INITIATED",
      "PAYMENT",
      payment.id,
      `${orderId} · ₹${payment.amountInr} (${payment.initiatedApp}) [PENDING_VERIFICATION]`
    );
    saveDb(db);
    res.status(201).json({
      payment: toPublicPayment(payment),
      trackingToken: rawTrackingToken,
    });
  }
);

const submitWebsiteUtrSchema = z.object({
  orderId: z.string().trim().max(60).optional().default(""),
  trackingToken: z.string().trim().max(128).optional().default(""),
  referenceUtr: z
    .string()
    .trim()
    .min(6, "Enter a valid UTR / transaction reference (at least 6 characters).")
    .max(40, "UTR / reference is too long.")
    .regex(/^[A-Za-z0-9_-]{6,40}$/, "UTR / reference must use letters, digits, '-' or '_' only."),
  amountInr: z.number().int().min(1).max(50_000_000),
  invoiceNumber: z.string().trim().max(60).optional().default(""),
  customerName: z.string().trim().max(120).optional().default(""),
  customerEmail: z.string().trim().max(160).optional().default(""),
  customerPhone: z.string().trim().max(40).optional().default(""),
  proofNote: z.string().trim().max(500).optional().default(""),
});

app.post(
  "/api/payments/upi/submit-utr",
  rateLimit("website_upi_submit_utr", 20, 60_000),
  (req: Request, res: Response) => {
    const parsed = submitWebsiteUtrSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid UTR details." });
      return;
    }

    const db = loadDb();
    const authUser = resolveOptionalUser(req, db);
    const normalizedUtr = parsed.data.referenceUtr.trim().toUpperCase();
    const nowIso = new Date().toISOString();
    const cleanOrderId = parsed.data.orderId.trim();

    if (cleanOrderId) {
      const existing = db.payments.find((p) => p.orderId === cleanOrderId);
      if (!existing) {
        res.status(404).json({ error: "Payment order not found." });
        return;
      }

      const trackingToken = parsed.data.trackingToken.trim();
      const tokenMatches = Boolean(
        trackingToken &&
          existing.trackingTokenHash &&
          safeEqualStrings(existing.trackingTokenHash, hashToken(trackingToken))
      );
      const userOwnsOrder = Boolean(
        authUser &&
          (authUser.role === "ADMIN" || (existing.clientId && existing.clientId === authUser.id))
      );
      if (!tokenMatches && !userOwnsOrder) {
        res.status(403).json({ error: "Not authorized to update this payment order." });
        return;
      }

      if (existing.status === "VERIFIED") {
        res.status(400).json({ error: "This payment order is already verified." });
        return;
      }

      const existingUtr = existing.referenceUtr.trim().toUpperCase();
      if (existingUtr && existingUtr === normalizedUtr) {
        res.status(409).json({
          error: "This UTR / transaction reference has already been submitted for this order.",
        });
        return;
      }
      if (existingUtr && existing.status === "PENDING_VERIFICATION") {
        res.status(409).json({
          error: "A UTR is already attached to this pending order. Start a new payment for a different transfer.",
        });
        return;
      }

      const duplicateOther = db.payments.find(
        (p) =>
          p.id !== existing.id &&
          p.referenceUtr.trim().toUpperCase() === normalizedUtr &&
          (p.status === "PENDING_VERIFICATION" || p.status === "VERIFIED")
      );
      if (duplicateOther) {
        res.status(409).json({
          error: "This UTR / transaction reference has already been submitted and cannot be duplicated.",
        });
        return;
      }

      existing.referenceUtr = normalizedUtr;
      existing.amountInr = parsed.data.amountInr;
      existing.status = "PENDING_VERIFICATION";
      existing.submittedAt = nowIso;
      existing.paidAt = nowIso;
      if (parsed.data.customerName.trim() && !authUser) {
        existing.clientName = parsed.data.customerName.trim();
      }
      if (parsed.data.customerEmail.trim() && !authUser) {
        existing.customerEmail = parsed.data.customerEmail.trim();
      }
      if (parsed.data.customerPhone.trim() && !authUser) {
        existing.customerPhone = parsed.data.customerPhone.trim();
      }
      if (parsed.data.proofNote.trim()) {
        existing.proofNote = parsed.data.proofNote.trim();
      }

      for (const adm of db.users.filter((u) => u.role === "ADMIN")) {
        addNotification(
          db,
          adm.id,
          `Website UPI UTR Submitted: ${existing.orderId}`,
          `वेबसाइट UPI UTR प्राप्त: ${existing.orderId}`,
          `${existing.clientName} submitted UTR ${normalizedUtr} for ₹${existing.amountInr.toLocaleString("en-IN")} (${existing.invoiceNumber}).`,
          `${existing.clientName} ने ₹${existing.amountInr.toLocaleString("en-IN")} के लिए UTR ${normalizedUtr} जमा किया।`
        );
      }
      addAuditLog(
        db,
        existing.clientName,
        "SUBMIT_WEBSITE_UPI_UTR",
        "PAYMENT",
        existing.id,
        `${existing.orderId} · UTR ${normalizedUtr} for ₹${existing.amountInr}`
      );
      saveDb(db);
      res.json({ payment: toPublicPayment(existing) });
      return;
    }

    // Direct QR / manual transfer submission without prior intent-click orderId
    const duplicatePay = db.payments.find(
      (p) =>
        p.referenceUtr.trim().toUpperCase() === normalizedUtr &&
        (p.status === "PENDING_VERIFICATION" || p.status === "VERIFIED")
    );
    if (duplicatePay) {
      res.status(409).json({
        error: "This UTR / transaction reference has already been submitted and cannot be duplicated.",
      });
      return;
    }

    const cleanInvoiceNo = parsed.data.invoiceNumber.trim();
    let matchedInvoice: InvoiceRecord | undefined;
    if (authUser && cleanInvoiceNo) {
      matchedInvoice = db.invoices.find(
        (inv) =>
          inv.invoiceNumber.toLowerCase() === cleanInvoiceNo.toLowerCase() &&
          (authUser.role === "ADMIN" || inv.clientId === authUser.id)
      );
      if (matchedInvoice) {
        if (matchedInvoice.status === "DRAFT" || matchedInvoice.status === "CANCELLED") {
          res.status(400).json({ error: "Cannot submit payment for a draft or cancelled invoice." });
          return;
        }
        const enriched = enrichInvoice(matchedInvoice, db.payments);
        if (
          matchedInvoice.status === "PAID" ||
          (matchedInvoice.totalInr > 0 && (enriched.balanceDueInr ?? matchedInvoice.totalInr) <= 0)
        ) {
          res.status(400).json({ error: "This invoice is already fully paid." });
          return;
        }
      }
    }

    const rawTrackingToken = crypto.randomBytes(24).toString("base64url");
    const orderId = makeOrderId(db);
    const resolvedCustomerName =
      authUser?.name ||
      parsed.data.customerName.trim() ||
      (matchedInvoice ? matchedInvoice.clientName : "Website Visitor");

    const payment: PaymentRecord = {
      id: makeId("pay"),
      orderId,
      invoiceId: matchedInvoice?.id || "",
      invoiceNumber: matchedInvoice
        ? matchedInvoice.invoiceNumber
        : cleanInvoiceNo || "DIRECT-WEBSITE-UPI",
      clientId: matchedInvoice?.clientId || authUser?.id || "",
      clientName: resolvedCustomerName,
      customerEmail: authUser?.email || parsed.data.customerEmail.trim(),
      customerPhone: authUser?.phone || parsed.data.customerPhone.trim(),
      amountInr: parsed.data.amountInr,
      method: "UPI",
      source: "WEBSITE_UPI",
      initiatedApp: "Official QR / Direct UPI",
      initiatedAt: nowIso,
      submittedAt: nowIso,
      referenceUtr: normalizedUtr,
      proofNote:
        parsed.data.proofNote.trim() ||
        "Submitted from Website UPI Payment page; awaiting admin bank verification.",
      status: "PENDING_VERIFICATION",
      paidAt: nowIso,
      verifiedByName: "",
      verifiedAt: "",
      adminRemarks: "",
      trackingTokenHash: hashToken(rawTrackingToken),
    };

    db.payments.unshift(payment);
    for (const adm of db.users.filter((u) => u.role === "ADMIN")) {
      addNotification(
        db,
        adm.id,
        `Website UPI Payment Submitted: ${orderId}`,
        `वेबसाइट UPI भुगतान प्राप्त: ${orderId}`,
        `${resolvedCustomerName} submitted UTR ${normalizedUtr} for ₹${payment.amountInr.toLocaleString("en-IN")}.`,
        `${resolvedCustomerName} ने ₹${payment.amountInr.toLocaleString("en-IN")} के लिए UTR ${normalizedUtr} जमा किया।`
      );
    }
    addAuditLog(
      db,
      resolvedCustomerName,
      "SUBMIT_WEBSITE_UPI_UTR",
      "PAYMENT",
      payment.id,
      `${orderId} · UTR ${normalizedUtr} for ₹${payment.amountInr}`
    );
    saveDb(db);
    res.status(201).json({
      payment: toPublicPayment(payment),
      trackingToken: rawTrackingToken,
    });
  }
);

app.get(
  "/api/payments/upi/order/:orderId",
  rateLimit("website_upi_order_status", 60, 60_000),
  (req: Request, res: Response) => {
    const db = loadDb();
    const payment = db.payments.find((p) => p.orderId === req.params.orderId);
    if (!payment) {
      res.status(404).json({ error: "Payment order not found." });
      return;
    }

    const authUser = resolveOptionalUser(req, db);
    const trackingToken = String(req.headers["x-tracking-token"] || "").trim();
    const tokenMatches = Boolean(
      trackingToken &&
        payment.trackingTokenHash &&
        safeEqualStrings(payment.trackingTokenHash, hashToken(trackingToken))
    );
    const userOwnsOrder = Boolean(
      authUser && (authUser.role === "ADMIN" || (payment.clientId && payment.clientId === authUser.id))
    );

    if (!tokenMatches && !userOwnsOrder) {
      res.status(403).json({ error: "Not authorized to inspect this payment order." });
      return;
    }

    res.json({ payment: toPublicPayment(payment) });
  }
);

app.post("/api/notifications/:id/read", requireAuth, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const notif = db.notifications.find((n) => n.id === req.params.id);
  if (!notif) {
    res.status(404).json({ error: "Notification not found." });
    return;
  }
  if (notif.userId !== "ALL" && notif.userId !== req.authUser!.id && req.authUser!.role !== "ADMIN") {
    res.status(403).json({ error: "Access denied." });
    return;
  }
  if (!notif.readByUserIds.includes(req.authUser!.id)) {
    notif.readByUserIds.push(req.authUser!.id);
  }
  if (notif.userId === req.authUser!.id) {
    notif.isRead = true;
  }
  saveDb(db);
  res.json({ ok: true });
});

app.post("/api/notifications/read-all", requireAuth, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const uid = req.authUser!.id;
  let updated = 0;
  for (const notif of db.notifications) {
    if (notif.userId === uid || notif.userId === "ALL") {
      const already = notif.readByUserIds.includes(uid) || (notif.userId === uid && notif.isRead);
      if (!already) {
        if (!notif.readByUserIds.includes(uid)) notif.readByUserIds.push(uid);
        if (notif.userId === uid) notif.isRead = true;
        updated += 1;
      }
    }
  }
  if (updated > 0) saveDb(db);
  res.json({ ok: true, updated });
});

// ---------- Master Admin Dashboard Endpoints ----------

app.get("/api/admin/overview", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const uid = req.authUser!.id;
  res.json({
    users: db.users.map((u) => ({
      ...toPublicUser(u),
      activeSessionCount: countUserSessions(u.id),
    })),
    settings: db.settings,
    sections: [...db.sections].sort((a, b) => a.sortOrder - b.sortOrder),
    pages: [...db.pages].sort((a, b) => a.sortOrder - b.sortOrder),
    theme: db.theme,
    mediaAssets: listMediaLibrary(db),
    revisions: stripRevisionSnapshots(db.cmsRevisions),
    redoCount: db.cmsRedoStack.length,
    canRedo: db.cmsRedoStack.length > 0,
    draftStatus: buildDraftStatus(db),
    draftSections: db.cmsDraft ? [...db.cmsDraft.sections].sort((a, b) => a.sortOrder - b.sortOrder) : null,
    draftPages: db.cmsDraft ? [...db.cmsDraft.pages].sort((a, b) => a.sortOrder - b.sortOrder) : null,
    draftTheme: db.cmsDraft ? db.cmsDraft.theme : null,
    draftNavigation: db.cmsDraft
      ? [...(db.cmsDraft.navigation ?? db.navigation)].sort((a, b) => a.sortOrder - b.sortOrder)
      : null,
    draftFooter: db.cmsDraft ? (db.cmsDraft.footer ?? db.footer) : null,
    draftOffers: db.cmsDraft ? (db.cmsDraft.offers ?? db.offers) : null,
    draftCoupons: db.cmsDraft ? (db.cmsDraft.coupons ?? db.coupons) : null,
    draftTestimonials: db.cmsDraft
      ? [...(db.cmsDraft.testimonials ?? db.testimonials)].sort((a, b) => a.sortOrder - b.sortOrder)
      : null,
    draftBlogPosts: db.cmsDraft
      ? [...(db.cmsDraft.blogPosts ?? db.blogPosts)].sort((a, b) =>
          b.publishedAt.localeCompare(a.publishedAt)
        )
      : null,
    draftServices: db.cmsDraft
      ? [...(db.cmsDraft.services ?? db.services)].sort((a, b) => a.sortOrder - b.sortOrder)
      : null,
    draftPricingPlans: db.cmsDraft
      ? [...(db.cmsDraft.pricingPlans ?? db.pricingPlans)].sort((a, b) => a.sortOrder - b.sortOrder)
      : null,
    backups: listServerBackups(),
    cmsPublishedAt: db.cmsPublishedAt,
    navigation: [...db.navigation].sort((a, b) => a.sortOrder - b.sortOrder),
    footer: db.footer,
    offers: db.offers,
    coupons: db.coupons,
    testimonials: [...db.testimonials].sort((a, b) => a.sortOrder - b.sortOrder),
    blogPosts: [...db.blogPosts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    services: [...db.services].sort((a, b) => a.sortOrder - b.sortOrder),
    pricingPlans: [...db.pricingPlans].sort((a, b) => a.sortOrder - b.sortOrder),
    portfolio: [...db.portfolio].sort((a, b) => a.sortOrder - b.sortOrder),
    enquiries: db.enquiries,
    projects: db.projects,
    invoices: db.invoices.map((i) => enrichInvoice(i, db.payments)),
    payments: db.payments.map(toPublicPayment),
    chatbotKb: db.chatbotKb,
    notifications: db.notifications
      .filter((n) => n.userId === uid || n.userId === "ALL")
      .map((n) => ({ ...n, isRead: n.readByUserIds.includes(uid) || n.isRead })),
    auditLogs: db.auditLogs,
    aiConfigured: Boolean(getGeminiClient()),
  });
});

// Admin: Activate / Deactivate Client Account
app.patch("/api/admin/users/:id/status", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({ isActive: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid account status." });
    return;
  }
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  if (target.id === req.authUser!.id && !parsed.data.isActive) {
    res.status(400).json({ error: "You cannot deactivate your own admin account." });
    return;
  }
  target.isActive = parsed.data.isActive;
  if (!target.isActive) {
    revokeAllUserSessions(target.id);
  }
  addAuditLog(
    db,
    req.authUser!.name,
    target.isActive ? "USER_REACTIVATED" : "USER_DEACTIVATED",
    "USER",
    target.id,
    `${target.email} set to ${target.isActive ? "active" : "deactivated"}`
  );
  saveDb(db);
  res.json({
    user: { ...toPublicUser(target), activeSessionCount: countUserSessions(target.id) },
  });
});

// Admin: Revoke All Sessions for a User
app.post("/api/admin/users/:id/revoke-sessions", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const revoked = revokeAllUserSessions(target.id);
  addAuditLog(
    db,
    req.authUser!.name,
    "REVOKE_USER_SESSIONS",
    "USER",
    target.id,
    `Revoked ${revoked} session(s) for ${target.email}`
  );
  saveDb(db);
  res.json({ ok: true, revoked });
});

// Admin: Generate One-Time Password Reset Token (30 min TTL; raw token never logged or stored)
app.post("/api/admin/users/:id/reset-token", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const nowIso = new Date().toISOString();
  pruneStaleResetTokens(db);
  for (const rec of db.passwordResetTokens) {
    if (rec.userId === target.id && !rec.usedAt) {
      rec.usedAt = nowIso;
    }
  }
  const { rawToken, tokenHash, expiresAt } = generateResetToken();
  db.passwordResetTokens.unshift({
    id: makeId("rst"),
    userId: target.id,
    tokenHash,
    expiresAt,
    usedAt: null,
    createdAt: nowIso,
  });
  addAuditLog(
    db,
    req.authUser!.name,
    "PASSWORD_RESET_ISSUED",
    "USER",
    target.id,
    `Issued single-use reset token for ${target.email} (expires in 30m).`
  );
  saveDb(db);
  res.status(201).json({
    resetToken: rawToken,
    expiresAt,
    userEmail: target.email,
  });
});

// Admin: Upload Image (Founder photo / profile image / media library / custom thumbnail)
const MEDIA_TAG_ENUM = z.enum([
  "brand",
  "banner",
  "section",
  "portfolio",
  "seo",
  "offers",
  "blog",
  "testimonials",
  "video",
  "general",
]);

const uploadImageSchema = z.object({
  dataUrl: z.string().min(32).max(8_000_000),
  label: z.string().trim().max(80).optional().default("media"),
  altText: z.string().trim().max(240).optional().default(""),
  tag: MEDIA_TAG_ENUM.optional().default("general"),
  folder: z.string().trim().max(50).optional().default("General"),
});

const uploadVideoSchema = z.object({
  dataUrl: z.string().min(32).max(17_000_000),
  label: z.string().trim().max(80).optional().default("video"),
  altText: z.string().trim().max(240).optional().default(""),
  tag: MEDIA_TAG_ENUM.optional().default("video"),
  folder: z.string().trim().max(50).optional().default("Videos"),
});

function detectVideoExtension(buf: Buffer): "mp4" | "webm" | "ogg" | null {
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    return "mp4";
  }
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return "webm";
  }
  if (buf.length >= 4 && buf.toString("ascii", 0, 4) === "OggS") {
    return "ogg";
  }
  return null;
}

function detectImageExtension(buf: Buffer): "png" | "jpg" | "webp" | null {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

app.post(
  "/api/admin/upload-image",
  requireAdmin,
  rateLimit("upload", 30, 60_000),
  async (req: AuthedRequest, res: Response) => {
    const parsed = uploadImageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide a valid image file payload." });
      return;
    }

    const match = /^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(
      parsed.data.dataUrl.trim()
    );
    if (!match) {
      res.status(400).json({ error: "Only PNG, JPG, or WEBP base64 images are supported." });
      return;
    }

    const buf = Buffer.from(match[1], "base64");
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: "Image must be under 5 MB." });
      return;
    }

    const ext = detectImageExtension(buf);
    if (!ext) {
      res.status(400).json({ error: "File contents do not match a valid PNG, JPG, or WEBP image." });
      return;
    }

    const safePrefix =
      parsed.data.label
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 24) || "media";
    const filename = `${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;

    try {
      const uploadResult = await uploadToCloudinaryOrLocal(
        buf,
        parsed.data.folder || "General",
        filename,
        PUBLIC_UPLOADS_DIR,
        "image"
      );
      const url = uploadResult.url;
      const db = loadDb();
      const asset: MediaAssetRecord = {
        id: makeId("med"),
        filename,
        url,
        label: parsed.data.label || filename,
        altText: parsed.data.altText || "",
        tag: parsed.data.tag,
        mediaKind: "image",
        folder: parsed.data.folder || "General",
        mimeType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
        sizeBytes: buf.length,
        isProtected: false,
        createdAt: new Date().toISOString(),
        cloudinaryPublicId: uploadResult.publicId,
      };
      db.mediaAssets.unshift(asset);
      addAuditLog(db, req.authUser!.name, "UPLOAD_IMAGE", "MEDIA", filename, `Uploaded ${url}`);
      saveDb(db);

      res.status(201).json({ ok: true, url, asset });
    } catch (err) {
      console.error("Image upload error:", err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: "Failed to upload image." });
    }
  }
);

// Admin: Upload Video (MP4 / WebM / OGG, up to 12 MB, header validated)
app.post(
  "/api/admin/upload-video",
  requireAdmin,
  rateLimit("upload_video", 15, 60_000),
  async (req: AuthedRequest, res: Response) => {
    const parsed = uploadVideoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide a valid video payload (max 12 MB)." });
      return;
    }
    const match = /^data:video\/(?:mp4|webm|ogg);base64,([A-Za-z0-9+/=]+)$/i.exec(
      parsed.data.dataUrl.trim()
    );
    if (!match) {
      res.status(400).json({ error: "Only MP4, WebM, or OGG base64 videos are supported." });
      return;
    }
    const buf = Buffer.from(match[1], "base64");
    if (buf.length === 0 || buf.length > 12 * 1024 * 1024) {
      res.status(400).json({ error: "Video must be under 12 MB." });
      return;
    }
    const ext = detectVideoExtension(buf);
    if (!ext) {
      res.status(400).json({ error: "File contents do not match a valid MP4, WebM, or OGG video." });
      return;
    }
    const safePrefix =
      parsed.data.label
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 24) || "video";
    const filename = `${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;

    try {
      const uploadResult = await uploadToCloudinaryOrLocal(
        buf,
        parsed.data.folder || "Videos",
        filename,
        PUBLIC_UPLOADS_DIR,
        "video"
      );
      const url = uploadResult.url;
      const db = loadDb();
      const asset: MediaAssetRecord = {
        id: makeId("vid"),
        filename,
        url,
        label: parsed.data.label || filename,
        altText: parsed.data.altText || "",
        tag: parsed.data.tag || "video",
        mediaKind: "video",
        folder: parsed.data.folder || "Videos",
        mimeType: `video/${ext}`,
        sizeBytes: buf.length,
        isProtected: false,
        createdAt: new Date().toISOString(),
        cloudinaryPublicId: uploadResult.publicId,
      };
      db.mediaAssets.unshift(asset);
      addAuditLog(db, req.authUser!.name, "UPLOAD_VIDEO", "MEDIA", filename, `Uploaded video ${url}`);
      saveDb(db);
      res.status(201).json({ ok: true, url, asset });
    } catch (err) {
      console.error("Video upload error:", err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: "Failed to upload video." });
    }
  }
);

// Admin: Upload Project Deliverable / ZIP / Documentation File (strictly private under data/project-files)
const ALLOWED_PROJECT_FILE_EXTS = new Set(["zip", "pdf", "txt", "md", "csv", "json"]);
const uploadProjectFileSchema = z.object({
  dataUrl: z.string().min(20).max(17_000_000),
  originalName: z.string().trim().min(1).max(160),
});

function validateProjectFilePayload(
  buf: Buffer,
  rawExt: string
): { mimeType: string } | null {
  const ext = rawExt.toLowerCase();
  if (!ALLOWED_PROJECT_FILE_EXTS.has(ext)) return null;
  if (ext === "zip") {
    const isPk =
      buf.length >= 4 &&
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      ((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06));
    return isPk ? { mimeType: "application/zip" } : null;
  }
  if (ext === "pdf") {
    const isPdf = buf.length >= 4 && buf.toString("ascii", 0, 4) === "%PDF";
    return isPdf ? { mimeType: "application/pdf" } : null;
  }
  // Text formats (.txt, .md, .csv, .json): forbid binary null bytes
  if (buf.includes(0x00)) return null;
  if (ext === "json") {
    try {
      JSON.parse(buf.toString("utf8"));
      return { mimeType: "application/json" };
    } catch {
      return null;
    }
  }
  if (ext === "csv") return { mimeType: "text/csv" };
  if (ext === "md") return { mimeType: "text/markdown" };
  return { mimeType: "text/plain" };
}

app.post(
  "/api/admin/upload-project-file",
  requireAdmin,
  rateLimit("upload_project_file", 20, 60_000),
  async (req: AuthedRequest, res: Response) => {
    const parsed = uploadProjectFileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide a valid file payload (max 12 MB)." });
      return;
    }
    const cleanOrig = path.basename(parsed.data.originalName).replace(/[^\w.\- ()]/g, "_");
    const extMatch = /\.([a-zA-Z0-9]{1,8})$/.exec(cleanOrig);
    const ext = extMatch ? extMatch[1].toLowerCase() : "";
    if (!ALLOWED_PROJECT_FILE_EXTS.has(ext)) {
      res.status(400).json({
        error: "Allowed project deliverable formats: .zip, .pdf, .txt, .md, .csv, .json only.",
      });
      return;
    }
    const dataMatch = /^data:[a-zA-Z0-9/+.-]*;base64,([A-Za-z0-9+/=]+)$/.exec(
      parsed.data.dataUrl.trim()
    );
    if (!dataMatch) {
      res.status(400).json({ error: "Invalid base64 file encoding." });
      return;
    }
    const buf = Buffer.from(dataMatch[1], "base64");
    if (buf.length === 0 || buf.length > 12 * 1024 * 1024) {
      res.status(400).json({ error: "Project file must be non-empty and under 12 MB." });
      return;
    }
    const validated = validateProjectFilePayload(buf, ext);
    if (!validated) {
      res.status(400).json({
        error: `File contents do not match a valid .${ext.toUpperCase()} document or archive.`,
      });
      return;
    }
    const stem = cleanOrig
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 36) || "project_file";
    const filename = `${stem}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;

    try {
      const uploadResult = await uploadToCloudinaryOrLocal(
        buf,
        "ProjectFiles",
        filename,
        PROJECT_FILES_DIR,
        "raw"
      );
      const fileRecord = {
        id: makeId("pfile"),
        filename,
        originalName: cleanOrig,
        mimeType: validated.mimeType,
        sizeBytes: buf.length,
        uploadedAt: new Date().toISOString(),
        url: uploadResult.url,
        cloudinaryPublicId: uploadResult.publicId,
      };
      const db = loadDb();
      addAuditLog(
        db,
        req.authUser!.name,
        "UPLOAD_PROJECT_FILE",
        "PORTFOLIO",
        filename,
        `Uploaded ${cleanOrig} (${buf.length} bytes)`
      );
      saveDb(db);
      res.status(201).json({ ok: true, file: fileRecord });
    } catch (err) {
      console.error("Project file upload error:", err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: "Failed to upload project file." });
    }
  }
);

app.get("/api/admin/project-files/:filename", requireAdmin, (req: AuthedRequest, res: Response) => {
  const filename = req.params.filename;
  const safePath = resolveSafeChildPath(PROJECT_FILES_DIR, filename);
  if (!safePath) {
    res.status(400).json({ error: "Invalid project file name." });
    return;
  }

  const db = loadDb();
  let matchedFile: { url?: string; originalName?: string; cloudinaryPublicId?: string } | null = null;
  for (const item of db.portfolio) {
    if (Array.isArray(item.projectFiles)) {
      const found = item.projectFiles.find((f) => f.filename === filename);
      if (found) {
        matchedFile = found;
        break;
      }
    }
  }

  // If stored file record has a trusted HTTPS Cloudinary URL, redirect to it safely
  if (matchedFile?.url) {
    try {
      const parsedUrl = new URL(matchedFile.url);
      if (
        parsedUrl.protocol === "https:" &&
        (parsedUrl.hostname === "res.cloudinary.com" || parsedUrl.hostname.endsWith(".cloudinary.com"))
      ) {
        res.redirect(parsedUrl.toString());
        return;
      }
    } catch {
      // ignore invalid remote URL and fall through to local storage check
    }
  }

  // Local disk fallback
  if (fs.existsSync(safePath)) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.download(safePath, matchedFile?.originalName || path.basename(safePath));
    return;
  }

  // If Cloudinary is configured, construct raw path (prefer stored publicId, then filename with extension)
  const publicId = matchedFile?.cloudinaryPublicId || (cloudinaryCloudName ? `shahbaz_tech_labs/projectfiles/${filename}` : null);
  if (cloudinaryCloudName && publicId) {
    const cloudUrl = cloudinary.url(publicId, {
      resource_type: "raw",
      secure: true,
    });
    res.redirect(cloudUrl);
    return;
  }

  res.status(404).json({ error: "Project file not found." });
});

app.delete("/api/admin/project-files/:filename", requireAdmin, async (req: AuthedRequest, res: Response) => {
  const filename = req.params.filename;
  const safePath = resolveSafeChildPath(PROJECT_FILES_DIR, filename);
  if (!safePath) {
    res.status(400).json({ error: "Invalid project file name." });
    return;
  }

  const db = loadDb();
  let matchedFile: { cloudinaryPublicId?: string } | null = null;
  let portfolioModified = false;

  for (const item of db.portfolio) {
    if (Array.isArray(item.projectFiles)) {
      const found = item.projectFiles.find((f) => f.filename === filename);
      if (found) {
        matchedFile = found;
        item.projectFiles = item.projectFiles.filter((f) => f.filename !== filename);
        portfolioModified = true;
      }
    }
  }

  // Remove corresponding Cloudinary raw resource (try stored publicId, new ext-preserving id, and legacy stripped id)
  if (cloudinaryCloudName) {
    const candidateIds = matchedFile?.cloudinaryPublicId
      ? [matchedFile.cloudinaryPublicId]
      : Array.from(
          new Set([
            `shahbaz_tech_labs/projectfiles/${filename}`,
            `shahbaz_tech_labs/projectfiles/${filename.replace(/\.[^.]+$/, "")}`,
          ])
        );
    for (const pid of candidateIds) {
      try {
        await cloudinary.uploader.destroy(pid, {
          resource_type: "raw",
        });
      } catch (err) {
        console.error(
          "Cloudinary project file destroy failed:",
          err instanceof Error ? err.message : String(err)
        );
      }
    }
  }

  // Delete from local disk if it exists
  if (fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      res.status(500).json({ error: "Could not delete project file from storage." });
      return;
    }
  }

  if (portfolioModified) {
    addAuditLog(db, req.authUser!.name, "DELETE_PROJECT_FILE", "PORTFOLIO", filename, `Deleted project file ${filename}`);
    saveDb(db);
  }

  res.json({ ok: true });
});

// Admin: Replace uploaded image/video in place (protected assets blocked)
app.put(
  "/api/admin/media/:id/replace",
  requireAdmin,
  rateLimit("replace_media", 20, 60_000),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      dataUrl: z.string().min(32).max(17_000_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide a valid image or video file." });
      return;
    }
    const db = loadDb();
    const library = listMediaLibrary(db);
    const target = library.find((m) => m.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: "Media asset not found." });
      return;
    }
    if (target.isProtected || target.url.startsWith("/assets/aistudio/")) {
      res.status(403).json({ error: "Official protected brand assets (logo, founder photo, UPI QR) cannot be replaced here." });
      return;
    }
    const isVideo = target.mediaKind === "video" || /\.(mp4|webm|ogg)$/i.test(target.filename);
    const raw = parsed.data.dataUrl.trim();
    let buf: Buffer;
    let ext: string | null = null;
    if (isVideo) {
      const m = /^data:video\/(?:mp4|webm|ogg);base64,([A-Za-z0-9+/=]+)$/i.exec(raw);
      if (!m) {
        res.status(400).json({ error: "Replace video with a valid MP4, WebM, or OGG file." });
        return;
      }
      buf = Buffer.from(m[1], "base64");
      if (buf.length === 0 || buf.length > 12 * 1024 * 1024) {
        res.status(400).json({ error: "Replacement video must be under 12 MB." });
        return;
      }
      ext = detectVideoExtension(buf);
    } else {
      const m = /^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(raw);
      if (!m) {
        res.status(400).json({ error: "Replace image with a valid PNG, JPG, or WEBP file." });
        return;
      }
      buf = Buffer.from(m[1], "base64");
      if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: "Replacement image must be under 5 MB." });
        return;
      }
      ext = detectImageExtension(buf);
    }
    if (!ext) {
      res.status(400).json({ error: "File contents do not match the expected format." });
      return;
    }

    try {
      const uploadResult = await uploadToCloudinaryOrLocal(
        buf,
        target.folder || (isVideo ? "Videos" : "General"),
        target.filename,
        PUBLIC_UPLOADS_DIR,
        isVideo ? "video" : "image",
        {
          overwrite: true,
          invalidate: true,
          publicIdOverride: target.cloudinaryPublicId || undefined,
        }
      );

      let stored = db.mediaAssets.find((m) => m.url === target.url);
      if (!stored) {
        stored = { ...target };
        db.mediaAssets.unshift(stored);
      }
      stored.url = uploadResult.url;
      stored.mimeType = isVideo ? `video/${ext}` : ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      stored.sizeBytes = buf.length;
      stored.cloudinaryPublicId = uploadResult.publicId;
      addAuditLog(db, req.authUser!.name, "REPLACE_MEDIA", "MEDIA", target.filename, `Replaced file ${target.url}`);
      saveDb(db);
      res.json({ ok: true, asset: stored });
    } catch (err) {
      console.error("Media replacement error:", err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: "Failed to replace media asset." });
    }
  }
);

// Admin: Media Library CRUD
app.get("/api/admin/media", requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = loadDb();
  res.json({ media: listMediaLibrary(db) });
});

app.patch("/api/admin/media/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(80).optional(),
    altText: z.string().trim().max(240).optional(),
    tag: MEDIA_TAG_ENUM.optional(),
    folder: z.string().trim().min(1).max(50).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid media metadata." });
    return;
  }
  const db = loadDb();
  const library = listMediaLibrary(db);
  const found = library.find((m) => m.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: "Media asset not found." });
    return;
  }
  let stored = db.mediaAssets.find((m) => m.url === found.url);
  if (!stored) {
    stored = { ...found };
    db.mediaAssets.unshift(stored);
  }
  if (parsed.data.label !== undefined) stored.label = parsed.data.label;
  if (parsed.data.altText !== undefined) stored.altText = parsed.data.altText;
  if (parsed.data.tag !== undefined) stored.tag = parsed.data.tag;
  if (parsed.data.folder !== undefined) stored.folder = parsed.data.folder;
  addAuditLog(db, req.authUser!.name, "UPDATE_MEDIA", "MEDIA", stored.filename, `Updated metadata for ${stored.label}`);
  saveDb(db);
  res.json({ asset: stored });
});

app.delete("/api/admin/media/:id", requireAdmin, async (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const library = listMediaLibrary(db);
  const target = library.find((m) => m.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "Media asset not found." });
    return;
  }
  if (target.isProtected || target.url.startsWith("/assets/aistudio/")) {
    res.status(403).json({ error: "Protected brand assets cannot be deleted." });
    return;
  }
  if (target.cloudinaryPublicId) {
    try {
      const isVideo = target.mediaKind === "video" || /\.(mp4|webm|ogg)$/i.test(target.filename);
      await cloudinary.uploader.destroy(target.cloudinaryPublicId, {
        resource_type: isVideo ? "video" : "image",
      });
    } catch (err) {
      console.error(
        "Cloudinary asset destroy failed:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  const filePath = resolveSafeChildPath(PUBLIC_UPLOADS_DIR, target.filename);
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {}
  }
  db.mediaAssets = db.mediaAssets.filter((m) => m.url !== target.url);
  addAuditLog(db, req.authUser!.name, "DELETE_MEDIA", "MEDIA", target.filename, `Deleted uploaded file ${target.url}`);
  saveDb(db);
  res.json({ ok: true });
});

// Admin: Update Site Setting
app.put("/api/admin/settings/:key", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    valueEn: z.string().max(10000),
    valueHi: z.string().max(10000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid setting value." });
    return;
  }
  const db = loadDb();
  const setting = db.settings.find((s) => s.key === req.params.key);
  if (!setting) {
    res.status(404).json({ error: "Setting not found." });
    return;
  }
  setting.valueEn = parsed.data.valueEn;
  setting.valueHi = parsed.data.valueHi;
  setting.updatedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "UPDATE_SETTING", "SETTING", setting.key, `Updated ${setting.key}`);
  saveDb(db);
  res.json({ setting });
});

app.post("/api/admin/settings/:key/reset", requireAdmin, (req: AuthedRequest, res: Response) => {
  const defaults = createInitialSettings();
  const def = defaults.find((d) => d.key === req.params.key);
  if (!def) {
    res.status(404).json({ error: "No factory default defined for this setting." });
    return;
  }
  const db = loadDb();
  const idx = db.settings.findIndex((s) => s.key === req.params.key);
  const nowIso = new Date().toISOString();
  if (idx >= 0) {
    db.settings[idx] = { ...def, updatedAt: nowIso };
  } else {
    db.settings.push({ ...def, updatedAt: nowIso });
  }
  addAuditLog(db, req.authUser!.name, "RESET_SETTING", "SETTING", def.key, `Reset ${def.key} to verified default`);
  saveDb(db);
  res.json({ setting: db.settings.find((s) => s.key === def.key) });
});

// Admin: Unified Admin Account & Public Profile Update / Reset
const adminProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  designation: z.string().trim().min(2).max(100),
  brandName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).default(""),
  whatsappNumber: z.string().trim().max(30).default(""),
  instagramUrl: z.string().trim().max(300).default(""),
  linkedinUrl: z.string().trim().max(300).default(""),
  address: z.string().trim().max(500).default(""),
  mapsLocation: z.string().trim().max(300).default(""),
  summaryEn: z.string().trim().max(2000).default(""),
  objectiveEn: z.string().trim().max(2000).default(""),
  descriptionEn: z.string().trim().max(2000).default(""),
  photoUrl: z.string().trim().max(350).default(""),
  syncPublicProfile: z.boolean().optional().default(true),
});

const PROFILE_SETTING_KEYS = new Set([
  "brand_name",
  "brand_logo",
  "owner_name",
  "owner_designation",
  "contact_email",
  "contact_phone",
  "whatsapp_number",
  "social_instagram",
  "social_linkedin",
  "business_address",
  "maps_location",
  "founder_summary",
  "founder_objective",
  "founder_description",
  "founder_photo",
]);

app.put("/api/admin/profile", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = adminProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid profile input." });
    return;
  }
  const data = parsed.data;
  if (data.instagramUrl && !isSafeHttpUrl(data.instagramUrl)) {
    res.status(400).json({ error: "Instagram URL must start with http:// or https://." });
    return;
  }
  if (data.linkedinUrl && !isSafeHttpUrl(data.linkedinUrl)) {
    res.status(400).json({ error: "LinkedIn URL must start with http:// or https://." });
    return;
  }
  if (data.photoUrl && !isSafeAssetOrHttpUrl(data.photoUrl)) {
    res.status(400).json({ error: "Profile photo URL must be a valid upload path or http(s) URL." });
    return;
  }

  const db = loadDb();
  const adminUser = db.users.find((u) => u.id === req.authUser!.id);
  if (!adminUser) {
    res.status(404).json({ error: "Admin account not found." });
    return;
  }

  const emailLower = data.email.toLowerCase();
  if (db.users.some((u) => u.id !== adminUser.id && u.email.toLowerCase() === emailLower)) {
    res.status(409).json({ error: "Another account already uses this email address." });
    return;
  }

  adminUser.name = data.name;
  adminUser.email = emailLower;
  adminUser.designation = data.designation;
  adminUser.companyName = data.brandName;
  adminUser.phone = data.phone;
  adminUser.address = data.address;
  adminUser.photoUrl = data.photoUrl;

  if (data.syncPublicProfile) {
    const nowIso = new Date().toISOString();
    const defaultsByKey = new Map(createInitialSettings().map((s) => [s.key, s]));
    const applySetting = (key: string, valEn: string, syncHi: boolean) => {
      const existing = db.settings.find((s) => s.key === key);
      if (existing) {
        existing.valueEn = valEn;
        if (syncHi) existing.valueHi = valEn;
        existing.updatedAt = nowIso;
      } else {
        const def = defaultsByKey.get(key);
        if (def) {
          db.settings.push({
            ...def,
            valueEn: valEn,
            valueHi: syncHi ? valEn : def.valueHi,
            updatedAt: nowIso,
          });
        }
      }
    };

    applySetting("owner_name", data.name, false);
    applySetting("owner_designation", data.designation, false);
    applySetting("brand_name", data.brandName, false);
    applySetting("contact_email", data.email, true);
    applySetting("contact_phone", data.phone, true);
    applySetting("whatsapp_number", data.whatsappNumber, true);
    applySetting("social_instagram", data.instagramUrl, true);
    applySetting("social_linkedin", data.linkedinUrl, true);
    applySetting("business_address", data.address, false);
    applySetting("maps_location", data.mapsLocation, true);
    applySetting("founder_summary", data.summaryEn, false);
    applySetting("founder_objective", data.objectiveEn, false);
    applySetting("founder_description", data.descriptionEn, false);
    applySetting("founder_photo", data.photoUrl, true);
  }

  addAuditLog(
    db,
    adminUser.name,
    "UPDATE_ADMIN_PROFILE",
    "USER",
    adminUser.id,
    `Updated Admin profile (${adminUser.email}${data.syncPublicProfile ? " · synced to site" : ""})`
  );
  saveDb(db);
  res.json({ ok: true, user: toPublicUser(adminUser), settings: db.settings });
});

app.post("/api/admin/profile/reset", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const adminUser = db.users.find((u) => u.id === req.authUser!.id);
  if (!adminUser) {
    res.status(404).json({ error: "Admin account not found." });
    return;
  }

  const nowIso = new Date().toISOString();
  const defaults = createInitialSettings();
  for (const def of defaults) {
    if (!PROFILE_SETTING_KEYS.has(def.key)) continue;
    const idx = db.settings.findIndex((s) => s.key === def.key);
    if (idx >= 0) {
      db.settings[idx] = { ...def, updatedAt: nowIso };
    } else {
      db.settings.push({ ...def, updatedAt: nowIso });
    }
  }

  const defaultAdminEmail = "mdshahbaz8016252377@gmail.com";
  const emailTakenByOther = db.users.some(
    (u) => u.id !== adminUser.id && u.email.toLowerCase() === defaultAdminEmail
  );

  adminUser.name = "MD SHAHBAZ";
  if (!emailTakenByOther) {
    adminUser.email = defaultAdminEmail;
  }
  adminUser.designation = "Founder & CEO";
  adminUser.companyName = "SHAHBAZ TECH LABS";
  adminUser.phone = "+91 8016252377";
  adminUser.address = "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India.";
  adminUser.photoUrl = "/assets/aistudio/file_00000000184881f48ae204b19038c63e_7f894882.png";

  addAuditLog(
    db,
    adminUser.name,
    "RESET_ADMIN_PROFILE",
    "USER",
    adminUser.id,
    "Reset Admin & public Founder profile to verified defaults."
  );
  saveDb(db);
  res.json({ ok: true, user: toPublicUser(adminUser), settings: db.settings });
});

// Admin: CMS Sections CRUD, Media, Layout & Reordering (supports live & draft mode)
const cmsLayoutVariantEnum = z.enum([
  "default",
  "split-left",
  "split-right",
  "centered",
  "banner",
  "card",
]);

const cmsSectionUpdateSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  page: z.string().trim().min(1).max(60).optional(),
  sortOrder: z.number().int().min(1).max(500).optional(),
  isVisible: z.boolean().optional(),
  titleEn: z.string().max(240),
  titleHi: z.string().max(240),
  subtitleEn: z.string().max(320),
  subtitleHi: z.string().max(320),
  bodyEn: z.string().max(8000),
  bodyHi: z.string().max(8000),
  ctaLabelEn: z.string().max(80),
  ctaLabelHi: z.string().max(80),
  ctaUrl: z.string().trim().max(300).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().default(""),
  bannerUrl: z.string().trim().max(500).optional().default(""),
  videoUrl: z.string().trim().max(500).optional().default(""),
  layoutVariant: cmsLayoutVariantEnum.optional().default("default"),
  bgAccent: z.string().trim().max(20).optional().default(""),
  bgColor: z.string().trim().max(20).optional().default(""),
  padding: z.enum(["compact", "normal", "spacious"]).optional().default("normal"),
  borderStyle: z.enum(["default", "glow", "none"]).optional().default("default"),
  animation: z.enum(["none", "fade-up", "zoom-in", "slide-left"]).optional().default("none"),
});

const cmsSectionCreateSchema = cmsSectionUpdateSchema.extend({
  page: z.string().trim().min(1).max(60).default("home"),
  key: z.string().trim().max(80).optional(),
});

app.put("/api/admin/sections/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = cmsSectionUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid section content." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.imageUrl) || !isSafeAssetOrHttpUrl(parsed.data.bannerUrl)) {
    res.status(400).json({ error: "Image and banner URLs must be safe http(s) or local upload paths." });
    return;
  }
  if (!isSafeVideoUrl(parsed.data.videoUrl)) {
    res.status(400).json({ error: "Video URL must be a valid http(s) or uploaded video path." });
    return;
  }
  if (parsed.data.bgAccent && !HEX_COLOR_RE.test(parsed.data.bgAccent)) {
    res.status(400).json({ error: "Accent color must be a 6-digit hex color (e.g. #00D4FF)." });
    return;
  }

  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).sections : db.sections;
  const sec = targetList.find((s) => s.id === req.params.id);
  if (!sec) {
    res.status(404).json({ error: "Section not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(
      db,
      req.authUser!.name,
      `Before editing section #${sec.sectionNumber}`,
      `Auto-saved before updating "${sec.titleEn}"`
    );
  }
  if (parsed.data.page) sec.page = parsed.data.page.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (parsed.data.sortOrder !== undefined) sec.sortOrder = parsed.data.sortOrder;
  if (parsed.data.isVisible !== undefined) sec.isVisible = parsed.data.isVisible;
  sec.titleEn = parsed.data.titleEn;
  sec.titleHi = parsed.data.titleHi;
  sec.subtitleEn = parsed.data.subtitleEn;
  sec.subtitleHi = parsed.data.subtitleHi;
  sec.bodyEn = parsed.data.bodyEn;
  sec.bodyHi = parsed.data.bodyHi;
  sec.ctaLabelEn = parsed.data.ctaLabelEn;
  sec.ctaLabelHi = parsed.data.ctaLabelHi;
  sec.ctaUrl =
    !parsed.data.ctaUrl ||
    parsed.data.ctaUrl.startsWith("/") ||
    isSafeHttpUrl(parsed.data.ctaUrl)
      ? parsed.data.ctaUrl
      : "";
  sec.imageUrl = parsed.data.imageUrl;
  sec.bannerUrl = parsed.data.bannerUrl;
  sec.videoUrl = parsed.data.videoUrl;
  sec.layoutVariant = parsed.data.layoutVariant;
  sec.bgAccent = parsed.data.bgAccent;
  sec.bgColor = parsed.data.bgColor && HEX_COLOR_RE.test(parsed.data.bgColor) ? parsed.data.bgColor : "";
  sec.padding = parsed.data.padding;
  sec.borderStyle = parsed.data.borderStyle;
  sec.animation = parsed.data.animation;
  sec.updatedAt = new Date().toISOString();

  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = sec.updatedAt;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = sec.updatedAt;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CMS_SECTION" : "UPDATE_CMS_SECTION",
    "CMS_SECTION",
    sec.id,
    `${isDraft ? "Saved draft for" : "Updated"} section #${sec.sectionNumber}`
  );
  saveDb(db);
  res.json({ section: sec, draftStatus: buildDraftStatus(db) });
});

app.post("/api/admin/sections", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = cmsSectionCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid section payload." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.imageUrl) || !isSafeAssetOrHttpUrl(parsed.data.bannerUrl)) {
    res.status(400).json({ error: "Image and banner URLs must be safe http(s) or local upload paths." });
    return;
  }
  if (!isSafeVideoUrl(parsed.data.videoUrl)) {
    res.status(400).json({ error: "Video URL must be a valid http(s) or uploaded video path." });
    return;
  }
  if (parsed.data.bgAccent && !HEX_COLOR_RE.test(parsed.data.bgAccent)) {
    res.status(400).json({ error: "Accent color must be a 6-digit hex color." });
    return;
  }

  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).sections : db.sections;
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before adding section", `Auto-saved before adding "${parsed.data.titleEn}"`);
  }
  const maxNum = targetList.reduce((m, s) => Math.max(m, s.sectionNumber), 0);
  const maxOrder = targetList.reduce((m, s) => Math.max(m, s.sortOrder), 0);
  const safePage = parsed.data.page.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "home";
  const safeKey =
    (parsed.data.key || parsed.data.titleEn || `section_${maxNum + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 60) || `custom_sec_${maxNum + 1}`;
  const ts = new Date().toISOString();
  const created: CmsSection = {
    id: makeId("sec"),
    sectionNumber: maxNum + 1,
    key: safeKey,
    page: safePage,
    sortOrder: parsed.data.sortOrder ?? maxOrder + 1,
    isVisible: parsed.data.isVisible ?? true,
    titleEn: parsed.data.titleEn || "New Section",
    titleHi: parsed.data.titleHi || parsed.data.titleEn || "नया सेक्शन",
    subtitleEn: parsed.data.subtitleEn || "",
    subtitleHi: parsed.data.subtitleHi || "",
    bodyEn: parsed.data.bodyEn || "",
    bodyHi: parsed.data.bodyHi || "",
    ctaLabelEn: parsed.data.ctaLabelEn || "",
    ctaLabelHi: parsed.data.ctaLabelHi || "",
    ctaUrl:
      !parsed.data.ctaUrl ||
      parsed.data.ctaUrl.startsWith("/") ||
      isSafeHttpUrl(parsed.data.ctaUrl)
        ? parsed.data.ctaUrl
        : "",
    imageUrl: parsed.data.imageUrl,
    bannerUrl: parsed.data.bannerUrl,
    videoUrl: parsed.data.videoUrl,
    layoutVariant: parsed.data.layoutVariant,
    bgAccent: parsed.data.bgAccent,
    bgColor: parsed.data.bgColor && HEX_COLOR_RE.test(parsed.data.bgColor) ? parsed.data.bgColor : "",
    padding: parsed.data.padding,
    borderStyle: parsed.data.borderStyle,
    animation: parsed.data.animation,
    isCustom: true,
    updatedAt: ts,
  };
  targetList.push(created);
  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = ts;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_SECTION" : "CREATE_CMS_SECTION",
    "CMS_SECTION",
    created.id,
    `Created section #${created.sectionNumber} on "${created.page}"`
  );
  saveDb(db);
  res.status(201).json({ section: created, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/sections/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).sections : db.sections;
  const idx = targetList.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Section not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(
      db,
      req.authUser!.name,
      `Before deleting section #${targetList[idx].sectionNumber}`,
      `Auto-saved before removing "${targetList[idx].titleEn}"`
    );
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = ts;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_SECTION" : "DELETE_CMS_SECTION",
    "CMS_SECTION",
    removed.id,
    `Deleted section #${removed.sectionNumber} (${removed.key})`
  );
  saveDb(db);
  res.json({ ok: true, draftStatus: buildDraftStatus(db) });
});

// Admin: Duplicate Section
app.post("/api/admin/sections/:id/duplicate", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.body?.mode === "draft";
  const db = loadDb();
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).sections : db.sections;
  const source = targetList.find((s) => s.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: "Section not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(
      db,
      req.authUser!.name,
      `Before duplicating section #${source.sectionNumber}`,
      `Auto-saved before cloning "${source.titleEn}"`
    );
  }
  const maxNum = targetList.reduce((m, s) => Math.max(m, s.sectionNumber), 0);
  const ts = new Date().toISOString();
  const copy: CmsSection = {
    ...JSON.parse(JSON.stringify(source)),
    id: makeId("sec"),
    sectionNumber: maxNum + 1,
    key: `${source.key}_copy_${maxNum + 1}`.slice(0, 64),
    titleEn: `${source.titleEn} (Copy)`.slice(0, 140),
    titleHi: source.titleHi ? `${source.titleHi} (कॉपी)`.slice(0, 140) : "",
    sortOrder: source.sortOrder + 1,
    isCustom: true,
    updatedAt: ts,
  };
  targetList.push(copy);
  targetList.sort((a, b) => a.sortOrder - b.sortOrder);
  targetList.forEach((s, idx) => {
    s.sortOrder = idx + 1;
  });
  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = ts;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    "DUPLICATE_CMS_SECTION",
    "CMS_SECTION",
    copy.id,
    `Duplicated section #${source.sectionNumber} -> #${copy.sectionNumber}`
  );
  saveDb(db);
  res.status(201).json({ section: copy, draftStatus: buildDraftStatus(db) });
});

app.post("/api/admin/sections/reorder", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z
    .object({
      mode: z.enum(["live", "draft"]).optional().default("live"),
      order: z
        .array(
          z.object({
            id: z.string().min(1),
            sortOrder: z.number().int().min(1).max(500),
          })
        )
        .min(1)
        .max(500)
        .optional(),
      orderedIds: z.array(z.string().min(1)).min(1).max(500).optional(),
    })
    .refine(
      (val) => Boolean(val.order?.length || val.orderedIds?.length),
      "Provide either order or orderedIds."
    );
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid reorder payload." });
    return;
  }
  const orderPairs = parsed.data.order?.length
    ? parsed.data.order
    : (parsed.data.orderedIds || []).map((id, idx) => ({ id, sortOrder: idx + 1 }));
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).sections : db.sections;
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before reordering sections", "Auto-saved before changing section order");
  }
  const orderMap = new Map(orderPairs.map((o) => [o.id, o.sortOrder]));
  const ts = new Date().toISOString();
  for (const sec of targetList) {
    const nextOrder = orderMap.get(sec.id);
    if (nextOrder !== undefined) {
      sec.sortOrder = nextOrder;
      sec.updatedAt = ts;
    }
  }
  targetList.sort((a, b) => a.sortOrder - b.sortOrder);
  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = ts;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_REORDER_SECTIONS" : "REORDER_CMS_SECTIONS",
    "CMS_SECTION",
    "batch",
    `Reordered ${orderPairs.length} sections`
  );
  saveDb(db);
  res.json({ sections: targetList, draftStatus: buildDraftStatus(db) });
});

// Admin: Pages & Per-Page SEO CRUD
const pageSeoSchema = z.object({
  metaTitleEn: z.string().trim().max(160).default(""),
  metaTitleHi: z.string().trim().max(160).default(""),
  metaDescriptionEn: z.string().trim().max(320).default(""),
  metaDescriptionHi: z.string().trim().max(320).default(""),
  keywords: z.string().trim().max(400).default(""),
  ogImageUrl: z.string().trim().max(500).default(""),
  canonicalUrl: z.string().trim().max(500).default(""),
  noIndex: z.boolean().default(false),
});

const pageWriteSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  slug: z.string().trim().min(2).max(60).optional(),
  titleEn: z.string().trim().min(1).max(120),
  titleHi: z.string().trim().max(120).default(""),
  navLabelEn: z.string().trim().max(40).default(""),
  navLabelHi: z.string().trim().max(40).default(""),
  bodyEn: z.string().max(10000).default(""),
  bodyHi: z.string().max(10000).default(""),
  bannerUrl: z.string().trim().max(500).default(""),
  videoUrl: z.string().trim().max(500).default(""),
  showInNav: z.boolean().default(true),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  sortOrder: z.number().int().min(1).max(200).optional(),
  seo: pageSeoSchema.optional(),
});

app.get("/api/admin/pages", requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = loadDb();
  res.json({ pages: [...db.pages].sort((a, b) => a.sortOrder - b.sortOrder) });
});

app.post("/api/admin/pages", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = pageWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid page details." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.bannerUrl) || !isSafeVideoUrl(parsed.data.videoUrl)) {
    res.status(400).json({ error: "Banner or video URL is not allowed." });
    return;
  }
  if (parsed.data.seo && (!isSafeAssetOrHttpUrl(parsed.data.seo.ogImageUrl) || !isSafeHttpUrl(parsed.data.seo.canonicalUrl))) {
    res.status(400).json({ error: "SEO image or canonical URL is invalid." });
    return;
  }
  const db = loadDb();
  const rawSlug = (parsed.data.slug || parsed.data.titleEn)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  if (!rawSlug || RESERVED_PAGE_SLUGS.has(rawSlug)) {
    res.status(400).json({ error: "Choose a unique page slug (cannot override system routes)." });
    return;
  }
  const isDraft = parsed.data.mode === "draft";
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).pages : db.pages;
  if (targetList.some((p) => p.slug === rawSlug)) {
    res.status(409).json({ error: `A page with slug "/page/${rawSlug}" already exists.` });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before creating page", `Auto-saved before creating /page/${rawSlug}`);
  }
  const ts = new Date().toISOString();
  const maxOrder = targetList.reduce((m, p) => Math.max(m, p.sortOrder), 0);
  const page: CmsPage = {
    id: makeId("page"),
    slug: rawSlug,
    titleEn: parsed.data.titleEn,
    titleHi: parsed.data.titleHi || parsed.data.titleEn,
    navLabelEn: parsed.data.navLabelEn || parsed.data.titleEn.slice(0, 24),
    navLabelHi: parsed.data.navLabelHi || parsed.data.titleHi || parsed.data.titleEn.slice(0, 24),
    bodyEn: parsed.data.bodyEn,
    bodyHi: parsed.data.bodyHi,
    bannerUrl: parsed.data.bannerUrl,
    videoUrl: parsed.data.videoUrl,
    showInNav: parsed.data.showInNav,
    isSystemPage: false,
    status: parsed.data.status,
    sortOrder: parsed.data.sortOrder ?? maxOrder + 1,
    seo: parsed.data.seo || {
      metaTitleEn: `${parsed.data.titleEn} | SHAHBAZ TECH LABS`,
      metaTitleHi: `${parsed.data.titleHi || parsed.data.titleEn} | शहबाज़ टेक लैब्स`,
      metaDescriptionEn: parsed.data.bodyEn.slice(0, 155),
      metaDescriptionHi: (parsed.data.bodyHi || parsed.data.bodyEn).slice(0, 155),
      keywords: "",
      ogImageUrl: "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
      canonicalUrl: "",
      noIndex: false,
    },
    createdAt: ts,
    updatedAt: ts,
  };
  targetList.push(page);
  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = ts;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = ts;
  }
  addAuditLog(db, req.authUser!.name, "CREATE_CMS_PAGE", "CMS_PAGE", page.id, `Created page /page/${page.slug}`);
  saveDb(db);
  res.status(201).json({ page, draftStatus: buildDraftStatus(db) });
});

app.put("/api/admin/pages/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = pageWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid page update." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.bannerUrl) || !isSafeVideoUrl(parsed.data.videoUrl)) {
    res.status(400).json({ error: "Banner or video URL is not allowed." });
    return;
  }
  if (parsed.data.seo && (!isSafeAssetOrHttpUrl(parsed.data.seo.ogImageUrl) || !isSafeHttpUrl(parsed.data.seo.canonicalUrl))) {
    res.status(400).json({ error: "SEO image or canonical URL is invalid." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const targetList = isDraft ? ensureDraftState(db, req.authUser!.name).pages : db.pages;
  const page = targetList.find((p) => p.id === req.params.id);
  if (!page) {
    res.status(404).json({ error: "Page not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, `Before editing page "${page.titleEn}"`, `Auto-saved before updating /${page.slug}`);
  }
  if (!page.isSystemPage && parsed.data.slug) {
    const oldSlug = page.slug;
    const nextSlug = parsed.data.slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    if (!nextSlug || RESERVED_PAGE_SLUGS.has(nextSlug)) {
      res.status(400).json({ error: "Invalid or reserved page slug." });
      return;
    }
    if (targetList.some((p) => p.id !== page.id && p.slug === nextSlug)) {
      res.status(409).json({ error: "Another page already uses that slug." });
      return;
    }
    page.slug = nextSlug;
    if (oldSlug !== nextSlug) {
      const secList = isDraft && db.cmsDraft ? db.cmsDraft.sections : db.sections;
      for (const s of secList) {
        if (s.page === oldSlug) s.page = nextSlug;
      }
    }
  }
  page.titleEn = parsed.data.titleEn;
  page.titleHi = parsed.data.titleHi || parsed.data.titleEn;
  page.navLabelEn = parsed.data.navLabelEn || parsed.data.titleEn.slice(0, 24);
  page.navLabelHi = parsed.data.navLabelHi || parsed.data.titleHi || parsed.data.titleEn.slice(0, 24);
  page.bodyEn = parsed.data.bodyEn;
  page.bodyHi = parsed.data.bodyHi;
  page.bannerUrl = parsed.data.bannerUrl;
  page.videoUrl = parsed.data.videoUrl;
  page.showInNav = parsed.data.showInNav;
  page.status = page.isSystemPage ? "PUBLISHED" : parsed.data.status;
  if (parsed.data.sortOrder !== undefined) page.sortOrder = parsed.data.sortOrder;
  if (parsed.data.seo) page.seo = parsed.data.seo;
  page.updatedAt = new Date().toISOString();
  if (isDraft && db.cmsDraft) {
    db.cmsDraft.updatedAt = page.updatedAt;
    db.cmsDraft.updatedBy = req.authUser!.name;
  } else {
    db.cmsPublishedAt = page.updatedAt;
  }
  addAuditLog(db, req.authUser!.name, "UPDATE_CMS_PAGE", "CMS_PAGE", page.id, `Updated page "${page.titleEn}"`);
  saveDb(db);
  res.json({ page, draftStatus: buildDraftStatus(db) });
});

app.put("/api/admin/pages/:id/seo", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = pageSeoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid SEO settings." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.ogImageUrl) || !isSafeHttpUrl(parsed.data.canonicalUrl)) {
    res.status(400).json({ error: "OG image or canonical URL must be safe." });
    return;
  }
  const db = loadDb();
  const page = db.pages.find((p) => p.id === req.params.id);
  if (!page) {
    res.status(404).json({ error: "Page not found." });
    return;
  }
  page.seo = parsed.data;
  page.updatedAt = new Date().toISOString();
  db.cmsPublishedAt = page.updatedAt;
  addAuditLog(db, req.authUser!.name, "UPDATE_PAGE_SEO", "CMS_PAGE", page.id, `Updated SEO metadata for "${page.slug}"`);
  saveDb(db);
  res.json({ page });
});

app.delete("/api/admin/pages/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.pages.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Page not found." });
    return;
  }
  if (db.pages[idx].isSystemPage) {
    res.status(403).json({ error: "System pages cannot be deleted." });
    return;
  }
  pushCmsRevision(db, req.authUser!.name, `Before deleting page "${db.pages[idx].titleEn}"`, `Auto-saved before deleting /page/${db.pages[idx].slug}`);
  const [removed] = db.pages.splice(idx, 1);
  // Also unlink custom sections belonging strictly to the removed custom page
  db.sections = db.sections.filter((s) => !(s.isCustom && s.page === removed.slug));
  db.cmsPublishedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "DELETE_CMS_PAGE", "CMS_PAGE", removed.id, `Deleted custom page /page/${removed.slug}`);
  saveDb(db);
  res.json({ ok: true });
});

// Admin: Duplicate any page (system or custom) into a new Draft custom page with cloned sections
app.post("/api/admin/pages/:id/duplicate", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const source = db.pages.find((p) => p.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: "Page not found." });
    return;
  }
  pushCmsRevision(db, req.authUser!.name, `Before duplicating page "${source.titleEn}"`, `Auto-saved before cloning /${source.slug}`);
  let candidateSlug = `${source.slug}-copy`.slice(0, 46);
  let counter = 2;
  while (db.pages.some((p) => p.slug === candidateSlug) || RESERVED_PAGE_SLUGS.has(candidateSlug)) {
    candidateSlug = `${source.slug}-copy-${counter}`.slice(0, 48);
    counter += 1;
  }
  const ts = new Date().toISOString();
  const maxOrder = db.pages.reduce((m, p) => Math.max(m, p.sortOrder), 0);
  const clone: CmsPage = {
    ...JSON.parse(JSON.stringify(source)),
    id: makeId("page"),
    slug: candidateSlug,
    titleEn: `${source.titleEn} (Copy)`,
    titleHi: source.titleHi ? `${source.titleHi} (कॉपी)` : `${source.titleEn} (Copy)`,
    navLabelEn: `${source.navLabelEn || source.titleEn} Copy`.slice(0, 24),
    navLabelHi: `${source.navLabelHi || source.titleHi} कॉपी`.slice(0, 24),
    isSystemPage: false,
    showInNav: false,
    status: "DRAFT",
    sortOrder: maxOrder + 1,
    createdAt: ts,
    updatedAt: ts,
  };
  db.pages.push(clone);

  const sourceSections = db.sections.filter((s) => s.page === source.slug);
  let maxSecNum = db.sections.reduce((m, s) => Math.max(m, s.sectionNumber), 0);
  let maxSecOrder = db.sections.reduce((m, s) => Math.max(m, s.sortOrder), 0);
  for (const s of sourceSections) {
    maxSecNum += 1;
    maxSecOrder += 1;
    db.sections.push({
      ...JSON.parse(JSON.stringify(s)),
      id: makeId("sec"),
      sectionNumber: maxSecNum,
      key: `${s.key}_${candidateSlug}`.slice(0, 64),
      page: candidateSlug,
      sortOrder: maxSecOrder,
      isCustom: true,
      updatedAt: ts,
    });
  }
  db.cmsPublishedAt = ts;
  addAuditLog(db, req.authUser!.name, "DUPLICATE_CMS_PAGE", "CMS_PAGE", clone.id, `Duplicated "${source.slug}" -> "/page/${clone.slug}" (${sourceSections.length} sections)`);
  saveDb(db);
  res.status(201).json({ page: clone, clonedSections: sourceSections.length });
});

// Admin: Theme, Colors, Fonts & Layout Controls
const themeSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  preset: z.enum([
    "obsidian-cyan",
    "midnight-violet",
    "emerald-studio",
    "amber-noir",
    "clean-slate",
    "custom",
  ]),
  primaryColor: z.string().regex(HEX_COLOR_RE),
  secondaryColor: z.string().regex(HEX_COLOR_RE),
  backgroundColor: z.string().regex(HEX_COLOR_RE),
  surfaceColor: z.string().regex(HEX_COLOR_RE),
  textColor: z.string().regex(HEX_COLOR_RE),
  mutedColor: z.string().regex(HEX_COLOR_RE),
  displayFont: z.string().refine((f) => ALLOWED_THEME_FONTS.has(f), "Unsupported display font."),
  bodyFont: z.string().refine((f) => ALLOWED_THEME_FONTS.has(f), "Unsupported body font."),
  layoutWidth: z.enum(["compact", "standard", "wide"]),
  borderRadius: z.enum(["sharp", "rounded", "pill"]),
  cardStyle: z.enum(["bordered", "elevated", "glass"]),
  navbarStyle: z.enum(["blur", "solid", "transparent"]),
  spacingDensity: z.enum(["compact", "comfortable", "spacious"]).optional().default("comfortable"),
  borderStyle: z.enum(["subtle", "crisp", "glow", "none"]).optional().default("subtle"),
  animationStyle: z.enum(["smooth", "snappy", "minimal", "none"]).optional().default("smooth"),
  footerStyle: z.enum(["standard", "minimal", "centered"]).optional().default("standard"),
});

app.put("/api/admin/theme", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = themeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid theme settings." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const ts = new Date().toISOString();
  const { mode: _mode, ...themeFields } = parsed.data;
  void _mode;
  const nextTheme: ThemeConfig = { ...themeFields, updatedAt: ts };
  if (isDraft) {
    const draft = ensureDraftState(db, req.authUser!.name);
    draft.theme = nextTheme;
    draft.updatedAt = ts;
    draft.updatedBy = req.authUser!.name;
  } else {
    pushCmsRevision(db, req.authUser!.name, "Before updating theme", `Auto-saved before switching theme to ${nextTheme.preset}`);
    db.theme = nextTheme;
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_THEME" : "UPDATE_THEME",
    "THEME",
    nextTheme.preset,
    `${isDraft ? "Saved draft" : "Applied"} theme "${nextTheme.preset}" (${nextTheme.displayFont} / ${nextTheme.bodyFont})`
  );
  saveDb(db);
  res.json({ theme: nextTheme, draftStatus: buildDraftStatus(db) });
});

app.post("/api/admin/theme/reset", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  pushCmsRevision(db, req.authUser!.name, "Before resetting theme", "Auto-saved before restoring default Obsidian Cyan theme");
  db.theme = createInitialTheme();
  db.cmsPublishedAt = db.theme.updatedAt;
  addAuditLog(db, req.authUser!.name, "RESET_THEME", "THEME", "obsidian-cyan", "Reset theme to factory default");
  saveDb(db);
  res.json({ theme: db.theme, draftStatus: buildDraftStatus(db) });
});

// Admin: Draft, Preview & Publish Workflow
app.get("/api/admin/cms/draft-status", requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = loadDb();
  res.json({ draftStatus: buildDraftStatus(db) });
});

app.post("/api/admin/cms/save-draft", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const draft = ensureDraftState(db, req.authUser!.name);
  const ts = new Date().toISOString();
  if (Array.isArray(req.body?.sections)) {
    draft.sections = req.body.sections as CmsSection[];
  }
  if (Array.isArray(req.body?.pages)) {
    draft.pages = req.body.pages as CmsPage[];
  }
  if (req.body?.theme && typeof req.body.theme === "object") {
    const parsedTheme = themeSchema.safeParse({ ...req.body.theme, mode: "draft" });
    if (parsedTheme.success) {
      const { mode: _m, ...tf } = parsedTheme.data;
      void _m;
      draft.theme = { ...tf, updatedAt: ts };
    }
  }
  if (Array.isArray(req.body?.navigation)) {
    draft.navigation = req.body.navigation as NavMenuItem[];
  }
  if (req.body?.footer && typeof req.body.footer === "object") {
    draft.footer = req.body.footer as FooterConfig;
  }
  if (Array.isArray(req.body?.offers)) {
    draft.offers = req.body.offers as OfferRecord[];
  }
  if (Array.isArray(req.body?.coupons)) {
    draft.coupons = req.body.coupons as CouponRecord[];
  }
  if (Array.isArray(req.body?.testimonials)) {
    draft.testimonials = req.body.testimonials as TestimonialRecord[];
  }
  if (Array.isArray(req.body?.blogPosts)) {
    draft.blogPosts = req.body.blogPosts as BlogPostRecord[];
  }
  if (Array.isArray(req.body?.services)) {
    draft.services = req.body.services as ServiceItem[];
  }
  if (Array.isArray(req.body?.pricingPlans)) {
    draft.pricingPlans = req.body.pricingPlans as PricingPlan[];
  }
  touchDraft(db, req.authUser!.name, ts);
  addAuditLog(db, req.authUser!.name, "SAVE_CMS_DRAFT", "CMS", "draft", "Saved CMS working draft (not yet live)");
  saveDb(db);
  res.json({ ok: true, draftStatus: buildDraftStatus(db) });
});

app.get("/api/admin/cms/preview", requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const source = db.cmsDraft || {
    sections: db.sections,
    pages: db.pages,
    theme: db.theme,
    navigation: db.navigation,
    footer: db.footer,
    offers: db.offers,
    coupons: db.coupons,
    testimonials: db.testimonials,
    blogPosts: db.blogPosts,
    services: db.services,
    pricingPlans: db.pricingPlans,
  };
  const pagesList = [...source.pages].sort((a, b) => a.sortOrder - b.sortOrder);
  const seoByPage: Record<string, PageSeoSettings> = {};
  for (const p of pagesList) {
    seoByPage[p.slug] = p.seo;
  }
  res.json({
    isDraftPreview: Boolean(db.cmsDraft),
    draftStatus: buildDraftStatus(db),
    sections: [...source.sections].sort((a, b) => a.sortOrder - b.sortOrder),
    pages: pagesList.filter((p) => p.status === "PUBLISHED"),
    theme: source.theme,
    seoByPage,
    navigation: [...(source.navigation ?? db.navigation)].sort((a, b) => a.sortOrder - b.sortOrder),
    footer: source.footer ?? db.footer,
    offers: (source.offers ?? db.offers).filter((o) => o.isActive),
    coupons: source.coupons ?? db.coupons,
    testimonials: [...(source.testimonials ?? db.testimonials)]
      .filter((t) => t.isPublished)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    blogPosts: [...(source.blogPosts ?? db.blogPosts)]
      .filter((b) => b.status === "PUBLISHED")
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    services: [...(source.services ?? db.services)]
      .filter((s) => s.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    pricingPlans: [...(source.pricingPlans ?? db.pricingPlans)]
      .filter((p) => p.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  });
});

app.post("/api/admin/cms/publish", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  if (!db.cmsDraft) {
    res.status(400).json({ error: "No unpublished draft changes to publish." });
    return;
  }
  const label = typeof req.body?.label === "string" && req.body.label.trim()
    ? req.body.label.trim()
    : "Published draft changes";

  // Automatic server backup file before every live publish
  let prePublishBackup: ServerBackupInfo | null = null;
  try {
    prePublishBackup = writeServerBackupFile(db, req.authUser!.name, "pre-publish");
  } catch {
    res.status(500).json({ error: "Automatic pre-publish backup failed. Publish aborted safely." });
    return;
  }

  pushCmsRevision(db, req.authUser!.name, `Before publish: ${label}`, `Auto-backup ${prePublishBackup.filename}`);
  db.sections = db.cmsDraft.sections;
  db.pages = db.cmsDraft.pages;
  db.theme = db.cmsDraft.theme;
  if (Array.isArray(db.cmsDraft.navigation)) db.navigation = db.cmsDraft.navigation;
  if (db.cmsDraft.footer) db.footer = db.cmsDraft.footer;
  if (Array.isArray(db.cmsDraft.offers)) db.offers = db.cmsDraft.offers;
  if (Array.isArray(db.cmsDraft.coupons)) db.coupons = db.cmsDraft.coupons;
  if (Array.isArray(db.cmsDraft.testimonials)) db.testimonials = db.cmsDraft.testimonials;
  if (Array.isArray(db.cmsDraft.blogPosts)) db.blogPosts = db.cmsDraft.blogPosts;
  if (Array.isArray(db.cmsDraft.services)) db.services = db.cmsDraft.services;
  if (Array.isArray(db.cmsDraft.pricingPlans)) db.pricingPlans = db.cmsDraft.pricingPlans;
  db.cmsDraft = null;
  db.cmsPublishedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "PUBLISH_CMS_DRAFT", "CMS", "live", `${label} (backup: ${prePublishBackup.filename})`);
  saveDb(db);
  res.json({
    ok: true,
    publishedAt: db.cmsPublishedAt,
    prePublishBackup,
    draftStatus: buildDraftStatus(db),
  });
});

app.post("/api/admin/cms/discard-draft", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  db.cmsDraft = null;
  addAuditLog(db, req.authUser!.name, "DISCARD_CMS_DRAFT", "CMS", "draft", "Discarded unpublished CMS draft");
  saveDb(db);
  res.json({ ok: true, draftStatus: buildDraftStatus(db) });
});

// Admin: Revision History, Undo & Restore
app.get("/api/admin/cms/revisions", requireAdmin, (_req: AuthedRequest, res: Response) => {
  const db = loadDb();
  res.json({ revisions: stripRevisionSnapshots(db.cmsRevisions) });
});

app.post("/api/admin/cms/revisions", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    label: z.string().trim().min(2).max(120),
    summary: z.string().trim().max(260).optional().default("Manual snapshot"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Provide a valid snapshot name." });
    return;
  }
  const db = loadDb();
  const rev = pushCmsRevision(db, req.authUser!.name, parsed.data.label, parsed.data.summary, cloneSnapshot(db, "live"));
  addAuditLog(db, req.authUser!.name, "CREATE_CMS_REVISION", "CMS_REVISION", rev.id, `Saved snapshot "${rev.label}"`);
  saveDb(db);
  res.status(201).json({ revision: { ...rev, snapshot: undefined }, revisions: stripRevisionSnapshots(db.cmsRevisions) });
});

app.post("/api/admin/cms/undo", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  if (db.cmsRevisions.length === 0 || !db.cmsRevisions[0].snapshot) {
    res.status(404).json({ error: "No previous CMS revision available to undo." });
    return;
  }
  const target = db.cmsRevisions.shift()!;
  const snap = target.snapshot!;
  // Save current live state onto redo stack before reverting
  db.cmsRedoStack.unshift({
    id: makeId("redo"),
    label: `Redo: ${target.label}`.slice(0, 120),
    summary: "State captured before Undo",
    actorName: req.authUser!.name,
    createdAt: new Date().toISOString(),
    snapshot: cloneSnapshot(db, "live"),
  });
  if (db.cmsRedoStack.length > 20) db.cmsRedoStack = db.cmsRedoStack.slice(0, 20);

  db.sections = JSON.parse(JSON.stringify(snap.sections)) as CmsSection[];
  db.pages = JSON.parse(JSON.stringify(snap.pages)) as CmsPage[];
  db.theme = JSON.parse(JSON.stringify(snap.theme)) as ThemeConfig;
  if (Array.isArray(snap.navigation)) db.navigation = JSON.parse(JSON.stringify(snap.navigation)) as NavMenuItem[];
  if (snap.footer) db.footer = JSON.parse(JSON.stringify(snap.footer)) as FooterConfig;
  if (Array.isArray(snap.offers)) db.offers = JSON.parse(JSON.stringify(snap.offers)) as OfferRecord[];
  if (Array.isArray(snap.coupons)) db.coupons = JSON.parse(JSON.stringify(snap.coupons)) as CouponRecord[];
  if (Array.isArray(snap.testimonials)) db.testimonials = JSON.parse(JSON.stringify(snap.testimonials)) as TestimonialRecord[];
  if (Array.isArray(snap.blogPosts)) db.blogPosts = JSON.parse(JSON.stringify(snap.blogPosts)) as BlogPostRecord[];
  if (Array.isArray(snap.services)) db.services = JSON.parse(JSON.stringify(snap.services)) as ServiceItem[];
  if (Array.isArray(snap.pricingPlans)) db.pricingPlans = JSON.parse(JSON.stringify(snap.pricingPlans)) as PricingPlan[];
  db.cmsDraft = null;
  db.cmsPublishedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "UNDO_CMS_CHANGE", "CMS_REVISION", target.id, `Reverted to "${target.label}"`);
  saveDb(db);
  res.json({
    ok: true,
    restoredLabel: target.label,
    canRedo: db.cmsRedoStack.length > 0,
    redoCount: db.cmsRedoStack.length,
    revisions: stripRevisionSnapshots(db.cmsRevisions),
    draftStatus: buildDraftStatus(db),
  });
});

app.post("/api/admin/cms/redo", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  if (!db.cmsRedoStack || db.cmsRedoStack.length === 0 || !db.cmsRedoStack[0].snapshot) {
    res.status(404).json({ error: "Nothing to redo." });
    return;
  }
  const nextEntry = db.cmsRedoStack.shift()!;
  const snap = nextEntry.snapshot!;
  // Push current state back onto revision list so Undo works again
  pushCmsRevision(db, req.authUser!.name, `Before redo`, "State saved before Redo", cloneSnapshot(db, "live"));
  db.sections = JSON.parse(JSON.stringify(snap.sections)) as CmsSection[];
  db.pages = JSON.parse(JSON.stringify(snap.pages)) as CmsPage[];
  db.theme = JSON.parse(JSON.stringify(snap.theme)) as ThemeConfig;
  if (Array.isArray(snap.navigation)) db.navigation = JSON.parse(JSON.stringify(snap.navigation)) as NavMenuItem[];
  if (snap.footer) db.footer = JSON.parse(JSON.stringify(snap.footer)) as FooterConfig;
  if (Array.isArray(snap.offers)) db.offers = JSON.parse(JSON.stringify(snap.offers)) as OfferRecord[];
  if (Array.isArray(snap.coupons)) db.coupons = JSON.parse(JSON.stringify(snap.coupons)) as CouponRecord[];
  if (Array.isArray(snap.testimonials)) db.testimonials = JSON.parse(JSON.stringify(snap.testimonials)) as TestimonialRecord[];
  if (Array.isArray(snap.blogPosts)) db.blogPosts = JSON.parse(JSON.stringify(snap.blogPosts)) as BlogPostRecord[];
  if (Array.isArray(snap.services)) db.services = JSON.parse(JSON.stringify(snap.services)) as ServiceItem[];
  if (Array.isArray(snap.pricingPlans)) db.pricingPlans = JSON.parse(JSON.stringify(snap.pricingPlans)) as PricingPlan[];
  db.cmsDraft = null;
  db.cmsPublishedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "REDO_CMS_CHANGE", "CMS_REVISION", nextEntry.id, `Reapplied "${nextEntry.label}"`);
  saveDb(db);
  res.json({
    ok: true,
    restoredLabel: nextEntry.label,
    canRedo: db.cmsRedoStack.length > 0,
    redoCount: db.cmsRedoStack.length,
    revisions: stripRevisionSnapshots(db.cmsRevisions),
    draftStatus: buildDraftStatus(db),
  });
});

app.post("/api/admin/cms/revisions/:id/restore", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const target = db.cmsRevisions.find((r) => r.id === req.params.id);
  if (!target || !target.snapshot) {
    res.status(404).json({ error: "Revision snapshot not found." });
    return;
  }
  const snapCopy = JSON.parse(JSON.stringify(target.snapshot)) as CmsRevisionSnapshot;
  pushCmsRevision(db, req.authUser!.name, `Before restoring "${target.label}"`, "Auto-saved safety snapshot prior to revision restore");
  db.sections = snapCopy.sections;
  db.pages = snapCopy.pages;
  db.theme = snapCopy.theme;
  if (Array.isArray(snapCopy.navigation)) db.navigation = snapCopy.navigation;
  if (snapCopy.footer) db.footer = snapCopy.footer;
  if (Array.isArray(snapCopy.offers)) db.offers = snapCopy.offers;
  if (Array.isArray(snapCopy.coupons)) db.coupons = snapCopy.coupons;
  if (Array.isArray(snapCopy.testimonials)) db.testimonials = snapCopy.testimonials;
  if (Array.isArray(snapCopy.blogPosts)) db.blogPosts = snapCopy.blogPosts;
  if (Array.isArray(snapCopy.services)) db.services = snapCopy.services;
  if (Array.isArray(snapCopy.pricingPlans)) db.pricingPlans = snapCopy.pricingPlans;
  db.cmsDraft = null;
  db.cmsPublishedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "RESTORE_CMS_REVISION", "CMS_REVISION", target.id, `Restored snapshot "${target.label}"`);
  saveDb(db);
  res.json({
    ok: true,
    restoredLabel: target.label,
    revisions: stripRevisionSnapshots(db.cmsRevisions),
    draftStatus: buildDraftStatus(db),
  });
});

// Admin: Offers & Discount Banners CRUD (supports live & draft staging)
const offerSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  titleEn: z.string().trim().min(2).max(120),
  titleHi: z.string().trim().max(120).optional().default(""),
  badgeEn: z.string().trim().max(40).optional().default(""),
  badgeHi: z.string().trim().max(40).optional().default(""),
  bannerTextEn: z.string().trim().max(220).optional().default(""),
  bannerTextHi: z.string().trim().max(220).optional().default(""),
  discountType: z.enum(["PERCENTAGE", "FIXED_INR"]),
  discountValue: z.number().min(1).max(10_000_000),
  appliesTo: z.enum(["ALL", "SERVICE", "PLAN"]).default("ALL"),
  targetIds: z.array(z.string().trim().max(80)).optional().default([]),
  startDate: z.string().trim().max(20).optional().default(""),
  endDate: z.string().trim().max(20).optional().default(""),
  showTopBanner: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

app.post("/api/admin/offers", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = offerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid offer details." });
    return;
  }
  if (parsed.data.discountType === "PERCENTAGE" && parsed.data.discountValue > 95) {
    res.status(400).json({ error: "Percentage discount cannot exceed 95%." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.offers ?? (draft.offers = [])) : db.offers;
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before adding promotional offer", `Auto-saved before creating "${parsed.data.titleEn}"`);
  }
  const ts = new Date().toISOString();
  const { mode: _m, ...offerFields } = parsed.data;
  void _m;
  const offer: OfferRecord = {
    id: makeId("off"),
    ...offerFields,
    titleHi: offerFields.titleHi || offerFields.titleEn,
    createdAt: ts,
    updatedAt: ts,
  };
  targetList.unshift(offer);
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_OFFER" : "CREATE_OFFER",
    "OFFER",
    offer.id,
    `${isDraft ? "Staged draft offer" : "Created offer"} "${offer.titleEn}"`
  );
  saveDb(db);
  res.status(201).json({ offer, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.put("/api/admin/offers/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = offerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid offer update." });
    return;
  }
  if (parsed.data.discountType === "PERCENTAGE" && parsed.data.discountValue > 95) {
    res.status(400).json({ error: "Percentage discount cannot exceed 95%." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.offers ?? (draft.offers = [])) : db.offers;
  const offer = targetList.find((o) => o.id === req.params.id);
  if (!offer) {
    res.status(404).json({ error: "Offer not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before updating promotional offer", `Auto-saved before updating "${offer.titleEn}"`);
  }
  const ts = new Date().toISOString();
  const { mode: _m, ...offerFields } = parsed.data;
  void _m;
  Object.assign(offer, offerFields, {
    titleHi: offerFields.titleHi || offerFields.titleEn,
    updatedAt: ts,
  });
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_UPDATE_OFFER" : "UPDATE_OFFER",
    "OFFER",
    offer.id,
    `${isDraft ? "Staged draft update for" : "Updated"} offer "${offer.titleEn}"`
  );
  saveDb(db);
  res.json({ offer, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/offers/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.offers ?? (draft.offers = [])) : db.offers;
  const idx = targetList.findIndex((o) => o.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Offer not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before deleting offer", `Auto-saved before deleting "${targetList[idx].titleEn}"`);
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_OFFER" : "DELETE_OFFER",
    "OFFER",
    removed.id,
    `${isDraft ? "Removed in draft" : "Deleted"} offer "${removed.titleEn}"`
  );
  saveDb(db);
  res.json({ ok: true, mode: isDraft ? "draft" : "live", draftStatus: buildDraftStatus(db) });
});

// Admin: Coupon Codes CRUD (supports live & draft staging)
const couponSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  code: z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9_-]+$/, "Coupon code can only use letters, numbers, - or _."),
  descriptionEn: z.string().trim().max(180).optional().default(""),
  descriptionHi: z.string().trim().max(180).optional().default(""),
  discountType: z.enum(["PERCENTAGE", "FIXED_INR"]),
  discountValue: z.number().min(1).max(10_000_000),
  minOrderInr: z.number().int().min(0).max(50_000_000).optional().default(0),
  maxUses: z.number().int().min(0).max(1_000_000).optional().default(0),
  expiresAt: z.string().trim().max(20).optional().default(""),
  isActive: z.boolean().optional().default(true),
});

app.post("/api/admin/coupons", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = couponSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid coupon." });
    return;
  }
  if (parsed.data.discountType === "PERCENTAGE" && parsed.data.discountValue > 95) {
    res.status(400).json({ error: "Percentage coupon cannot exceed 95%." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.coupons ?? (draft.coupons = [])) : db.coupons;
  const codeUpper = parsed.data.code.toUpperCase();
  if (targetList.some((c) => c.code.toUpperCase() === codeUpper)) {
    res.status(409).json({ error: `Coupon code "${codeUpper}" already exists.` });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before creating coupon", `Auto-saved before creating coupon ${codeUpper}`);
  }
  const ts = new Date().toISOString();
  const { mode: _m, ...couponFields } = parsed.data;
  void _m;
  const coupon: CouponRecord = {
    id: makeId("cpn"),
    ...couponFields,
    code: codeUpper,
    usedCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };
  targetList.unshift(coupon);
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_COUPON" : "CREATE_COUPON",
    "COUPON",
    coupon.id,
    `${isDraft ? "Staged draft coupon" : "Created coupon"} ${coupon.code}`
  );
  saveDb(db);
  res.status(201).json({ coupon, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.put("/api/admin/coupons/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = couponSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid coupon." });
    return;
  }
  if (parsed.data.discountType === "PERCENTAGE" && parsed.data.discountValue > 95) {
    res.status(400).json({ error: "Percentage coupon cannot exceed 95%." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.coupons ?? (draft.coupons = [])) : db.coupons;
  const coupon = targetList.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: "Coupon not found." });
    return;
  }
  const codeUpper = parsed.data.code.toUpperCase();
  if (targetList.some((c) => c.id !== coupon.id && c.code.toUpperCase() === codeUpper)) {
    res.status(409).json({ error: "Another coupon already uses that code." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before updating coupon", `Auto-saved before updating coupon ${coupon.code}`);
  }
  const ts = new Date().toISOString();
  const { mode: _m, ...couponFields } = parsed.data;
  void _m;
  Object.assign(coupon, couponFields, { code: codeUpper, updatedAt: ts });
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_UPDATE_COUPON" : "UPDATE_COUPON",
    "COUPON",
    coupon.id,
    `${isDraft ? "Staged draft update for" : "Updated"} coupon ${coupon.code}`
  );
  saveDb(db);
  res.json({ coupon, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/coupons/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.coupons ?? (draft.coupons = [])) : db.coupons;
  const idx = targetList.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Coupon not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before deleting coupon", `Auto-saved before deleting coupon ${targetList[idx].code}`);
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_COUPON" : "DELETE_COUPON",
    "COUPON",
    removed.id,
    `${isDraft ? "Removed in draft" : "Deleted"} coupon ${removed.code}`
  );
  saveDb(db);
  res.json({ ok: true, mode: isDraft ? "draft" : "live", draftStatus: buildDraftStatus(db) });
});

// Admin: Testimonials CRUD (supports live & draft staging)
const testimonialSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  name: z.string().trim().min(2).max(100),
  role: z.string().trim().max(100).optional().default(""),
  company: z.string().trim().max(120).optional().default(""),
  rating: z.number().int().min(1).max(5).optional().default(5),
  quoteEn: z.string().trim().min(6).max(800),
  quoteHi: z.string().trim().max(800).optional().default(""),
  avatarUrl: z.string().trim().max(500).optional().default(""),
  isFeatured: z.boolean().optional().default(true),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(1).max(200).optional(),
});

app.post("/api/admin/testimonials", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success || !isSafeAssetOrHttpUrl(parsed.data.avatarUrl)) {
    res.status(400).json({ error: "Provide valid testimonial details and avatar URL." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.testimonials ?? (draft.testimonials = [])) : db.testimonials;
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before adding testimonial", `Auto-saved before adding review by ${parsed.data.name}`);
  }
  const ts = new Date().toISOString();
  const { mode: _m, ...fields } = parsed.data;
  void _m;
  const item: TestimonialRecord = {
    id: makeId("tst"),
    ...fields,
    quoteHi: fields.quoteHi || fields.quoteEn,
    sortOrder: fields.sortOrder ?? targetList.length + 1,
    createdAt: ts,
  };
  targetList.push(item);
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_TESTIMONIAL" : "CREATE_TESTIMONIAL",
    "TESTIMONIAL",
    item.id,
    `${isDraft ? "Staged draft" : "Added"} testimonial by ${item.name}`
  );
  saveDb(db);
  res.status(201).json({ testimonial: item, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.put("/api/admin/testimonials/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success || !isSafeAssetOrHttpUrl(parsed.data.avatarUrl)) {
    res.status(400).json({ error: "Invalid testimonial update." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.testimonials ?? (draft.testimonials = [])) : db.testimonials;
  const item = targetList.find((t) => t.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: "Testimonial not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before updating testimonial", `Auto-saved before updating review by ${item.name}`);
  }
  const { mode: _m, ...fields } = parsed.data;
  void _m;
  Object.assign(item, fields, { quoteHi: fields.quoteHi || fields.quoteEn });
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_UPDATE_TESTIMONIAL" : "UPDATE_TESTIMONIAL",
    "TESTIMONIAL",
    item.id,
    `${isDraft ? "Staged draft update for" : "Updated"} testimonial by ${item.name}`
  );
  saveDb(db);
  res.json({ testimonial: item, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/testimonials/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.testimonials ?? (draft.testimonials = [])) : db.testimonials;
  const idx = targetList.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Testimonial not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before deleting testimonial", `Auto-saved before removing review by ${targetList[idx].name}`);
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_TESTIMONIAL" : "DELETE_TESTIMONIAL",
    "TESTIMONIAL",
    removed.id,
    `${isDraft ? "Removed in draft" : "Deleted"} testimonial by ${removed.name}`
  );
  saveDb(db);
  res.json({ ok: true, mode: isDraft ? "draft" : "live", draftStatus: buildDraftStatus(db) });
});

// Admin: Blog / Updates CRUD (supports live & draft staging)
const blogSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  slug: z.string().trim().max(80).optional().default(""),
  titleEn: z.string().trim().min(3).max(160),
  titleHi: z.string().trim().max(160).optional().default(""),
  excerptEn: z.string().trim().max(320).optional().default(""),
  excerptHi: z.string().trim().max(320).optional().default(""),
  bodyEn: z.string().trim().min(10).max(12000),
  bodyHi: z.string().trim().max(12000).optional().default(""),
  category: z.string().trim().max(60).optional().default("Updates"),
  coverImageUrl: z.string().trim().max(500).optional().default(""),
  videoUrl: z.string().trim().max(500).optional().default(""),
  authorName: z.string().trim().max(100).optional().default("MD SHAHBAZ"),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional().default("PUBLISHED"),
  seo: pageSeoSchema.optional(),
});

app.post("/api/admin/blog", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = blogSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid blog post." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.coverImageUrl) || !isSafeVideoUrl(parsed.data.videoUrl)) {
    res.status(400).json({ error: "Cover image or video URL is not allowed." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.blogPosts ?? (draft.blogPosts = [])) : db.blogPosts;
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before creating blog post", `Auto-saved before creating "${parsed.data.titleEn}"`);
  }
  const baseSlug = (parsed.data.slug || parsed.data.titleEn)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || `post-${Date.now()}`;
  let slug = baseSlug;
  let i = 2;
  while (targetList.some((b) => b.slug === slug)) {
    slug = `${baseSlug}-${i}`;
    i += 1;
  }
  const ts = new Date().toISOString();
  const post: BlogPostRecord = {
    id: makeId("post"),
    slug,
    titleEn: parsed.data.titleEn,
    titleHi: parsed.data.titleHi || parsed.data.titleEn,
    excerptEn: parsed.data.excerptEn || parsed.data.bodyEn.slice(0, 150),
    excerptHi: parsed.data.excerptHi || (parsed.data.bodyHi || parsed.data.bodyEn).slice(0, 150),
    bodyEn: parsed.data.bodyEn,
    bodyHi: parsed.data.bodyHi || parsed.data.bodyEn,
    category: parsed.data.category || "Updates",
    coverImageUrl: parsed.data.coverImageUrl,
    videoUrl: parsed.data.videoUrl,
    authorName: parsed.data.authorName || req.authUser!.name,
    status: parsed.data.status,
    publishedAt: ts,
    updatedAt: ts,
    seo: parsed.data.seo || {
      metaTitleEn: `${parsed.data.titleEn} | SHAHBAZ TECH LABS`,
      metaTitleHi: `${parsed.data.titleHi || parsed.data.titleEn} | शहबाज़ टेक लैब्स`,
      metaDescriptionEn: (parsed.data.excerptEn || parsed.data.bodyEn).slice(0, 155),
      metaDescriptionHi: (parsed.data.excerptHi || parsed.data.bodyEn).slice(0, 155),
      keywords: "",
      ogImageUrl: parsed.data.coverImageUrl || "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
      canonicalUrl: "",
      noIndex: false,
    },
  };
  targetList.unshift(post);
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_BLOG_POST" : "CREATE_BLOG_POST",
    "BLOG",
    post.id,
    `${isDraft ? "Staged draft post" : "Created post"} "${post.titleEn}"`
  );
  saveDb(db);
  res.status(201).json({ post, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.put("/api/admin/blog/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = blogSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid blog update." });
    return;
  }
  if (!isSafeAssetOrHttpUrl(parsed.data.coverImageUrl) || !isSafeVideoUrl(parsed.data.videoUrl)) {
    res.status(400).json({ error: "Cover image or video URL is not allowed." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.blogPosts ?? (draft.blogPosts = [])) : db.blogPosts;
  const post = targetList.find((b) => b.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: "Blog post not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before updating blog post", `Auto-saved before updating "${post.titleEn}"`);
  }
  const nextSlug = (parsed.data.slug || post.slug)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (nextSlug && !targetList.some((b) => b.id !== post.id && b.slug === nextSlug)) {
    post.slug = nextSlug;
  }
  const ts = new Date().toISOString();
  post.titleEn = parsed.data.titleEn;
  post.titleHi = parsed.data.titleHi || parsed.data.titleEn;
  post.excerptEn = parsed.data.excerptEn || parsed.data.bodyEn.slice(0, 150);
  post.excerptHi = parsed.data.excerptHi || (parsed.data.bodyHi || parsed.data.bodyEn).slice(0, 150);
  post.bodyEn = parsed.data.bodyEn;
  post.bodyHi = parsed.data.bodyHi || parsed.data.bodyEn;
  post.category = parsed.data.category || "Updates";
  post.coverImageUrl = parsed.data.coverImageUrl;
  post.videoUrl = parsed.data.videoUrl;
  post.authorName = parsed.data.authorName || post.authorName;
  post.status = parsed.data.status;
  if (parsed.data.seo) post.seo = parsed.data.seo;
  post.updatedAt = ts;
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_UPDATE_BLOG_POST" : "UPDATE_BLOG_POST",
    "BLOG",
    post.id,
    `${isDraft ? "Staged draft update for" : "Updated"} post "${post.titleEn}"`
  );
  saveDb(db);
  res.json({ post, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/blog/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.blogPosts ?? (draft.blogPosts = [])) : db.blogPosts;
  const idx = targetList.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Blog post not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before deleting blog post", `Auto-saved before deleting "${targetList[idx].titleEn}"`);
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_BLOG_POST" : "DELETE_BLOG_POST",
    "BLOG",
    removed.id,
    `${isDraft ? "Removed in draft" : "Deleted"} post "${removed.titleEn}"`
  );
  saveDb(db);
  res.json({ ok: true, mode: isDraft ? "draft" : "live", draftStatus: buildDraftStatus(db) });
});

// Admin: Navigation Menu & Footer Config (supports live & draft staging)
const navItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  labelEn: z.string().trim().min(1).max(40),
  labelHi: z.string().trim().max(40).optional().default(""),
  targetType: z.enum(["route", "page", "url"]),
  target: z.string().trim().min(1).max(300),
  isVisible: z.boolean(),
  sortOrder: z.number().int().min(1).max(200),
});

app.put("/api/admin/navigation", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    mode: z.enum(["live", "draft"]).optional().default("live"),
    items: z.array(navItemSchema).min(1).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid navigation items." });
    return;
  }
  for (const item of parsed.data.items) {
    if (item.targetType === "url" && !isSafeHttpUrl(item.target)) {
      res.status(400).json({ error: `Navigation URL "${item.target}" must start with http:// or https://.` });
      return;
    }
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const nextNav = parsed.data.items.map((item, idx) => ({
    ...item,
    labelHi: item.labelHi || item.labelEn,
    sortOrder: idx + 1,
  }));
  const ts = new Date().toISOString();
  if (isDraft) {
    const draft = ensureDraftState(db, req.authUser!.name);
    draft.navigation = nextNav;
    touchDraft(db, req.authUser!.name, ts);
  } else {
    pushCmsRevision(db, req.authUser!.name, "Before updating navigation", "Auto-saved before navigation menu change");
    db.navigation = nextNav;
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_UPDATE_NAVIGATION" : "UPDATE_NAVIGATION",
    "NAV",
    "main",
    `${isDraft ? "Staged draft" : "Updated"} ${nextNav.length} menu links`
  );
  saveDb(db);
  res.json({ navigation: nextNav, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

const footerSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  taglineEn: z.string().trim().max(180),
  taglineHi: z.string().trim().max(180).optional().default(""),
  copyrightEn: z.string().trim().max(180),
  copyrightHi: z.string().trim().max(180).optional().default(""),
  noteEn: z.string().trim().max(260).optional().default(""),
  noteHi: z.string().trim().max(260).optional().default(""),
  showSocials: z.boolean(),
  showLanguageToggle: z.boolean(),
  showDirections: z.boolean(),
});

app.put("/api/admin/footer", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = footerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid footer config." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const { mode: _m, ...fields } = parsed.data;
  void _m;
  const nextFooter: FooterConfig = {
    ...fields,
    taglineHi: fields.taglineHi || fields.taglineEn,
    copyrightHi: fields.copyrightHi || fields.copyrightEn,
    noteHi: fields.noteHi || fields.noteEn,
  };
  const ts = new Date().toISOString();
  if (isDraft) {
    const draft = ensureDraftState(db, req.authUser!.name);
    draft.footer = nextFooter;
    touchDraft(db, req.authUser!.name, ts);
  } else {
    pushCmsRevision(db, req.authUser!.name, "Before updating footer", "Auto-saved before footer customization");
    db.footer = nextFooter;
    db.cmsPublishedAt = ts;
  }
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_UPDATE_FOOTER" : "UPDATE_FOOTER",
    "FOOTER",
    "main",
    `${isDraft ? "Staged draft" : "Updated"} footer copy & visibility toggles`
  );
  saveDb(db);
  res.json({ footer: nextFooter, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

// Admin: Services CRUD (supports live & draft staging)
const serviceSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  id: z.string().optional(),
  titleEn: z.string().trim().min(2).max(120),
  titleHi: z.string().trim().min(2).max(120),
  summaryEn: z.string().trim().min(4).max(600),
  summaryHi: z.string().trim().min(4).max(600),
  deliverablesEn: z.array(z.string().trim().min(1)).default([]),
  deliverablesHi: z.array(z.string().trim().min(1)).default([]),
  startingPriceInr: z.number().int().min(0).max(50_000_000),
  timelineLabelEn: z.string().trim().max(80).default(""),
  timelineLabelHi: z.string().trim().max(80).default(""),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

app.post("/api/admin/services", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid service." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.services ?? (draft.services = [])) : db.services;
  const { mode: _m, ...fields } = parsed.data;
  void _m;
  const slug = fields.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const ts = new Date().toISOString();
  if (fields.id) {
    const existing = targetList.find((s) => s.id === fields.id);
    if (!existing) {
      res.status(404).json({ error: "Service not found." });
      return;
    }
    if (!isDraft) {
      pushCmsRevision(db, req.authUser!.name, "Before updating service", `Auto-saved before updating "${existing.titleEn}"`);
    }
    Object.assign(existing, fields, { slug });
    if (isDraft) touchDraft(db, req.authUser!.name, ts);
    else db.cmsPublishedAt = ts;
    addAuditLog(
      db,
      req.authUser!.name,
      isDraft ? "DRAFT_UPDATE_SERVICE" : "UPDATE_SERVICE",
      "SERVICE",
      existing.id,
      existing.titleEn
    );
    saveDb(db);
    res.json({ service: existing, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before creating service", `Auto-saved before creating "${fields.titleEn}"`);
  }
  const item: ServiceItem = {
    ...fields,
    id: makeId("srv"),
    slug: slug || makeId("srv"),
    sortOrder: targetList.length + 1,
  };
  targetList.push(item);
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_SERVICE" : "CREATE_SERVICE",
    "SERVICE",
    item.id,
    item.titleEn
  );
  saveDb(db);
  res.status(201).json({ service: item, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/services/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.services ?? (draft.services = [])) : db.services;
  const idx = targetList.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Service not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before deleting service", `Auto-saved before removing "${targetList[idx].titleEn}"`);
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_SERVICE" : "DELETE_SERVICE",
    "SERVICE",
    removed.id,
    removed.titleEn
  );
  saveDb(db);
  res.json({ ok: true, mode: isDraft ? "draft" : "live", draftStatus: buildDraftStatus(db) });
});

// Admin: Pricing Plans CRUD (supports live & draft staging)
const pricingSchema = z.object({
  mode: z.enum(["live", "draft"]).optional().default("live"),
  id: z.string().optional(),
  nameEn: z.string().trim().min(2).max(100),
  nameHi: z.string().trim().min(2).max(100),
  audienceEn: z.string().trim().max(160).default(""),
  audienceHi: z.string().trim().max(160).default(""),
  priceInr: z.number().int().min(0).max(50_000_000),
  isPlaceholderPrice: z.boolean().default(true),
  billingCycle: z.enum(["ONE_TIME", "MONTHLY", "CUSTOM"]).default("ONE_TIME"),
  featuresEn: z.array(z.string().trim().min(1)).default([]),
  featuresHi: z.array(z.string().trim().min(1)).default([]),
  deliveryEn: z.string().trim().max(80).default(""),
  deliveryHi: z.string().trim().max(80).default(""),
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

app.post("/api/admin/pricing", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = pricingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid pricing plan." });
    return;
  }
  const db = loadDb();
  const isDraft = parsed.data.mode === "draft";
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.pricingPlans ?? (draft.pricingPlans = [])) : db.pricingPlans;
  const { mode: _m, ...fields } = parsed.data;
  void _m;
  const ts = new Date().toISOString();
  if (fields.id) {
    const existing = targetList.find((p) => p.id === fields.id);
    if (!existing) {
      res.status(404).json({ error: "Plan not found." });
      return;
    }
    if (!isDraft) {
      pushCmsRevision(db, req.authUser!.name, "Before updating pricing plan", `Auto-saved before updating "${existing.nameEn}"`);
    }
    Object.assign(existing, fields);
    if (isDraft) touchDraft(db, req.authUser!.name, ts);
    else db.cmsPublishedAt = ts;
    addAuditLog(
      db,
      req.authUser!.name,
      isDraft ? "DRAFT_UPDATE_PLAN" : "UPDATE_PLAN",
      "PRICING",
      existing.id,
      existing.nameEn
    );
    saveDb(db);
    res.json({ plan: existing, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before creating pricing plan", `Auto-saved before creating "${fields.nameEn}"`);
  }
  const plan: PricingPlan = {
    ...fields,
    id: makeId("plan"),
    sortOrder: targetList.length + 1,
  };
  targetList.push(plan);
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_CREATE_PLAN" : "CREATE_PLAN",
    "PRICING",
    plan.id,
    plan.nameEn
  );
  saveDb(db);
  res.status(201).json({ plan, mode: parsed.data.mode, draftStatus: buildDraftStatus(db) });
});

app.delete("/api/admin/pricing/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const isDraft = req.query.mode === "draft";
  const db = loadDb();
  const draft = isDraft ? ensureDraftState(db, req.authUser!.name) : null;
  const targetList = draft ? (draft.pricingPlans ?? (draft.pricingPlans = [])) : db.pricingPlans;
  const idx = targetList.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Plan not found." });
    return;
  }
  if (!isDraft) {
    pushCmsRevision(db, req.authUser!.name, "Before deleting pricing plan", `Auto-saved before removing "${targetList[idx].nameEn}"`);
  }
  const [removed] = targetList.splice(idx, 1);
  const ts = new Date().toISOString();
  if (isDraft) touchDraft(db, req.authUser!.name, ts);
  else db.cmsPublishedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    isDraft ? "DRAFT_DELETE_PLAN" : "DELETE_PLAN",
    "PRICING",
    removed.id,
    removed.nameEn
  );
  saveDb(db);
  res.json({ ok: true, mode: isDraft ? "draft" : "live", draftStatus: buildDraftStatus(db) });
});

// Admin: Portfolio & Completed Project Upload System CRUD + Concept Demo Seeder
const projectFileRecordSchema = z.object({
  id: z.string().trim().min(1).max(60),
  filename: z.string().trim().min(1).max(160),
  originalName: z.string().trim().min(1).max(160),
  mimeType: z.string().trim().min(1).max(80),
  sizeBytes: z.number().int().min(1).max(20_000_000),
  uploadedAt: z.string().trim().max(40),
  url: z
    .string()
    .trim()
    .max(1200)
    .optional()
    .refine((v) => !v || isSafeHttpUrl(v) || /^\/project-files\/[a-zA-Z0-9._-]+$/.test(v), {
      message: "Invalid project file URL.",
    }),
  cloudinaryPublicId: z.string().trim().max(260).optional(),
});

const portfolioSchema = z.object({
  id: z.string().optional(),
  titleEn: z.string().trim().min(2).max(140),
  titleHi: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(60),
  summaryEn: z.string().trim().min(4).max(3000),
  summaryHi: z.string().trim().min(4).max(3000),
  techStack: z.array(z.string().trim().min(1)).default([]),
  liveUrl: z.string().trim().max(1200).default(""),
  isPlaceholder: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  demoType: z.enum(["WEBSITE", "GAME", "APP", "EXTERNAL"]).optional(),
  demoKey: z.string().trim().max(60).optional(),
  thumbnailUrl: z.string().trim().max(1200).optional(),
  screenshots: z.array(z.string().trim().max(1200)).max(15).optional(),
  isConceptDemo: z.boolean().optional(),
  // Completed Project Upload System fields
  isCompletedProject: z.boolean().optional(),
  customerName: z.string().trim().max(120).optional(),
  projectCategory: z.enum(["Website", "App", "Game", "Other"]).optional(),
  demoUrl: z.string().trim().max(1200).optional(),
  priceInr: z.number().min(0).max(50_000_000).optional(),
  showPricePublicly: z.boolean().optional(),
  completionDate: z.string().trim().max(30).optional(),
  paymentStatus: z.enum(["PENDING", "PARTIALLY_PAID", "PAID"]).optional(),
  projectStatus: z.enum(["COMPLETED", "PUBLISHED", "UNPUBLISHED", "PRIVATE"]).optional(),
  isFeatured: z.boolean().optional(),
  projectFiles: z.array(projectFileRecordSchema).max(20).optional(),
});

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.replace(/^\[|\]$/g, "").split("%")[0].trim().toLowerCase();
  const ver = net.isIP(cleaned);
  if (ver === 4) {
    return isPrivateOrReservedIpv4(cleaned);
  }
  if (ver === 6) {
    if (cleaned === "::" || cleaned === "::1") return true;
    if (cleaned.startsWith("::ffff:")) {
      const mapped = cleaned.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIpv4(mapped);
    }
    if (/^::\d+\.\d+\.\d+\.\d+$/.test(cleaned)) {
      const mapped = cleaned.slice(2);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIpv4(mapped);
    }
    if (cleaned.startsWith("fc") || cleaned.startsWith("fd")) return true; // ULA fc00::/7
    if (/^fe[89ab]/.test(cleaned)) return true; // fe80::/10 link-local
    if (cleaned.startsWith("ff")) return true; // multicast
    if (cleaned.startsWith("2001:db8:")) return true; // documentation
    if (cleaned.startsWith("2002:") || cleaned.startsWith("2001:0:") || cleaned.startsWith("2001:0000:")) return true; // 6to4 / Teredo
    if (cleaned.startsWith("64:ff9b:")) return true; // NAT64
    return false;
  }
  return true;
}

function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    return true;
  }
  if (net.isIP(host) !== 0 && isPrivateOrReservedIp(host)) {
    return true;
  }
  return false;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// or https:// website URLs are allowed.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Embedded URL credentials are not permitted.");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isDisallowedHostname(hostname)) {
    throw new Error("Local or private network addresses cannot be fetched.");
  }
  if (net.isIP(hostname) === 0) {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      throw new Error("Could not resolve website domain.");
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error("Website resolves to a restricted network address.");
      }
    }
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function parseTagAttrs(tagSource: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(tagSource)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = val;
  }
  return attrs;
}

function extractWebsiteMetadataFromHtml(html: string, finalUrl: string) {
  let ogTitle = "";
  let twitterTitle = "";
  let metaDesc = "";
  let ogDesc = "";
  let ogImage = "";
  let twitterImage = "";
  let iconHref = "";

  const metaTags = html.match(/<meta\b[^>]{1,1000}>/gi) || [];
  for (const tag of metaTags) {
    const attrs = parseTagAttrs(tag);
    const content = (attrs.content || "").trim();
    if (!content) continue;
    const key = (attrs.property || attrs.name || "").toLowerCase().trim();
    if (!ogTitle && key === "og:title") ogTitle = content;
    else if (!twitterTitle && key === "twitter:title") twitterTitle = content;
    else if (!ogDesc && key === "og:description") ogDesc = content;
    else if (!metaDesc && (key === "description" || key === "twitter:description")) metaDesc = content;
    else if (!ogImage && (key === "og:image" || key === "og:image:secure_url" || key === "og:image:url")) {
      ogImage = content;
    } else if (!twitterImage && (key === "twitter:image" || key === "twitter:image:src")) {
      twitterImage = content;
    }
  }

  if (!ogImage && !twitterImage) {
    const linkTags = html.match(/<link\b[^>]{1,1000}>/gi) || [];
    for (const tag of linkTags) {
      const attrs = parseTagAttrs(tag);
      const rel = (attrs.rel || "").toLowerCase();
      if (rel.includes("icon") && attrs.href) {
        iconHref = attrs.href.trim();
        break;
      }
    }
  }

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]{1,400}?)<\/title>/i);
  const rawTitle = ogTitle || twitterTitle || (titleMatch ? titleMatch[1] : "");
  const cleanTitle = decodeHtmlEntities(rawTitle.replace(/<[^>]*>/g, "")).slice(0, 140);
  const cleanDescription = decodeHtmlEntities((ogDesc || metaDesc).replace(/<[^>]*>/g, "")).slice(0, 500);

  let resolvedImage = "";
  const candidateImage = ogImage || twitterImage || iconHref;
  if (candidateImage) {
    try {
      const resolved = new URL(decodeHtmlEntities(candidateImage), finalUrl);
      if (
        (resolved.protocol === "http:" || resolved.protocol === "https:") &&
        !isDisallowedHostname(resolved.hostname)
      ) {
        resolvedImage = resolved.toString().slice(0, 1200);
      }
    } catch {
      resolvedImage = "";
    }
  }

  return {
    title: cleanTitle,
    description: cleanDescription,
    imageUrl: resolvedImage,
  };
}

async function fetchWebsiteMetadataSecurely(rawUrl: string) {
  let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
  let response: globalThis.Response | null = null;
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ShahbazTechLabsPreview/1.0)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => {});
      if (!location || hop === maxRedirects) {
        throw new Error("Website redirected too many times.");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await assertSafePublicUrl(nextUrl)).toString();
      continue;
    }
    break;
  }

  if (!response || !response.ok) {
    throw new Error(`Website responded with HTTP ${response?.status || "error"}.`);
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (contentType && !contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    await response.body?.cancel().catch(() => {});
    throw new Error("URL did not return an HTML webpage.");
  }

  const xFrameOptions = (response.headers.get("x-frame-options") || "").trim();
  const cspHeader = (response.headers.get("content-security-policy") || "").toLowerCase();
  const cspRestrictsFrame =
    cspHeader.includes("frame-ancestors") && !cspHeader.includes("frame-ancestors *");
  const iframeBlocked = Boolean(xFrameOptions) || cspRestrictsFrame;

  const reader = response.body?.getReader();
  const maxBytes = 512 * 1024;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        const remaining = maxBytes - totalBytes;
        if (remaining <= 0) {
          await reader.cancel().catch(() => {});
          break;
        }
        chunks.push(value.byteLength > remaining ? value.subarray(0, remaining) : value);
        totalBytes += Math.min(value.byteLength, remaining);
      }
    }
  }

  const html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
  const parsed = extractWebsiteMetadataFromHtml(html, currentUrl);
  const finalParsed = new URL(currentUrl);
  return {
    title: parsed.title,
    description: parsed.description,
    imageUrl: parsed.imageUrl,
    finalUrl: currentUrl,
    hostname: finalParsed.hostname,
    iframeBlocked,
  };
}

function validatePortfolioUrls(data: z.infer<typeof portfolioSchema>): string | null {
  if (data.liveUrl && !isSafeHttpUrl(data.liveUrl)) {
    return "Customer Live URL must start with http:// or https://.";
  }
  if (data.demoUrl && !isSafeHttpUrl(data.demoUrl)) {
    return "Demo / Preview URL must start with http:// or https://.";
  }
  if (data.thumbnailUrl && !isSafeAssetOrHttpUrl(data.thumbnailUrl)) {
    return "Thumbnail URL must be http(s) or a valid local uploaded/asset path.";
  }
  if (data.screenshots && data.screenshots.some((u) => u && !isSafeAssetOrHttpUrl(u))) {
    return "All screenshot URLs must be http(s) or valid local uploaded/asset paths.";
  }
  return null;
}

function normalizePortfolioPayload(data: z.infer<typeof portfolioSchema>) {
  const cleanShots = Array.from(
    new Set((data.screenshots || []).map((u) => u.trim()).filter(Boolean))
  );
  let effectivePublished = data.isPublished;
  if (data.projectStatus === "PUBLISHED") {
    effectivePublished = true;
  } else if (data.projectStatus === "UNPUBLISHED" || data.projectStatus === "PRIVATE") {
    effectivePublished = false;
  }
  return {
    ...data,
    screenshots: cleanShots.length
      ? cleanShots
      : data.thumbnailUrl?.trim()
        ? [data.thumbnailUrl.trim()]
        : [],
    isPublished: effectivePublished,
  };
}

const fetchUrlMetadataSchema = z.object({
  url: z.string().trim().min(4).max(1200),
});

app.post(
  "/api/admin/portfolio/fetch-url-metadata",
  requireAdmin,
  rateLimit("url_meta", 20, 60_000),
  async (req: AuthedRequest, res: Response) => {
  const parsed = fetchUrlMetadataSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Please enter a valid website URL." });
    return;
  }
  const rawInput = /^https?:\/\//i.test(parsed.data.url)
    ? parsed.data.url
    : `https://${parsed.data.url}`;
  try {
    await assertSafePublicUrl(rawInput);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : "URL is not allowed.",
    });
    return;
  }
  try {
    const metadata = await fetchWebsiteMetadataSecurely(rawInput);
    res.json({ ok: true, metadata });
  } catch (err) {
    res.json({
      ok: false,
      error:
        err instanceof Error
          ? `${err.message} You can still enter the project title and upload a thumbnail manually.`
          : "Automatic preview fetch was blocked by the target site. Please enter the title and upload an image manually.",
    });
  }
});

app.post("/api/admin/portfolio", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = portfolioSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid portfolio item." });
    return;
  }
  const urlErr = validatePortfolioUrls(parsed.data);
  if (urlErr) {
    res.status(400).json({ error: urlErr });
    return;
  }
  const normalized = normalizePortfolioPayload(parsed.data);
  const db = loadDb();
  const baseSlug =
    normalized.titleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || makeId("pf");
  let slug = baseSlug;
  let counter = 2;
  while (db.portfolio.some((p) => p.slug === slug && p.id !== normalized.id)) {
    slug = `${baseSlug}-${counter++}`;
  }
  if (normalized.id) {
    const existing = db.portfolio.find((p) => p.id === normalized.id);
    if (!existing) {
      res.status(404).json({ error: "Portfolio item not found." });
      return;
    }
    Object.assign(existing, normalized, { slug });
    addAuditLog(db, req.authUser!.name, "UPDATE_PORTFOLIO", "PORTFOLIO", existing.id, existing.titleEn);
    saveDb(db);
    res.json({ item: existing });
    return;
  }
  const item = {
    ...normalized,
    id: makeId("pf"),
    slug,
    sortOrder: db.portfolio.length + 1,
  };
  db.portfolio.push(item);
  addAuditLog(db, req.authUser!.name, "CREATE_PORTFOLIO", "PORTFOLIO", item.id, item.titleEn);
  saveDb(db);
  res.status(201).json({ item });
});

app.put("/api/admin/portfolio/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = portfolioSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid portfolio item." });
    return;
  }
  const urlErr = validatePortfolioUrls(parsed.data);
  if (urlErr) {
    res.status(400).json({ error: urlErr });
    return;
  }
  const db = loadDb();
  const existing = db.portfolio.find((p) => p.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Portfolio item not found." });
    return;
  }
  const normalized = normalizePortfolioPayload(parsed.data);
  const baseSlug =
    normalized.titleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || existing.slug;
  let slug = baseSlug;
  let counter = 2;
  while (db.portfolio.some((p) => p.slug === slug && p.id !== existing.id)) {
    slug = `${baseSlug}-${counter++}`;
  }
  const { id: _ignoredId, ...fields } = normalized;
  void _ignoredId;
  Object.assign(existing, fields, { slug });
  addAuditLog(db, req.authUser!.name, "UPDATE_PORTFOLIO", "PORTFOLIO", existing.id, existing.titleEn);
  saveDb(db);
  res.json({ item: existing });
});

app.post("/api/admin/portfolio/seed-demos", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const beforeCount = db.portfolio.length;
  // Remove only empty placeholder slots; preserve all real client projects and customized demos.
  db.portfolio = db.portfolio.filter((p) => !p.isPlaceholder);
  const existingIds = new Set(db.portfolio.map((p) => p.id));
  const existingDemoKeys = new Set(
    db.portfolio.filter((p) => p.demoKey).map((p) => `${p.demoType}:${p.demoKey}`)
  );
  const defaults = createConceptDemoPortfolioItems();
  let added = 0;
  for (const demo of defaults) {
    const keySig = `${demo.demoType}:${demo.demoKey}`;
    if (!existingIds.has(demo.id) && !existingDemoKeys.has(keySig)) {
      db.portfolio.push({ ...demo, sortOrder: db.portfolio.length + 1 });
      existingIds.add(demo.id);
      existingDemoKeys.add(keySig);
      added += 1;
    }
  }
  addAuditLog(
    db,
    req.authUser!.name,
    "SEED_CONCEPT_DEMOS",
    "PORTFOLIO",
    "all_demos",
    `Added ${added} missing Concept Demos (before: ${beforeCount}, total: ${db.portfolio.length})`
  );
  saveDb(db);
  res.json({ ok: true, added, total: db.portfolio.length });
});

app.post("/api/admin/portfolio/sync-thumbnails", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const defaultsById = new Map(createConceptDemoPortfolioItems().map((d) => [d.id, d]));
  let updated = 0;
  for (const item of db.portfolio) {
    const def = defaultsById.get(item.id);
    if (!def) continue;
    const sameThumb = item.thumbnailUrl === def.thumbnailUrl;
    const sameShots =
      Array.isArray(item.screenshots) &&
      item.screenshots.length === def.screenshots!.length &&
      item.screenshots.every((s, idx) => s === def.screenshots![idx]);
    if (!sameThumb || !sameShots) {
      item.thumbnailUrl = def.thumbnailUrl;
      item.screenshots = def.screenshots;
      updated += 1;
    }
  }
  if (updated > 0) {
    addAuditLog(
      db,
      req.authUser!.name,
      "SYNC_DEMO_THUMBNAILS",
      "PORTFOLIO",
      "all_demos",
      `Updated thumbnailUrl/screenshots on ${updated} built-in Concept Demos (custom items preserved).`
    );
    saveDb(db);
  }
  res.json({ ok: true, updated, total: db.portfolio.length });
});

app.delete("/api/admin/portfolio/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.portfolio.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Portfolio item not found." });
    return;
  }
  const [removed] = db.portfolio.splice(idx, 1);
  addAuditLog(db, req.authUser!.name, "DELETE_PORTFOLIO", "PORTFOLIO", removed.id, removed.titleEn);
  saveDb(db);
  res.json({ ok: true });
});

// Admin: CRM Enquiry Updates
app.patch("/api/admin/enquiries/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "WON", "LOST"]).optional(),
    assignedNotes: z.string().max(1500).optional(),
    activityNote: z.string().trim().max(800).optional(),
    activityType: z.enum(["NOTE", "CALL", "EMAIL", "STATUS_CHANGE"]).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid enquiry update." });
    return;
  }
  const db = loadDb();
  const enquiry = db.enquiries.find((e) => e.id === req.params.id);
  if (!enquiry) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }
  const ts = new Date().toISOString();
  if (parsed.data.status && parsed.data.status !== enquiry.status) {
    const oldStatus = enquiry.status;
    enquiry.status = parsed.data.status;
    enquiry.activities.unshift({
      id: makeId("act"),
      authorName: req.authUser!.name,
      activityType: "STATUS_CHANGE",
      details: `Status changed from ${oldStatus} to ${parsed.data.status}`,
      createdAt: ts,
    });
  }
  if (parsed.data.assignedNotes !== undefined) {
    enquiry.assignedNotes = parsed.data.assignedNotes;
  }
  if (parsed.data.activityNote) {
    enquiry.activities.unshift({
      id: makeId("act"),
      authorName: req.authUser!.name,
      activityType: parsed.data.activityType || "NOTE",
      details: parsed.data.activityNote,
      createdAt: ts,
    });
  }
  enquiry.updatedAt = ts;
  addAuditLog(
    db,
    req.authUser!.name,
    "UPDATE_ENQUIRY",
    "ENQUIRY",
    enquiry.id,
    `${enquiry.name} (${enquiry.status})`
  );
  saveDb(db);
  res.json({ enquiry });
});

app.delete("/api/admin/enquiries/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.enquiries.findIndex((e) => e.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }
  const [removed] = db.enquiries.splice(idx, 1);
  addAuditLog(
    db,
    req.authUser!.name,
    "DELETE_ENQUIRY",
    "ENQUIRY",
    removed.id,
    `Deleted enquiry from ${removed.name} (${removed.email})`
  );
  saveDb(db);
  res.json({ ok: true });
});

app.post(
  "/api/admin/enquiries/:id/convert-project",
  requireAdmin,
  (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      clientId: z.string().trim().min(1),
      title: z.string().trim().min(2).max(160).optional(),
      description: z.string().trim().min(4).max(2000).optional(),
      startDate: z.string().optional().default(""),
      targetDate: z.string().optional().default(""),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid conversion input." });
      return;
    }
    const db = loadDb();
    const enquiry = db.enquiries.find((e) => e.id === req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: "Enquiry not found." });
      return;
    }
    if (enquiry.convertedProjectId) {
      res.status(409).json({ error: "This enquiry has already been converted to a project." });
      return;
    }
    const client = db.users.find((u) => u.id === parsed.data.clientId);
    if (!client) {
      res.status(404).json({ error: "Selected client account not found." });
      return;
    }
    const ts = new Date().toISOString();
    const project = {
      id: makeId("prj"),
      clientId: client.id,
      clientName: client.name,
      title: parsed.data.title || enquiry.serviceInterest,
      description: parsed.data.description || enquiry.message,
      status: "PLANNING" as ProjectStatus,
      progressPercent: 0,
      startDate: parsed.data.startDate,
      targetDate: parsed.data.targetDate,
      repoOrStagingUrl: "",
      milestones: [],
      updates: [],
      createdAt: ts,
      updatedAt: ts,
    };
    db.projects.unshift(project);
    enquiry.status = "WON";
    enquiry.convertedProjectId = project.id;
    enquiry.updatedAt = ts;
    enquiry.activities.unshift({
      id: makeId("act"),
      authorName: req.authUser!.name,
      activityType: "STATUS_CHANGE",
      details: `Converted to project "${project.title}" for ${client.name}.`,
      createdAt: ts,
    });
    addNotification(
      db,
      client.id,
      `New Project Created: ${project.title}`,
      `नया प्रोजेक्ट तैयार: ${project.title}`,
      "Your enquiry has been converted into an active project inside your dashboard.",
      "आपकी पूछताछ को आपके डैशबोर्ड में एक सक्रिय प्रोजेक्ट में बदल दिया गया है।"
    );
    addAuditLog(
      db,
      req.authUser!.name,
      "CONVERT_ENQUIRY_TO_PROJECT",
      "PROJECT",
      project.id,
      `From enquiry ${enquiry.id} (${enquiry.name}) → ${project.title}`
    );
    saveDb(db);
    res.status(201).json({ enquiry, project });
  }
);

// Admin: Projects CRUD & Milestones
const projectCreateSchema = z.object({
  clientId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(4).max(2000),
  startDate: z.string().optional().default(""),
  targetDate: z.string().optional().default(""),
  repoOrStagingUrl: z.string().trim().max(300).optional().default(""),
});

app.post("/api/admin/projects", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = projectCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid project data." });
    return;
  }
  if (parsed.data.repoOrStagingUrl && !isSafeHttpUrl(parsed.data.repoOrStagingUrl)) {
    res.status(400).json({ error: "Staging URL must start with http:// or https://." });
    return;
  }
  const db = loadDb();
  const client = db.users.find((u) => u.id === parsed.data.clientId);
  if (!client) {
    res.status(404).json({ error: "Selected client not found." });
    return;
  }
  const ts = new Date().toISOString();
  const project = {
    id: makeId("prj"),
    clientId: client.id,
    clientName: client.name,
    title: parsed.data.title,
    description: parsed.data.description,
    status: "PLANNING" as ProjectStatus,
    progressPercent: 0,
    startDate: parsed.data.startDate,
    targetDate: parsed.data.targetDate,
    repoOrStagingUrl: parsed.data.repoOrStagingUrl,
    milestones: [],
    updates: [],
    createdAt: ts,
    updatedAt: ts,
  };
  db.projects.unshift(project);
  addNotification(
    db,
    client.id,
    `New Project Assigned: ${project.title}`,
    `नया प्रोजेक्ट प्रारंभ: ${project.title}`,
    "Your project is now visible inside the Client Dashboard.",
    "आपका प्रोजेक्ट अब क्लाइंट डैशबोर्ड में दिखाई दे रहा है।"
  );
  addAuditLog(db, req.authUser!.name, "CREATE_PROJECT", "PROJECT", project.id, project.title);
  saveDb(db);
  res.status(201).json({ project });
});

app.put("/api/admin/projects/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().min(4).max(2000),
    status: z.enum(["PLANNING", "IN_PROGRESS", "REVIEW", "COMPLETED", "ON_HOLD"]),
    progressPercent: z.number().int().min(0).max(100).optional(),
    startDate: z.string().optional().default(""),
    targetDate: z.string().optional().default(""),
    repoOrStagingUrl: z.string().trim().max(300).optional().default(""),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid project data." });
    return;
  }
  if (parsed.data.repoOrStagingUrl && !isSafeHttpUrl(parsed.data.repoOrStagingUrl)) {
    res.status(400).json({ error: "URL must start with http:// or https://." });
    return;
  }
  const db = loadDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const prevStatus = project.status;
  project.title = parsed.data.title;
  project.description = parsed.data.description;
  project.status = parsed.data.status;
  project.startDate = parsed.data.startDate;
  project.targetDate = parsed.data.targetDate;
  project.repoOrStagingUrl = parsed.data.repoOrStagingUrl;
  if (parsed.data.progressPercent !== undefined) {
    project.progressPercent = parsed.data.progressPercent;
  }
  project.updatedAt = new Date().toISOString();
  if (prevStatus !== project.status && (project.status === "REVIEW" || project.status === "COMPLETED")) {
    addNotification(
      db,
      project.clientId,
      `Project ${project.status}: ${project.title}`,
      `प्रोजेक्ट स्थिति ${project.status}: ${project.title}`,
      `Your project status is now ${project.status}.`,
      `आपके प्रोजेक्ट की स्थिति अब ${project.status} है।`
    );
  }
  addAuditLog(db, req.authUser!.name, "UPDATE_PROJECT", "PROJECT", project.id, `${project.title} (${project.status})`);
  saveDb(db);
  res.json({ project });
});

app.delete("/api/admin/projects/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.projects.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const [removed] = db.projects.splice(idx, 1);
  addAuditLog(
    db,
    req.authUser!.name,
    "DELETE_PROJECT",
    "PROJECT",
    removed.id,
    `Deleted project "${removed.title}" (${removed.clientName})`
  );
  saveDb(db);
  res.json({ ok: true });
});

app.patch("/api/admin/projects/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    status: z.enum(["PLANNING", "IN_PROGRESS", "REVIEW", "COMPLETED", "ON_HOLD"]).optional(),
    progressPercent: z.number().int().min(0).max(100).optional(),
    autoProgress: z.boolean().optional(),
    repoOrStagingUrl: z.string().trim().max(300).optional(),
    addMilestone: z
      .object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(400).default(""),
        dueDate: z.string().default(""),
      })
      .optional(),
    editMilestone: z
      .object({
        milestoneId: z.string(),
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(400).default(""),
        dueDate: z.string().default(""),
      })
      .optional(),
    deleteMilestoneId: z.string().optional(),
    toggleMilestone: z
      .object({
        milestoneId: z.string(),
        status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]),
      })
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid project update." });
    return;
  }
  const db = loadDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const prevStatus = project.status;
  if (parsed.data.repoOrStagingUrl !== undefined) {
    if (parsed.data.repoOrStagingUrl && !isSafeHttpUrl(parsed.data.repoOrStagingUrl)) {
      res.status(400).json({ error: "URL must start with http:// or https://." });
      return;
    }
    project.repoOrStagingUrl = parsed.data.repoOrStagingUrl;
  }
  if (parsed.data.status) project.status = parsed.data.status;
  if (parsed.data.progressPercent !== undefined) project.progressPercent = parsed.data.progressPercent;
  if (parsed.data.addMilestone) {
    project.milestones.push({
      id: makeId("ms"),
      title: parsed.data.addMilestone.title,
      description: parsed.data.addMilestone.description,
      dueDate: parsed.data.addMilestone.dueDate,
      status: "PENDING",
    });
    if (parsed.data.autoProgress !== false) {
      const done = project.milestones.filter((m) => m.status === "COMPLETED").length;
      project.progressPercent = Math.round((done / project.milestones.length) * 100);
    }
    addNotification(
      db,
      project.clientId,
      `Milestone Added: ${project.title}`,
      `नया माइलस्टोन जोड़ा गया: ${project.title}`,
      parsed.data.addMilestone.title,
      parsed.data.addMilestone.title
    );
    addAuditLog(db, req.authUser!.name, "ADD_MILESTONE", "PROJECT", project.id, parsed.data.addMilestone.title);
  }
  if (parsed.data.editMilestone) {
    const ms = project.milestones.find((m) => m.id === parsed.data.editMilestone!.milestoneId);
    if (!ms) {
      res.status(404).json({ error: "Milestone not found." });
      return;
    }
    ms.title = parsed.data.editMilestone.title;
    ms.description = parsed.data.editMilestone.description;
    ms.dueDate = parsed.data.editMilestone.dueDate;
    addAuditLog(db, req.authUser!.name, "EDIT_MILESTONE", "PROJECT", project.id, ms.title);
  }
  if (parsed.data.deleteMilestoneId) {
    const mIdx = project.milestones.findIndex((m) => m.id === parsed.data.deleteMilestoneId);
    if (mIdx === -1) {
      res.status(404).json({ error: "Milestone not found." });
      return;
    }
    const [removedMs] = project.milestones.splice(mIdx, 1);
    if (parsed.data.autoProgress !== false) {
      project.progressPercent =
        project.milestones.length === 0
          ? 0
          : Math.round(
              (project.milestones.filter((m) => m.status === "COMPLETED").length /
                project.milestones.length) *
                100
            );
    }
    addAuditLog(db, req.authUser!.name, "DELETE_MILESTONE", "PROJECT", project.id, removedMs.title);
  }
  if (parsed.data.toggleMilestone) {
    const ms = project.milestones.find((m) => m.id === parsed.data.toggleMilestone!.milestoneId);
    if (ms) {
      const oldMs = ms.status;
      ms.status = parsed.data.toggleMilestone.status as MilestoneStatus;
      if (project.milestones.length > 0 && parsed.data.autoProgress !== false) {
        const done = project.milestones.filter((m) => m.status === "COMPLETED").length;
        project.progressPercent = Math.round((done / project.milestones.length) * 100);
      }
      if (oldMs !== "COMPLETED" && ms.status === "COMPLETED") {
        addNotification(
          db,
          project.clientId,
          `Milestone Completed: ${ms.title}`,
          `माइलस्टोन पूर्ण: ${ms.title}`,
          `Completed on project "${project.title}" (${project.progressPercent}%).`,
          `"${project.title}" में पूर्ण (${project.progressPercent}%)।`
        );
      }
      addAuditLog(db, req.authUser!.name, "TOGGLE_MILESTONE", "PROJECT", project.id, `${ms.title} → ${ms.status}`);
    }
  }
  if (prevStatus !== project.status) {
    if (project.status === "REVIEW" || project.status === "COMPLETED") {
      addNotification(
        db,
        project.clientId,
        `Project ${project.status}: ${project.title}`,
        `प्रोजेक्ट स्थिति ${project.status}: ${project.title}`,
        `Your project moved to ${project.status}.`,
        `आपके प्रोजेक्ट की स्थिति अब ${project.status} है।`
      );
    }
    addAuditLog(db, req.authUser!.name, "UPDATE_PROJECT_STATUS", "PROJECT", project.id, `${prevStatus} → ${project.status}`);
  }
  project.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ project });
});

// Admin: Invoices CRUD (INR ₹)
const createInvoiceSchema = z.object({
  clientId: z.string().trim().min(1),
  projectId: z.string().nullable().optional().default(null),
  taxPercent: z.number().int().min(0).max(28).default(0),
  dueDate: z.string().optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(200),
        quantity: z.number().int().min(1).max(1000),
        unitPriceInr: z.number().int().min(1).max(50_000_000),
      })
    )
    .min(1),
});

app.post("/api/admin/invoices", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = createInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid invoice." });
    return;
  }
  const db = loadDb();
  const client = db.users.find((u) => u.id === parsed.data.clientId);
  if (!client) {
    res.status(404).json({ error: "Client not found." });
    return;
  }
  const items = parsed.data.items.map((it) => ({
    id: makeId("li"),
    description: it.description,
    quantity: it.quantity,
    unitPriceInr: it.unitPriceInr,
    lineTotalInr: it.quantity * it.unitPriceInr,
  }));
  const subtotalInr = items.reduce((sum, i) => sum + i.lineTotalInr, 0);
  const taxAmountInr = Math.round((subtotalInr * parsed.data.taxPercent) / 100);
  const totalInr = subtotalInr + taxAmountInr;
  const year = new Date().getFullYear();
  const invoiceNumber = `STL-${year}-${String(db.invoiceSeq).padStart(3, "0")}`;
  db.invoiceSeq += 1;

  const invoice = {
    id: makeId("inv"),
    invoiceNumber,
    clientId: client.id,
    clientName: client.name,
    clientEmail: client.email,
    clientCompany: client.companyName,
    clientGst: client.gstNumber,
    clientAddress: client.address,
    projectId: parsed.data.projectId,
    items,
    subtotalInr,
    taxPercent: parsed.data.taxPercent,
    taxAmountInr,
    totalInr,
    status: "UNPAID" as InvoiceStatus,
    dueDate: parsed.data.dueDate,
    issuedAt: new Date().toISOString(),
    notes: parsed.data.notes,
  };
  db.invoices.unshift(invoice);
  addNotification(
    db,
    client.id,
    `New Invoice ${invoice.invoiceNumber}`,
    `नया चालान ${invoice.invoiceNumber}`,
    `Invoice for ₹${invoice.totalInr.toLocaleString("en-IN")} is now ready. Pay via UPI/Bank Transfer and submit your UTR.`,
    `₹${invoice.totalInr.toLocaleString("en-IN")} का चालान तैयार है। UPI/बैंक ट्रांसफर द्वारा भुगतान करें और UTR दर्ज करें।`
  );
  addAuditLog(
    db,
    req.authUser!.name,
    "CREATE_INVOICE",
    "INVOICE",
    invoice.id,
    `${invoice.invoiceNumber} — ₹${totalInr}`
  );
  saveDb(db);
  res.status(201).json({ invoice });
});

app.put("/api/admin/invoices/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    taxPercent: z.number().int().min(0).max(28),
    dueDate: z.string().optional().default(""),
    notes: z.string().trim().max(500).optional().default(""),
    items: z
      .array(
        z.object({
          description: z.string().trim().min(2).max(200),
          quantity: z.number().int().min(1).max(1000),
          unitPriceInr: z.number().int().min(1).max(50_000_000),
        })
      )
      .min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid invoice data." });
    return;
  }
  const db = loadDb();
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv) {
    res.status(404).json({ error: "Invoice not found." });
    return;
  }
  if (inv.status === "PAID" || inv.status === "CANCELLED") {
    res.status(400).json({ error: "Paid or cancelled invoices cannot be edited." });
    return;
  }
  const hasVerified = db.payments.some(
    (p) => p.invoiceId === inv.id && p.status === "VERIFIED"
  );
  if (hasVerified) {
    res.status(409).json({ error: "Invoices with verified payments cannot be altered." });
    return;
  }
  inv.items = parsed.data.items.map((it) => ({
    id: makeId("li"),
    description: it.description,
    quantity: it.quantity,
    unitPriceInr: it.unitPriceInr,
    lineTotalInr: it.quantity * it.unitPriceInr,
  }));
  inv.subtotalInr = inv.items.reduce((sum, i) => sum + i.lineTotalInr, 0);
  inv.taxPercent = parsed.data.taxPercent;
  inv.taxAmountInr = Math.round((inv.subtotalInr * inv.taxPercent) / 100);
  inv.totalInr = inv.subtotalInr + inv.taxAmountInr;
  inv.dueDate = parsed.data.dueDate;
  inv.notes = parsed.data.notes;
  inv.updatedAt = new Date().toISOString();
  addAuditLog(
    db,
    req.authUser!.name,
    "EDIT_INVOICE",
    "INVOICE",
    inv.id,
    `Updated ${inv.invoiceNumber} — ₹${inv.totalInr}`
  );
  saveDb(db);
  res.json({ invoice: enrichInvoice(inv, db.payments) });
});

app.patch("/api/admin/invoices/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    status: z.enum(["DRAFT", "UNPAID", "PARTIAL", "PAID", "OVERDUE", "CANCELLED"]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status." });
    return;
  }
  const db = loadDb();
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv) {
    res.status(404).json({ error: "Invoice not found." });
    return;
  }
  const oldStatus = inv.status;
  if (parsed.data.status === "PAID") {
    const verifiedTotal = db.payments
      .filter((p) => p.invoiceId === inv.id && p.status === "VERIFIED")
      .reduce((sum, p) => sum + p.amountInr, 0);
    if (verifiedTotal < inv.totalInr) {
      res.status(400).json({
        error: "Record and verify payment(s) covering the full invoice total before marking PAID.",
      });
      return;
    }
  }
  inv.status = parsed.data.status;
  inv.updatedAt = new Date().toISOString();
  if (
    oldStatus !== inv.status &&
    ((oldStatus === "DRAFT" && inv.status === "UNPAID") ||
      inv.status === "OVERDUE" ||
      inv.status === "CANCELLED")
  ) {
    addNotification(
      db,
      inv.clientId,
      `Invoice ${inv.invoiceNumber}: ${inv.status}`,
      `चालान ${inv.invoiceNumber}: ${inv.status}`,
      `Invoice total ₹${inv.totalInr.toLocaleString("en-IN")} status updated to ${inv.status}.`,
      `चालान ₹${inv.totalInr.toLocaleString("en-IN")} की स्थिति अब ${inv.status} है।`
    );
  }
  addAuditLog(
    db,
    req.authUser!.name,
    "UPDATE_INVOICE_STATUS",
    "INVOICE",
    inv.id,
    `${inv.invoiceNumber} ${oldStatus} → ${inv.status}`
  );
  saveDb(db);
  res.json({ invoice: enrichInvoice(inv, db.payments) });
});

app.delete("/api/admin/invoices/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.invoices.findIndex((i) => i.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Invoice not found." });
    return;
  }
  const inv = db.invoices[idx];
  if (inv.status !== "DRAFT" && inv.status !== "CANCELLED") {
    res.status(400).json({ error: "Only DRAFT or CANCELLED invoices can be deleted." });
    return;
  }
  const hasAnyPayment = db.payments.some((p) => p.invoiceId === inv.id);
  if (hasAnyPayment) {
    res.status(409).json({
      error: "Invoices with linked payment records cannot be deleted for audit protection.",
    });
    return;
  }
  db.invoices.splice(idx, 1);
  addAuditLog(
    db,
    req.authUser!.name,
    "DELETE_INVOICE",
    "INVOICE",
    inv.id,
    `Deleted ${inv.status} invoice ${inv.invoiceNumber} (₹${inv.totalInr})`
  );
  saveDb(db);
  res.json({ ok: true });
});

// Admin: Record an offline/manual payment entry — ALWAYS starts as PENDING_VERIFICATION.
// Requires an explicit Verify action in PATCH /api/admin/payments/:id/verify.
const adminRecordPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  amountInr: z.number().int().min(1).max(50_000_000),
  method: z.enum(["UPI", "BANK_TRANSFER", "CASH", "OTHER"]),
  referenceUtr: z.string().trim().min(4).max(80),
  proofNote: z.string().trim().max(500).optional().default(""),
});

app.post("/api/admin/payments", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = adminRecordPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid payment data." });
    return;
  }
  const db = loadDb();
  const invoice = db.invoices.find((i) => i.id === parsed.data.invoiceId);
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found." });
    return;
  }
  if (invoice.status === "DRAFT" || invoice.status === "CANCELLED") {
    res.status(400).json({ error: "Cannot record payments against a draft or cancelled invoice." });
    return;
  }
  const enrichedInv = enrichInvoice(invoice, db.payments);
  if (invoice.status === "PAID" || (invoice.totalInr > 0 && (enrichedInv.balanceDueInr ?? invoice.totalInr) <= 0)) {
    res.status(400).json({ error: "This invoice is already fully paid." });
    return;
  }
  const normalizedUtr = parsed.data.referenceUtr.trim().toUpperCase();
  const duplicatePay = normalizedUtr
    ? db.payments.find(
        (p) =>
          p.referenceUtr.trim().toUpperCase() === normalizedUtr &&
          (p.status === "PENDING_VERIFICATION" || p.status === "VERIFIED")
      )
    : undefined;
  if (duplicatePay) {
    res.status(409).json({
      error: "A pending or verified payment with this UTR / reference already exists.",
    });
    return;
  }
  const nowIso = new Date().toISOString();
  const payment: PaymentRecord = {
    id: makeId("pay"),
    orderId: makeOrderId(db),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clientId: invoice.clientId,
    clientName: invoice.clientName,
    customerEmail: invoice.clientEmail || "",
    customerPhone: "",
    amountInr: parsed.data.amountInr,
    method: parsed.data.method as PaymentMethod,
    source: "ADMIN_MANUAL" as PaymentSource,
    initiatedAt: nowIso,
    submittedAt: nowIso,
    referenceUtr: normalizedUtr,
    proofNote: parsed.data.proofNote,
    status: "PENDING_VERIFICATION" as const,
    paidAt: nowIso,
    verifiedByName: "",
    verifiedAt: "",
    adminRemarks: "Recorded by admin; awaiting explicit verification.",
  };
  db.payments.unshift(payment);
  addNotification(
    db,
    invoice.clientId,
    `Payment Logged (Pending Verification): ${invoice.invoiceNumber}`,
    `भुगतान दर्ज (सत्यापन लंबित): ${invoice.invoiceNumber}`,
    `₹${payment.amountInr.toLocaleString("en-IN")} (${payment.method}, Ref ${payment.referenceUtr}) was logged and awaits verification.`,
    `₹${payment.amountInr.toLocaleString("en-IN")} (${payment.method}, Ref ${payment.referenceUtr}) दर्ज हुआ और सत्यापन की प्रतीक्षा में है।`
  );
  addAuditLog(
    db,
    req.authUser!.name,
    "ADMIN_RECORD_PAYMENT",
    "PAYMENT",
    payment.id,
    `${payment.orderId} · ${invoice.invoiceNumber} ₹${payment.amountInr} (${payment.method}) Ref ${payment.referenceUtr} [PENDING_VERIFICATION]`
  );
  saveDb(db);
  res.status(201).json({ payment: toPublicPayment(payment), invoice: enrichInvoice(invoice, db.payments) });
});

// Admin: Verify, Mark Failed, or Reject Payment Proof
app.patch("/api/admin/payments/:id/verify", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    decision: z.enum(["VERIFIED", "REJECTED", "FAILED"]),
    adminRemarks: z.string().trim().max(400).optional().default(""),
    referenceUtr: z.string().trim().max(40).optional().default(""),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid verification decision." });
    return;
  }
  const db = loadDb();
  const payment = db.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: "Payment record not found." });
    return;
  }

  if (parsed.data.referenceUtr && !payment.referenceUtr.trim()) {
    const suppliedUtr = parsed.data.referenceUtr.trim().toUpperCase();
    if (suppliedUtr.length < 4 || !/^[A-Za-z0-9_-]{4,40}$/.test(suppliedUtr)) {
      res.status(400).json({ error: "UTR / transaction reference must be 4–40 alphanumeric characters." });
      return;
    }
    const duplicateSupplied = db.payments.find(
      (p) =>
        p.id !== payment.id &&
        p.referenceUtr.trim().toUpperCase() === suppliedUtr &&
        (p.status === "PENDING_VERIFICATION" || p.status === "VERIFIED")
    );
    if (duplicateSupplied) {
      res.status(409).json({
        error: "Another pending or verified payment already uses this UTR / transaction reference.",
      });
      return;
    }
    payment.referenceUtr = suppliedUtr;
    payment.submittedAt = payment.submittedAt || new Date().toISOString();
  }

  const invoice = payment.invoiceId ? db.invoices.find((i) => i.id === payment.invoiceId) : undefined;
  if (parsed.data.decision === "VERIFIED") {
    if (invoice && invoice.status === "CANCELLED") {
      res.status(400).json({ error: "Cannot verify a payment for a cancelled invoice." });
      return;
    }
    const normalizedUtr = payment.referenceUtr.trim().toUpperCase();
    if (!normalizedUtr) {
      res.status(400).json({
        error: "Cannot verify payment without a UTR / bank transaction reference.",
      });
      return;
    }
    const otherVerified = db.payments.find(
      (p) =>
        p.id !== payment.id &&
        p.status === "VERIFIED" &&
        p.referenceUtr.trim().toUpperCase() === normalizedUtr
    );
    if (otherVerified) {
      res.status(409).json({
        error: "Another verified payment already uses this UTR / transaction reference.",
      });
      return;
    }
  }

  payment.status = parsed.data.decision;
  payment.verifiedByName = req.authUser!.name;
  payment.verifiedAt = new Date().toISOString();
  payment.adminRemarks = parsed.data.adminRemarks;

  if (invoice) {
    recalcInvoiceStatus(invoice, db.payments);
    invoice.updatedAt = new Date().toISOString();
  }

  const statusLabelHi =
    parsed.data.decision === "VERIFIED"
      ? "सत्यापित"
      : parsed.data.decision === "FAILED"
        ? "असफल"
        : "अस्वीकृत";
  if (payment.clientId) {
    addNotification(
      db,
      payment.clientId,
      `Payment ${parsed.data.decision}: ${payment.invoiceNumber || payment.orderId || payment.id}`,
      `भुगतान ${statusLabelHi}: ${payment.invoiceNumber || payment.orderId || payment.id}`,
      `${payment.referenceUtr ? `UTR ${payment.referenceUtr} ` : ""}(₹${payment.amountInr.toLocaleString("en-IN")}) was marked ${parsed.data.decision}.`,
      `${payment.referenceUtr ? `UTR ${payment.referenceUtr} ` : ""}(₹${payment.amountInr.toLocaleString("en-IN")}) की स्थिति: ${statusLabelHi}।`
    );
  }
  addAuditLog(
    db,
    req.authUser!.name,
    `PAYMENT_${parsed.data.decision}`,
    "PAYMENT",
    payment.id,
    `${payment.orderId || payment.id} · ${payment.invoiceNumber} ${payment.referenceUtr ? `UTR ${payment.referenceUtr} ` : ""}(₹${payment.amountInr})${parsed.data.adminRemarks ? ` — ${parsed.data.adminRemarks}` : ""}`
  );
  saveDb(db);
  res.json({ payment: toPublicPayment(payment), invoice: invoice ? enrichInvoice(invoice, db.payments) : undefined });
});

// Admin: Broadcast or Targeted Notification
app.post("/api/admin/notifications", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    userId: z.string().trim().min(1),
    titleEn: z.string().trim().min(2).max(120),
    titleHi: z.string().trim().min(2).max(120),
    bodyEn: z.string().trim().min(2).max(600),
    bodyHi: z.string().trim().min(2).max(600),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid notification." });
    return;
  }
  const db = loadDb();
  addNotification(
    db,
    parsed.data.userId,
    parsed.data.titleEn,
    parsed.data.titleHi,
    parsed.data.bodyEn,
    parsed.data.bodyHi
  );
  addAuditLog(db, req.authUser!.name, "SEND_NOTIFICATION", "NOTIFICATION", parsed.data.userId, parsed.data.titleEn);
  saveDb(db);
  res.status(201).json({ ok: true });
});

// Admin: Chatbot KB CRUD
const kbSchema = z.object({
  id: z.string().optional(),
  questionEn: z.string().trim().min(3).max(240),
  questionHi: z.string().trim().min(3).max(240),
  answerEn: z.string().trim().min(4).max(1000),
  answerHi: z.string().trim().min(4).max(1000),
  keywords: z.string().trim().max(300).default(""),
  isActive: z.boolean().default(true),
});

app.post("/api/admin/chatbot-kb", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = kbSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid FAQ entry." });
    return;
  }
  const db = loadDb();
  if (parsed.data.id) {
    const existing = db.chatbotKb.find((k) => k.id === parsed.data.id);
    if (!existing) {
      res.status(404).json({ error: "FAQ entry not found." });
      return;
    }
    Object.assign(existing, parsed.data);
    saveDb(db);
    res.json({ item: existing });
    return;
  }
  const item = { ...parsed.data, id: makeId("kb") };
  db.chatbotKb.unshift(item);
  saveDb(db);
  res.status(201).json({ item });
});

app.delete("/api/admin/chatbot-kb/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.chatbotKb.findIndex((k) => k.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "FAQ entry not found." });
    return;
  }
  db.chatbotKb.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

// Admin: JSON Backup Export, Server Backup Snapshots & Safe Restore
app.get("/api/admin/backup", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const sanitized = buildSanitizedBackupPayload(db, req.authUser!.name);
  addAuditLog(db, req.authUser!.name, "EXPORT_BACKUP", "SYSTEM", "backup", "Exported sanitized JSON backup.");
  saveDb(db);
  res.setHeader("Content-Disposition", 'attachment; filename="shahbaz-tech-labs-backup.json"');
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.json(sanitized);
});

app.get("/api/admin/backups", requireAdmin, (_req: AuthedRequest, res: Response) => {
  res.json({ backups: listServerBackups() });
});

app.post("/api/admin/backup/create", requireAdmin, (req: AuthedRequest, res: Response) => {
  try {
    const db = loadDb();
    const info = writeServerBackupFile(db, req.authUser!.name, "db.backup");
    addAuditLog(db, req.authUser!.name, "CREATE_SERVER_BACKUP", "SYSTEM", info.filename, `Saved server backup ${info.filename}`);
    saveDb(db);
    res.status(201).json({ backup: info, backups: listServerBackups() });
  } catch (err) {
    console.error("Create backup error:", err instanceof Error ? err.message : String(err));
    res.status(500).json({ error: "Could not create server backup." });
  }
});

const restoreBackupSchema = z.object({
  filename: z.string().trim().max(120).optional(),
  backup: z.record(z.string(), z.unknown()).optional(),
});

app.post("/api/admin/backup/restore", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = restoreBackupSchema.safeParse(req.body);
  if (!parsed.success || (!parsed.data.filename && !parsed.data.backup)) {
    res.status(400).json({ error: "Provide a backup filename or uploaded JSON backup object." });
    return;
  }

  let incoming: Record<string, unknown> | null = null;
  let sourceLabel = "uploaded-json";

  if (parsed.data.filename) {
    const targetPath = resolveSafeChildPath(BACKUPS_DIR, parsed.data.filename);
    if (!targetPath || !parsed.data.filename.endsWith(".json") || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: "Backup file not found." });
      return;
    }
    try {
      const raw = fs.readFileSync(targetPath, "utf8");
      const jsonVal = JSON.parse(raw);
      if (!jsonVal || typeof jsonVal !== "object" || Array.isArray(jsonVal)) {
        res.status(400).json({ error: "Selected backup file is not a valid JSON object." });
        return;
      }
      incoming = jsonVal as Record<string, unknown>;
      sourceLabel = parsed.data.filename;
    } catch {
      res.status(400).json({ error: "Selected backup file could not be parsed." });
      return;
    }
  } else if (parsed.data.backup) {
    incoming = parsed.data.backup;
  }

  if (!incoming) {
    res.status(400).json({ error: "Invalid backup payload." });
    return;
  }

  // Validate that at least one core collection exists so arbitrary JSON can never corrupt the DB
  const hasCoreCollection =
    Array.isArray(incoming.sections) ||
    Array.isArray(incoming.settings) ||
    Array.isArray(incoming.portfolio) ||
    Array.isArray(incoming.services);
  if (!hasCoreCollection) {
    res.status(400).json({ error: "Backup JSON does not contain valid SHAHBAZ TECH LABS collections." });
    return;
  }

  const db = loadDb();
  let safetyBackup: ServerBackupInfo | null = null;
  try {
    safetyBackup = writeServerBackupFile(db, req.authUser!.name, "pre-restore");
  } catch {
    res.status(500).json({ error: "Failed to create automatic pre-restore safety backup. Restore aborted." });
    return;
  }

  const prevSections = db.sections;
  const filterObjects = <T,>(arr: unknown): T[] =>
    Array.isArray(arr)
      ? (arr.filter((item) => item && typeof item === "object" && !Array.isArray(item)) as T[])
      : [];

  // Strictly preserve authentication credentials (password hashes & reset tokens) so Admin is never locked out.
  if (Array.isArray(incoming.settings)) db.settings = filterObjects<DatabaseSchema["settings"][number]>(incoming.settings);
  if (Array.isArray(incoming.sections)) db.sections = filterObjects<DatabaseSchema["sections"][number]>(incoming.sections);
  if (Array.isArray(incoming.pages)) db.pages = filterObjects<DatabaseSchema["pages"][number]>(incoming.pages);
  if (incoming.theme && typeof incoming.theme === "object" && !Array.isArray(incoming.theme)) {
    const tCheck = themeSchema.safeParse({ ...incoming.theme, mode: "live" });
    if (tCheck.success) {
      const { mode: _m, ...tf } = tCheck.data;
      void _m;
      db.theme = { ...tf, updatedAt: new Date().toISOString() };
    }
  }
  if (Array.isArray(incoming.mediaAssets)) db.mediaAssets = filterObjects<DatabaseSchema["mediaAssets"][number]>(incoming.mediaAssets);
  if (Array.isArray(incoming.navigation)) db.navigation = filterObjects<DatabaseSchema["navigation"][number]>(incoming.navigation);
  if (incoming.footer && typeof incoming.footer === "object" && !Array.isArray(incoming.footer)) {
    db.footer = { ...db.footer, ...(incoming.footer as Partial<DatabaseSchema["footer"]>) };
  }
  if (Array.isArray(incoming.offers)) db.offers = filterObjects<DatabaseSchema["offers"][number]>(incoming.offers);
  if (Array.isArray(incoming.coupons)) db.coupons = filterObjects<DatabaseSchema["coupons"][number]>(incoming.coupons);
  if (Array.isArray(incoming.testimonials)) db.testimonials = filterObjects<DatabaseSchema["testimonials"][number]>(incoming.testimonials);
  if (Array.isArray(incoming.blogPosts)) db.blogPosts = filterObjects<DatabaseSchema["blogPosts"][number]>(incoming.blogPosts);
  if (Array.isArray(incoming.services)) db.services = filterObjects<DatabaseSchema["services"][number]>(incoming.services);
  if (Array.isArray(incoming.pricingPlans)) db.pricingPlans = filterObjects<DatabaseSchema["pricingPlans"][number]>(incoming.pricingPlans);
  if (Array.isArray(incoming.portfolio)) db.portfolio = filterObjects<DatabaseSchema["portfolio"][number]>(incoming.portfolio);
  if (Array.isArray(incoming.enquiries)) db.enquiries = filterObjects<DatabaseSchema["enquiries"][number]>(incoming.enquiries);
  if (Array.isArray(incoming.projects)) db.projects = filterObjects<DatabaseSchema["projects"][number]>(incoming.projects);
  if (Array.isArray(incoming.invoices)) db.invoices = filterObjects<DatabaseSchema["invoices"][number]>(incoming.invoices);
  if (Array.isArray(incoming.payments)) db.payments = filterObjects<DatabaseSchema["payments"][number]>(incoming.payments);
  if (Array.isArray(incoming.chatbotKb)) db.chatbotKb = filterObjects<DatabaseSchema["chatbotKb"][number]>(incoming.chatbotKb);
  if (Array.isArray(incoming.notifications)) db.notifications = filterObjects<DatabaseSchema["notifications"][number]>(incoming.notifications);
  if (typeof incoming.invoiceSeq === "number" && Number.isFinite(incoming.invoiceSeq) && incoming.invoiceSeq >= 1) {
    db.invoiceSeq = Math.floor(incoming.invoiceSeq);
  }
  if (!Array.isArray(db.pages) || db.pages.length === 0) {
    db.pages = createInitialPages();
  }
  if (!Array.isArray(db.sections) || db.sections.length === 0) {
    db.sections = prevSections;
  }
  db.cmsDraft = null;
  db.cmsPublishedAt = new Date().toISOString();

  addAuditLog(
    db,
    req.authUser!.name,
    "RESTORE_BACKUP",
    "SYSTEM",
    sourceLabel,
    `Restored data from "${sourceLabel}" (credentials preserved; safety copy: ${safetyBackup.filename})`
  );
  saveDb(db);
  res.json({
    ok: true,
    restoredFrom: sourceLabel,
    safetyBackup,
    backups: listServerBackups(),
  });
});

// ---------- Server-Side AI Assistant (Gemini Interactions API) ----------

const chatSchema = z.object({
  message: z.string().trim().min(1).max(1200),
  language: z.enum(["en", "hi"]).default("en"),
});

app.post(
  "/api/chat",
  rateLimit("chat", 20, 60_000),
  async (req: Request, res: Response) => {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter a valid message." });
      return;
    }

    const db = loadDb();
    const { message, language } = parsed.data;
    const activeKb = db.chatbotKb.filter((k) => k.isActive);
    const activeServices = db.services.filter((s) => s.isActive);
    const activePlans = db.pricingPlans.filter((p) => p.isActive);

    const ai = getGeminiClient();
    if (!ai) {
      // Honest response when GEMINI_API_KEY is not configured — never masquerade as AI output.
      const lower = message.toLowerCase();
      const kbMatch = activeKb.find((entry) => {
        const kw = entry.keywords
          .split(",")
          .map((w) => w.trim().toLowerCase())
          .filter(Boolean);
        return kw.some((k) => lower.includes(k));
      });
      res.status(503).json({
        mode: "faq_only",
        error:
          language === "hi"
            ? "लाइव AI सेवा अभी कॉन्फ़िगर नहीं है। नीचे नॉलेज बेस से संबंधित उत्तर देखें या संपर्क पेज से पूछताछ भेजें।"
            : "Live AI responses are not configured on this server yet. Check the Knowledge Base answer below or send an enquiry directly.",
        kbSuggestion: kbMatch
          ? language === "hi"
            ? kbMatch.answerHi
            : kbMatch.answerEn
          : null,
      });
      return;
    }

    const contextLines = [
      `Agency: SHAHBAZ TECH LABS (Tagline: Innovating Ideas. Building the Future.)`,
      `Owner: MD SHAHBAZ (Founder & CEO)`,
      `Currency: INR (₹). Payment mode: Manual UPI / Bank transfer verification (zero gateway commission).`,
      `Services: ${activeServices.map((s) => `${s.titleEn} (indicative from ₹${s.startingPriceInr})`).join("; ")}`,
      `Pricing Plans (placeholder benchmarks): ${activePlans.map((p) => `${p.nameEn}: ₹${p.priceInr} (${p.billingCycle})`).join("; ")}`,
      `FAQ Knowledge Base:`,
      ...activeKb.map((k) => `Q: ${k.questionEn} | A: ${k.answerEn}`),
    ].join("\n");

    const systemInstruction = [
      "You are the official bilingual web assistant for SHAHBAZ TECH LABS.",
      `Reply concisely in ${language === "hi" ? "Hindi (Devanagari script)" : "English"}.`,
      "Use plain, honest, helpful language. Never fabricate testimonials, awards, GST numbers, phone numbers, addresses, or client case studies.",
      "Always state clearly when pricing is indicative/placeholder or when external items (custom domain, live payment gateway fees, commercial hosting) cost extra.",
      "Keep replies under 4 short sentences and invite the user to submit an enquiry via the Contact form for formal INR quotes.",
      "Verified context:",
      contextLines,
    ].join("\n");

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: message,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error:
            language === "hi"
              ? "AI से स्पष्ट उत्तर प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।"
              : "No text response returned by AI. Please try again.",
        });
        return;
      }
      res.json({ mode: "ai", reply });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Unknown AI error";
      const isQuota = errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED");
      res.status(isQuota ? 429 : 502).json({
        error: isQuota
          ? language === "hi"
            ? "AI कोटा सीमा समाप्त हो गई है। कृपया FAQ देखें या थोड़ी देर बाद प्रयास करें।"
            : "AI rate limit reached. Please try again shortly or browse the FAQ below."
          : language === "hi"
            ? "AI सेवा अभी उपलब्ध नहीं है। कृपया सीधे संपर्क फ़ॉर्म का उपयोग करें।"
            : "Unable to reach the AI assistant right now. Please browse the FAQ or use the Contact form.",
      });
    }
  }
);

// ---------- Vite Dev / Static Production Setup ----------

async function startServer() {
  // Initialize resilient local/in-memory cache immediately so requests never block
  loadDb();

  const isProd = process.env.NODE_ENV === "production";

  // Ensure unmatched /api/* routes return JSON 404 instead of SPA index.html
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  const srcImagesRoot = path.resolve(process.cwd(), "src/assets/images");

  if (!isProd) {
    app.use("/src/assets/images", (req: Request, res: Response, next: NextFunction) => {
      let safeRel = "";
      try {
        safeRel = decodeURIComponent(req.path).replace(/^\/+/, "");
      } catch {
        res.status(400).json({ error: "Invalid asset path." });
        return;
      }
      const resolved = path.resolve(srcImagesRoot, safeRel);
      if (!resolved.startsWith(srcImagesRoot + path.sep) || !fs.existsSync(resolved)) {
        res.status(404).json({ error: "Asset not found." });
        return;
      }
      next();
    });
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      const distAssetsDir = path.join(distDir, "assets");
      if (fs.existsSync(distAssetsDir)) {
        app.use(
          "/assets",
          express.static(distAssetsDir, {
            setHeaders: (res, filePath) => {
              if (/-[A-Za-z0-9_-]{8}\.(js|css|mjs|woff2?|png|jpe?g|webp|svg)$/i.test(filePath)) {
                res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
              } else {
                res.setHeader("Cache-Control", "public, max-age=604800");
              }
            },
          })
        );
      }
      app.use(
        express.static(distDir, {
          index: false,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith(".html")) {
              res.setHeader("Cache-Control", "no-cache");
            } else {
              res.setHeader("Cache-Control", "public, max-age=604800");
            }
          },
        })
      );
      const indexHtmlPath = path.join(distDir, "index.html");
      const indexTemplate = fs.existsSync(indexHtmlPath)
        ? fs.readFileSync(indexHtmlPath, "utf8")
        : "";
      app.get("*", (req: Request, res: Response) => {
        const seo = resolveRouteSeo(req.path);
        const lowerPath = req.path.replace(/\/+$/, "").toLowerCase();
        if (
          lowerPath === "/admin" ||
          lowerPath.startsWith("/admin/") ||
          lowerPath === "/portal" ||
          lowerPath.startsWith("/portal/") ||
          lowerPath === "/client" ||
          lowerPath.startsWith("/client/")
        ) {
          res.setHeader("X-Robots-Tag", "noindex, nofollow");
        }
        res.setHeader("Cache-Control", "no-cache");
        if (indexTemplate) {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.send(injectSeoIntoHtml(indexTemplate, seo));
          return;
        }
        res.sendFile(indexHtmlPath);
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SHAHBAZ TECH LABS server running on http://0.0.0.0:${PORT}`);
    // Connect to MongoDB Atlas asynchronously in the background without blocking port binding
    void initDatabaseConnection().catch((err) => {
      console.error("Background MongoDB initialization warning:", err instanceof Error ? err.message : err);
    });
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
