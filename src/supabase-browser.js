import { createClient } from "@supabase/supabase-js";

// Preserve the browser API expected by public/index.html while bundling the
// official Supabase client into a same-origin static asset.
if (typeof window !== "undefined") {
  window.supabase = { createClient };
}
