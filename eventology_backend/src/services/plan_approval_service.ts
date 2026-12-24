/**
 * Admin Approval Gate for AI plans and inquiries.
 *
 * Flow: AI plan is generated and reviewed by the customer -> customer submits
 * the plan for approval -> a single admin approval approves both the plan and
 * its matched venue/vendor inquiries -> backend dispatches inquiry records and
 * notifications. No client can write vendor-visible enquiries directly.
 */

import { randomUUID } from "crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebase";
import { eventologyAgentApp } from "../graph";
import { AnalyticsService } from "./analytics_service";

const APPROVALS = "plan_approvals";
const ENQUIRIES = "enquiries";
const NOTIFICATIONS = "notifications";
const AUDIT = "audit_logs";

export type PlanApprovalStatus =
  | "pending_admin_approval"
  | "approved"
  | "rejected";

export interface PlanApprovalCandidate {
  type: "venue" | "vendor";
  entityId: string;
  name: string;
  city?: string;
  serviceId?: string;
  serviceCategory?: string;
  estimatedCost?: number;
}

export interface PlanApprovalRecord {
  approvalId: string;
  customerId: string;
  conversationId: string;
  eventId: string | null;
  status: PlanApprovalStatus;
  planSummary: {
    title: string;
    eventType?: string;
    city?: string;
    dateStr?: string;
    guestCount?: number;
    estimatedCost?: number;
    budgetStr?: string;
    layoutMode?: string;
    venueName?: string;
  };
  candidates: PlanApprovalCandidate[];
  note?: string;
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  decisionReason?: string;
  dispatchedEnquiryIds?: string[];
  createdAt: string;
  updatedAt: string;
}

function asRecord(v: unknown): Record<string, any> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, any>)
    : {};
}

