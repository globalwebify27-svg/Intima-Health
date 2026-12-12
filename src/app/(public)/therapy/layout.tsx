import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Psychotherapy & Counselling | Kelkar Manas Health Clinic",
  description:
    "Structured psychotherapy, CBT, and confidential counselling services at Kelkar Manas Health Clinic in Bhosari and Baner, Pune.",
};

export default function TherapyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
