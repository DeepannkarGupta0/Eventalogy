import * as fs from "fs";
import * as path from "path";
import { createHash } from "crypto";
import { getStorage } from "firebase-admin/storage";
import { getApps } from "firebase-admin/app";
import { isEmulatorMode, hasFirestoreCredentials } from "../../config/firebase";

export interface ArtifactUploadResult {
  artifactId: string;
  workflowId: string;
  storagePath: string;
  downloadUrl: string;
  byteSize: number;
  sha256Hash: string;
  isCloudStorage: boolean;
  mimeType: string;
  fileName: string;
  uploadedAt: string;
}

export interface StoredArtifactBuffer {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  sha256Hash: string;
}

export class ArtifactStorageService {
  private static readonly memoryCache = new Map<string, StoredArtifactBuffer>();
  private static readonly localStorageDir = path.join(__dirname, "../../../storage/artifacts");

  private static readonly EXT_TO_MIME: Record<string, string> = {
    ".pdf": "application/pdf",
    ".dxf": "application/dxf",
    ".drawio": "application/xml",
    ".xml": "application/xml",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".md": "text/markdown",
    ".csv": "text/csv",
    ".txt": "text/plain",
  };

  private static readonly MIME_TO_EXT: Record<string, string> = {
    "application/pdf": ".pdf",
    "application/dxf": ".dxf",
    "image/vnd.dxf": ".dxf",
    "application/x-dxf": ".dxf",
    "application/vnd.jgraph.mxfile": ".drawio",
    "application/xml": ".xml",
    "text/xml": ".xml",
    "application/json": ".json",
    "image/png": ".png",
    "image/svg+xml": ".svg",
    "text/markdown": ".md",
    "text/csv": ".csv",
    "text/plain": ".txt",
  };

  private static readonly SUPPORTED_EXTENSIONS = Object.keys(ArtifactStorageService.EXT_TO_MIME);

  private static resolveFileFormat(
    artifactId: string,
    fileName?: string,
    mimeType?: string
  ): { ext: string; mimeType: string; fileName: string; diskFileName: string } {
    const normalizedMime = mimeType ? mimeType.split(";")[0].trim().toLowerCase() : "";
    const fileExt = fileName ? path.extname(fileName.trim()).toLowerCase() : "";
    const idExt = path.extname(artifactId).toLowerCase();

    let ext = ".pdf";
    if (fileExt && this.EXT_TO_MIME[fileExt]) {
      ext = fileExt;
    } else if (idExt && this.EXT_TO_MIME[idExt]) {
      ext = idExt;
    } else if (normalizedMime && this.MIME_TO_EXT[normalizedMime]) {
      ext = this.MIME_TO_EXT[normalizedMime];
    }

    const resolvedMime = normalizedMime || this.EXT_TO_MIME[ext] || "application/octet-stream";
    const diskFileName = artifactId.toLowerCase().endsWith(ext) ? artifactId : `${artifactId}${ext}`;
    const safeFileName = fileName ? path.basename(fileName.trim()) : diskFileName;

    return {
      ext,
      mimeType: resolvedMime,
      fileName: safeFileName || diskFileName,
      diskFileName,
    };
  }

  /**
   * Initializes local storage directory for offline development and test caching.
   */
  private static ensureLocalStorageDir(): void {
    if (!fs.existsSync(this.localStorageDir)) {
      fs.mkdirSync(this.localStorageDir, { recursive: true });
    }
  }

