import { createClient } from '@supabase/supabase-js';
import { diasACompletar, hoyISO, tipoProgramado } from './logic.js';
import { demo, demoAuth } from './demo.js';

const DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');

// Datos públicos por diseño: la seguridad la dan las reglas por fila de la base.
const URL = 'https://enwfocqbtyzvrdukhpbs.supabase.co';
const KEY = 'sb_publishable_hZ0eOcBqU_b4kbaM4IDErg_BLdVXz28';
const DOMINIO = 'racha.local';
const SUFIJO = '::racha'; // Supabase pide un largo mínimo; la app lo agrega siempre, el usuario no lo ve.

const cliente = createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'racha-sesion' },
});
export const sb = DEMO ? { auth: demoAuth } : cliente;

export const normalizarUsuario = (u) => String(u ?? '').trim().toLowerCase();

export async function iniciarSesion(usuario, contrasena) {
  const { error } = await sb.auth.signInWithPassword({
    email: `${normalizarUsuario(usuario)}@${DOMINIO}`,
    password: contrasena + SUFIJO,
  });
  if (error) throw new Error(/invalid/i.test(error.message) ? 'Usuario o contraseña incorrectos.' : 'No se pudo entrar. Probá de nuevo.');
}

export async function crearCuenta(usuario, contrasena) {
  const { error } = await sb.functions.invoke('crear-cuenta', { body: { usuario: normalizarUsuario(usuario), contrasena } });
  if (error) {
    let msg = 'No se pudo crear la cuenta.';
    try { msg = (await error.context.json()).error || msg; } catch { /* sin cuerpo */ }
    throw new Error(msg);
  }
  await iniciarSesion(usuario, contrasena);
}

export const cerrarSesion = () => sb.auth.signOut();

function revisar({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Trae todo lo del usuario. Con pocos datos alcanza; más adelante se pagina.
async function cargarTodo_real() {
  const [ejercicios, registros, dias, perfil, rutinas, deportes] = await Promise.all([
    sb.from('ejercicios').select('*').order('id').then(revisar),
    sb.from('registros').select('*').order('fecha').order('id').then(revisar),
    sb.from('dias').select('*').order('fecha').then(revisar),
    sb.from('perfiles').select('usuario, es_admin').maybeSingle().then(revisar),
    sb.from('rutinas').select('*, pasos:rutina_pasos(*)').order('orden').order('nombre').then(revisar),
    sb.from('otros_deportes').select('*').order('fecha').order('id').then(revisar),
  ]);
  for (const r of rutinas) r.pasos.sort((a, b) => a.orden - b.orden);
  return { ejercicios, registros, dias, rutinas, deportes, usuario: perfil?.usuario ?? '', esAdmin: !!perfil?.es_admin };
}

// Al abrir: completa los días anteriores sin fila (los vacíos quedan "sin actividad").
async function completarDiasVacios_real({ registros, dias }) {
  const fechas = [...registros.map((r) => r.fecha), ...dias.map((d) => d.fecha)].sort();
  const filas = diasACompletar({
    primeraFecha: fechas[0],
    hoy: hoyISO(),
    fechasDias: new Set(dias.map((d) => d.fecha)),
    fechasRegistros: new Set(registros.map((r) => r.fecha)),
  });
  if (!filas.length) return 0;
  revisar(await sb.from('dias').upsert(filas, { onConflict: 'usuario_id,fecha', ignoreDuplicates: true }));
  return filas.length;
}

// Guarda (o actualiza) el día, partiendo de lo que ya había.
async function guardarDia_real(fecha, cambios, existente) {
  const base = existente ?? { fecha, tipo_dia: tipoProgramado(fecha), entrene: false };
  const fila = {
    fecha,
    tipo_dia: base.tipo_dia,
    entrene: base.entrene,
    nivel: base.nivel ?? null,
    motivo: base.motivo ?? null,
    deporte: base.deporte ?? null,
    cansancio: base.cansancio ?? null,
    hombro: base.hombro ?? false,
    notas: base.notas ?? null,
    ...cambios,
    sin_actividad: false,
    actualizado: new Date().toISOString(),
  };
  revisar(await sb.from('dias').upsert(fila, { onConflict: 'usuario_id,fecha' }));
}

async function guardarRegistros_real(filas) {
  if (!filas.length) return;
  revisar(await sb.from('registros').insert(filas));
}

// Reemplaza las cargas de un ejercicio: primero inserta las nuevas y después borra las viejas,
// así si algo falla no se pierde lo que había.
async function reemplazarCargas_real(idsViejos, filasNuevas) {
  if (filasNuevas.length) revisar(await sb.from('registros').insert(filasNuevas));
  if (idsViejos.length) revisar(await sb.from('registros').delete().in('id', idsViejos));
}

// Otro deporte: varios por día. Con id actualiza, sin id crea.
async function guardarDeporte_real({ id, fecha, deporte, cansancio }) {
  if (id) revisar(await sb.from('otros_deportes').update({ deporte, cansancio }).eq('id', id));
  else revisar(await sb.from('otros_deportes').insert({ fecha, deporte, cansancio }));
}
async function borrarDeporte_real(id) {
  revisar(await sb.from('otros_deportes').delete().eq('id', id));
}

async function borrarRegistro_real(id) {
  revisar(await sb.from('registros').delete().eq('id', id));
}

// Admin: las funciones de la base comprueban que quien llama sea admin.
const listarUsuarios_real = async () => revisar(await sb.rpc('admin_usuarios'));
const activarUsuario_real = async (id, activar) => { revisar(await sb.rpc('admin_activar', { objetivo: id, activar })); };
const borrarUsuario_real = async (id) => { revisar(await sb.rpc('admin_borrar', { objetivo: id })); };
export const listarUsuarios = DEMO ? demo.listarUsuarios : listarUsuarios_real;
export const activarUsuario = DEMO ? demo.activarUsuario : activarUsuario_real;
export const borrarUsuario = DEMO ? demo.borrarUsuario : borrarUsuario_real;

export const cargarTodo = DEMO ? demo.cargarTodo : cargarTodo_real;
export const completarDiasVacios = DEMO ? demo.completarDiasVacios : completarDiasVacios_real;
export const guardarDia = DEMO ? demo.guardarDia : guardarDia_real;
export const guardarRegistros = DEMO ? demo.guardarRegistros : guardarRegistros_real;
export const borrarRegistro = DEMO ? demo.borrarRegistro : borrarRegistro_real;
export const reemplazarCargas = DEMO ? demo.reemplazarCargas : reemplazarCargas_real;
export const guardarDeporte = DEMO ? demo.guardarDeporte : guardarDeporte_real;
export const borrarDeporte = DEMO ? demo.borrarDeporte : borrarDeporte_real;
