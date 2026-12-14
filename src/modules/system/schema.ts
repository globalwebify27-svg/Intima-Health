import mongoose, { Schema } from "mongoose";

// --- AUDIT LOG ---
export interface IAuditLog {
  userId?: string;
  userName?: string;
  userRole?: string;
  action: string; // e.g. "SETTING_UPDATED", "BLOG_UPDATED"
  section?: string; // e.g. "Website Settings", "Blog", "Appointment Settings"
  previousValue?: any;
  updatedValue?: any;
  details?: string;
  ipAddress?: string;
  createdAt?: Date;
}

const AuditLogSchema = new Schema<IAuditLog>({
  userId: { type: String, index: true },
  userName: { type: String },
  userRole: { type: String, index: true },
  action: { type: String, required: true, index: true },
  section: { type: String, index: true },
  previousValue: { type: Schema.Types.Mixed },
  updatedValue: { type: Schema.Types.Mixed },
  details: { type: String },
  ipAddress: { type: String },
}, {
  timestamps: { createdAt: true, updatedAt: false },
});

// Protect audit records against unauthorized editing or deletion
const blockAuditMutation = function () {
  throw new Error("Audit logs are immutable and cannot be modified or deleted.");
};
AuditLogSchema.pre("updateOne", blockAuditMutation);
AuditLogSchema.pre("updateMany", blockAuditMutation);
AuditLogSchema.pre("findOneAndUpdate", blockAuditMutation);
AuditLogSchema.pre("deleteOne", blockAuditMutation);
AuditLogSchema.pre("deleteMany", blockAuditMutation);
AuditLogSchema.pre("findOneAndDelete", blockAuditMutation);

// --- NOTIFICATION ---
export interface INotification {
  recipientId: string;
  recipientType: "PATIENT" | "DOCTOR" | "ADMIN" | "THERAPIST";
  channel: "Email" | "SMS" | "WhatsApp" | "Push";
  title: string;
  message: string;
  status: "Sent" | "Failed" | "Pending";
  read?: boolean;
  metadata?: any;
  createdAt?: Date;
}

const NotificationSchema = new Schema<INotification>({
  recipientId: { type: String, required: true, index: true },
  recipientType: { type: String, enum: ["PATIENT", "DOCTOR", "ADMIN", "THERAPIST"], required: true },
  channel: { type: String, enum: ["Email", "SMS", "WhatsApp", "Push"], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ["Sent", "Failed", "Pending"], default: "Pending" },
  read: { type: Boolean, default: false, index: true },
  metadata: { type: Schema.Types.Mixed },
}, {
  timestamps: { createdAt: true, updatedAt: true },
});

// --- SETTINGS ---
export interface ISetting {
  key: string; // e.g. "clinic_name"
  value: string;
  category: string; // e.g. "general", "billing"
}

const SettingSchema = new Schema<ISetting>({
  key: { type: String, required: true, unique: true, index: true },
  value: { type: String, required: true },
  category: { type: String, required: true, default: "general" },
});

// --- FEATURE FLAGS ---
export interface IFeatureFlag {
  name: string; // e.g. "video_consultations_enabled"
  isEnabled: boolean;
  description?: string;
}

const FeatureFlagSchema = new Schema<IFeatureFlag>({
  name: { type: String, required: true, unique: true, index: true },
  isEnabled: { type: Boolean, required: true, default: false },
  description: { type: String },
});

export const AuditLogModel = mongoose.models.AuditLog || mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model<INotification>("Notification", NotificationSchema);
export const SettingModel = mongoose.models.Setting || mongoose.model<ISetting>("Setting", SettingSchema);
export const FeatureFlagModel = mongoose.models.FeatureFlag || mongoose.model<IFeatureFlag>("FeatureFlag", FeatureFlagSchema);
