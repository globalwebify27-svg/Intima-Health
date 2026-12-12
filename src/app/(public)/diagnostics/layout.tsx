import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Diagnostics & Lab Services | Kelkar Manas Health Clinic",
  description:
    "Confidential diagnostic evaluations and laboratory screening services at Kelkar Manas Health Clinic.",
};

export default function DiagnosticsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