  /**
   * Validates and sanitizes artifact IDs to strictly block path traversal attacks (CWE-22).
   */
  public static sanitizeArtifactId(artifactId: string): string {
    if (!artifactId || typeof artifactId !== "string") {
      throw new Error("Invalid artifactId: must be a non-empty string.");
    }
    const raw = artifactId.trim();
    if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
      throw new Error("Security Error: Invalid artifact ID. Path traversal sequences rejected.");
    }
    const sanitized = raw.replace(/[^a-zA-Z0-9_\-\.]/g, "");
    if (!sanitized || sanitized !== raw) {
      throw new Error("Security Error: Invalid artifact ID. Invalid characters rejected.");
    }
    return sanitized;
  }

  /**
   * Uploads and persists an artifact file (.pdf, .dxf, .drawio, .xml, .json, .png, .svg, etc.)
   * to Firebase Cloud Storage with local fallback.
   * Generates a secure signed download URL or authenticated local download route.
   */
  public static async uploadArtifact(params: {
    artifactId: string;
    workflowId: string;
    buffer: Buffer;
    fileName?: string;
    mimeType?: string;
  }): Promise<ArtifactUploadResult> {
    const cleanArtifactId = this.sanitizeArtifactId(params.artifactId);
    const { workflowId, buffer } = params;
    const artifactId = cleanArtifactId;
    const { ext, mimeType, fileName, diskFileName } = this.resolveFileFormat(
      artifactId,
      params.fileName,
      params.mimeType
    );
    const byteSize = buffer.length;
    const sha256Hash = createHash("sha256").update(buffer).digest("hex");
    const uploadedAt = new Date().toISOString();

    // Cache in memory for instant high-speed retrieval
    this.memoryCache.set(artifactId, {
      buffer,
      mimeType,
      fileName,
      sha256Hash,
    });

    // Always persist to local storage directory as dual-layer backup
    this.ensureLocalStorageDir();
    const resolvedStorageDir = path.resolve(this.localStorageDir);
    const localFilePath = path.resolve(resolvedStorageDir, diskFileName);
    if (!localFilePath.startsWith(resolvedStorageDir + path.sep)) {
      throw new Error("Security Error: Target path escapes local storage boundary.");
    }

    // Remove any stale files for the same artifactId stored under a different extension
    for (const candidateExt of this.SUPPORTED_EXTENSIONS) {
      if (candidateExt !== ext) {
        const stalePath = path.resolve(resolvedStorageDir, `${artifactId}${candidateExt}`);
        if (stalePath.startsWith(resolvedStorageDir + path.sep) && fs.existsSync(stalePath)) {
          try {
            fs.unlinkSync(stalePath);
          } catch {
            // Ignore cleanup failure
          }
        }
      }
    }

    fs.writeFileSync(localFilePath, buffer);

    const safeWorkflowId = workflowId.replace(/[^a-zA-Z0-9_\-\.]/g, "_");
    const cloudStoragePath = `artifacts/${safeWorkflowId}/${diskFileName}`;
    let downloadUrl = `/api/artifacts/download/${artifactId}`;
    let isCloudStorage = false;

    // Attempt Firebase Cloud Storage upload if initialized and credentials exist
    if (getApps().length > 0 && hasFirestoreCredentials && !isEmulatorMode) {
      try {
        const bucketName = process.env.FIREBASE_STORAGE_BUCKET || `${process.env.FIREBASE_PROJECT_ID || "eventalogy-p1"}.appspot.com`;
        const bucket = getStorage().bucket(bucketName);
        const file = bucket.file(cloudStoragePath);

        await file.save(buffer, {
          contentType: mimeType,
          metadata: {
            artifactId,
            workflowId,
            fileName,
            sha256Hash,
            uploadedAt,
          },
        });

        // Generate signed URL valid for 24 hours
        const [signedUrl] = await file.getSignedUrl({
          action: "read",
          expires: Date.now() + 24 * 60 * 60 * 1000,
        });

        downloadUrl = signedUrl;
        isCloudStorage = true;
      } catch (cloudErr) {
        // Fall back gracefully to local serving route
        console.warn(`[ArtifactStorageService] Cloud Storage upload bypassed; using local storage: ${(cloudErr as Error).message}`);
        downloadUrl = `/api/artifacts/download/${artifactId}`;
        isCloudStorage = false;
      }
    }

    return {
      artifactId,
      workflowId,
      storagePath: isCloudStorage ? cloudStoragePath : localFilePath,
      downloadUrl,
      byteSize,
      sha256Hash,
      isCloudStorage,
      mimeType,
      fileName,
      uploadedAt,
    };
  }

  /**
   * Retrieves an artifact binary buffer for client streaming or test assertions.
   */
  public static async getArtifactBuffer(artifactId: string): Promise<StoredArtifactBuffer | null> {
    const cleanId = this.sanitizeArtifactId(artifactId);

    // 1. Check in-memory cache
    if (this.memoryCache.has(cleanId)) {
      return this.memoryCache.get(cleanId)!;
    }

    // 2. Check local disk across supported artifact extensions
    const resolvedStorageDir = path.resolve(this.localStorageDir);
    const idExt = path.extname(cleanId).toLowerCase();
    const candidateFiles: Array<{ fileName: string; ext: string }> = [];

    if (idExt && this.EXT_TO_MIME[idExt]) {
      candidateFiles.push({ fileName: cleanId, ext: idExt });
    }
    for (const ext of this.SUPPORTED_EXTENSIONS) {
      const candidateName = cleanId.toLowerCase().endsWith(ext) ? cleanId : `${cleanId}${ext}`;
      if (!candidateFiles.some((c) => c.fileName === candidateName)) {
        candidateFiles.push({ fileName: candidateName, ext });
      }
    }

    for (const candidate of candidateFiles) {
      const localFilePath = path.resolve(resolvedStorageDir, candidate.fileName);
      if (!localFilePath.startsWith(resolvedStorageDir + path.sep)) {
        throw new Error("Security Error: Target path escapes local storage boundary.");
      }
      if (fs.existsSync(localFilePath)) {
        const buffer = fs.readFileSync(localFilePath);
        const sha256Hash = createHash("sha256").update(buffer).digest("hex");
        const mimeType = this.EXT_TO_MIME[candidate.ext] || "application/octet-stream";
        const record: StoredArtifactBuffer = {
          buffer,
          mimeType,
          fileName: candidate.fileName,
          sha256Hash,
        };
        this.memoryCache.set(cleanId, record);
        return record;
      }
    }

    return null;
  }

  /**
   * Clears memory cache (useful for test isolation).
   */
  public static clearCache(): void {
    this.memoryCache.clear();
  }
}
