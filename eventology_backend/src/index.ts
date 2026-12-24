
process.on("unhandledRejection", (reason: any) => {
  console.warn("[Process] Handled unhandledRejection:", reason?.message || reason);
});
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { agentRouter } from "./api/agent_routes";
import adminRoutes from "./api/admin_routes";
import whatsappRoutes from "./api/whatsapp_routes";
import authRoutes from "./api/auth_routes";
import { paymentRoutes } from "./api/payment_routes";
import { settlementRoutes } from "./api/settlement_routes";
import { quotationRoutes } from "./api/quotation_routes";
import { fulfillmentRoutes } from "./api/fulfillment_routes";
import { cancellationRoutes } from "./api/cancellation_routes";
import { availabilityRoutes } from "./api/availability_routes";
import { omnichannelRouter } from "./api/omnichannel_routes";
import { artifactRouter } from "./api/artifact_routes";
import { vendorRfqRouter } from "./api/vendor_rfq_routes";
import { liveOperationsRouter } from "./api/live_operations_routes";
import { trainingRouter } from "./api/training_routes";
import { instagramRouter } from "./api/instagram_routes";
import { adminEquipmentRouter } from "./api/equipment_routes";
import { designRouter } from "./api/design_routes";
import { publicRouter } from "./api/public_routes";
import { planApprovalRouter } from "./api/plan_approval_routes";
import { shortlistRouter } from "./api/shortlist_routes";
import { analyticsRouter } from "./api/analytics_routes";
import { auditRouter } from "./api/audit_routes";
import { mcpRouter, mcpWellKnownRouter, connectorKeysRouter } from "./api/mcp_routes";
import { createRateLimiter } from "./middleware/rateLimit";
import { isMasterSeedAllowed } from "./config/seed_guard";
import { observabilityMiddleware } from "./services/observability_service";
import { observabilityRouter } from "./api/observability_routes";
import { AgentJobService } from "./services/agent_job_service";
import { notificationsRouter } from "./api/notifications_routes";

dotenv.config();

const app = express();

// Disable Express fingerprinting
app.disable("x-powered-by");

// Enterprise Security Headers Middleware (OWASP recommended)
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }
  next();
});

// Hardened CORS policy: Whitelist allowed origins in production
const firstPartyOrigins = [
  "https://eventalogy.com",
  "https://www.eventalogy.com",
  "https://app.eventalogy.com",
  "https://eventalogy.io",
  "https://app.eventalogy.io",
  "https://eventalogy.in",
  "https://eventology.in",
  "https://app.eventology.in",
  "https://www.eventology.in",
  "https://eventology-website.vercel.app",
  "https://eventologyweb.vercel.app",
  "https://eventology-web.vercel.app",
];
const configuredOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean)
  : [];
