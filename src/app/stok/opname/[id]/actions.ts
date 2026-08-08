"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { applyOpnameSession, setCountedQty } from "@/lib/stok/opname";

export async function saveCountsAction(sessionId: string, formData: FormData) {
  const updates: Promise<void>[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty_")) continue;
    const lineId = key.slice(4);
    const qty = Number(value);
    if (Number.isFinite(qty) && String(value).trim() !== "") {
      updates.push(setCountedQty(lineId, qty));
    }
  }
  await Promise.all(updates);
  revalidatePath(`/stok/opname/${sessionId}`);
}

export async function applyOpnameSessionAction(sessionId: string) {
  try {
    await applyOpnameSession(sessionId);
  } catch (e) {
    redirect(`/stok/opname/${sessionId}?error=` + encodeURIComponent((e as Error).message));
  }
  revalidatePath("/stok");
  revalidatePath(`/stok/opname/${sessionId}`);
  revalidatePath("/stok/opname");
}
