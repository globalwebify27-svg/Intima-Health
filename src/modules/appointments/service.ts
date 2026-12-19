import { AppointmentRepository } from "./repository";
import { DoctorRepository } from "@/modules/doctors/repository";
import { AppointmentModel, IAppointment } from "./schema";
import { ISlot, IBookAppointmentInput, IRescheduleInput } from "./types";
import { BookAppointmentSchema, RescheduleAppointmentSchema } from "./validators";
import { sendAppointmentBookingMessage } from "@/lib/whatsapp";
import { sendAppointmentCustomerEmail } from "@/lib/mail/service";
import { PlatformServiceModel } from "@/modules/services/schema";
import { AppointmentNotificationService } from "@/modules/notifications/service";

export const APPOINTMENT_SLOT_HOLD_MS = 5 * 60 * 1000;

export interface PendingOnlineBookingPayload {
  patientId: string;
  doctorId: string;
  clinicId?: string;
  date: string;
  time: string;
  type: "Video" | "Walk-in";
  serviceName?: string;
  feeAmount: number;
  notes?: string;
  createdBy?: string;
}

export class AppointmentService {
  private static normalizeTime24(timeStr: string): string {
    const t = timeStr.trim();
    if (t.includes(" AM") || t.includes(" PM") || t.includes(" am") || t.includes(" pm")) {
      const [timePart, modifier] = t.split(/\s+/);
      const [rawHours, minutes] = timePart.split(":");
      let hours = rawHours;
      if (hours === "12") hours = "00";
      if (modifier.toUpperCase() === "PM") {
        hours = String(parseInt(hours, 10) + 12);
      }
      return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`;
    }
    if (t.includes(":")) {
      const parts = t.split(":");
      return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
    }
    return t;
  }
  // Helper to parse time string in 12h or 24h format to minutes from midnight
  private static parseTimeToMinutes(timeStr?: string): number {
    if (!timeStr) return -1;
    const clean = timeStr.trim().toUpperCase();
    const isPM = clean.includes("PM");
    const isAM = clean.includes("AM");
    const numericPart = clean.replace(/\s*(AM|PM)/i, "").trim();
    const parts = numericPart.split(":");
    if (parts.length < 2) return -1;
    let hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);
    if (isNaN(hours) || isNaN(minutes)) return -1;
    if (isPM && hours < 12) hours += 12;
    if (isAM && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  // Helper to split availability blocks into custom-min slots
  private static generateTimeSlots(startStr: string, endStr: string, slotDuration = 30): string[] {
    const slots: string[] = [];
    const startM = this.parseTimeToMinutes(startStr);
    const endM = this.parseTimeToMinutes(endStr);
    if (startM === -1 || endM === -1 || startM >= endM) return [];

    let current = startM;
    while (current + slotDuration <= endM) {
      const h24 = Math.floor(current / 60);
      const m = current % 60;
      const formatted = `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      slots.push(formatted);
      current += slotDuration;
    }

    return slots;
  }

