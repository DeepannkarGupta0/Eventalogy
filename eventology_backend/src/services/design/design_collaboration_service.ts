/**
 * Read-only plan sharing and review comments for Space Plans.
 *
 * - Only the plan owner (or an admin) can create, list or revoke share links.
 * - Share tokens are high-entropy random values stored as the Firestore doc id.
 * - A share can be view-only or allow comments; comments never edit geometry,
 *   BOM, safety or approval status.
 * - All collections are backend-only (see firestore.rules deny entries).
 */

import crypto from "crypto";
import { db } from "../../config/firebase";
import { DesignInputError, DesignPlan } from "./design_types";
import { DesignService, StoredDesign } from "./design_service";
import { getPlanDetails } from "./design_planning_extras";

const SHARES = "event_design_shares";
const COMMENTS = "event_design_comments";
const DESIGN_COMMENTS_MAX = 500;
const COMMENT_TEXT_MAX = 1000;
const COMMENT_NAME_MAX = 60;

export type DesignSharePermission = "view" | "comment";

export interface DesignShareRecord {
  token: string;
  designId: string;
  ownerId: string;
  permission: DesignSharePermission;
  createdBy: string;
  createdAt: string;
  revokedAt: string | null;
}

export interface DesignCommentRecord {
  commentId: string;
  designId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  viaShare?: boolean;
}

function normalizePermission(raw: unknown): DesignSharePermission {
  const val = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (val === "view" || val === "comment") return val;
  throw new DesignInputError(
    "permission must be 'view' or 'comment'.",
    "DESIGN_SHARE_INVALID",
    400
  );
}

function cleanCommentText(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new DesignInputError(
      "Comment text is required.",
      "DESIGN_COMMENT_INVALID",
      400
    );
  }
  const text = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
  if (text.length < 2) {
    throw new DesignInputError(
      "Comment must be at least 2 characters.",
      "DESIGN_COMMENT_INVALID",
      400
    );
  }
  if (text.length > COMMENT_TEXT_MAX) {
    throw new DesignInputError(
      `Comment must be at most ${COMMENT_TEXT_MAX} characters.`,
      "DESIGN_COMMENT_INVALID",
      400
    );
  }
  return text;
}

function cleanAuthorName(raw: unknown, fallback: string): string {
  const value =
    typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : fallback;
  return value.replace(/[\u0000-\u001F]/g, " ").slice(0, COMMENT_NAME_MAX) || "Reviewer";
}

function publicComment(record: DesignCommentRecord): DesignCommentRecord {
  return {
    commentId: record.commentId,
    designId: record.designId,
    authorId: record.authorId,
    authorName: record.authorName,
    text: record.text,
    createdAt: record.createdAt,
    ...(record.viaShare ? { viaShare: true } : {}),
  };
}

export class DesignCollaborationService {
  private static async requireAccess(
    designId: string,
    user: { uid: string; role?: string }
  ): Promise<StoredDesign> {
    const design = await DesignService.getDesign(designId);
    if (!design) {
      throw new DesignInputError("Design was not found.", "DESIGN_NOT_FOUND", 404);
    }
    if (design.ownerId !== user.uid && user.role !== "admin") {
      throw new DesignInputError(
        "You do not have access to this design.",
        "DESIGN_FORBIDDEN",
        403
      );
    }
    return design;
  }

  static async createShare(
    designId: string,
    user: { uid: string; role?: string },
    rawPermission: unknown
  ): Promise<DesignShareRecord> {
    const design = await this.requireAccess(designId, user);
    const permission = normalizePermission(rawPermission ?? "view");
    const token = crypto.randomBytes(24).toString("hex");
    const createdAt = new Date().toISOString();
    const record: DesignShareRecord = {
      token,
      designId: design.designId,
      ownerId: design.ownerId,
      permission,
      createdBy: user.uid,
      createdAt,
      revokedAt: null,
    };
    await db.collection(SHARES).doc(token).set(record);
    return record;
  }

  static async listShares(
    designId: string,
    user: { uid: string; role?: string }
  ): Promise<DesignShareRecord[]> {
    const design = await this.requireAccess(designId, user);
    const snap = await db.collection(SHARES).where("designId", "==", design.designId).limit(20).get();
    const shares: DesignShareRecord[] = [];
    snap.forEach((doc: any) => {
      const data = doc.data() as DesignShareRecord;
      if (!data.revokedAt) shares.push(data);
    });
    return shares.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  static async revokeShare(
    designId: string,
    token: string,
    user: { uid: string; role?: string }
  ): Promise<{ token: string; revoked: boolean }> {
    const design = await this.requireAccess(designId, user);
    const ref = db.collection(SHARES).doc(token);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new DesignInputError("Share link was not found.", "DESIGN_SHARE_NOT_FOUND", 404);
    }
    const data = snap.data() as DesignShareRecord;
    if (data.designId !== design.designId) {
      throw new DesignInputError("Share link was not found.", "DESIGN_SHARE_NOT_FOUND", 404);
    }
    await ref.update({ revokedAt: new Date().toISOString() });
    return { token, revoked: true };
  }

