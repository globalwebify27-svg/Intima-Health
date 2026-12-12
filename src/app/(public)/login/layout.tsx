import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Patient Login | Kelkar Manas Health Clinic",
  description:
    "Sign in to your Kelkar Manas Health Clinic patient portal to view appointments, digital prescriptions, and orders.",
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
