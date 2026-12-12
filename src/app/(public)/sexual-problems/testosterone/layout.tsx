import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Low Testosterone & Hormonal Care | Kelkar Manas Health Clinic",
  description:
    "Clinical evaluation and specialist guidance for low testosterone and male hormonal health at Kelkar Manas Health Clinic.",
};

export default function TestosteroneLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
