import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { PostModel } from "@/modules/cms/schema";
import { UserModel } from "@/modules/auth/schema";
import { verifyJwt } from "@/lib/jwt";
import { logAuditEvent } from "@/lib/audit";
import { cookies } from "next/headers";

async function getAdminPayload() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return null;
  const payload = verifyJwt(token);
  return payload && payload.role === "SUPER_ADMIN" ? payload : null;
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const payload = await getAdminPayload();
    if (!payload) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 403 });
    }
    const body = await req.json();
    await connectDB();
    const { id } = await params;
    const prev = await PostModel.findById(id).lean() as any;
    const updated = await PostModel.findByIdAndUpdate(id, body, { new: true });
    if (!updated) return NextResponse.json({ success: false, message: "Post not found" }, { status: 404 });

    const actor = await UserModel.findById(payload.userId).select("name role").lean() as any;
    await logAuditEvent({
      userId: payload.userId,
      userName: actor?.name || payload.name || "Admin",
      userRole: actor?.role || payload.role,
      action: "BLOG_UPDATED",
      section: `Blog (${updated.title || id})`,
      previousValue: prev ? { title: prev.title, status: prev.status } : null,
      updatedValue: { title: updated.title, status: updated.status },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const payload = await getAdminPayload();
    if (!payload) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 403 });
    }
    await connectDB();
    const { id } = await params;
    const deleted = await PostModel.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true });
    if (!deleted) return NextResponse.json({ success: false, message: "Post not found" }, { status: 404 });

    const actor = await UserModel.findById(payload.userId).select("name role").lean() as any;
    await logAuditEvent({
      userId: payload.userId,
      userName: actor?.name || payload.name || "Admin",
      userRole: actor?.role || payload.role,
      action: "BLOG_DELETED",
      section: `Blog (${deleted.title || id})`,
      previousValue: { title: deleted.title, status: deleted.status },
      updatedValue: { deletedAt: deleted.deletedAt },
    });

    return NextResponse.json({ success: true, data: deleted });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
