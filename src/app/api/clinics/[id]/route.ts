import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { ClinicService } from "@/modules/clinics/service";
import { cookies } from "next/headers";
import { verifyJwt } from "@/lib/jwt";
import { logAuditEvent } from "@/lib/audit";
import { UserModel } from "@/modules/auth/schema";

export const dynamic = 'force-dynamic';


interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;
    const clinic = await ClinicService.getClinicById(id);
    if (!clinic) {
      return NextResponse.json({ success: false, message: "Clinic not found." }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      message: "Clinic retrieved successfully.",
      data: clinic,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to retrieve clinic." },
      { status: 400 }
    );
  }
}

export async function PUT(request: Request, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;
    const body = await request.json();
    const prev = await ClinicService.getClinicById(id) as any;
    const updated = await ClinicService.updateClinic(id, body);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Clinic not found or could not be updated." },
        { status: 404 }
      );
    }

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const payload = token ? verifyJwt(token) : null;
    if (payload) {
      const actor = await UserModel.findById(payload.userId).select("name role").lean() as any;
      await logAuditEvent({
        userId: payload.userId,
        userName: actor?.name || payload.name || "Admin",
        userRole: actor?.role || payload.role,
        action: "CLINIC_UPDATED",
        section: `Clinic (${(updated as any).name || id})`,
        previousValue: prev ? { name: prev.name, status: prev.status } : null,
        updatedValue: { name: (updated as any).name, status: (updated as any).status },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Clinic updated successfully.",
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to update clinic." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    await connectDB();
    const { id } = await params;
    await ClinicService.deleteClinic(id);
    return NextResponse.json({
      success: true,
      message: "Clinic deleted successfully.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to delete clinic." },
      { status: 400 }
    );
  }
}
