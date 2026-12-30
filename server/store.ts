import crypto from "crypto";
import fs from "fs";
import path from "path";
import dns from "node:dns";
import mongoose from "mongoose";

let publicDnsApplied = false;
function applyPublicDnsFallbackIfSrvError(err: unknown) {
  if (publicDnsApplied) return;
  const msg = err instanceof Error ? err.message : String(err);
  if (/querySrv|EREFUSED|ENOTFOUND|ETIMEOUT|SERVFAIL/i.test(msg)) {
    try {
      dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);
      publicDnsApplied = true;
      console.log("Applied public DNS fallback (8.8.8.8 / 1.1.1.1) for MongoDB SRV resolution.");
    } catch {
      // Ignore if custom resolvers disallowed
    }
  }
}
import type {
  SiteSetting,
  CmsSection,
  CmsPage,
  ThemeConfig,
  MediaAssetRecord,
  CmsRevision,
  CmsDraftState,
  ServiceItem,
  PricingPlan,
  PortfolioItem,
  EnquiryRecord,
  ProjectRecord,
  InvoiceRecord,
  PaymentRecord,
  NotificationRecord,
  ChatbotKbItem,
  AuditLogEntry,
  PublicUser,
  UserRole,
  Language,
  OfferRecord,
  CouponRecord,
  TestimonialRecord,
  BlogPostRecord,
  NavMenuItem,
  FooterConfig,
} from "../src/types.ts";
import {
  createInitialSettings,
  createInitialCmsSections,
  createInitialPages,
  createInitialTheme,
  createInitialNavigation,
  createInitialFooter,
  createInitialServices,
  createInitialPricingPlans,
  createInitialPortfolio,
  createInitialChatbotKb,
} from "./seedData.ts";
import { createConceptDemoPortfolioItems } from "../src/demos/demoRegistry.ts";

export interface StoredUser extends PublicUser {
  passwordHash: string; // format: salt:derivedHex (scrypt)
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string; // SHA-256 hash only; raw token is never persisted
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  passwordResetTokens: PasswordResetTokenRecord[];
  settings: SiteSetting[];
  sections: CmsSection[];
  pages: CmsPage[];
  theme: ThemeConfig;
  mediaAssets: MediaAssetRecord[];
  cmsRevisions: CmsRevision[];
  cmsRedoStack: CmsRevision[];
  cmsDraft: CmsDraftState | null;
  cmsPublishedAt: string;
  navigation: NavMenuItem[];
  footer: FooterConfig;
  offers: OfferRecord[];
  coupons: CouponRecord[];
  testimonials: TestimonialRecord[];
  blogPosts: BlogPostRecord[];
  services: ServiceItem[];
  pricingPlans: PricingPlan[];
  portfolio: PortfolioItem[];
  enquiries: EnquiryRecord[];
  projects: ProjectRecord[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  chatbotKb: ChatbotKbItem[];
  auditLogs: AuditLogEntry[];
  invoiceSeq: number;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function createFreshDb(): DatabaseSchema {
  const ts = new Date().toISOString();
  return {
    users: [],
    passwordResetTokens: [],
    settings: createInitialSettings(),
    sections: createInitialCmsSections(),
    pages: createInitialPages(),
    theme: createInitialTheme(),
    mediaAssets: [],
    cmsRevisions: [],
    cmsRedoStack: [],
    cmsDraft: null,
    cmsPublishedAt: ts,
    navigation: createInitialNavigation(),
    footer: createInitialFooter(),
    offers: [],
    coupons: [],
    testimonials: [],
    blogPosts: [],
    services: createInitialServices(),
    pricingPlans: createInitialPricingPlans(),
    portfolio: createInitialPortfolio(),
    enquiries: [],
    projects: [],
    invoices: [],
    payments: [],
    notifications: [],
    chatbotKb: createInitialChatbotKb(),
    auditLogs: [],
    invoiceSeq: 1,
  };
}

// Mongoose Master State Schema
const MasterStateSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, default: "master_state" },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  updatedAt: { type: String, required: true }
});

const MasterStateModel = mongoose.models.MasterState || mongoose.model("MasterState", MasterStateSchema);

