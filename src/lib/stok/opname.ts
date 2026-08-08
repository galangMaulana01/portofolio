import { supabaseServer } from "@/lib/supabase/server";
import type { OpnameLine, OpnameSession } from "./types";

export async function startOpnameSession(label?: string | null): Promise<string> {
  const sb = supabaseServer();
  const { data, error } = await sb.rpc("start_opname_session", { p_label: label ?? null });
  if (error) throw error;
  return data;
}

export async function listOpnameSessions(): Promise<OpnameSession[]> {
  const sb = supabaseServer();
  const { data, error } = await sb
    .from("opname_sessions")
    .select("*")
    .order("started_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getOpnameSession(sessionId: string): Promise<{
  session: OpnameSession;
  lines: (OpnameLine & { product_sku: string; product_name: string; batch_code: string; expiry_date: string | null })[];
}> {
  const sb = supabaseServer();
  const { data: session, error } = await sb
    .from("opname_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();
  if (error) throw error;

  const { data: lines, error: linesError } = await sb
    .from("opname_lines")
    .select("*, products(sku, name), batches(batch_code, expiry_date)")
    .eq("session_id", sessionId)
    .order("created_at");
  if (linesError) throw linesError;

  return {
    session,
    lines: lines.map((line) => ({
      ...line,
      product_sku: line.products.sku,
      product_name: line.products.name,
      batch_code: line.batches.batch_code,
      expiry_date: line.batches.expiry_date,
    })),
  };
}

export async function setCountedQty(lineId: string, countedQty: number): Promise<void> {
  const sb = supabaseServer();
  const { error } = await sb
    .from("opname_lines")
    .update({ counted_qty: countedQty })
    .eq("id", lineId);
  if (error) throw error;
}

export async function applyOpnameSession(sessionId: string): Promise<void> {
  const sb = supabaseServer();
  const { error } = await sb.rpc("apply_opname_session", { p_session_id: sessionId });
  if (error) throw error;
}