  // Get available slots for a doctor on a specific date
  static async calculateAvailableSlots(
    doctorId: string,
    dateStr: string,
    excludePatientId?: string
  ): Promise<ISlot[]> {
    const doctor = await DoctorRepository.findById(doctorId);
    if (!doctor) {
      throw new Error("Doctor not found.");
    }

    const duration = doctor.slotDuration || 30;

    // Determine the day of the week
    const dateObj = new Date(dateStr);
    const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const queryDay = daysOfWeek[dateObj.getUTCDay()];

    // Find doctor availability for this day
    const dayAvail = doctor.availability.find(av => av.day === queryDay);
    if (!dayAvail || dayAvail.slots.length === 0) {
      return []; // Not available on this day
    }

    // Generate potential slots from doctor blocks
    const seenBlocks = new Set<string>();
    const potentialStartTimes: string[] = [];
    for (const block of dayAvail.slots) {
      const blockKey = `${block.start?.trim()}-${block.end?.trim()}`;
      if (seenBlocks.has(blockKey)) continue;
      seenBlocks.add(blockKey);
      const blocks = this.generateTimeSlots(block.start, block.end, duration);
      potentialStartTimes.push(...blocks);
    }
    const uniqueStartTimes = Array.from(new Set(potentialStartTimes)).sort();

    // Get active bookings + active temporary payment holds (5-min slot hold)
    const bookings = await AppointmentRepository.findBookedAppointments(doctorId, dateStr);
    const bookedTimes = new Set(bookings.map((b) => this.normalizeTime24(b.time)));

    const { PaymentModel } = await import("@/modules/pharmacy/schema");
    const targetDateNormalized = dateStr.split("T")[0];
    const activeHolds = await PaymentModel.find({
      status: "Pending",
      "notes.pendingBooking.doctorId": String(doctorId),
      "notes.pendingBooking.date": targetDateNormalized,
      "notes.holdExpiresAt": { $gt: new Date() },
      ...(excludePatientId ? { patientId: { $ne: excludePatientId } } : {}),
    })
      .select("notes.pendingBooking.time")
      .lean()
      .exec();

    for (const hold of activeHolds) {
      const heldTime = (hold as { notes?: { pendingBooking?: { time?: string } } })?.notes?.pendingBooking?.time;
      if (heldTime) {
        bookedTimes.add(this.normalizeTime24(heldTime));
      }
    }

    // Construct slot objects
    let slots = uniqueStartTimes.map(time => {
      // Calculate end time
      let [h, m] = time.split(":").map(Number);
      m += duration;
      if (m >= 60) {
        h += Math.floor(m / 60);
        m = m % 60;
      }
      const endTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

      return {
        start: time,
        end: endTime,
        available: !bookedTimes.has(time),
      };
    });

    // If selected date is today, filter out past slots based on IST time (Asia/Kolkata)
    const istTimeStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const nowIST = new Date(istTimeStr);
    
    const [qYear, qMonth, qDay] = dateStr.split("-").map(Number);
    const isPast = (
      nowIST.getFullYear() > qYear ||
      (nowIST.getFullYear() === qYear && (nowIST.getMonth() + 1) > qMonth) ||
      (nowIST.getFullYear() === qYear && (nowIST.getMonth() + 1) === qMonth && nowIST.getDate() > qDay)
    );

    if (isPast) {
      return [];
    }

    const isToday = (
      nowIST.getFullYear() === qYear &&
      (nowIST.getMonth() + 1) === qMonth &&
      nowIST.getDate() === qDay
    );

    if (isToday) {
      const currentHour = nowIST.getHours();
      const currentMin = nowIST.getMinutes();
      const currentTimeInMinutes = currentHour * 60 + currentMin;

      slots = slots.filter(slot => {
        const [slotHour, slotMin] = slot.start.split(":").map(Number);
        const slotTimeInMinutes = slotHour * 60 + slotMin;
        return slotTimeInMinutes >= currentTimeInMinutes;
      });
    }

    return slots;
  }

  static async validateSlotAndComputeFee(
    input: {
      patientId: string;
      doctorId: string;
      date: string;
      time: string;
      type: "Video" | "Walk-in";
      serviceName?: string;
      notes?: string;
    },
    excludePatientId?: string,
    createdBy?: string
  ): Promise<PendingOnlineBookingPayload> {
    const validated = BookAppointmentSchema.parse(input);
    const doctor = await DoctorRepository.findById(validated.doctorId);
    if (!doctor) {
      throw new Error("Doctor not found.");
    }

    const slots = await this.calculateAvailableSlots(validated.doctorId, validated.date, excludePatientId);
    const chosenSlot = slots.find((s) => s.start === validated.time);

    if (!chosenSlot) {
      throw new Error("The selected time slot is outside the doctor's available schedule.");
    }
    if (!chosenSlot.available) {
      throw new Error("This time slot is currently booked or held by another patient.");
    }

    const docObj = doctor as any;
    let calculatedFee = Number(docObj.fees || docObj.consultationFee || 0);
    if (validated.serviceName) {
      const serviceRecord = await PlatformServiceModel.findOne({
        name: { $regex: new RegExp(validated.serviceName, "i") },
      });
      if (serviceRecord && serviceRecord.price) {
        calculatedFee = serviceRecord.price;
      }
    }
    if (calculatedFee <= 0) {
      const sName = validated.serviceName || (validated.type === "Video" ? "Online Consultation" : "Walk-in Consultation");
      const serviceRecord = await PlatformServiceModel.findOne({
        name: { $regex: new RegExp(sName, "i") },
      });
      calculatedFee = Number(serviceRecord?.price || (validated.type === "Video" ? 999 : 1499));
    }
    if (calculatedFee <= 0) {
      calculatedFee = validated.type === "Video" ? 999 : 1499;
    }

    const finalServiceName = validated.serviceName || (validated.type === "Video" ? "Online Consultation" : "Walk-in Consultation");

    return {
      patientId: validated.patientId,
      doctorId: validated.doctorId,
      clinicId: doctor.clinicId ? String(doctor.clinicId) : undefined,
      date: validated.date,
      time: validated.time,
      type: validated.type,
      serviceName: finalServiceName,
      feeAmount: calculatedFee,
      notes: validated.notes,
      createdBy,
    };
  }

