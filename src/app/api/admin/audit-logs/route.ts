import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { connectDB } from "@/db/connect";
import { verifyJwt } from "@/lib/jwt";
import { AuditLogModel } from "@/modules/system/schema";
import { UserModel } from "@/modules/auth/schema";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) {
      return NextResponse.json({ success: false, message: "Not authenticated." }, { status: 401 });
    }

    const payload = verifyJwt(token);
    if (!payload || payload.role !== "SUPER_ADMIN") {
      return NextResponse.json({ success: false, message: "Unauthorized. Super Admin access required." }, { status: 403 });
    }

    await connectDB();

    const { searchParams } = new URL(req.url);
    const user = searchParams.get("user")?.trim();
    const role = searchParams.get("role")?.trim();
    const action = searchParams.get("action")?.trim();
    const startDate = searchParams.get("startDate")?.trim();
    const endDate = searchParams.get("endDate")?.trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));

    const filter: Record<string, any> = {};

    if (user) {
      filter.$or = [
        { userName: { $regex: user, $options: "i" } },
        { userId: { $regex: user, $options: "i" } },
      ];
    }

    if (role && role !== "ALL") {
      const usersWithRole = await UserModel.find({ role }).select("_id").lean();
      const roleUserIds = usersWithRole.map((u: any) => u._id.toString());
      const roleOr: any[] = [{ userRole: role }];
      if (roleUserIds.length > 0) {
        roleOr.push({ userId: { $in: roleUserIds } });
      }
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: roleOr }];
        delete filter.$or;
      } else {
        filter.$or = roleOr;
      }
    }

    if (action) {
      filter.action = { $regex: action, $options: "i" };
    }

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLogModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLogModel.countDocuments(filter),
    ]);

    // Enrich any legacy logs missing userName/userRole
    const missingUserIds = Array.from(
      new Set(
        logs
          .filter((l: any) => l.userId && (!l.userName || !l.userRole))
          .map((l: any) => l.userId)
          .filter((id: string) => mongoose.Types.ObjectId.isValid(id))
      )
    );

    const userMap = new Map<string, { name: string; role: string }>();
    if (missingUserIds.length > 0) {
      const users = await UserModel.find({ _id: { $in: missingUserIds } })
        .select("_id name role")
        .lean();
      for (const u of users as any[]) {
        userMap.set(u._id.toString(), { name: u.name, role: u.role });
      }
    }

    const enrichedLogs = logs.map((l: any) => {
      const fallback = l.userId ? userMap.get(l.userId.toString()) : undefined;
      return {
        ...l,
        userName: l.userName || fallback?.name || "System",
        userRole: l.userRole || fallback?.role || "SYSTEM",
      };
    });

    return NextResponse.json({
      success: true,
      data: enrichedLogs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch audit logs.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
