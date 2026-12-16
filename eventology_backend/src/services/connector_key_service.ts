import crypto from "crypto";
import { db, hasFirestoreCredentials, isEmulatorMode } from "../config/firebase";

export type ConnectorScope = "mcp:read" | "mcp:plan" | "mcp:write";

export interface ConnectorKeyRecord {
  keyId: string;
  userId: string;
  name: string;
  scopes: ConnectorScope[];
  keyPrefix: string;
  keyHash: string;
  status: "active" | "revoked";
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt?: string | null;
}

export type PublicConnectorKey = Omit<ConnectorKeyRecord, "keyHash">;

export interface ConnectorKeyVerifyResult {
  valid: boolean;
  userId?: string;
  keyId?: string;
  scopes?: ConnectorScope[];
  error?: string;
}

const COLLECTION = "connector_keys";
const KEY_PREFIX = "evt_mcp_";
const DEFAULT_SCOPES: ConnectorScope[] = ["mcp:read", "mcp:plan", "mcp:write"];

// In-memory store for offline/test execution when Firestore is unavailable or mocked
const inMemoryKeys = new Map<string, ConnectorKeyRecord>();

function shouldUseFirestore(): boolean {
  if (!hasFirestoreCredentials || !db || typeof db.collection !== "function") {
    return false;
  }
  const isRealFirestore = db.constructor?.name === "Firestore";
  if (process.env.NODE_ENV === "test" && !isEmulatorMode && isRealFirestore) {
    return false;
  }
  return true;
}

function toPublicKey(record: ConnectorKeyRecord): PublicConnectorKey {
  const { keyHash: _omitted, ...publicRecord } = record;
  return publicRecord;
}

export class ConnectorKeyService {
  /**
   * Clears the in-memory store (used by automated test teardown).
   */
  public static resetMemoryStore(): void {
    inMemoryKeys.clear();
  }

  /**
   * Deterministic SHA-256 hash of a raw connector API key.
   */
  public static hashKey(rawKey: string): string {
    return crypto.createHash("sha256").update(rawKey).digest("hex");
  }