  // Book a new appointment
  static async bookAppointment(input: any, createdBy?: string): Promise<IAppointment> {
    const validated = BookAppointmentSchema.parse(input);
    const prepared = await this.validateSlotAndComputeFee(validated, validated.patientId, createdBy);

    const isPaid = (validated.paymentStatus === "Paid");
    const txnId = validated.transactionId || (isPaid ? `CASH-${Date.now().toString(36).toUpperCase()}` : undefined);

    const created = await AppointmentRepository.create({
      patientId: prepared.patientId as any,
      doctorId: prepared.doctorId as any,
      clinicId: prepared.clinicId as any,
      date: prepared.date,
      time: prepared.time,
      type: prepared.type,
      serviceName: prepared.serviceName,
      notes: prepared.notes,
      status: "Scheduled",
      paymentMethod: validated.paymentMethod || "Online",
      paymentStatus: validated.paymentStatus || "Pending",
      transactionId: txnId,
      feeAmount: prepared.feeAmount,
      createdBy,
    });

    // Immediately record payment so it appears in Admin Portal & Clinic Manager ledgers
    try {
      const { PaymentModel } = await import("@/modules/pharmacy/schema");
      const { PatientModel } = await import("@/modules/patients/schema");
      const aptDoc = created as any;
      const aptId = aptDoc._id.toString();
      const finalTxnId = aptDoc.transactionId || `APT-${aptId.slice(-8).toUpperCase()}`;
      const patientDoc = await PatientModel.findById(prepared.patientId).select("name phone email").lean().exec();

        const isCounterPay = ["Cash", "UPI", "Card"].includes(aptDoc.paymentMethod);
        const gwProvider = aptDoc.paymentMethod === "UPI"
          ? "UPI / QR Code"
          : aptDoc.paymentMethod === "Card"
          ? "POS Card"
          : isCounterPay
          ? "Cash / Counter"
          : "HDFC SmartGateway";

        await PaymentModel.create({
          appointmentId: aptDoc._id,
          patientId: prepared.patientId,
          customerName: patientDoc?.name || "Patient",
          customerPhone: patientDoc?.phone,
          customerEmail: patientDoc?.email,
          context: `Appointment (${prepared.type || "Consultation"} • ${prepared.serviceName || "Consultation"})`,
          paymentMethod: aptDoc.paymentMethod || "Online",
          gatewayProvider: (isCounterPay || isPaid) ? gwProvider : "HDFC SmartGateway",
          gatewayOrderId: finalTxnId,
          gatewayTransactionId: finalTxnId,
          amount: Number(prepared.feeAmount || 1000),
          currency: "INR",
          status: isPaid ? "Success" : "Pending",
          createdBy: createdBy || "system",
        });
    } catch (paySyncErr: any) {
      console.error("[AppointmentService] Failed to auto-create payment record:", paySyncErr.message);
    }

    // Send WhatsApp notification (contains appointment details and payment link)
    if (!input.skipNotification) {
      await sendAppointmentBookingMessage((created as any)._id.toString());
      // Send Email confirmation asynchronously to customer
      sendAppointmentCustomerEmail((created as any)._id.toString()).catch((err) => {
        console.error("[Appointments] Email notification error:", err);
      });
    }

    // Schedule automated notifications for Doctors/Therapists and Patients (1d, 3h, 2h, 1h, 10m, at-time)
    AppointmentNotificationService.scheduleAppointmentNotifications((created as any)._id.toString()).catch((err) => {
      console.error("[Appointments] Automated notification scheduling error:", err);
    });

    // Create immediate in-app notification for the Doctor
    try {
      if ((created as any).doctorId) {
        const { NotificationModel } = await import("@/modules/system/schema");
        const { PatientModel } = await import("@/modules/patients/schema");
        const patientDoc = await PatientModel.findById((created as any).patientId).select("name").lean() as any;
        const patientName = patientDoc?.name || "A patient";
        await NotificationModel.create({
          recipientId: String((created as any).doctorId),
          recipientType: "DOCTOR",
          channel: "Push",
          title: "New Appointment Booked",
          message: `${patientName} booked a ${(created as any).type || "Consultation"} appointment on ${(created as any).date} at ${(created as any).time}.`,
          status: "Sent",
          read: false,
          metadata: {
            appointmentId: String((created as any)._id),
            date: (created as any).date,
            time: (created as any).time,
          },
        });
      }
    } catch (notifErr: any) {
      console.error("[AppointmentService] Failed to create doctor in-app notification:", notifErr.message);
    }

    return created;
  }

