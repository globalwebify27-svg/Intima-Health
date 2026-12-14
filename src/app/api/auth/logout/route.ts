import { NextResponse } from "next/server";
import { recordAuditFromSession } from "@/lib/audit";

export const dynamic = 'force-dynamic';


export async function POST() {
  try {
    await recordAuditFromSession({
      action: "LOGOUT",
      section: "Authentication",
      details: "User logged out",
    });

    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully.",
    });

    // Clear the token cookie
    response.cookies.set("token", "", {
      httpOnly: true,
      expires: new Date(0), // Expire immediately
      path: "/",
    });

    return response;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Logout failed." },
      { status: 500 }
    );
  }
}
export async function GET() {
  return POST();
}
