import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Book an Appointment | Kelkar Manas Health Clinic",
  description:
    "Schedule an in-clinic appointment with our specialists at Kelkar Manas Health Clinic in Bhosari or Baner, Pune.",
};

export default function BookingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