let cachedDb: DatabaseSchema | null = null;
let mongoConnected = false;
let isConnectingMongo = false;
let isShuttingDown = false;
let listenersAttached = false;
let hasPendingLocalWrites = false;
let lastSyncedUpdatedAt: string | null = null;
let reconnectAttempts = 0;
let flushRetryTimer: NodeJS.Timeout | null = null;
let sizeWarningLogged = false;
let dbNameNoteLogged = false;
let atlasWhitelistNoticeLogged = false;

const MONGO_OP_TIMEOUT_MS = 15_000;
const BSON_WARN_BYTES = 8 * 1024 * 1024;
const BSON_CRITICAL_BYTES = 15 * 1024 * 1024;

function isAtlasWhitelistOrTlsRejection(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /isn't whitelisted|not whitelisted|ip whitelist|tlsv1 alert internal error|ssl alert number 80/i.test(
    msg
  );
}

// Serialized write queue to prevent concurrent race conditions / lost updates
let writeQueue: Promise<void> = Promise.resolve();

let reconnectTimer: NodeJS.Timeout | null = null;

function scheduleFlushRetry(): void {
  if (flushRetryTimer || isShuttingDown) return;
  flushRetryTimer = setTimeout(() => {
    flushRetryTimer = null;
    if (!hasPendingLocalWrites || !cachedDb || !isMongoConnected()) return;
    enqueueMongoWrite(cachedDb);
  }, 10_000);
  flushRetryTimer.unref();
}

function enqueueMongoWrite(db: DatabaseSchema): void {
  let snapshot: DatabaseSchema;
  try {
    snapshot = structuredClone(db);
  } catch {
    snapshot = JSON.parse(JSON.stringify(db)) as DatabaseSchema;
  }

  try {
    const estimatedBytes = Buffer.byteLength(JSON.stringify(snapshot), "utf8");
    if (estimatedBytes >= BSON_CRITICAL_BYTES) {
      console.error(
        `CRITICAL: Database state is ${(estimatedBytes / (1024 * 1024)).toFixed(2)} MB — approaching MongoDB's 16 MB single-document limit. Reduce CMS revisions or remove large inline data.`
      );
    } else if (estimatedBytes >= BSON_WARN_BYTES && !sizeWarningLogged) {
      sizeWarningLogged = true;
      console.warn(
        `WARNING: Database state is ${(estimatedBytes / (1024 * 1024)).toFixed(2)} MB (MongoDB single-document limit is 16 MB).`
      );
    }
  } catch {
    // ignore size-estimation errors
  }

  writeQueue = writeQueue
    .then(async () => {
      if (!isMongoConnected()) {
        hasPendingLocalWrites = true;
        return;
      }
      const nextUpdatedAt = new Date().toISOString();
      await MasterStateModel.findOneAndUpdate(
        { id: "master_state" },
        { id: "master_state", data: snapshot, updatedAt: nextUpdatedAt },
        { upsert: true, new: true }
      ).maxTimeMS(MONGO_OP_TIMEOUT_MS);
      lastSyncedUpdatedAt = nextUpdatedAt;
      hasPendingLocalWrites = false;
    })
    .catch((err) => {
      hasPendingLocalWrites = true;
      console.error(
        "MongoDB Atlas write operation failed:",
        err instanceof Error ? err.message : String(err)
      );
      scheduleFlushRetry();
    });
}

