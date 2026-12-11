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

    let doctorName = (doctor.name || "").replace(/^(Dr\.\s*)+/i, "");
    const doctorSpecialization = doctor.specialization || "";
    const doctorQualifications = Array.isArray(doctor.qualifications)
      ? doctor.qualifications.join(", ")
      : "";
    const doctorRegNumber = doctor.registrationNumber || "";

    const clinicName = clinic.name || "KELKAR MANAS HEALTH CARE";
    const clinicAddress = [clinic.address, clinic.city, clinic.state]
      .filter(Boolean)
      .join(", ");
    const clinicPhone = clinic.phone || "";
    const clinicEmail = clinic.email || "";

    const patientName = patient.name || "";
    const patientGender = patient.gender || "";
    const patientDob = patient.dob
      ? new Date(patient.dob).toLocaleDateString()
      : "";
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

      // Header: Clinic & Doctor
      doc
        .fontSize(16)
        .fillColor("#4A154B")
        .text(clinicName, { align: "left" });
      if (clinicAddress) {
        doc.fontSize(9).fillColor("#555555").text(clinicAddress);
      }
      if (clinicPhone || clinicEmail) {
        doc
          .fontSize(9)
          .fillColor("#555555")
          .text([clinicPhone, clinicEmail].filter(Boolean).join(" | "));
      }

      doc.moveDown(0.5);
      doc
        .fontSize(12)
        .fillColor("#111111")
        .text(`Dr. ${doctorName || "Consultant"}`, { align: "left" });
      if (doctorQualifications || doctorSpecialization) {
        doc
          .fontSize(9.5)
          .fillColor("#444444")
          .text(
            [doctorQualifications, doctorSpecialization]
              .filter(Boolean)
              .join(" • ")
          );
      }
      if (doctorRegNumber) {
        doc
          .fontSize(9)
          .fillColor("#666666")
          .text(`Reg. No: ${doctorRegNumber}`);
      }

      doc.moveDown(0.6);
      doc
        .moveTo(45, doc.y)
        .lineTo(550, doc.y)
        .strokeColor("#4A154B")
        .lineWidth(1.2)
        .stroke();
      doc.moveDown(0.7);

      // Patient & Rx Info
      doc.fontSize(10).fillColor("#111111");
      doc.text(
        `Patient: ${patientName}${
          patientGender ? ` (${patientGender})` : ""
        }${patientDob ? `   DOB: ${patientDob}` : ""}`
      );
      doc.text(
        `Date: ${dateStr}${rxNumber ? `   Rx #: ${rxNumber}` : ""}`
      );
      doc.moveDown(0.8);

      // Clinical Notes
      if (c.clinicalNotes) {
        doc.fontSize(11).fillColor("#4A154B").text("Clinical Notes");
        doc.moveDown(0.2);
        doc.fontSize(10).fillColor("#222222").text(c.clinicalNotes);
        doc.moveDown(0.8);
      }

      // Rx Medications
      doc.fontSize(13).fillColor("#4A154B").text("Rx");
      doc.moveDown(0.3);

      if (meds.length > 0) {
        meds.forEach((m: any, idx: number) => {
          const title = `${idx + 1}. ${m.name || m.medicineName || "Medicine"}${
            m.dosage ? ` (${m.dosage})` : ""
          }`;
          doc.fontSize(10.5).fillColor("#111111").text(title);
          const details = [
            m.frequency ? `Frequency: ${m.frequency}` : "",
            m.duration ? `Duration: ${m.duration}` : "",
            m.instructions ? `Instructions: ${m.instructions}` : "",
          ]
            .filter(Boolean)
            .join("  |  ");
          if (details) {
            doc
              .fontSize(9.5)
              .fillColor("#444444")
              .text(`   ${details}`);
          }
          doc.moveDown(0.35);
        });
      } else if (c.prescriptionSummary && c.prescriptionSummary !== "[]") {
        doc.fontSize(10).fillColor("#222222").text(c.prescriptionSummary);
      }

      // Recommended Therapies
      if (therapies.length > 0) {
        doc.moveDown(0.6);
        doc.fontSize(11).fillColor("#4A154B").text("Recommended Therapies");
        doc.moveDown(0.2);
        therapies.forEach((t: any, idx: number) => {
          doc
            .fontSize(10)
            .fillColor("#222222")
            .text(`${idx + 1}. ${t.name || t.therapyName || "Therapy"}`);
        });
      }

      // Signature & Footer
      doc.moveDown(2);
      doc
        .fontSize(10.5)
        .fillColor("#111111")
        .text(`Dr. ${doctorName || "Consultant"}`, { align: "right" });
      if (doctorRegNumber) {
        doc
          .fontSize(8.5)
          .fillColor("#666666")
          .text(`Reg. No: ${doctorRegNumber}`, { align: "right" });
      }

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