  private static async resolveShare(token: string): Promise<{
    share: DesignShareRecord;
    design: StoredDesign;
  }> {
    const cleanToken = typeof token === "string" ? token.trim() : "";
    if (!/^[a-f0-9]{32,96}$/i.test(cleanToken)) {
      throw new DesignInputError(
        "Share link is invalid or has expired.",
        "DESIGN_SHARE_NOT_FOUND",
        404
      );
    }
    const snap = await db.collection(SHARES).doc(cleanToken).get();
    if (!snap.exists) {
      throw new DesignInputError(
        "Share link is invalid or has expired.",
        "DESIGN_SHARE_NOT_FOUND",
        404
      );
    }
    const share = snap.data() as DesignShareRecord;
    if (share.revokedAt) {
      throw new DesignInputError(
        "Share link has been revoked.",
        "DESIGN_SHARE_REVOKED",
        404
      );
    }
    const design = await DesignService.getDesign(share.designId);
    if (!design) {
      throw new DesignInputError(
        "Shared plan is no longer available.",
        "DESIGN_NOT_FOUND",
        404
      );
    }
    return { share, design };
  }

  private static async commentsFor(designId: string): Promise<DesignCommentRecord[]> {
    const snap = await db
      .collection(COMMENTS)
      .where("designId", "==", designId)
      .limit(DESIGN_COMMENTS_MAX)
      .get();
    const items: DesignCommentRecord[] = [];
    snap.forEach((doc: any) => {
      const data = doc.data() as DesignCommentRecord;
      items.push(publicComment({ ...data, commentId: doc.id || data.commentId }));
    });
    return items.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }

  static async getSharedPlan(token: string): Promise<{
    permission: DesignSharePermission;
    design: DesignPlan;
    details: ReturnType<typeof getPlanDetails>;
    comments: DesignCommentRecord[];
    sharedAt: string;
  }> {
    const { share, design } = await this.resolveShare(token);
    // Never expose internal ownership identifiers on a public share response.
    const { ownerId: _ownerId, ...publicDesign } = design as any;
    return {
      permission: share.permission,
      design: publicDesign as DesignPlan,
      details: getPlanDetails(design),
      comments: await this.commentsFor(design.designId),
      sharedAt: share.createdAt,
    };
  }

  static async listComments(
    designId: string,
    user: { uid: string; role?: string }
  ): Promise<DesignCommentRecord[]> {
    const design = await this.requireAccess(designId, user);
    return this.commentsFor(design.designId);
  }

  static async addComment(
    designId: string,
    user: { uid: string; role?: string; name?: string; email?: string },
    raw: { text?: unknown; authorName?: unknown }
  ): Promise<DesignCommentRecord> {
    const design = await this.requireAccess(designId, user);
    const fallbackName =
      (typeof user.name === "string" && user.name.trim()) ||
      (typeof user.email === "string" && user.email.split("@")[0]) ||
      (user.role === "admin" ? "Admin reviewer" : "Plan owner");
    const record: DesignCommentRecord = {
      commentId: db.collection(COMMENTS).doc().id,
      designId: design.designId,
      authorId: user.uid,
      authorName: cleanAuthorName(raw.authorName, fallbackName),
      text: cleanCommentText(raw.text),
      createdAt: new Date().toISOString(),
    };
    await db.collection(COMMENTS).doc(record.commentId).set(record);
    return publicComment(record);
  }

  static async addSharedComment(
    token: string,
    raw: { text?: unknown; authorName?: unknown }
  ): Promise<DesignCommentRecord> {
    const { share, design } = await this.resolveShare(token);
    if (share.permission !== "comment") {
      throw new DesignInputError(
        "This share link is view-only and does not accept comments.",
        "DESIGN_SHARE_VIEW_ONLY",
        403
      );
    }
    const authorName = cleanAuthorName(raw.authorName, "Guest reviewer");
    const record: DesignCommentRecord = {
      commentId: db.collection(COMMENTS).doc().id,
      designId: design.designId,
      authorId: `share:${token.slice(0, 8)}`,
      authorName,
      text: cleanCommentText(raw.text),
      createdAt: new Date().toISOString(),
      viaShare: true,
    };
    await db.collection(COMMENTS).doc(record.commentId).set(record);
    return publicComment(record);
  }
}
