import { createClient } from "@supabase/supabase-js";
const sb = createClient("https://wniuqmyiteucicslacqi.supabase.co", process.env.SUPABASE_SERVICE_KEY);
const r = await sb.from("monitor_state").upsert({ id: 1, last_block: 26635700, updated_at: new Date().toISOString() });
console.log("upsert:", JSON.stringify(r.error || "ok"));
const q = await sb.from("monitor_state").select("*");
console.log("read:", JSON.stringify(q.data));