  // Reschedule
  static async reschedule(id: string, input: any, updatedBy?: string): Promise<IAppointment> {
    const validated = RescheduleAppointmentSchema.parse(input);

    const apt = await AppointmentRepository.findById(id);
    if (!apt) {
      throw new Error("Appointment not found.");
    }

    // Verify slots availability
    const doctorIdStr = (apt.doctorId as any)._id ? String((apt.doctorId as any)._id) : String(apt.doctorId);
    const slots = await this.calculateAvailableSlots(doctorIdStr, validated.date);
    const chosenSlot = slots.find(s => s.start === validated.time);

    if (!chosenSlot) {
      throw new Error("The selected time slot is outside the doctor's available schedule.");
    }
    if (!chosenSlot.available) {
      throw new Error("The selected time slot is already booked.");
    }

    const updated = await AppointmentRepository.update(id, {
      date: validated.date,
      time: validated.time,
      status: "Rescheduled",
      updatedBy,
    });

    if (!updated) {
      throw new Error("Failed to reschedule appointment.");
    }

    // Reschedule automated notification schedule for updated date/time
    AppointmentNotificationService.rescheduleAppointmentNotifications(id).catch((err) => {
      console.error("[Appointments] Notification reschedule error:", err);
    });

    return updated;
  }

  // Cancel
  static async cancel(id: string, updatedBy?: string): Promise<IAppointment> {
    const updated = await AppointmentRepository.update(id, {
      status: "Cancelled",
      updatedBy,
    });
    if (!updated) {
      throw new Error("Appointment not found.");
    }

    // Cancel all pending scheduled notification reminders
    AppointmentNotificationService.cancelAppointmentNotifications(id).catch((err) => {
      console.error("[Appointments] Notification cancellation error:", err);
    });

    return updated;
  }

  static async updateStatus(id: string, status: string, updatedBy?: string): Promise<IAppointment> {
    const updated = await AppointmentRepository.update(id, {
      status: status as any,
      updatedBy,
    });
    if (!updated) {
      throw new Error("Appointment not found.");
    }

    if (status === "Cancelled" || status === "Completed") {
      AppointmentNotificationService.cancelAppointmentNotifications(id).catch((err) => {
        console.error("[Appointments] Notification cancel on status change error:", err);
      });
    } else if (status === "Rescheduled") {
      AppointmentNotificationService.rescheduleAppointmentNotifications(id).catch((err) => {
        console.error("[Appointments] Notification reschedule on status change error:", err);
      });
    }

    return updated;
  }

