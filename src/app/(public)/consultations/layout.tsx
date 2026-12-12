import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Doctor Consultations | Kelkar Manas Health Clinic",
  description:
    "Book confidential in-clinic consultations with experienced psychiatrists, psychologists, and sexologists at Kelkar Manas Health Clinic.",
};

export default function ConsultationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