async function syncStateFromMongoAtlas(): Promise<void> {
  try {
    const doc = await MasterStateModel.findOne({ id: "master_state" }).maxTimeMS(10_000);
    if (doc && doc.data) {
      const remoteUpdatedAt = typeof doc.updatedAt === "string" ? doc.updatedAt : null;
      if (hasPendingLocalWrites && cachedDb) {
        if (lastSyncedUpdatedAt && remoteUpdatedAt === lastSyncedUpdatedAt) {
          console.log("MongoDB Atlas reconnected with unchanged remote state; flushing pending local writes...");
          enqueueMongoWrite(cachedDb);
          await writeQueue;
          return;
        }
        console.warn(
          "MongoDB Atlas reconnected, but pending local cache writes exist alongside a newer or unknown remote state. Keeping local writes in memory/disk to prevent silent data loss; please review and export a backup."
        );
        return;
      }
      cachedDb = reconcileAndRepairDb(doc.data as Partial<DatabaseSchema>);
      lastSyncedUpdatedAt = remoteUpdatedAt;
      hasPendingLocalWrites = false;
      console.log("Loaded existing database state from MongoDB Atlas.");
    } else {
      const initial = cachedDb ? reconcileAndRepairDb(cachedDb) : reconcileAndRepairDb(createFreshDb());
      cachedDb = initial;
      const nextUpdatedAt = new Date().toISOString();
      await MasterStateModel.findOneAndUpdate(
        { id: "master_state" },
        { id: "master_state", data: initial, updatedAt: nextUpdatedAt },
        { upsert: true, new: true }
      ).maxTimeMS(MONGO_OP_TIMEOUT_MS);
      lastSyncedUpdatedAt = nextUpdatedAt;
      hasPendingLocalWrites = false;
      console.log("Initialized fresh database state in MongoDB Atlas.");
    }
  } catch (err) {
    console.error("Failed to sync initial state from MongoDB Atlas:", err instanceof Error ? err.message : err);
  }
}

function attachMongoLifecycleListeners(mongoUri: string) {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    mongoConnected = true;
    reconnectAttempts = 0;
    atlasWhitelistNoticeLogged = false;
  });

  mongoose.connection.on("error", (err) => {
    // Avoid duplicate error logging while initDatabaseConnection / reconnect catch blocks handle the error
    if (isConnectingMongo) return;
    const isProduction = Boolean(process.env.NODE_ENV === "production" || process.env.RENDER);
    if (!isProduction && isAtlasWhitelistOrTlsRejection(err)) return;
    console.error(
      "MongoDB Atlas connection error:",
      err instanceof Error ? err.message : String(err)
    );
  });

  mongoose.connection.on("disconnected", () => {
    mongoConnected = false;
    if (isShuttingDown || isConnectingMongo) return;
    const isProduction = Boolean(process.env.NODE_ENV === "production" || process.env.RENDER);
    if (!isProduction && atlasWhitelistNoticeLogged) return;
    console.warn("MongoDB Atlas disconnected. Scheduling background reconnect...");
    startBackgroundMongoReconnect(mongoUri);
  });
}

function startBackgroundMongoReconnect(mongoUri: string, overrideDelayMs?: number) {
  if (reconnectTimer || isShuttingDown) return;
  const delayMs =
    overrideDelayMs ?? Math.min(60_000, 15_000 * Math.pow(2, Math.min(reconnectAttempts, 2)));
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (isShuttingDown) return;
    if (mongoose.connection.readyState === 1) {
      mongoConnected = true;
      reconnectAttempts = 0;
      atlasWhitelistNoticeLogged = false;
      await syncStateFromMongoAtlas();
      return;
    }
    if (isConnectingMongo) {
      startBackgroundMongoReconnect(mongoUri);
      return;
    }
    isConnectingMongo = true;
    reconnectAttempts += 1;
    const isProduction = Boolean(process.env.NODE_ENV === "production" || process.env.RENDER);
    try {
      if (isProduction || !atlasWhitelistNoticeLogged) {
        console.log(`Background reconnect attempt #${reconnectAttempts}: connecting to MongoDB Atlas...`);
      }
      const dbName = process.env.MONGODB_DB_NAME?.trim();
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        family: 4,
        maxPoolSize: 10,
        retryWrites: true,
        ...(dbName ? { dbName } : {}),
      });
      mongoConnected = true;
      reconnectAttempts = 0;
      atlasWhitelistNoticeLogged = false;
      console.log("MongoDB Atlas background reconnection succeeded!");
      await syncStateFromMongoAtlas();
    } catch (err) {
      applyPublicDnsFallbackIfSrvError(err);
      if (!isProduction && isAtlasWhitelistOrTlsRejection(err)) {
        if (!atlasWhitelistNoticeLogged) {
          atlasWhitelistNoticeLogged = true;
          console.log(
            "Preview mode: MongoDB Atlas rejected this preview IP (not on Atlas IP Access List). Continuing cleanly on local JSON cache (data/db.json)."
          );
        }
        startBackgroundMongoReconnect(mongoUri, 300_000);
      } else {
        console.warn("Background MongoDB reconnect failed:", err instanceof Error ? err.message : err);
        startBackgroundMongoReconnect(mongoUri);
      }
    } finally {
      isConnectingMongo = false;
    }
  }, delayMs);
  reconnectTimer.unref();
}

