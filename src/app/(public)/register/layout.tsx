import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Patient Registration | Kelkar Manas Health Clinic",
  description:
    "Create your Kelkar Manas Health Clinic patient account to book appointments and access your medical records.",
};

export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
