import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import {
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
  type StoredUser,
} from "./server/store.ts";
import { createConceptDemoPortfolioItems } from "./src/demos/demoRegistry.ts";
import { createInitialSettings } from "./server/seedData.ts";
import type {
  EnquiryStatus,
  ProjectStatus,
  MilestoneStatus,
  InvoiceStatus,
  InvoiceRecord,
  PaymentRecord,
  PaymentMethod,
} from "./src/types.ts";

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
const PORT = 3000;

app.disable("x-powered-by");
app.use(express.json({ limit: "10mb" }));

// Minimal security headers suitable for iframe previews (no X-Frame-Options).
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

const PUBLIC_UPLOADS_DIR = path.resolve(process.cwd(), "public/uploads");
const PUBLIC_ASSETS_DIR = path.resolve(process.cwd(), "public/assets");
if (!fs.existsSync(PUBLIC_UPLOADS_DIR)) {
  fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
}
app.use("/uploads", express.static(PUBLIC_UPLOADS_DIR));
app.use("/assets", express.static(PUBLIC_ASSETS_DIR));

// Simple sliding-window rate limiter (in-memory, zero external dependency).
const rateBuckets = new Map<string, number[]>();
function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "local";
    const bucketKey = `${keyPrefix}:${ip}`;
    const now = Date.now();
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
  res.json({
    status: "ok",
    app: "SHAHBAZ TECH LABS",
    database: "connected (local json store)",
    sectionsCount: db.sections.length,
    aiConfigured: Boolean(getGeminiClient()),
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/public/bootstrap", (_req: Request, res: Response) => {
  const db = loadDb();
  const hasAdmin = db.users.some((u) => u.role === "ADMIN");
  res.json({
    settings: db.settings,
    sections: [...db.sections].sort((a, b) => a.sortOrder - b.sortOrder),
    services: [...db.services].filter((s) => s.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    pricingPlans: [...db.pricingPlans]
      .filter((p) => p.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    portfolio: [...db.portfolio]
      .filter((p) => p.isPublished)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    chatbotKb: db.chatbotKb.filter((k) => k.isActive),
    authStatus: {
      hasAdmin,
      envAdminConfigured: Boolean(getEnvAdminPasscode()),
      aiConfigured: Boolean(getGeminiClient()),
    },
  });
});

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
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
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
    user.passwordHash = hashPassword(parsed.data.newPassword);
    user.passwordChangedAt = new Date().toISOString();
    revokeAllUserSessions(user.id);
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
  const payments = db.payments.filter((p) => p.clientId === uid);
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
  const payment = {
    id: makeId("pay"),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clientId: invoice.clientId,
    clientName: invoice.clientName,
    amountInr: parsed.data.amountInr,
    method: parsed.data.method as PaymentMethod,
    referenceUtr: parsed.data.referenceUtr,
    proofNote: parsed.data.proofNote,
    status: "PENDING_VERIFICATION" as const,
    paidAt: new Date().toISOString(),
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
    `UTR ${payment.referenceUtr} for ₹${payment.amountInr}`
  );
  saveDb(db);
  res.status(201).json({ payment });
});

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
    services: [...db.services].sort((a, b) => a.sortOrder - b.sortOrder),
    pricingPlans: [...db.pricingPlans].sort((a, b) => a.sortOrder - b.sortOrder),
    portfolio: [...db.portfolio].sort((a, b) => a.sortOrder - b.sortOrder),
    enquiries: db.enquiries,
    projects: db.projects,
    invoices: db.invoices.map((i) => enrichInvoice(i, db.payments)),
    payments: db.payments,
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

// Admin: Upload Image (Founder photo / profile image / custom thumbnail)
const uploadImageSchema = z.object({
  dataUrl: z.string().min(32).max(8_000_000),
  label: z.string().trim().max(40).optional().default("profile"),
});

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
  (req: AuthedRequest, res: Response) => {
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
        .slice(0, 24) || "profile";
    const filename = `${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;

    if (!fs.existsSync(PUBLIC_UPLOADS_DIR)) {
      fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
    }
    const targetPath = path.resolve(PUBLIC_UPLOADS_DIR, filename);
    if (!targetPath.startsWith(PUBLIC_UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: "Invalid destination filename." });
      return;
    }

    fs.writeFileSync(targetPath, buf);
    const url = `/uploads/${filename}`;
    const db = loadDb();
    addAuditLog(db, req.authUser!.name, "UPLOAD_IMAGE", "MEDIA", filename, `Uploaded ${url}`);
    saveDb(db);

    res.status(201).json({ ok: true, url });
  }
);

// Admin: Update Site Setting
app.put("/api/admin/settings/:key", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    valueEn: z.string().max(2000),
    valueHi: z.string().max(2000),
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

// Admin: Update any of the 29 CMS sections
const cmsSectionUpdateSchema = z.object({
  sortOrder: z.number().int().min(1).max(200).optional(),
  isVisible: z.boolean().optional(),
  titleEn: z.string().max(240),
  titleHi: z.string().max(240),
  subtitleEn: z.string().max(320),
  subtitleHi: z.string().max(320),
  bodyEn: z.string().max(2500),
  bodyHi: z.string().max(2500),
  ctaLabelEn: z.string().max(80),
  ctaLabelHi: z.string().max(80),
});

app.put("/api/admin/sections/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = cmsSectionUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid section content." });
    return;
  }
  const db = loadDb();
  const sec = db.sections.find((s) => s.id === req.params.id);
  if (!sec) {
    res.status(404).json({ error: "Section not found." });
    return;
  }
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
  sec.updatedAt = new Date().toISOString();
  addAuditLog(db, req.authUser!.name, "UPDATE_CMS_SECTION", "CMS_SECTION", sec.id, `Updated section #${sec.sectionNumber}`);
  saveDb(db);
  res.json({ section: sec });
});

