import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Clinical Research & Insights | Kelkar Manas Health Clinic",
  description:
    "Read evidence-based clinical research, mental health studies, and medical insights from Kelkar Manas Health Clinic.",
};

export default function ResearchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