export function isMongoConnected(): boolean {
  return mongoConnected || mongoose.connection.readyState === 1;
}

export async function initDatabaseConnection(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI?.trim();
  const isProduction = Boolean(process.env.NODE_ENV === "production" || process.env.RENDER);

  // Ensure in-memory/local cache is initialized immediately
  loadDb();

  if (!mongoUri) {
    if (isProduction) {
      console.warn("WARNING: MONGODB_URI environment variable is missing in production. Running in local cache mode.");
    } else {
      console.log("Development mode: No MONGODB_URI provided. Falling back to local JSON storage (data/db.json).");
    }
    return;
  }

  if (!dbNameNoteLogged) {
    dbNameNoteLogged = true;
    const withoutQuery = mongoUri.split("?")[0];
    const slashParts = withoutQuery.replace(/^mongodb(?:\+srv)?:\/\//, "").split("/");
    if (!slashParts[1] || !slashParts[1].trim()) {
      console.warn(
        "Notice: MONGODB_URI does not specify an explicit database name in the path; Mongoose will use the driver default database."
      );
    }
  }

  attachMongoLifecycleListeners(mongoUri);

  if (mongoose.connection.readyState === 1) {
    mongoConnected = true;
    await syncStateFromMongoAtlas();
    return;
  }

  if (isConnectingMongo) return;
  isConnectingMongo = true;
  try {
    console.log("Connecting to MongoDB Atlas in background...");
    const dbName = process.env.MONGODB_DB_NAME?.trim();
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      family: 4,
      maxPoolSize: 10,
      retryWrites: true,
      ...(dbName ? { dbName } : {}),
    });
    mongoConnected = true;
    atlasWhitelistNoticeLogged = false;
    console.log("Successfully connected to MongoDB Atlas.");
    await syncStateFromMongoAtlas();
  } catch (err) {
    applyPublicDnsFallbackIfSrvError(err);
    if (!isProduction && isAtlasWhitelistOrTlsRejection(err)) {
      if (!atlasWhitelistNoticeLogged) {
        atlasWhitelistNoticeLogged = true;
        console.log(
          "Preview mode: MongoDB Atlas rejected this preview IP (not on Atlas IP Access List). Server remains online using local JSON storage (data/db.json)."
        );
      }
      startBackgroundMongoReconnect(mongoUri, 300_000);
    } else {
      console.error("Initial MongoDB Atlas connection failed:", err instanceof Error ? err.message : err);
      console.warn("Server remains online in resilient cache mode while retrying MongoDB Atlas in the background.");
      console.warn("TIP: In your Render Dashboard, go to your Web Service -> Connect -> Outbound tab. Copy Render's regional CIDR IP ranges in MongoDB Atlas -> Network Access.");
      startBackgroundMongoReconnect(mongoUri);
    }
  } finally {
    isConnectingMongo = false;
  }
}

