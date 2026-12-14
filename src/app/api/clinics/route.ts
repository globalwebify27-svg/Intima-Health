import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { ClinicService } from "@/modules/clinics/service";
import { cookies } from "next/headers";
import { verifyJwt } from "@/lib/jwt";
import { logAuditEvent } from "@/lib/audit";
import { UserModel } from "@/modules/auth/schema";

export const dynamic = 'force-dynamic';


export async function GET() {
  try {
    await connectDB();
    const clinics = await ClinicService.listClinics();
    return NextResponse.json(
      {
        success: true,
        message: "Clinics listed successfully.",
        data: clinics,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to list clinics." },
      { status: 400 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await connectDB();
    const body = await req.json();
    const newClinic = await ClinicService.createClinic(body);

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const payload = token ? verifyJwt(token) : null;
    if (payload) {
      const actor = await UserModel.findById(payload.userId).select("name role").lean() as any;
      await logAuditEvent({
        userId: payload.userId,
        userName: actor?.name || payload.name || "Admin",
        userRole: actor?.role || payload.role,
        action: "CLINIC_CREATED",
        section: `Clinic (${(newClinic as any).name || (newClinic as any)._id})`,
        previousValue: null,
        updatedValue: { name: (newClinic as any).name },
      });
    }

    return NextResponse.json(
      { success: true, message: "Clinic created successfully.", data: newClinic },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to create clinic." },
      { status: 400 }
    );
  }
}