// Admin: Services CRUD
const serviceSchema = z.object({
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
  const slug = parsed.data.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (parsed.data.id) {
    const existing = db.services.find((s) => s.id === parsed.data.id);
    if (!existing) {
      res.status(404).json({ error: "Service not found." });
      return;
    }
    Object.assign(existing, parsed.data, { slug });
    addAuditLog(db, req.authUser!.name, "UPDATE_SERVICE", "SERVICE", existing.id, existing.titleEn);
    saveDb(db);
    res.json({ service: existing });
    return;
  }
  const item = {
    ...parsed.data,
    id: makeId("srv"),
    slug: slug || makeId("srv"),
    sortOrder: db.services.length + 1,
  };
  db.services.push(item);
  addAuditLog(db, req.authUser!.name, "CREATE_SERVICE", "SERVICE", item.id, item.titleEn);
  saveDb(db);
  res.status(201).json({ service: item });
});

app.delete("/api/admin/services/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Service not found." });
    return;
  }
  const [removed] = db.services.splice(idx, 1);
  addAuditLog(db, req.authUser!.name, "DELETE_SERVICE", "SERVICE", removed.id, removed.titleEn);
  saveDb(db);
  res.json({ ok: true });
});

// Admin: Pricing Plans CRUD
const pricingSchema = z.object({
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
  if (parsed.data.id) {
    const existing = db.pricingPlans.find((p) => p.id === parsed.data.id);
    if (!existing) {
      res.status(404).json({ error: "Plan not found." });
      return;
    }
    Object.assign(existing, parsed.data);
    addAuditLog(db, req.authUser!.name, "UPDATE_PLAN", "PRICING", existing.id, existing.nameEn);
    saveDb(db);
    res.json({ plan: existing });
    return;
  }
  const plan = {
    ...parsed.data,
    id: makeId("plan"),
    sortOrder: db.pricingPlans.length + 1,
  };
  db.pricingPlans.push(plan);
  addAuditLog(db, req.authUser!.name, "CREATE_PLAN", "PRICING", plan.id, plan.nameEn);
  saveDb(db);
  res.status(201).json({ plan });
});

app.delete("/api/admin/pricing/:id", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.pricingPlans.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Plan not found." });
    return;
  }
  const [removed] = db.pricingPlans.splice(idx, 1);
  addAuditLog(db, req.authUser!.name, "DELETE_PLAN", "PRICING", removed.id, removed.nameEn);
  saveDb(db);
  res.json({ ok: true });
});

// Admin: Portfolio CRUD + Concept Demo Seeder
const portfolioSchema = z.object({
  id: z.string().optional(),
  titleEn: z.string().trim().min(2).max(140),
  titleHi: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(60),
  summaryEn: z.string().trim().min(4).max(600),
  summaryHi: z.string().trim().min(4).max(600),
  techStack: z.array(z.string().trim().min(1)).default([]),
  liveUrl: z.string().trim().max(300).default(""),
  isPlaceholder: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  demoType: z.enum(["WEBSITE", "GAME", "APP", "EXTERNAL"]).optional(),
  demoKey: z.string().trim().max(60).optional(),
  thumbnailUrl: z.string().trim().max(350).optional(),
  screenshots: z.array(z.string().trim().max(350)).max(10).optional(),
  isConceptDemo: z.boolean().optional(),
});