const allowedOrigins =
  process.env.NODE_ENV === "production"
    ? Array.from(new Set([...configuredOrigins, ...firstPartyOrigins]))
    : configuredOrigins.length > 0
    ? Array.from(new Set([...configuredOrigins, ...firstPartyOrigins]))
    : ["*"];

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not permitted by Eventalogy CORS security policy`));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

// Production Request Logging
if (process.env.NODE_ENV !== "production") {
  app.use((req, res, next) => {
    console.log(`[INCOMING] ${req.method} ${req.url}`);
    next();
  });
}

// Automatically parse JSON and URL-encoded bodies with bounded payload limits (DoS protection)
app.use(
  express.json({
    limit: "10mb",
    verify: (req, res, buf) => {
      (req as any).rawBody = buf.toString();
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(observabilityMiddleware);

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: "Too many authentication attempts. Please try again in 15 minutes.",
});
const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 300,
});

app.use("/api/metrics", observabilityRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/", apiLimiter);
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/agent", agentRouter);
app.use("/api/admin/equipment", adminEquipmentRouter);
app.use("/api/admin", adminRoutes);
app.use("/api/design", designRouter);
app.use("/api/whatsapp", whatsappRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/settlements", settlementRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/fulfillment", fulfillmentRoutes);
app.use("/api/cancellations", cancellationRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/omnichannel", omnichannelRouter);
app.use("/api/artifacts", artifactRouter);
app.use("/api/rfq", vendorRfqRouter);
app.use("/api/operations", liveOperationsRouter);
app.use("/api/training", trainingRouter);
app.use("/api/instagram", instagramRouter);
app.use("/api/public", publicRouter);
app.use("/api/plan-approvals", planApprovalRouter);
app.use("/api/shortlist", shortlistRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/audit", auditRouter);
app.use("/api/connectors", connectorKeysRouter);
app.use("/mcp", mcpRouter);
app.use("/.well-known", mcpWellKnownRouter);

import { db } from './config/firebase';
import { Timestamp } from 'firebase-admin/firestore';

app.get('/api/seed', async (req, res) => {
  // Master data seeding is destructive and must never be reachable on deployed
  // production/staging instances. Only explicit local development or tests.
  if (!isMasterSeedAllowed(process.env.NODE_ENV)) {
    return res.status(403).json({
      error: "Master data seeding is only allowed in local development or test environments.",
      code: "SEED_DISABLED",
    });
  }
  try {
    const locations = [
      { locationId: 'loc_raipur', city: 'Raipur', state: 'Chhattisgarh', country: 'India', active: true, createdAt: Timestamp.now(), timezone: 'Asia/Kolkata' },
      { locationId: 'loc_mumbai', city: 'Mumbai', state: 'Maharashtra', country: 'India', active: true, createdAt: Timestamp.now(), timezone: 'Asia/Kolkata' },
    ];
    for (const loc of locations) await db.collection('locations').doc(loc.locationId).set(loc);

    const venueTypes = [
      { venueTypeId: 'vt_banquet', name: 'Banquet Hall', description: 'Indoor luxury hall', active: true, createdAt: Timestamp.now() },
      { venueTypeId: 'vt_resort', name: 'Luxury Resort', description: 'Outdoor and indoor resort', active: true, createdAt: Timestamp.now() },
    ];
    for (const vt of venueTypes) await db.collection('venueTypes').doc(vt.venueTypeId).set(vt);

    const eventTypes = [
      { eventTypeId: 'et_birthday', name: 'Birthday Party', description: 'A fun celebration', active: true, createdAt: Timestamp.now() },
      { eventTypeId: 'et_wedding', name: 'Wedding', description: 'A grand marriage ceremony', active: true, createdAt: Timestamp.now() },
    ];
    for (const et of eventTypes) await db.collection('eventTypes').doc(et.eventTypeId).set(et);

    const categories = [
      { categoryId: 'cat_catering', name: 'Elite Catering', description: 'Premium food services', active: true, icon: 'restaurant', createdAt: Timestamp.now() },
      { categoryId: 'cat_photography', name: 'Photography', description: 'Capturing memories', active: true, icon: 'camera_alt', createdAt: Timestamp.now() },
    ];
    for (const cat of categories) await db.collection('categories').doc(cat.categoryId).set(cat);

    const venues = [
      {
        venueId: 'v_mayfair_raipur',
        name: 'Mayfair Lake Resort',
        description: 'A 5-star luxury lake resort perfect for grand weddings and premium birthday parties.',
        venueTypeId: 'vt_resort',
        locationId: 'loc_raipur',
        capacity: 1000,
        priceFrom: 100000,
        priceTo: 500000,
        amenities: ['Pool', 'Valet', 'Lake View', 'Catering'],
        images: ['https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=800&q=80'],
        contactName: 'Resort Manager',
        contactPhone: '+91 9876543210',
        status: 'active',
        verified: true,
        createdAt: Timestamp.now()
      },
      {
        venueId: 'v_courtyard_raipur',
        name: 'Courtyard by Marriott',
        description: 'Elegant indoor banquet hall for sophisticated events.',
        venueTypeId: 'vt_banquet',
        locationId: 'loc_raipur',
        capacity: 500,
        priceFrom: 50000,
        priceTo: 200000,
        amenities: ['AC', 'Wifi', 'In-house Bar'],
        images: ['https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80'],
        contactName: 'Banquet Manager',
        contactPhone: '+91 9876543211',
        status: 'active',
        verified: true,
        createdAt: Timestamp.now()
      }
    ];
    for (const ven of venues) await db.collection('venues').doc(ven.venueId).set(ven);

    const vendors = [
      {
        vendorId: 'vend_spices_raipur',
        userId: 'admin_user', // mock
        name: 'Royal Spices Catering',
        businessName: 'Royal Spices',
        description: 'Finest multi-cuisine buffet catering in Raipur.',
        categoryIds: ['cat_catering'],
        locationId: 'loc_raipur',
        images: ['https://images.unsplash.com/photo-1555244162-803834f70033?w=800&q=80'],
        contactEmail: 'catering@royalspices.com',
        contactPhone: '+91 9876543212',
        status: 'active',
        verified: true,
        createdAt: Timestamp.now()
      },
      {
        vendorId: 'vend_lens_raipur',
        userId: 'admin_user', // mock
        name: 'Lenscraft Photography',
        businessName: 'Lenscraft',
        description: 'Cinematic event coverage and drone photography.',
        categoryIds: ['cat_photography'],
        locationId: 'loc_raipur',
        images: ['https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&q=80'],
        contactEmail: 'hello@lenscraft.com',
        contactPhone: '+91 9876543213',
        status: 'active',
        verified: true,
        createdAt: Timestamp.now()
      }
    ];
    for (const vendor of vendors) await db.collection('vendors').doc(vendor.vendorId).set(vendor);

    res.status(200).json({ success: true, message: 'All Master Data Seeded Successfully!' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Basic health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "eventology-agent-runtime",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

const PORT = parseInt(process.env.PORT as string) || 3000;

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Eventalogy LangGraph Agent Runtime running on port ${PORT}`);
});
AgentJobService.startWorker(5000);
server.setTimeout(600000); // 10 minute timeout
