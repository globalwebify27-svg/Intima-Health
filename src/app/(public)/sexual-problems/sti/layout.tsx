import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "STI Screening & Confidential Care | Kelkar Manas Health Clinic",
  description:
    "Private, judgment-free STI screening, counselling, and medical care at Kelkar Manas Health Clinic.",
};

export default function StiLayout({ children }: { children: React.ReactNode }) {
  return children;
}