  static async getAppointments(filters: {
    doctorId?: string;
    patientId?: string;
    date?: string;
    status?: string;
    clinicId?: string;
    paymentStatus?: string;
  }) {
    const list = await AppointmentRepository.list(filters);

    // Auto-cancel past Scheduled appointments
    const todayStr = new Date().toISOString().split("T")[0];
    const expiredAppointments = list.filter(apt => 
      apt.status === "Scheduled" && apt.date < todayStr
    );

    if (expiredAppointments.length > 0) {
      const expiredIds = expiredAppointments.map(apt => (apt as any)._id);
      await AppointmentModel.updateMany(
        { _id: { $in: expiredIds } },
        { $set: { status: "Cancelled", updatedBy: "system" } }
      );
      for (const apt of expiredAppointments) {
        (apt as any).status = "Cancelled";
      }
    }

    // Auto-sync completed & paid therapy sessions + successful gateway payments to Appointment records
    if (filters.patientId) {
      try {
        const { TherapySessionModel, PaymentModel } = await import("@/modules/pharmacy/schema");
        const { ObjectId } = await import("mongodb");
        const patientIdVariants: any[] = [filters.patientId];
        if (typeof filters.patientId === "string" && ObjectId.isValid(filters.patientId)) {
          patientIdVariants.push(new ObjectId(filters.patientId));
        }

        // 1. Sync successful PaymentModel records linked directly to any of these appointments
        const aptIds = list.map((apt) => (apt as any)._id).filter(Boolean);
        if (aptIds.length > 0) {
          const successfulPayments = await PaymentModel.find({
            appointmentId: { $in: aptIds },
            status: "Success",
          })
            .select("appointmentId gatewayTransactionId gatewayProvider")
            .lean();

          if (successfulPayments.length > 0) {
            const payMap = new Map<string, any>();
            for (const sp of successfulPayments) {
              if (sp.appointmentId) payMap.set(String(sp.appointmentId), sp);
            }
            const toMarkPaidIds: any[] = [];
            for (const apt of list) {
              const sp = payMap.get(String((apt as any)._id));
              if (sp && (apt as any).paymentStatus !== "Paid") {
                toMarkPaidIds.push((apt as any)._id);
                (apt as any).paymentStatus = "Paid";
                if (!(apt as any).transactionId && sp.gatewayTransactionId) {
                  (apt as any).transactionId = sp.gatewayTransactionId;
                }
              }
            }
            if (toMarkPaidIds.length > 0) {
              await AppointmentModel.updateMany(
                { _id: { $in: toMarkPaidIds } },
                { $set: { paymentStatus: "Paid", updatedBy: "payment-sync" } }
              );
            }
          }
        }

        // 2. Sync paid / completed therapy sessions to mirrored Appointment records
        const syncedSessions = await TherapySessionModel.find({
          patientId: { $in: patientIdVariants },
          $or: [
            { status: { $in: ["Completed", "Paid"] } },
            { paymentStatus: "Paid" },
            { transactionId: { $exists: true, $ne: "" } },
          ],
        }).lean();

        if (syncedSessions.length > 0) {
          const toCompleteIds: any[] = [];
          const toMarkPaidFromTherapy: any[] = [];

          for (const cs of syncedSessions) {
            const isTherapyCompleted = cs.status === "Completed";
            const isTherapyPaid =
              cs.paymentStatus === "Paid" ||
              cs.status === "Paid" ||
              cs.status === "Completed" ||
              Boolean(cs.transactionId);

            for (const apt of list) {
              const nameMatch = !!(
                cs.name &&
                (apt as any).serviceName &&
                cs.name.trim().toLowerCase() === (apt as any).serviceName.trim().toLowerCase()
              );
              const channelMatch = !!(
                cs.videoChannelName &&
                (apt as any).videoChannelName &&
                (apt as any).videoChannelName === cs.videoChannelName
              );
              const notesMatch = !!(apt.notes && cs._id && apt.notes.includes(cs._id.toString()));
              const slotMatch = !!(cs.date && cs.time && apt.date === cs.date && apt.time === cs.time);

              if (nameMatch || channelMatch || notesMatch || slotMatch) {
                if (isTherapyCompleted && ["Scheduled", "Checked In", "Engaged", "Rescheduled"].includes(apt.status)) {
                  toCompleteIds.push((apt as any)._id);
                  (apt as any).status = "Completed";
                }
                if (isTherapyPaid && (apt as any).paymentStatus !== "Paid") {
                  toMarkPaidFromTherapy.push((apt as any)._id);
                  (apt as any).paymentStatus = "Paid";
                  if (!(apt as any).transactionId && cs.transactionId) {
                    (apt as any).transactionId = cs.transactionId;
                  }
                }
              }
            }
          }

          if (toCompleteIds.length > 0) {
            await AppointmentModel.updateMany(
              { _id: { $in: toCompleteIds } },
              { $set: { status: "Completed", updatedBy: "therapy-session-sync" } }
            );
          }
          if (toMarkPaidFromTherapy.length > 0) {
            await AppointmentModel.updateMany(
              { _id: { $in: toMarkPaidFromTherapy } },
              { $set: { paymentStatus: "Paid", updatedBy: "therapy-session-sync" } }
            );
          }
        }
      } catch (syncErr) {
        console.warn("[AppointmentService] Failed to sync therapy/payment status:", syncErr);
      }
    }

    // Backfill feeAmount for old appointments that don't have it stored
    const missingFee = list.filter(apt => !(apt as any).feeAmount && (apt as any).serviceName);
    if (missingFee.length > 0) {
      const serviceNames = [...new Set(missingFee.map(apt => (apt as any).serviceName))];
      const services = await PlatformServiceModel.find({ name: { $in: serviceNames } });
      const priceMap = new Map(services.map(s => [s.name, s.price]));
      for (const apt of missingFee) {
        const price = priceMap.get((apt as any).serviceName);
        if (price) (apt as any).feeAmount = price;
      }
    }

    return list;
  }
}
