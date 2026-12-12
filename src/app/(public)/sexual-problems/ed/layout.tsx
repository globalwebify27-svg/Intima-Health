import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Erectile Dysfunction Care | Kelkar Manas Health Clinic",
  description:
    "Confidential clinical evaluation and personalized care for erectile dysfunction at Kelkar Manas Health Clinic, Pune.",
};

export default function EdLayout({ children }: { children: React.ReactNode }) {
  return children;
}
