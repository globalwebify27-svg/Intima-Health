import { handleGetDoctorById, handleUpdateDoctor, handleDeleteDoctor } from "@/modules/doctors/routes";
import { cookies } from "next/headers";
import { verifyJwt } from "@/lib/jwt";
import { logAuditEvent, computeAuditDiff } from "@/lib/audit";
import { UserModel } from "@/modules/auth/schema";
import { DoctorModel } from "@/modules/doctors/schema";
import { connectDB } from "@/db/connect";

export const dynamic = 'force-dynamic';


interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  const { id } = await params;
  return await handleGetDoctorById(id);
}

export async function PUT(request: Request, { params }: RouteParams) {
  const { id } = await params;
  await connectDB();
  const prevDoc = await DoctorModel.findById(id).lean() as any;
  const body = await request.clone().json().catch(() => null);
  const res = await handleUpdateDoctor(id, request);
  if (res.ok) {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const payload = token ? verifyJwt(token) : null;
    if (payload) {
      const actor = await UserModel.findById(payload.userId).select("name role").lean() as any;
      const diff = computeAuditDiff(prevDoc, body);
      await logAuditEvent({
        userId: payload.userId,
        userName: actor?.name || payload.name || "Doctor/Admin",
        userRole: actor?.role || payload.role,
        action: "APPOINTMENT_SETTING_UPDATED",
        section: `Doctor / Appointment Settings (${prevDoc?.name || id})`,
        previousValue: diff.previousValue,
        updatedValue: diff.updatedValue,
      });
    }
  }
  return res;
}

export async function DELETE(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const res = await handleDeleteDoctor(id);
  if (res.ok) {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const payload = token ? verifyJwt(token) : null;
    if (payload) {
      const actor = await UserModel.findById(payload.userId).select("name role").lean() as any;
      await logAuditEvent({
        userId: payload.userId,
        userName: actor?.name || payload.name || "Admin",
        userRole: actor?.role || payload.role,
        action: "DOCTOR_DELETED",
        section: `Doctor (${id})`,
      });
    }
  }
  return res;
}
