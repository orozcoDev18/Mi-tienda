import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

function getSupabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || "";
}

function getSupabaseKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
}

let client: SupabaseClient | null = null;

function isServer() {
  return typeof window === "undefined";
}

export function createClient(): SupabaseClient {
  if (client) return client;
  if (isServer()) return {} as SupabaseClient;
  const url = getSupabaseUrl();
  const key = getSupabaseKey();
  if (!url || !key || url === "your_supabase_url" || key === "your_supabase_anon_key") {
    return {} as SupabaseClient;
  }
  client = createBrowserClient(url, key);
  return client;
}

export async function getStoreId(): Promise<string | null> {
  if (isServer()) return null;
  const supabase = createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("stores").select("id").limit(1).single();
  return (data as { id: string } | null)?.id ?? null;
}
