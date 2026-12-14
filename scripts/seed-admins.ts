import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

const ADMINS = [
  {
    name: "Deepak Kelkar",
    email: process.env.MAIN_ADMIN_EMAIL || "deepak.kelkar@kelkarmanasclinic.com",
    password: process.env.MAIN_ADMIN_PASSWORD || "Deepak@Admin2026!",
  },
  {
    name: "Anand Kelkar",
    email: process.env.ANAND_ADMIN_EMAIL || "anand.kelkar@kelkarmanasclinic.com",
    password: process.env.ANAND_ADMIN_PASSWORD || "Anand@Admin2026!",
  },
];

async function seedAdmins() {
  const { connectDB } = await import("../src/db/connect");
  const { UserModel, hashPassword } = await import("../src/modules/auth/schema");
  await connectDB();

  for (const admin of ADMINS) {
    const existing = await UserModel.findOne({ email: admin.email });
    if (existing) {
      await UserModel.updateOne(
        { _id: existing._id },
        { $set: { name: admin.name, role: "SUPER_ADMIN", status: "Active" } }
      );
      console.log(`Updated SUPER_ADMIN: ${admin.name} (${admin.email})`);
    } else {
      await UserModel.create({
        name: admin.name,
        email: admin.email,
        passwordHash: hashPassword(admin.password),
        role: "SUPER_ADMIN",
        status: "Active",
      });
      console.log(`Created SUPER_ADMIN: ${admin.name} (${admin.email})`);
    }
  }

  process.exit(0);
}

seedAdmins().catch((err) => {
  console.error("Failed to seed admins:", err);
  process.exit(1);
});