// Graceful shutdown handling for MongoDB
async function gracefulShutdown(signal: string) {
  isShuttingDown = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (flushRetryTimer) {
    clearTimeout(flushRetryTimer);
    flushRetryTimer = null;
  }
  console.log(`Received ${signal}. Closing MongoDB connection gracefully...`);
  try {
    await Promise.race([
      writeQueue,
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
    if (mongoose.connection.readyState === 1) {
      await Promise.race([
        mongoose.connection.close(),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
      console.log("MongoDB connection closed successfully.");
    }
  } catch (err) {
    console.error("Error during MongoDB graceful shutdown:", err);
  }
  process.exit(0);
}

process.once("SIGINT", () => void gracefulShutdown("SIGINT"));
process.once("SIGTERM", () => void gracefulShutdown("SIGTERM"));

function reconcileAndRepairDb(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  const fresh = createFreshDb();
  const parsedSettings =
    Array.isArray(parsed.settings) && parsed.settings.length > 0
      ? parsed.settings
      : fresh.settings;
  const existingSettingKeys = new Set(parsedSettings.map((s) => s.key));
  const mergedSettings = [
    ...parsedSettings,
    ...fresh.settings.filter((s) => !existingSettingKeys.has(s.key)),
  ];

  const rawPortfolio = Array.isArray(parsed.portfolio) ? parsed.portfolio : fresh.portfolio;
  const canonicalDemos = new Map(
    createConceptDemoPortfolioItems().map((d) => [d.demoKey || d.id, d])
  );
  const reconciledPortfolio = rawPortfolio.map((item) => {
    if (!item.demoKey || !item.isConceptDemo) return item;
    const canonical = canonicalDemos.get(item.demoKey);
    if (!canonical) return item;
    const localThumb = typeof item.thumbnailUrl === "string" ? item.thumbnailUrl : "";
    const fixedThumb = !localThumb ? canonical.thumbnailUrl : localThumb;
    const rawShots = Array.isArray(item.screenshots) ? item.screenshots : [];
    const fixedShots: string[] = rawShots
      .map((shot) => (typeof shot === "string" ? shot : ""))
      .filter((s) => Boolean(s));
    return {
      ...item,
      thumbnailUrl: fixedThumb,
      screenshots: fixedShots.length > 0 ? fixedShots : canonical.screenshots,
    };
  });

  // Ensure all 32 concept demos are present without duplication
  const existingDemoKeys = new Set(
    reconciledPortfolio.filter((p) => p.demoKey).map((p) => `${p.demoType}:${p.demoKey}`)
  );
  const defaults = createConceptDemoPortfolioItems();
  for (const demo of defaults) {
    const keySig = `${demo.demoType}:${demo.demoKey}`;
    if (!existingDemoKeys.has(keySig)) {
      reconciledPortfolio.push({ ...demo, sortOrder: reconciledPortfolio.length + 1 });
      existingDemoKeys.add(keySig);
    }
  }

  const parsedPages =
    Array.isArray(parsed.pages) && parsed.pages.length > 0 ? parsed.pages : fresh.pages;
  const existingPageSlugs = new Set(parsedPages.map((p) => p.slug));
  const mergedPages = [
    ...parsedPages,
    ...fresh.pages.filter((p) => !existingPageSlugs.has(p.slug)),
  ];

  const mergedTheme: ThemeConfig =
    parsed.theme && typeof parsed.theme === "object"
      ? { ...fresh.theme, ...parsed.theme }
      : fresh.theme;

  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    passwordResetTokens: Array.isArray(parsed.passwordResetTokens)
      ? parsed.passwordResetTokens
      : [],
    settings: mergedSettings,
    sections: Array.isArray(parsed.sections) && parsed.sections.length > 0 ? parsed.sections : fresh.sections,
    pages: mergedPages,
    theme: mergedTheme,
    mediaAssets: Array.isArray(parsed.mediaAssets) ? parsed.mediaAssets : [],
    cmsRevisions: Array.isArray(parsed.cmsRevisions) ? parsed.cmsRevisions : [],
    cmsRedoStack: Array.isArray(parsed.cmsRedoStack) ? parsed.cmsRedoStack : [],
    cmsDraft: parsed.cmsDraft && typeof parsed.cmsDraft === "object" ? parsed.cmsDraft : null,
    cmsPublishedAt:
      typeof parsed.cmsPublishedAt === "string" && parsed.cmsPublishedAt
        ? parsed.cmsPublishedAt
        : fresh.cmsPublishedAt,
    navigation:
      Array.isArray(parsed.navigation) && parsed.navigation.length > 0
        ? parsed.navigation
        : fresh.navigation,
    footer:
      parsed.footer && typeof parsed.footer === "object"
        ? { ...fresh.footer, ...parsed.footer }
        : fresh.footer,
    offers: Array.isArray(parsed.offers) ? parsed.offers : [],
    coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
    testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : [],
    blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : [],
    services: Array.isArray(parsed.services) ? parsed.services : fresh.services,
    pricingPlans: Array.isArray(parsed.pricingPlans) ? parsed.pricingPlans : fresh.pricingPlans,
    portfolio: reconciledPortfolio,
    enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    chatbotKb: Array.isArray(parsed.chatbotKb) ? parsed.chatbotKb : fresh.chatbotKb,
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    invoiceSeq: typeof parsed.invoiceSeq === "number" ? parsed.invoiceSeq : 1,
  };
}

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  const isProduction = process.env.NODE_ENV === "production" || process.env.RENDER;
  if (mongoConnected) {
    const initial = createFreshDb();
    cachedDb = reconcileAndRepairDb(initial);
    return cachedDb;
  }
  if (isProduction && !mongoConnected) {
    console.warn("Notice: MongoDB Atlas is currently reconnecting. Serving from resilient local/in-memory cache.");
  }
  if (!fs.existsSync(DATA_DIR)) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    } catch {
      // ignore read-only container error
    }
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createFreshDb();
    saveDbLocalOnly(initial);
    cachedDb = initial;
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    cachedDb = reconcileAndRepairDb(parsed);
    return cachedDb;
  } catch {
    const fallback = createFreshDb();
    saveDbLocalOnly(fallback);
    cachedDb = fallback;
    return fallback;
  }
}

