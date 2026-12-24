import { sql } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() { try { await sql("select 1"); return new Response("ok"); } catch { return new Response("ko", { status: 500 }); } }
