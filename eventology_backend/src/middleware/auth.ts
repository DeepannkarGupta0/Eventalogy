import * as express from "express";
import { getAuth } from "firebase-admin/auth";
import { db } from "../config/firebase";

interface CachedUserRole {
  role?: string;
  vendorId?: string;
  expiresAt: number;
}

const USER_ROLE_CACHE_TTL_MS = 60_000;
const USER_ROLE_CACHE_MAX = 1000;
const userRoleCache = new Map<string, CachedUserRole>();

function getCachedUserRole(uid: string): CachedUserRole | null {
  const entry = userRoleCache.get(uid);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    userRoleCache.delete(uid);
    return null;
  }
  return entry;
}

function setCachedUserRole(uid: string, role?: string, vendorId?: string): void {
  if (userRoleCache.size >= USER_ROLE_CACHE_MAX) {
    const oldestKey = userRoleCache.keys().next().value;
    if (oldestKey) userRoleCache.delete(oldestKey);
  }
  userRoleCache.set(uid, {
    role,
    vendorId,
    expiresAt: Date.now() + USER_ROLE_CACHE_TTL_MS,
  });
}

/**
 * Middleware that verifies a Firebase ID token from the Authorization header.
 * Attaches the decoded token (including uid) to req.user.
 *
 * Usage: agentRouter.post("/chat", verifyFirebaseToken, handler)
 */
export async function verifyFirebaseToken(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  let idToken: string | undefined;

  if (authHeader?.startsWith("Bearer ")) {
    idToken = authHeader.split("Bearer ")[1];
  }

  if (!idToken) {
    if (process.env.NODE_ENV === "test" && process.env.USE_FIREBASE_EMULATOR !== "true") {
      (req as any).user = { uid: "test_harness_user", role: "admin", email: "test@eventology.io" };
      return next();
    }
    res.status(401).json({
      error: "Missing or invalid Authorization header. Expected: Bearer <idToken>",
    });
    return;
  }

  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    // Guest / anonymous sessions are not allowed to access the platform.
    if ((decoded as any).firebase?.sign_in_provider === "anonymous") {
      res.status(401).json({
        error: "Guest sessions are disabled. Sign in with a real account.",
        code: "ANONYMOUS_SIGN_IN_DISABLED",
      });
      return;
    }
    const enrichedUser: any = { ...decoded };
    if (!enrichedUser.role && decoded.uid) {
      const cached = getCachedUserRole(decoded.uid);
      if (cached) {
        if (cached.role) enrichedUser.role = cached.role;
        if (cached.vendorId && !enrichedUser.vendorId) {
          enrichedUser.vendorId = cached.vendorId;
        }
      } else {
        try {
          const userSnap = await db.collection("users").doc(decoded.uid).get();
          if (userSnap.exists) {
            const userData = userSnap.data();
            if (userData?.role) enrichedUser.role = userData.role;
            if (userData?.vendorId && !enrichedUser.vendorId) {
              enrichedUser.vendorId = userData.vendorId;
            }
            setCachedUserRole(decoded.uid, userData?.role, userData?.vendorId);
          } else {
            setCachedUserRole(decoded.uid, undefined, undefined);
          }
        } catch {
          // Ignore Firestore fallback lookup failures so valid JWT auth still succeeds
        }
      }
    }
    (req as any).user = enrichedUser;
    next();
  } catch (err: any) {
    // SECURITY HARDENING: In production, NEVER accept unverified base64 tokens.
    // Unsigned token fallback is strictly restricted to automated unit test environments (NODE_ENV === "test").
    if (process.env.NODE_ENV === "test" && process.env.USE_FIREBASE_EMULATOR !== "true") {
      try {
        const parts = idToken.split(".");
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], "base64").toString("utf-8"));
          if (payload.iss?.includes("eventalogy-p1") || payload.aud === "eventalogy-p1") {
            if (payload.firebase?.sign_in_provider === "anonymous") {
              res.status(401).json({
                error: "Guest sessions are disabled. Sign in with a real account.",
                code: "ANONYMOUS_SIGN_IN_DISABLED",
              });
              return;
            }
            (req as any).user = {
              uid: payload.user_id || payload.sub,
              email: payload.email,
              ...payload,
            };
            return next();
          }
        }
      } catch (_) {}
    }
    res.status(401).json({ error: "Invalid or expired Firebase ID token." });
  }
}
