import type { Metadata } from "next";
import { SetupApp } from "@/components/admin/setup-app";

export const metadata: Metadata = { title: "Configuração inicial", robots: { index: false, follow: false } };

export default function SetupPage() {
  return <SetupApp />;
}
