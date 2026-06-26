import { createClient as createSbClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Client com SERVICE ROLE — ignora RLS. Use SOMENTE no servidor
 * (webhooks de integração, jobs/cron). Nunca importar em Client Components.
 */
export function createAdminClient() {
  return createSbClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
