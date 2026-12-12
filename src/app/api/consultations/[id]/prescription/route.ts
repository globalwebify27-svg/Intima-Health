import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { ConsultationModel } from "@/modules/consultations/schema";
import PDFDocument from "pdfkit";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectDB();

    const consultation = await ConsultationModel.findById(id)
      .populate("patientId")
      .populate("doctorId")
      .populate({
        path: "appointmentId",
        populate: { path: "clinicId" },
      })
      .lean();

    if (!consultation) {
      return NextResponse.json(
        { success: false, message: "Consultation not found." },
        { status: 404 }
      );
    }

    const c = consultation as any;
    const patient = c.patientId || {};
    const doctor = c.doctorId || {};
    const appointment = c.appointmentId || {};
    const clinic = appointment.clinicId || {};

    const doctorName = (doctor.name || "Consultant")
      .replace(/^(Dr\.\s*)+/i, "")
      .trim();
    const doctorSpecialization = doctor.specialization || "";
    const doctorQualifications = Array.isArray(doctor.qualifications)
      ? doctor.qualifications.join(", ")
      : "";
    const doctorRegNumber = doctor.registrationNumber || "";

    const clinicName = clinic.name || "Kelkar Manas Health Clinic";
    const clinicAddress = [clinic.address, clinic.city, clinic.state]
      .filter(Boolean)
      .join(", ");

    const patientName = patient.name || "";
    const dateStr = c.createdAt
      ? new Date(c.createdAt).toLocaleDateString()
      : new Date().toLocaleDateString();
    const rxNumber = c._id ? String(c._id).substring(18).toUpperCase() : "";

    let meds: any[] = [];
    try {
      const parsed = JSON.parse(c.prescriptionSummary || "[]");
      if (Array.isArray(parsed)) meds = parsed;
    } catch {
      meds = [];
    }

    const therapies = Array.isArray(c.prescribedTherapies)
      ? c.prescribedTherapies
      : [];

    const doc = new PDFDocument({ margin: 45, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const pageWidth = 595.28;
      const left = 45;
      const right = pageWidth - 45;
      const contentWidth = right - left;

      // Top Header: Brand on left, Doctor on right
      doc
        .font("Helvetica-Bold")
        .fontSize(18)
        .fillColor("#6B2172")
        .text("Kelkar Manas", left, 45);
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748B")
        .text("HOLISTIC WELLNESS & PSYCHOTHERAPY", left, 66);

      doc
        .font("Helvetica-Bold")
        .fontSize(15)
        .fillColor("#6B2172")
        .text(`DR. ${doctorName.toUpperCase()}`, left, 45, {
          width: contentWidth,
          align: "right",
        });

      let docY = 64;
      if (doctorSpecialization) {
        doc
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .fillColor("#1E293B")
          .text(doctorSpecialization, left, docY, {
            width: contentWidth,
            align: "right",
          });
        docY += 13;
      }
      if (doctorQualifications) {
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#475569")
          .text(doctorQualifications, left, docY, {
            width: contentWidth,
            align: "right",
          });
        docY += 12;
      }
      if (doctorRegNumber) {
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#64748B")
          .text(`Reg. No: ${doctorRegNumber}`, left, docY, {
            width: contentWidth,
            align: "right",
          });
        docY += 12;
      }

      // Double purple divider
      const dividerY = Math.max(docY + 8, 98);
      doc
        .moveTo(left, dividerY)
        .lineTo(right, dividerY)
        .strokeColor("#6B2172")
        .lineWidth(1.5)
        .stroke();
      doc
        .moveTo(left, dividerY + 3)
        .lineTo(right, dividerY + 3)
        .strokeColor("#6B2172")
        .lineWidth(0.5)
        .stroke();

      // Patient Details & Prescription Info Box
      const boxY = dividerY + 18;
      doc
        .roundedRect(left, boxY, contentWidth, 54, 8)
        .fillColor("#F8F4FA")
        .fill();

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#6B2172")
        .text("PATIENT DETAILS", left + 16, boxY + 12);
      doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .fillColor("#0F172A")
        .text(patientName, left + 16, boxY + 26);

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#6B2172")
        .text("PRESCRIPTION INFO", left, boxY + 12, {
          width: contentWidth - 16,
          align: "right",
        });
      doc
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .fillColor("#0F172A")
        .text(`ID: ${rxNumber}`, left, boxY + 25, {
          width: contentWidth - 16,
          align: "right",
        });
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#475569")
        .text(`Date: ${dateStr}`, left, boxY + 38, {
          width: contentWidth - 16,
          align: "right",
        });

      // Rx Heading
      let y = boxY + 78;
      doc
        .font("Helvetica-BoldOblique")
        .fontSize(26)
        .fillColor("#6B2172")
        .text("Rx", left, y);
      y += 42;

      // Table Header
      const col1 = left;
      const col2 = left + 225;
      const col3 = left + 315;
      const col4 = left + 420;

      doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#475569");
      doc.text("MEDICINE NAME", col1, y);
      doc.text("DOSAGE", col2, y);
      doc.text("FREQUENCY", col3, y);
      doc.text("DURATION", col4, y, { width: right - col4, align: "right" });

      y += 16;
      doc
        .moveTo(left, y)
        .lineTo(right, y)
        .strokeColor("#1E293B")
        .lineWidth(1.2)
        .stroke();
      y += 12;

      // Table Rows
      if (meds.length > 0) {
        meds.forEach((med: any, idx: number) => {
          const medName =
            med.drug || med.name || med.medicineName || "Medicine";
          const dosage = med.dosage || "-";
          const frequency = med.frequency || "-";
          const duration = med.duration ? `${med.duration} Days` : "-";

          doc
            .font("Helvetica-Bold")
            .fontSize(10)
            .fillColor("#1E293B")
            .text(`${idx + 1}. ${medName}`, col1, y, { width: 215 });

          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#475569")
            .text(String(dosage), col2, y, { width: 85 });

          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#475569")
            .text(String(frequency), col3, y, { width: 100 });

          doc
            .font("Helvetica-Bold")
            .fontSize(10)
            .fillColor("#1E293B")
            .text(duration, col4, y, { width: right - col4, align: "right" });

          y += 26;
          doc
            .moveTo(left, y - 6)
            .lineTo(right, y - 6)
            .strokeColor("#F1F5F9")
            .lineWidth(0.8)
            .stroke();
        });
      } else if (c.prescriptionSummary && c.prescriptionSummary !== "[]") {
        doc
          .font("Helvetica")
          .fontSize(10)
          .fillColor("#1E293B")
          .text(c.prescriptionSummary, left, y);
        y += 24;
      }

      if (therapies.length > 0) {
        y += 16;
        doc
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .fillColor("#6B2172")
          .text("RECOMMENDED THERAPIES", left, y);
        y += 14;
        therapies.forEach((t: any, idx: number) => {
          doc
            .font("Helvetica")
            .fontSize(9.5)
            .fillColor("#1E293B")
            .text(`${idx + 1}. ${t.name || t.therapyName || "Therapy"}`, left, y);
          y += 14;
        });
      }

      // Signature & Footer pinned near bottom
      const sigY = 670;
      doc
        .moveTo(right - 160, sigY)
        .lineTo(right, sigY)
        .dash(2, { space: 2 })
        .strokeColor("#94A3B8")
        .lineWidth(1)
        .stroke()
        .undash();

      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor("#0F172A")
        .text(`Dr. ${doctorName}`, right - 180, sigY + 6, {
          width: 180,
          align: "center",
        });
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748B")
        .text("Authorized Signatory", right - 180, sigY + 20, {
          width: 180,
          align: "center",
        });

      const footerY = 720;
      doc
        .moveTo(left, footerY)
        .lineTo(right, footerY)
        .strokeColor("#6B2172")
        .lineWidth(1.2)
        .stroke();

      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#0F172A")
        .text(clinicName, left, footerY + 10, {
          width: contentWidth,
          align: "center",
        });
      if (clinicAddress) {
        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor("#475569")
          .text(clinicAddress, left, footerY + 22, {
            width: contentWidth,
            align: "center",
          });
      }
      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor("#DC2626")
        .text(
          "IN CASE OF EMERGENCY, PLEASE CONTACT THE NEAREST HOSPITAL CASUALTY",
          left,
          footerY + 36,
          { width: contentWidth, align: "center" }
        );
      doc
        .moveTo(left, footerY + 50)
        .lineTo(right, footerY + 50)
        .strokeColor("#6B2172")
        .lineWidth(0.8)
        .stroke();

      doc.end();
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="Prescription.pdf"',
      },
    });
  } catch (err: any) {
    console.error("[Prescription PDF] Error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to generate prescription PDF." },
      { status: 500 }
    );
  }
}