function saveDbLocalOnly(db: DatabaseSchema): void {
  let tmpFile = "";
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    if (tmpFile) {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

export function saveDb(db: DatabaseSchema): void {
  cachedDb = db;
  const isProduction = process.env.NODE_ENV === "production" || process.env.RENDER;

  if (isMongoConnected()) {
    enqueueMongoWrite(db);
  } else {
    hasPendingLocalWrites = true;
    if (isProduction) {
      console.warn("MongoDB Atlas is reconnecting; state safely saved to in-memory/local resilient cache.");
    }
  }

  saveDbLocalOnly(db);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex || keyHex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(keyHex)) {
    return false;
  }
  const keyBuf = Buffer.from(keyHex, "hex");
  if (keyBuf.length < 16 || keyBuf.length > 128) return false;
  const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function safeEqualStrings(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  const maxLen = Math.max(aBuf.length, bBuf.length, 1);
  const aPadded = Buffer.alloc(maxLen);
  const bPadded = Buffer.alloc(maxLen);
  aBuf.copy(aPadded);
  bBuf.copy(bPadded);
  return aBuf.length === bBuf.length && crypto.timingSafeEqual(aPadded, bPadded);
}

export const RESET_TOKEN_TTL_MS = 1000 * 60 * 30;

export function generateResetToken(): { rawToken: string; tokenHash: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
  return { rawToken, tokenHash, expiresAt };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

interface SessionRecord {
  userId: string;
  role: UserRole;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const MAX_SESSIONS = 5000;
const sessions = new Map<string, SessionRecord>();

export function createSession(userId: string, role: UserRole): string {
  if (sessions.size >= MAX_SESSIONS) {
    cleanupExpiredSessions();
    if (sessions.size >= MAX_SESSIONS) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey) sessions.delete(oldestKey);
    }
  }
  const token = crypto.randomBytes(32).toString("base64url");
  sessions.set(hashToken(token), {
    userId,
    role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export function resolveSession(token: string): SessionRecord | null {
  if (!token) return null;
  const key = hashToken(token);
  const rec = sessions.get(key);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) {
    sessions.delete(key);
    return null;
  }
  return rec;
}

export function revokeSession(token: string): void {
  if (!token) return;
  sessions.delete(hashToken(token));
}

export function revokeAllUserSessions(userId: string, keepToken?: string): number {
  const keepHash = keepToken ? hashToken(keepToken) : null;
  let removed = 0;
  for (const [key, rec] of sessions.entries()) {
    if (rec.userId === userId && key !== keepHash) {
      sessions.delete(key);
      removed += 1;
    }
  }
  return removed;
}

export function countUserSessions(userId: string): number {
  const now = Date.now();
  let count = 0;
  for (const [key, rec] of sessions.entries()) {
    if (now > rec.expiresAt) {
      sessions.delete(key);
      continue;
    }
    if (rec.userId === userId) count += 1;
  }
  return count;
}

export function cleanupExpiredSessions(): void {
  const now = Date.now();
  for (const [key, rec] of sessions.entries()) {
    if (now > rec.expiresAt) sessions.delete(key);
  }
}

interface LockoutEntry {
  attempts: number[];
  lockedUntil: number;
}

const LOCKOUT_WINDOW_MS = 1000 * 60 * 15;
const LOCKOUT_DURATION_MS = 1000 * 60 * 15;
const LOCKOUT_THRESHOLD = 5;
const MAX_LOCKOUT_ENTRIES = 5000;
const failedLogins = new Map<string, LockoutEntry>();

function lockoutKey(email: string, ip: string): string {
  return `${email.toLowerCase()}|${ip}`;
}

export function getLockoutRemainingMs(email: string, ip: string): number {
  const key = lockoutKey(email, ip);
  const entry = failedLogins.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return entry.lockedUntil - now;
  }
  return 0;
}

export function recordFailedLogin(email: string, ip: string): boolean {
  const key = lockoutKey(email, ip);
  const now = Date.now();
  if (failedLogins.size >= MAX_LOCKOUT_ENTRIES && !failedLogins.has(key)) {
    for (const [k, entry] of failedLogins.entries()) {
      const activeAttempts = entry.attempts.filter((t) => now - t < LOCKOUT_WINDOW_MS);
      if (entry.lockedUntil <= now && activeAttempts.length === 0) {
        failedLogins.delete(k);
      }
    }
    if (failedLogins.size >= MAX_LOCKOUT_ENTRIES) {
      const oldestKey = failedLogins.keys().next().value;
      if (oldestKey) failedLogins.delete(oldestKey);
    }
  }
  const prev = failedLogins.get(key);
  const recentAttempts = (prev?.attempts || []).filter((t) => now - t < LOCKOUT_WINDOW_MS);
  recentAttempts.push(now);
  const shouldLock = recentAttempts.length >= LOCKOUT_THRESHOLD;
  failedLogins.set(key, {
    attempts: shouldLock ? [] : recentAttempts,
    lockedUntil: shouldLock ? now + LOCKOUT_DURATION_MS : 0,
  });
  return shouldLock;
}

export function clearFailedLogins(email: string, ip: string): void {
  failedLogins.delete(lockoutKey(email, ip));
}

const cleanupTimer = setInterval(() => {
  cleanupExpiredSessions();
  const now = Date.now();
  for (const [key, entry] of failedLogins.entries()) {
    const activeAttempts = entry.attempts.filter((t) => now - t < LOCKOUT_WINDOW_MS);
    if (entry.lockedUntil <= now && activeAttempts.length === 0) {
      failedLogins.delete(key);
    }
  }
}, 1000 * 60 * 10);
cleanupTimer.unref();

export function toPublicUser(user: StoredUser): PublicUser {
  const { passwordHash: _ignored, ...pub } = user;
  void _ignored;
  return pub;
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function addAuditLog(
  db: DatabaseSchema,
  actorName: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
): void {
  db.auditLogs.unshift({
    id: makeId("aud"),
    actorName,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 200) {
    db.auditLogs = db.auditLogs.slice(0, 200);
  }
}

export function addNotification(
  db: DatabaseSchema,
  userId: string,
  titleEn: string,
  titleHi: string,
  bodyEn: string,
  bodyHi: string
): void {
  db.notifications.unshift({
    id: makeId("ntf"),
    userId,
    titleEn,
    titleHi,
    bodyEn,
    bodyHi,
    isRead: false,
    readByUserIds: [],
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 250) {
    db.notifications = db.notifications.slice(0, 250);
  }
}

export function isValidLang(value: unknown): value is Language {
  return value === "en" || value === "hi";
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeAssetOrHttpUrl(url: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (/^\/(?:src\/assets\/images|assets\/aistudio|uploads)\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return true;
  }
  return isSafeHttpUrl(trimmed);
}

export function isSafeVideoUrl(url: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (/^\/uploads\/[a-zA-Z0-9._-]+\.(?:mp4|webm|ogg)$/i.test(trimmed)) {
    return true;
  }
  return isSafeHttpUrl(trimmed);
}
