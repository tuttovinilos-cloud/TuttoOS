// Crea la clave de cada persona. No guarda claves: las cifra Supabase Auth.
import { createClient } from "npm:@supabase/supabase-js@2";
const ORIGENES = ["https://www.tuttovinilos.com", "https://tuttovinilos.com"];
const COMANDA = "https://ujfdsabypflseijatxba.supabase.co", LLAVE_COMANDA = "sb_publishable_CiZo8xFKkaT7mdRrQUYxuQ_48F6Vx3w";
const llaves = (n: string, v: string) => { try { const j = JSON.parse(Deno.env.get(n) ?? ""); if (j?.default) return j.default as string; } catch { /* llaves antiguas */ } return Deno.env.get(v) ?? ""; };
const mala = (c: string) => c.length < 10 || c.length > 100 || /^\d+$/.test(c) || new Set(c).size < 5;

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "", cab = { "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0], "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  const di = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: cab });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cab });
  if (req.method !== "POST") return di({ error: "No permitido" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!, sin = { auth: { persistSession: false, autoRefreshToken: false } };
    const admin = createClient(url, llaves("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), sin);
    const srv = async (f: string, a: Record<string, unknown> = {}) => { const { data, error } = await admin.rpc(f, a); if (error) throw error; return data; };
    const c = await req.json().catch(() => ({})), clave = String(c.clave ?? ""), t = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
    if (mala(clave)) return di({ error: "La clave debe tener al menos 10 caracteres, con letras." }, 400);
    const crear = async (persona: string, usuario: string, uid: string | null, autor?: string) => {
      const email = `${usuario}@equipo.tuttovinilos.com`;
      if (uid) { const { error } = await admin.auth.admin.updateUserById(uid, { password: clave }); if (error) throw error; }
      else { const { data, error } = await admin.auth.admin.createUser({ email, password: clave, email_confirm: true }); if (error) throw error; uid = data.user.id; }
      await srv("srv_vincular", { persona, cuenta: uid, usuario, ...(autor ? { autor } : {}) });
      return email;
    };
    const dar = async (persona: string, usuario: string, uid: string | null) => {
      const email = await crear(persona, usuario, uid);
      const { data, error } = await createClient(url, llaves("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), sin).auth.signInWithPassword({ email, password: clave });
      if (error || !data.session) throw error ?? new Error("sin sesión");
      const s = data.session; return { access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in };
    };

    if (c.accion === "primera") {
      const v = await srv("srv_primera"); if (v.error) return di(v, 403);
      const r = await fetch(`${COMANDA}/functions/v1/comanda-login`, { method: "POST", headers: { apikey: LLAVE_COMANDA, "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", nombre: t(c.nombre, 60), clave: t(c.pin, 60) }) });
      const k = await r.json().catch(() => ({})), bien = !!k?.session?.access_token && k?.operador?.puede_configuracion === true;
      await srv("srv_intento", { clase: "primera", ok: bien });
      if (!bien) return di({ error: k?.session ? "Solo el administrador puede hacer esto." : "Nombre o PIN de Comanda incorrectos." }, 401);
      const usuario = t(c.nombre, 60).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
      return di({ session: await dar("admin", usuario, null), usuario, comanda: k.session.access_token });
    }
    if (c.accion === "activar") {
      const v = await srv("srv_canjear", { usuario: t(c.usuario, 60), codigo: t(c.codigo, 30) }); if (v.error) return di(v, 401);
      return di({ session: await dar(v.id, v.usuario, v.uid), usuario: v.usuario });
    }
    // El administrador le pone la clave a alguien. No se devuelve la sesión de esa persona.
    if (c.accion === "poner") {
      const { data } = await admin.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
      if (!data?.user) return di({ error: "Tu sesión terminó. Entra otra vez." }, 401);
      const v = await srv("srv_poner", { cuenta: data.user.id, persona: t(c.persona, 60) }); if (v.error) return di(v, 403);
      await crear(v.id, v.usuario, v.uid, v.autor);
      return di({ ok: true });
    }
    return di({ error: "No permitido" }, 400);
  } catch (e) { console.error("acceso", (e as Error)?.message); return di({ error: "No se pudo completar. Intenta de nuevo." }, 500); }
});
