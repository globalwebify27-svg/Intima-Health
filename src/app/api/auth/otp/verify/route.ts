import { NextResponse } from "next/server";
import { connectDB } from "@/db/connect";
import { PatientModel } from "@/modules/patients/schema";
import { OtpModel } from "@/modules/auth/otp";
import { UserModel } from "@/modules/auth/schema";
import { signJwt } from "@/lib/jwt";

export const dynamic = 'force-dynamic';


export async function POST(req: Request) {
  try {
    await connectDB();
    const { phone, otp, name } = await req.json();

    if (!phone || !otp) {
      return NextResponse.json({ success: false, message: "Phone and verification code are required." }, { status: 400 });
    }

    const digits = phone.replace(/\D/g, "");
    const last10 = digits.slice(-10);

    const staticPhone = (process.env.STATIC_TEST_PHONE || "9999999999").replace(/\D/g, "").slice(-10);
    const staticOtp = process.env.STATIC_TEST_OTP || "123456";
    const isStaticTestLogin = staticPhone.length === 10 && last10 === staticPhone && otp === staticOtp;

    // Find OTP record (bypass DB OTP check if matching static test phone & OTP)
    const otpRecord = await OtpModel.findOne({ phone: last10 }).exec();
    if (!isStaticTestLogin) {
      if (!otpRecord) {
        return NextResponse.json({ success: false, message: "Code expired or not found. Please request a new code." }, { status: 400 });
      }

      if (otpRecord.code !== otp) {
        return NextResponse.json({ success: false, message: "Invalid verification code." }, { status: 400 });
      }
    }

    // Find patient profile
    const patient = await PatientModel.findOne({ 
      phone: new RegExp(last10 + '$') 
    }).exec();

    if (!patient) {
      return NextResponse.json({ success: false, message: "Patient profile not found." }, { status: 404 });
    }

    // Update patient name if provided
    if (name && typeof name === "string" && name.trim()) {
      patient.name = name.trim();
      await patient.save();
    }

    // Clean up OTP record
    if (otpRecord) {
      await OtpModel.deleteOne({ _id: otpRecord._id });
    }

    // Find or create User credential record
    let user;
    if (patient.email) {
      user = await UserModel.findOne({ $or: [{ patientId: patient._id }, { email: patient.email }] }).exec();
    } else {
      user = await UserModel.findOne({ patientId: patient._id }).exec();
    }

    if (!user) {
      user = await UserModel.create({
        name: patient.name,
        email: patient.email || `${last10}@noemail-intima.com`,
        passwordHash: `OTP_LOGIN_ONLY_${Math.random()}`,
        role: "PATIENT",
        status: "Active",
        patientId: patient._id
      });
    } else {
      if (name && typeof name === "string" && name.trim()) {
        user.name = patient.name;
      }
      if (!user.patientId) {
        user.patientId = patient._id;
      }
      await user.save();
    }

    // Generate JWT
    const token = signJwt({
      userId: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    });

    const response = NextResponse.json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        patientId: patient._id
      }
    });

    // Set cookie
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 86400 // 1 day
    });

    return response;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to verify code." },
      { status: 500 }
    );
  }
}
