import { connectDB } from "@/db/connect";
import { AuditLogModel } from "@/modules/system/schema";

export type AuditAction =
  | "THERAPIST_ASSIGNED"
  | "THERAPIST_REASSIGNED"
  | "THERAPY_MODE_SELECTED"
  | "THERAPY_SLOT_BOOKED"
  | "THERAPY_PAYMENT_COMPLETED"
  | "THERAPY_SESSION_COMPLETED"
  | "CLINICAL_RECORD_ACCESSED"
  | "THERAPIST_CREATED"
  | "THERAPIST_UPDATED"
  | "THERAPIST_DELETED"
  | "REASSIGNMENT_REQUESTED"
  | "SETTING_UPDATED"
  | "BLOG_CREATED"
  | "BLOG_UPDATED"
  | "BLOG_DELETED"
  | "APPOINTMENT_SETTING_UPDATED"
  | "STAFF_CREATED"
  | "STAFF_UPDATED"
  | "STAFF_DELETED";

interface LogAuditOptions {
  userId?: string;
  userName?: string;
  userRole?: string;
  action: AuditAction | string;
  section?: string;
  previousValue?: any;
  updatedValue?: any;
  details?: string | Record<string, any>;
  ipAddress?: string;
}

export async function logAuditEvent({
  userId,
  userName,
  userRole,
  action,
  section,
  previousValue,
  updatedValue,
  details,
  ipAddress,
}: LogAuditOptions) {
  try {
    await connectDB();
    const detailsString = typeof details === "object" ? JSON.stringify(details) : details;
    await AuditLogModel.create({
      userId,
      userName,
      userRole,
      action,
      section,
      previousValue,
      updatedValue,
      details: detailsString,
      ipAddress,
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
