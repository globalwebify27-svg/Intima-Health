import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { PlatformServicesService } from "@/modules/services/service";
import { recordAuditFromSession } from "@/lib/audit";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await connectDB();
    const body = await req.json();
    const updatedService = await PlatformServicesService.updateService(id, body);
    await recordAuditFromSession({
      action: "SERVICE_UPDATED",
      section: `Platform Service (${(updatedService as any)?.name || id})`,
    });
    
    return NextResponse.json(
      { success: true, message: "Service updated successfully.", data: updatedService },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to update service." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await connectDB();
    await PlatformServicesService.deleteService(id);
    await recordAuditFromSession({
      action: "SERVICE_DELETED",
      section: `Platform Service (${id})`,
    });
    
    return NextResponse.json(
      { success: true, message: "Service deleted successfully." },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to delete service." },
      { status: 400 }
    );
  }
}
