import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { SettingModel } from "@/modules/system/schema";
import { verifyJwt } from "@/lib/jwt";
import { recordAuditFromSession } from "@/lib/audit";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDB();
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token || !verifyJwt(token)) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    const [
      apiKeySetting, 
      banerPlaceSetting, 
      bhosariPlaceSetting,
      integrationModeSetting,
      banerWidgetSetting,
      bhosariWidgetSetting
    ] = await Promise.all([
      SettingModel.findOne({ key: "google_places_api_key" }).lean(),
      SettingModel.findOne({ key: "google_place_id_baner" }).lean(),
      SettingModel.findOne({ key: "google_place_id_bhosari" }).lean(),
      SettingModel.findOne({ key: "reviews_integration_mode" }).lean(),
      SettingModel.findOne({ key: "reviews_widget_baner" }).lean(),
      SettingModel.findOne({ key: "reviews_widget_bhosari" }).lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        integrationMode: integrationModeSetting?.value || "WIDGET",
        banerWidgetKey: banerWidgetSetting?.value || "vbRfq6eTaBSP9BYFv0pQxguc",
        bhosariWidgetKey: bhosariWidgetSetting?.value || "",
        apiKey: apiKeySetting?.value || process.env.GOOGLE_PLACES_API_KEY || "",
        banerPlaceId: banerPlaceSetting?.value || process.env.GOOGLE_PLACE_ID_BANER || "ChIJBUovIfG_wjsR2D0_8I_81VM",
        bhosariPlaceId: bhosariPlaceSetting?.value || process.env.GOOGLE_PLACE_ID_BHOSARI || "",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load Google Reviews settings.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await connectDB();
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const payload = token ? verifyJwt(token) : null;
    if (!payload || (payload.role !== "SUPER_ADMIN" && payload.role !== "ADMIN")) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const { 
      integrationMode = "WIDGET",
      banerWidgetKey = "",
      bhosariWidgetKey = "",
      apiKey = "", 
      banerPlaceId = "", 
      bhosariPlaceId = "" 
    } = body;

    await Promise.all([
      SettingModel.findOneAndUpdate(
        { key: "reviews_integration_mode" },
        { value: integrationMode.trim(), description: "Google Reviews integration method (WIDGET or PLACES_API)" },
        { upsert: true, new: true }
      ),
      SettingModel.findOneAndUpdate(
        { key: "reviews_widget_baner" },
        { value: banerWidgetKey.trim(), description: "Third-party widget key or embed code for Baner Clinic" },
        { upsert: true, new: true }
      ),
      SettingModel.findOneAndUpdate(
        { key: "reviews_widget_bhosari" },
        { value: bhosariWidgetKey.trim(), description: "Third-party widget key or embed code for Bhosari Clinic" },
        { upsert: true, new: true }
      ),
      SettingModel.findOneAndUpdate(
        { key: "google_places_api_key" },
        { value: apiKey.trim(), description: "Google Places API key for real-time reviews" },
        { upsert: true, new: true }
      ),
      SettingModel.findOneAndUpdate(
        { key: "google_place_id_baner" },
        { value: banerPlaceId.trim(), description: "Google Place ID for Kelkar Manas Baner Clinic" },
        { upsert: true, new: true }
      ),
      SettingModel.findOneAndUpdate(
        { key: "google_place_id_bhosari" },
        { value: bhosariPlaceId.trim(), description: "Google Place ID for Kelkar Manas Bhosari Clinic" },
        { upsert: true, new: true }
      ),
    ]);

    await recordAuditFromSession({
      action: "SETTING_UPDATED",
      section: "Website Settings (Google Reviews)",
      updatedValue: { integrationMode: integrationMode.trim() },
    });

    return NextResponse.json({
      success: true,
      message: "Google Places integration settings saved successfully.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update Google Reviews settings.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

