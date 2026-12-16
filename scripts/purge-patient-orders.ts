import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

async function purgePatientAndOrderData() {
  const isConfirmed = process.argv.includes("--confirm");

  const { connectDB } = await import("../src/db/connect");
  const { PatientModel } = await import("../src/modules/patients/schema");
  const { UserModel } = await import("../src/modules/auth/schema");
  const { OtpModel } = await import("../src/modules/auth/otp");
  const { OrderModel, PaymentModel, TherapySessionModel } = await import("../src/modules/pharmacy/schema");
  const { AppointmentModel } = await import("../src/modules/appointments/schema");
  const { ConsultationModel } = await import("../src/modules/consultations/schema");
  const { MedicalRecordModel, PrescriptionModel, ReportModel } = await import("../src/modules/records/schema");
  const { NotificationModel } = await import("../src/modules/system/schema");
  const { ScheduledNotificationModel } = await import("../src/modules/notifications/schema");
  const { ContactSubmissionModel } = await import("../src/modules/contact/schema");

  await connectDB();

  const targets: Array<{ label: string; count: () => Promise<number>; purge: () => Promise<number> }> = [
    {
      label: "Patients",
      count: () => PatientModel.collection.countDocuments({}),
      purge: async () => (await PatientModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Patient User Accounts (role=PATIENT)",
      count: () => UserModel.collection.countDocuments({ role: "PATIENT" }),
      purge: async () => (await UserModel.collection.deleteMany({ role: "PATIENT" })).deletedCount,
    },
    {
      label: "OTP Records",
      count: () => OtpModel.collection.countDocuments({}),
      purge: async () => (await OtpModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Orders",
      count: () => OrderModel.collection.countDocuments({}),
      purge: async () => (await OrderModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Payments",
      count: () => PaymentModel.collection.countDocuments({}),
      purge: async () => (await PaymentModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Appointments",
      count: () => AppointmentModel.collection.countDocuments({}),
      purge: async () => (await AppointmentModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Consultations",
      count: () => ConsultationModel.collection.countDocuments({}),
      purge: async () => (await ConsultationModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Therapy Sessions",
      count: () => TherapySessionModel.collection.countDocuments({}),
      purge: async () => (await TherapySessionModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Medical Records",
      count: () => MedicalRecordModel.collection.countDocuments({}),
      purge: async () => (await MedicalRecordModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Prescriptions",
      count: () => PrescriptionModel.collection.countDocuments({}),
      purge: async () => (await PrescriptionModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Reports",
      count: () => ReportModel.collection.countDocuments({}),
      purge: async () => (await ReportModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Notifications",
      count: () => NotificationModel.collection.countDocuments({}),
      purge: async () => (await NotificationModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Scheduled Notifications",
      count: () => ScheduledNotificationModel.collection.countDocuments({}),
      purge: async () => (await ScheduledNotificationModel.collection.deleteMany({})).deletedCount,
    },
    {
      label: "Contact Submissions",
      count: () => ContactSubmissionModel.collection.countDocuments({}),
      purge: async () => (await ContactSubmissionModel.collection.deleteMany({})).deletedCount,
    },
  ];

  console.log(isConfirmed ? "\n--- PURGE MODE (--confirm) ---" : "\n--- DRY RUN (no data deleted) ---");

  for (const target of targets) {
    if (isConfirmed) {
      const deleted = await target.purge();
      console.log(`Deleted ${deleted} from ${target.label}`);
    } else {
      const total = await target.count();
      console.log(`Would delete ${total} from ${target.label}`);
    }
  }

  const staffCount = await UserModel.collection.countDocuments({ role: { $ne: "PATIENT" } });
  console.log(`\nPreserved Staff/Admin/Doctor User Accounts: ${staffCount}`);

  if (!isConfirmed) {
    console.log("\nTo execute deletion, run:\n  npx tsx scripts/purge-patient-orders.ts --confirm\n");
  } else {
    console.log("\nPurge completed successfully.\n");
  }

  process.exit(0);
}

purgePatientAndOrderData().catch((err) => {
  console.error("Purge failed:", err);
  process.exit(1);
});
