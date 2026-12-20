import { createClient } from "@supabase/supabase-js";

// Bundle the Supabase client into the app so Android does not load it from a CDN.
window.supabase = { createClient };