function asPositiveNumber(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function uniqueCandidates(list: PlanApprovalCandidate[]): PlanApprovalCandidate[] {
  const map = new Map<string, PlanApprovalCandidate>();
  for (const item of list) {
    if (!item.entityId) continue;
    const key = `${item.type}:${item.entityId}`;
    if (!map.has(key)) map.set(key, item);
  }
  return Array.from(map.values()).slice(0, 12);
}

function parseRequestedDate(dateStr?: string): Timestamp {
  if (dateStr) {
    const d = new Date(dateStr);
    if (!Number.isNaN(d.getTime())) return Timestamp.fromDate(d);
  }
  const fallback = new Date();
  fallback.setDate(fallback.getDate() + 30);
  return Timestamp.fromDate(fallback);
}

export class PlanApprovalService {
  private static graphConfig(conversationId: string) {
    return { configurable: { thread_id: conversationId } };
  }

  private static requireAdmin(admin: { uid: string; role?: string }) {
    if (admin?.role !== "admin") {
      const err: any = new Error("Admin authorization is required.");
      err.status = 403;
      err.code = "PLAN_APPROVAL_ADMIN_REQUIRED";
      throw err;
    }
  }

  /**
   * Customer submits their generated plan for one admin approval (plan + inquiries).
   * Reads the owner-bound LangGraph state; never trusts candidates from the client.
   */
  static async submitForCustomer(
    userId: string,
    params: { conversationId?: string; eventId?: string; note?: string }
  ): Promise<PlanApprovalRecord> {
    const conversationId = String(params.conversationId || "").trim();
    if (!conversationId) {
      const err: any = new Error("Create or open an AI plan first.");
      err.status = 400;
      err.code = "PLAN_CONVERSATION_REQUIRED";
      throw err;
    }

    let stateValues: any = null;
    try {
      const snapshot = await eventologyAgentApp.getState(
        this.graphConfig(conversationId)
      );
      stateValues = snapshot?.values ?? null;
    } catch {
      stateValues = null;
    }

    if (!stateValues || !stateValues.workflowId) {
      const err: any = new Error(
        "No saved AI plan was found for this conversation. Generate a plan first."
      );
      err.status = 404;
      err.code = "PLAN_NOT_FOUND";
      throw err;
    }
    if (stateValues.userId !== userId) {
      const err: any = new Error("You do not have permission to submit this plan.");
      err.status = 403;
      err.code = "PLAN_FORBIDDEN";
      throw err;
    }
    if (!stateValues.eventPlan || !stateValues.budgetBreakdown) {
      const err: any = new Error(
        "The plan is not ready yet. Wait for the event plan and budget before submitting."
      );
      err.status = 409;
      err.code = "PLAN_NOT_READY";
      throw err;
    }

    return this.submitFromState(userId, stateValues, params);
  }

  /**
   * Builds or reuses a pending admin approval from already-loaded graph state.
   * State must come from the owner-bound workflow, never from client input.
   */
  static async submitFromState(
    userId: string,
    stateValues: any,
    params: { conversationId?: string; eventId?: string; note?: string }
  ): Promise<PlanApprovalRecord> {
    const conversationId = String(
      stateValues?.conversationId || params.conversationId || stateValues?.workflowId || ""
    ).trim();
    if (!conversationId) {
      const err: any = new Error("Create or open an AI plan first.");
      err.status = 400;
      err.code = "PLAN_CONVERSATION_REQUIRED";
      throw err;
    }
    if (!stateValues?.eventPlan || !stateValues?.budgetBreakdown) {
      const err: any = new Error(
        "The plan is not ready yet. Wait for the event plan and budget before submitting."
      );
      err.status = 409;
      err.code = "PLAN_NOT_READY";
      throw err;
    }

    // Reuse an existing pending submission for the same conversation.
    const existing = await db
      .collection(APPROVALS)
      .where("customerId", "==", userId)
      .where("conversationId", "==", conversationId)
      .limit(10)
      .get();
    for (const doc of existing.docs) {
      const data = doc.data() as PlanApprovalRecord;
      if (data.status === "pending_admin_approval") return data;
    }

    const requirements = asRecord(stateValues.eventRequirements);
    const approval = asRecord((stateValues.pendingApprovals ?? [])[0]);
    const budget = asRecord(stateValues.budgetBreakdown);
    const candidates: PlanApprovalCandidate[] = [];

    const venueCandidates = [
      ...(Array.isArray(stateValues.candidateVenues) ? stateValues.candidateVenues : []),
    ];
    const vendorCandidates = [
      ...(Array.isArray(stateValues.candidateVendors) ? stateValues.candidateVendors : []),
    ];
    const recs = Array.isArray(stateValues.recommendations)
      ? stateValues.recommendations
      : [];

    const addVenue = (venueId: unknown, name?: unknown, city?: unknown) => {
      const id = String(venueId || "").trim();
      if (!id) return;
      const found = venueCandidates.find((v: any) => v?.venueId === id);
      candidates.push({
        type: "venue",
        entityId: id,
        name: String(name || found?.name || "Selected venue"),
        city: String(city || found?.city || requirements.city || requirements.location || ""),
      });
    };
    const addVendor = (
      vendorId: unknown,
      name?: unknown,
      category?: unknown,
      serviceId?: unknown
    ) => {
      const id = String(vendorId || "").trim();
      if (!id) return;
      const found = vendorCandidates.find((v: any) => v?.vendorId === id);
      const rec = recs.find(
        (r: any) => r?.type === "vendor" && r?.entityId === id
      );
      candidates.push({
        type: "vendor",
        entityId: id,
        name: String(name || found?.name || "Selected vendor"),
        serviceId: String(serviceId || "").trim() || undefined,
        serviceCategory: String(
          category || found?.serviceCategory || rec?.serviceCategory || ""
        ),
        estimatedCost:
          typeof rec?.estimatedCost === "number" ? rec.estimatedCost : undefined,
      });
    };

    addVenue(
      approval.recommendedVenueId ?? stateValues.selectedVenueId,
      approval.recommendedVenueName
    );
    for (const v of Array.isArray(approval.recommendedVendors)
      ? approval.recommendedVendors
      : []) {
      addVendor(v?.vendorId, v?.name, v?.serviceCategory);
    }
    for (const id of Array.isArray(stateValues.selectedVendorIds)
      ? stateValues.selectedVendorIds
      : []) {
      addVendor(id);
    }
    for (const rec of recs) {
      if (rec?.type === "venue") addVenue(rec.entityId, rec.name);
      if (rec?.type === "vendor") addVendor(rec.entityId, rec.name);
    }

    const finalCandidates = uniqueCandidates(candidates);
    if (finalCandidates.length === 0) {
      const err: any = new Error(
        "No matched venue or vendor is available in this plan yet. Finish planning first."
      );
      err.status = 422;
      err.code = "PLAN_NO_MATCHES";
      throw err;
    }

    const eventPlan = asRecord(stateValues.eventPlan);
    const now = new Date().toISOString();
    const approvalId = db.collection(APPROVALS).doc().id;
    const record: PlanApprovalRecord = {
      approvalId,
      customerId: userId,
      conversationId,
      eventId: String(stateValues.eventId || params.eventId || "").trim() || null,
      status: "pending_admin_approval",
      planSummary: {
        title: String(eventPlan.title || "Event plan").slice(0, 200),
        eventType: String(requirements.eventType || "").slice(0, 80) || undefined,
        city: String(requirements.city || requirements.location || "").slice(0, 120) || undefined,
        dateStr: String(requirements.dateStr || "").slice(0, 40) || undefined,
        guestCount: asPositiveNumber(requirements.guestCount),
        estimatedCost: asPositiveNumber(budget.totalEstimatedCost),
        budgetStr: String(requirements.budgetStr || "").slice(0, 120) || undefined,
        layoutMode: String(eventPlan.layoutMode || "").slice(0, 80) || undefined,
        venueName: approval.recommendedVenueName
          ? String(approval.recommendedVenueName).slice(0, 160)
          : undefined,
      },
      candidates: finalCandidates,
      ...(typeof params.note === "string" && params.note.trim()
        ? { note: params.note.trim().slice(0, 1000) }
        : {}),
      submittedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(APPROVALS).doc(approvalId).set(record);
    try {
      await AnalyticsService.record({
        name: "plan_submitted",
        surface: stateValues.__surface || "backend",
        page: "/ai-chat",
        userId,
        properties: { approvalId, candidateCount: finalCandidates.length },
      });
    } catch {
      // Analytics must never block plan submission.
    }
    return record;
  }

  static async listForCustomer(userId: string): Promise<PlanApprovalRecord[]> {
    const snap = await db
      .collection(APPROVALS)
      .where("customerId", "==", userId)
      .limit(50)
      .get();
    const items: PlanApprovalRecord[] = [];
    snap.forEach((doc: any) => items.push({ ...(doc.data() as PlanApprovalRecord), approvalId: doc.id }));
    return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  static async listForAdmin(
    admin: { uid: string; role?: string },
    status?: string
  ): Promise<PlanApprovalRecord[]> {
    this.requireAdmin(admin);
    const snap = await db.collection(APPROVALS).limit(100).get();
    const items: PlanApprovalRecord[] = [];
    snap.forEach((doc: any) =>
      items.push({ ...(doc.data() as PlanApprovalRecord), approvalId: doc.id })
    );
    const filtered = status
      ? items.filter((i) => i.status === status)
      : items;
    return filtered.sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
  }

  static async reject(
    approvalId: string,
    admin: { uid: string; role?: string },
    reason?: string
  ): Promise<PlanApprovalRecord> {
    this.requireAdmin(admin);
    const ref = db.collection(APPROVALS).doc(approvalId);
    const snap = await ref.get();
    if (!snap.exists) {
      const err: any = new Error("Approval request not found.");
      err.status = 404;
      err.code = "PLAN_APPROVAL_NOT_FOUND";
      throw err;
    }
    const record = snap.data() as PlanApprovalRecord;
    if (record.status === "approved") {
      const err: any = new Error("This plan is already approved.");
      err.status = 409;
      err.code = "PLAN_ALREADY_APPROVED";
      throw err;
    }
    const now = new Date().toISOString();
    const updated = {
      status: "rejected" as const,
      reviewedBy: admin.uid,
      reviewedAt: now,
      decisionReason: (reason || "Plan needs changes before approval.").trim().slice(0, 1000),
      updatedAt: now,
    };
    await ref.update(updated);
    await db.collection(AUDIT).add({
      action: "plan_approval_rejected",
      targetId: approvalId,
      targetType: "plan_approval",
      adminId: admin.uid,
      timestamp: Timestamp.now(),
      details: { reason: updated.decisionReason },
    });
    return { ...record, ...updated };
  }

  /**
   * ONE admin approval: approves the plan and dispatches enquiries to every
   * matched venue/vendor, plus records admin notifications and audit entries.
   */
  static async approveAndDispatch(
    approvalId: string,
    admin: { uid: string; role?: string },
    note?: string
  ): Promise<PlanApprovalRecord> {
    this.requireAdmin(admin);
    const ref = db.collection(APPROVALS).doc(approvalId);
    const snap = await ref.get();
    if (!snap.exists) {
      const err: any = new Error("Approval request not found.");
      err.status = 404;
      err.code = "PLAN_APPROVAL_NOT_FOUND";
      throw err;
    }
    const record = snap.data() as PlanApprovalRecord;
    if (record.status === "approved") return record;
    if (record.status === "rejected") {
      const err: any = new Error("Rejected plan cannot be approved. Ask the customer to resubmit.");
      err.status = 409;
      err.code = "PLAN_APPROVAL_REJECTED";
      throw err;
    }

    const nowIso = new Date().toISOString();
    const nowTs = Timestamp.now();
    const eventId = record.eventId || db.collection("events").doc().id;
    const inquiryMessage = `Eventalogy plan inquiry for "${record.planSummary.title}"${
      record.planSummary.city ? ` in ${record.planSummary.city}` : ""
    }. Please share availability and a detailed quote.`;

    const enquiryIds: string[] = [];
    await db.runTransaction(async (transaction) => {
      // Create/verify event once.
      if (!record.eventId) {
        transaction.set(db.collection("events").doc(eventId), {
          eventId,
          customerId: record.customerId,
          title: record.planSummary.title,
          eventDate: parseRequestedDate(record.planSummary.dateStr),
          guestCount: record.planSummary.guestCount ?? null,
          budget: record.planSummary.estimatedCost ?? null,
          requirements: {
            eventType: record.planSummary.eventType,
            city: record.planSummary.city,
            dateStr: record.planSummary.dateStr,
            approvalId,
          },
          status: "planning",
          paymentStatus: "unpaid",
          conversationId: record.conversationId,
          planApprovalId: approvalId,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      for (const candidate of record.candidates) {
        const enqRef = db.collection(ENQUIRIES).doc();
        const enquiryId = enqRef.id;
        enquiryIds.push(enquiryId);
        const base = {
          enquiryId,
          eventId,
          customerId: record.customerId,
          message: inquiryMessage,
          requestedDate: parseRequestedDate(record.planSummary.dateStr),
          status: "pending",
          adminApproved: true,
          approvedBy: admin.uid,
          approvalRequestId: approvalId,
          planApprovalId: approvalId,
          planTitle: record.planSummary.title,
          createdAt: nowTs,
          updatedAt: nowTs,
        };
        if (candidate.type === "vendor") {
          transaction.set(enqRef, {
            ...base,
            vendorId: candidate.entityId,
            venueId: "",
            serviceId: candidate.serviceId || "",
            requirements: {
              type: "vendor",
              vendorId: candidate.entityId,
              vendorName: candidate.name,
              serviceCategory: candidate.serviceCategory || "",
              source: "admin_approved_plan",
              approvalRequestId: approvalId,
            },
          });
          const notifRef = db.collection(NOTIFICATIONS).doc();
          transaction.set(notifRef, {
            notificationId: notifRef.id,
            userId: candidate.entityId,
            type: "plan_inquiry_approved",
            title: "New approved plan inquiry",
            message: `An admin-approved plan inquiry is ready for you: ${record.planSummary.title}.`,
            isRead: false,
            metadata: {
              enquiryId,
              eventId,
              approvalRequestId: approvalId,
              vendorId: candidate.entityId,
            },
            createdAt: nowTs,
          });
        } else {
          transaction.set(enqRef, {
            ...base,
            vendorId: "",
            venueId: candidate.entityId,
            serviceId: "",
            requirements: {
              type: "venue",
              venueId: candidate.entityId,
              venueName: candidate.name,
              city: candidate.city || record.planSummary.city || "",
              source: "admin_approved_plan",
              approvalRequestId: approvalId,
            },
          });
          const notifRef = db.collection(NOTIFICATIONS).doc();
          transaction.set(notifRef, {
            notificationId: notifRef.id,
            userId: candidate.entityId,
            type: "plan_inquiry_approved",
            title: "New approved venue inquiry",
            message: `An admin-approved venue inquiry is ready for you: ${record.planSummary.title}.`,
            isRead: false,
            metadata: {
              enquiryId,
              eventId,
              approvalRequestId: approvalId,
              venueId: candidate.entityId,
            },
            createdAt: nowTs,
          });
        }
      }

      const adminNotifRef = db.collection(NOTIFICATIONS).doc();
      transaction.set(adminNotifRef, {
        notificationId: adminNotifRef.id,
        userId: "admin",
        type: "plan_approved_dispatched",
        title: "Plan approved & inquiries dispatched",
        message: `Approved "${record.planSummary.title}" and sent ${enquiryIds.length} inquiry record(s).`,
        isRead: false,
        metadata: { approvalRequestId: approvalId, eventId, enquiryIds },
        createdAt: nowTs,
      });

      const auditRef = db.collection(AUDIT).doc();
      transaction.set(auditRef, {
        action: "plan_approval_approved_and_dispatched",
        targetId: approvalId,
        targetType: "plan_approval",
        adminId: admin.uid,
        timestamp: nowTs,
        details: {
          eventId,
          enquiryCount: enquiryIds.length,
          candidates: record.candidates.map((c) => `${c.type}:${c.entityId}`),
        },
      });

      transaction.update(ref, {
        status: "approved",
        eventId,
        reviewedBy: admin.uid,
        reviewedAt: nowIso,
        decisionReason: (note || "Plan and inquiries approved.").trim().slice(0, 1000),
        dispatchedEnquiryIds: enquiryIds,
        updatedAt: nowIso,
      });
    });

    try {
      await AnalyticsService.record({
        name: "plan_approved",
        surface: "backend",
        page: "/admin/plan-approvals",
        userId: admin.uid,
        properties: {
          approvalId,
          candidateCount: record.candidates.length,
        },
      });
      await AnalyticsService.record({
        name: "enquiry_sent",
        surface: "backend",
        page: "/admin/plan-approvals",
        userId: admin.uid,
        properties: { approvalId, count: enquiryIds.length },
      });
    } catch {
      // Analytics must never block approval dispatch.
    }

    return {
      ...record,
      eventId,
      status: "approved",
      reviewedBy: admin.uid,
      reviewedAt: nowIso,
      decisionReason: (note || "Plan and inquiries approved.").trim().slice(0, 1000),
      dispatchedEnquiryIds: enquiryIds,
      updatedAt: nowIso,
    };
  }
}
