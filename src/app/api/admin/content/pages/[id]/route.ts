import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { PageModel } from "@/modules/cms/schema";
import { verifyJwt } from "@/lib/jwt";
import { cookies } from "next/headers";
import { recordAuditFromSession, computeAuditDiff } from "@/lib/audit";

async function isAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return false;
  const payload = verifyJwt(token);
  return payload && payload.role === "SUPER_ADMIN";
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 403 });
    }
    const body = await req.json();
    await connectDB();
    const { id } = await params;
    const prev = await PageModel.findById(id).lean() as any;
    const updated = await PageModel.findByIdAndUpdate(id, body, { new: true });
    if (!updated) return NextResponse.json({ success: false, message: "Page not found" }, { status: 404 });
    const diff = computeAuditDiff(prev, body);
    await recordAuditFromSession({
      action: "PAGE_UPDATED",
      section: `Page (${updated.title || updated._id})`,
      previousValue: diff.previousValue,
      updatedValue: diff.updatedValue,
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 403 });
    }
    await connectDB();
    const deleted = await PageModel.findByIdAndUpdate((await params).id, { deletedAt: new Date() }, { new: true });
    if (!deleted) return NextResponse.json({ success: false, message: "Page not found" }, { status: 404 });
    await recordAuditFromSession({
      action: "PAGE_DELETED",
      section: `Page (${deleted.title || deleted._id})`,
    });
    return NextResponse.json({ success: true, data: deleted });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
