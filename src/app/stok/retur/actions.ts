"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { resolveReturn } from "@/lib/stok/returns";
import type { ReturnCondition } from "@/lib/stok/types";

export async function resolveReturnAction(formData: FormData) {
  const returnId = String(formData.get("return_id") ?? "");
  const condition = String(formData.get("condition") ?? "") as ReturnCondition;

  if (!returnId || !["SELLABLE", "DAMAGED", "LOST"].includes(condition)) {
    redirect("/stok/retur?error=" + encodeURIComponent("Kondisi retur tidak valid"));
  }

  try {
    await resolveReturn(returnId, condition);
  } catch (e) {
    redirect("/stok/retur?error=" + encodeURIComponent((e as Error).message));
  }

  revalidatePath("/stok");
  revalidatePath("/stok/retur");
}
