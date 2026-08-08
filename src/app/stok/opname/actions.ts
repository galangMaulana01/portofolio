"use server";

import { redirect } from "next/navigation";
import { startOpnameSession } from "@/lib/stok/opname";

export async function startOpnameSessionAction(formData: FormData) {
  const label = String(formData.get("label") ?? "").trim();
  const sessionId = await startOpnameSession(label || null);
  redirect(`/stok/opname/${sessionId}`);
}