  /**
   * Creates a new scoped `evt_mcp_...` API key for an authenticated user.
   * Only the SHA-256 hash is persisted; the raw key is returned once.
   */
  public static async createKey(params: {
    userId: string;
    name?: string;
    scopes?: ConnectorScope[];
    expiresInDays?: number;
  }): Promise<{ rawKey: string; key: PublicConnectorKey }> {
    const userId = (params.userId || "").trim();
    if (!userId) {
      throw new Error("userId is required to create a connector key.");
    }

    const name = (params.name || "AI Connector").trim().slice(0, 80) || "AI Connector";
    const scopes =
      Array.isArray(params.scopes) && params.scopes.length > 0
        ? params.scopes
        : [...DEFAULT_SCOPES];

    const keyId = `ck_${crypto.randomBytes(6).toString("hex")}`;
    const secretPart = crypto.randomBytes(24).toString("base64url");
    const rawKey = `${KEY_PREFIX}${secretPart}`;
    const keyHash = this.hashKey(rawKey);
    const keyPrefix = `${rawKey.slice(0, 14)}...`;

    const now = new Date();
    const expiresAt =
      typeof params.expiresInDays === "number" && params.expiresInDays > 0
        ? new Date(now.getTime() + params.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const record: ConnectorKeyRecord = {
      keyId,
      userId,
      name,
      scopes,
      keyPrefix,
      keyHash,
      status: "active",
      createdAt: now.toISOString(),
      lastUsedAt: null,
      expiresAt,
      revokedAt: null,
    };

    inMemoryKeys.set(keyId, record);

    if (shouldUseFirestore()) {
      try {
        await db.collection(COLLECTION).doc(keyId).set(record);
      } catch {
        // Retain in-memory fallback if Firestore write fails in offline/mock environments
      }
    }

    return {
      rawKey,
      key: toPublicKey(record),
    };
  }

  /**
   * Lists non-secret metadata for all connector keys belonging to a user.
   */
  public static async listKeysForUser(userId: string): Promise<PublicConnectorKey[]> {
    if (!userId) return [];

    if (shouldUseFirestore()) {
      try {
        const snap = await db.collection(COLLECTION).where("userId", "==", userId).get();
        if (!snap.empty) {
          const items: PublicConnectorKey[] = [];
          snap.forEach((doc) => {
            const data = doc.data() as ConnectorKeyRecord;
            if (data && data.keyId) {
              items.push(toPublicKey(data));
            }
          });
          return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        }
      } catch {
        // Fall through to in-memory store
      }
    }

    return Array.from(inMemoryKeys.values())
      .filter((k) => k.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicKey);
  }

  /**
   * Verifies a raw `evt_mcp_...` API key by SHA-256 hash lookup.
   */
  public static async verifyKey(rawKey: string): Promise<ConnectorKeyVerifyResult> {
    const token = (rawKey || "").trim();
    if (!token.startsWith(KEY_PREFIX)) {
      return { valid: false, error: "Invalid connector API key format." };
    }

    const keyHash = this.hashKey(token);
    let record: ConnectorKeyRecord | null = null;

    // Check in-memory store first
    for (const candidate of inMemoryKeys.values()) {
      if (candidate.keyHash === keyHash) {
        record = candidate;
        break;
      }
    }

    // Check Firestore if not found in memory and Firestore is available
    if (!record && shouldUseFirestore()) {
      try {
        const snap = await db
          .collection(COLLECTION)
          .where("keyHash", "==", keyHash)
          .limit(1)
          .get();
        if (!snap.empty) {
          record = snap.docs[0].data() as ConnectorKeyRecord;
          inMemoryKeys.set(record.keyId, record);
        }
      } catch {
        // Ignore Firestore lookup error
      }
    }

    if (!record) {
      return { valid: false, error: "Connector API key not recognized." };
    }

    if (record.status !== "active") {
      return { valid: false, error: "Connector API key has been revoked." };
    }

    if (record.expiresAt && new Date(record.expiresAt).getTime() < Date.now()) {
      return { valid: false, error: "Connector API key has expired." };
    }

    const nowIso = new Date().toISOString();
    record.lastUsedAt = nowIso;
    inMemoryKeys.set(record.keyId, record);

    if (shouldUseFirestore()) {
      try {
        await db.collection(COLLECTION).doc(record.keyId).update({ lastUsedAt: nowIso });
      } catch {
        // Non-fatal metadata update
      }
    }

    return {
      valid: true,
      userId: record.userId,
      keyId: record.keyId,
      scopes: record.scopes,
    };
  }

  /**
   * Revokes an existing connector key owned by the user.
   */
  public static async revokeKey(userId: string, keyId: string): Promise<boolean> {
    if (!userId || !keyId) {
      throw new Error("userId and keyId are required.");
    }

    let record = inMemoryKeys.get(keyId) || null;

    if (!record && shouldUseFirestore()) {
      try {
        const snap = await db.collection(COLLECTION).doc(keyId).get();
        if (snap.exists) {
          record = snap.data() as ConnectorKeyRecord;
        }
      } catch {
        // Ignore
      }
    }

    if (!record) {
      throw new Error("Connector key not found.");
    }

    if (record.userId !== userId) {
      throw new Error("Unauthorized: connector key belongs to another user.");
    }

    const nowIso = new Date().toISOString();
    record.status = "revoked";
    record.revokedAt = nowIso;
    inMemoryKeys.set(keyId, record);

    if (shouldUseFirestore()) {
      try {
        await db.collection(COLLECTION).doc(keyId).update({
          status: "revoked",
          revokedAt: nowIso,
        });
      } catch {
        // Memory store updated
      }
    }

    return true;
  }
}