function validatePortfolioUrls(data: z.infer<typeof portfolioSchema>): string | null {
  if (data.liveUrl && !isSafeHttpUrl(data.liveUrl)) {
    return "Live URL must start with http:// or https://.";
  }
  if (data.thumbnailUrl && !isSafeAssetOrHttpUrl(data.thumbnailUrl)) {
    return "Thumbnail URL must be http(s) or a valid local /src/assets/images/ path.";
  }
  if (data.screenshots && data.screenshots.some((u) => u && !isSafeAssetOrHttpUrl(u))) {
    return "All screenshot URLs must be http(s) or valid local /src/assets/images/ paths.";
  }
  return null;
}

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
  const db = loadDb();
  const slug = parsed.data.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (parsed.data.id) {
    const existing = db.portfolio.find((p) => p.id === parsed.data.id);
    if (!existing) {
      res.status(404).json({ error: "Portfolio item not found." });
      return;
    }
    Object.assign(existing, parsed.data, { slug: slug || existing.slug });
    addAuditLog(db, req.authUser!.name, "UPDATE_PORTFOLIO", "PORTFOLIO", existing.id, existing.titleEn);
    saveDb(db);
    res.json({ item: existing });
    return;
  }
  const item = {
    ...parsed.data,
    id: makeId("pf"),
    slug: slug || makeId("pf"),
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
  const slug = parsed.data.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const { id: _ignoredId, ...fields } = parsed.data;
  void _ignoredId;
  Object.assign(existing, fields, { slug: slug || existing.slug });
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
  const payment = {
    id: makeId("pay"),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clientId: invoice.clientId,
    clientName: invoice.clientName,
    amountInr: parsed.data.amountInr,
    method: parsed.data.method as PaymentMethod,
    referenceUtr: parsed.data.referenceUtr,
    proofNote: parsed.data.proofNote,
    status: "PENDING_VERIFICATION" as const,
    paidAt: new Date().toISOString(),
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
    `${invoice.invoiceNumber} ₹${payment.amountInr} (${payment.method}) Ref ${payment.referenceUtr} [PENDING_VERIFICATION]`
  );
  saveDb(db);
  res.status(201).json({ payment, invoice: enrichInvoice(invoice, db.payments) });
});

// Admin: Verify or Reject Manual Payment Proof
app.patch("/api/admin/payments/:id/verify", requireAdmin, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    decision: z.enum(["VERIFIED", "REJECTED"]),
    adminRemarks: z.string().trim().max(400).optional().default(""),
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
  payment.status = parsed.data.decision;
  payment.verifiedByName = req.authUser!.name;
  payment.verifiedAt = new Date().toISOString();
  payment.adminRemarks = parsed.data.adminRemarks;

  const invoice = db.invoices.find((i) => i.id === payment.invoiceId);
  if (invoice) {
    recalcInvoiceStatus(invoice, db.payments);
    invoice.updatedAt = new Date().toISOString();
  }

  addNotification(
    db,
    payment.clientId,
    `Payment ${parsed.data.decision}: ${payment.invoiceNumber}`,
    `भुगतान ${parsed.data.decision === "VERIFIED" ? "सत्यापित" : "अस्वीकृत"}: ${payment.invoiceNumber}`,
    `UTR ${payment.referenceUtr} (₹${payment.amountInr.toLocaleString("en-IN")}) was marked ${parsed.data.decision}.`,
    `UTR ${payment.referenceUtr} (₹${payment.amountInr.toLocaleString("en-IN")}) की स्थिति: ${parsed.data.decision}।`
  );
  addAuditLog(
    db,
    req.authUser!.name,
    `PAYMENT_${parsed.data.decision}`,
    "PAYMENT",
    payment.id,
    `${payment.invoiceNumber} UTR ${payment.referenceUtr} (₹${payment.amountInr})${parsed.data.adminRemarks ? ` — ${parsed.data.adminRemarks}` : ""}`
  );
  saveDb(db);
  res.json({ payment, invoice: invoice ? enrichInvoice(invoice, db.payments) : undefined });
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

// Admin: JSON Backup Export (excludes password hashes!)
app.get("/api/admin/backup", requireAdmin, (req: AuthedRequest, res: Response) => {
  const db = loadDb();
  const sanitized = {
    exportedAt: new Date().toISOString(),
    exportedBy: req.authUser!.name,
    brand: "SHAHBAZ TECH LABS",
    users: db.users.map(toPublicUser),
    settings: db.settings,
    sections: db.sections,
    services: db.services,
    pricingPlans: db.pricingPlans,
    portfolio: db.portfolio,
    enquiries: db.enquiries,
    projects: db.projects,
    invoices: db.invoices,
    payments: db.payments,
    chatbotKb: db.chatbotKb,
    notifications: db.notifications,
    auditLogs: db.auditLogs,
  };
  addAuditLog(db, req.authUser!.name, "EXPORT_BACKUP", "SYSTEM", "backup", "Exported sanitized JSON backup.");
  saveDb(db);
  res.setHeader("Content-Disposition", 'attachment; filename="shahbaz-tech-labs-backup.json"');
  res.json(sanitized);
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
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SHAHBAZ TECH LABS server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
