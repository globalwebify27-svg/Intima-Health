import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sexual Health & Wellness Treatments | Kelkar Manas Health Clinic",
  description:
    "Confidential, evidence-based medical and psychological care for sexual health concerns at Kelkar Manas Health Clinic.",
  keywords: [
    "sexual health clinic Pune",
    "sexologist Pune",
    "confidential sexual health care",
    "Kelkar Manas Health Clinic",
  ],
};

export default function SexualProblemsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
