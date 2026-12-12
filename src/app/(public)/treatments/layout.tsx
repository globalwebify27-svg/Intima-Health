import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mental & Sexual Health Treatments | Kelkar Manas Health Clinic",
  description:
    "Explore evidence-based psychiatric, psychological, and sexual health treatments at Kelkar Manas Health Clinic in Pune.",
  keywords: [
    "mental health treatments Pune",
    "psychiatric care",
    "depression anxiety OCD treatment",
    "Kelkar Manas Health Clinic",
  ],
};

export default function TreatmentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
