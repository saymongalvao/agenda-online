import type { Metadata } from "next";
import { CancelPage } from "@/components/cancel-page";

export const metadata: Metadata = { title: "Cancelar horário", robots: { index: false, follow: false } };

export default function Page() {
  return <CancelPage />;
}
