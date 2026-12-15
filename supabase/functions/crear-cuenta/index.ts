import { createClient } from "npm:@supabase/supabase-js@2";

// Alta de usuario sin mail: crea la cuenta ya confirmada, guarda el perfil y la contraseña visible para el admin.
// Desplegada con verify_jwt = false (es el alta pública; valida sus propios datos).
const SUFIJO = "::racha"; // la app lo agrega siempre para superar el largo mínimo de Supabase
const DOMINIO = "racha.local";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function responder(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder(405, { error: "Método no permitido" });

  let datos: { usuario?: string; contrasena?: string };
  try { datos = await req.json(); } catch { return responder(400, { error: "Pedido inválido" }); }

  const usuario = String(datos.usuario ?? "").trim().toLowerCase();
  const contrasena = String(datos.contrasena ?? "");
  if (!/^[a-z0-9._-]{2,30}$/.test(usuario)) {
    return responder(400, { error: "El usuario va de 2 a 30 caracteres: letras sin acento, números, punto, guion o guion bajo." });
  }
  if (contrasena.length < 1 || contrasena.length > 64) {
    return responder(400, { error: "Escribí una contraseña." });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: existe } = await admin.from("perfiles").select("id").eq("usuario", usuario).maybeSingle();
  if (existe) return responder(409, { error: "Ese usuario ya existe." });

  const { data: creado, error } = await admin.auth.admin.createUser({
    email: `${usuario}@${DOMINIO}`,
    password: contrasena + SUFIJO,
    email_confirm: true,
    user_metadata: { usuario },
  });
  if (error || !creado.user) {
    const msg = /already|registered|exists/i.test(error?.message ?? "") ? "Ese usuario ya existe." : "No se pudo crear la cuenta.";
    return responder(400, { error: msg, detalle: error?.message });
  }

  const id = creado.user.id;
  const p = await admin.from("perfiles").insert({ id, usuario });
  const c = await admin.from("credenciales").insert({ usuario_id: id, usuario, contrasena });
  if (p.error || c.error) {
    await admin.auth.admin.deleteUser(id);
    return responder(500, { error: "No se pudo crear la cuenta.", detalle: p.error?.message ?? c.error?.message });
  }
  return responder(200, { ok: true, usuario });
});
