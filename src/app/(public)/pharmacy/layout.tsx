import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Clinic Pharmacy | Kelkar Manas Health Clinic",
  description:
    "Order prescribed medications and wellness products directly from Kelkar Manas Health Clinic Pharmacy.",
};

export default function PharmacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
