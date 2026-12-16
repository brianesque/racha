// Prueba contra Supabase real: reglas por usuario. Uso: node tests/integracion.mjs <archivo-env>
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
const env = Object.fromEntries(readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => l.split('=')));
const URL = 'https://enwfocqbtyzvrdukhpbs.supabase.co', KEY = 'sb_publishable_hZ0eOcBqU_b4kbaM4IDErg_BLdVXz28';
const cli = () => createClient(URL, KEY, { auth: { persistSession: false } });
let fallas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✔' : '✘'} ${msg}`); if (!cond) fallas++; };

const anon = cli();
ok(((await anon.from('registros').select('*')).data ?? []).length === 0, 'sin sesión no se ven registros');
ok(((await anon.from('ejercicios').select('*')).data ?? []).length === 0, 'sin sesión no se ve el catálogo');

const a = cli(); const b = cli();
ok(!(await a.auth.signInWithPassword({ email: `${env.QA_USER}@racha.local`, password: env.QA_PASS + '::racha' })).error, 'login A');
ok(!(await b.auth.signInWithPassword({ email: `${env.QA_USER2}@racha.local`, password: env.QA_PASS2 + '::racha' })).error, 'login B');
ok((await a.auth.signInWithPassword({ email: `${env.QA_USER}@racha.local`, password: 'mala::racha' })).error != null, 'contraseña incorrecta rechazada');
await a.auth.signInWithPassword({ email: `${env.QA_USER}@racha.local`, password: env.QA_PASS + '::racha' });
const idB = (await b.auth.getUser()).data.user.id;

const catalogo = (await a.from('ejercicios').select('*')).data ?? [];
ok(catalogo.length === 54, 'catálogo de 54 ejercicios');
ok(catalogo.every((e) => e.zona), 'todos los ejercicios tienen zona');
const ins = await a.from('registros').insert({ fecha: '2026-12-15', ejercicio_id: 2, repeticiones: 40 }).select().single();
ok(!ins.error, 'A inserta registro');
ok(!(await a.from('dias').upsert({ fecha: '2026-12-15', tipo_dia: 'Entrenamiento', entrene: true }, { onConflict: 'usuario_id,fecha' })).error, 'A guarda día');
ok(((await b.from('registros').select('*')).data ?? []).length === 0, 'B no ve registros de A');
ok(((await b.from('dias').select('*')).data ?? []).length === 0, 'B no ve días de A');
await b.from('registros').delete().eq('id', ins.data.id);
ok(((await a.from('registros').select('*').eq('id', ins.data.id)).data ?? []).length === 1, 'B no puede borrar lo de A');
await b.from('registros').update({ repeticiones: 1 }).eq('id', ins.data.id);
ok((await a.from('registros').select('repeticiones').eq('id', ins.data.id).single()).data?.repeticiones === 40, 'B no puede editar lo de A');
ok(!(await a.from('registros').update({ repeticiones: 45 }).eq('id', ins.data.id)).error, 'A corrige su carga');
ok((await a.from('registros').select('repeticiones').eq('id', ins.data.id).single()).data?.repeticiones === 45, 'la corrección quedó guardada');
await a.from('registros').update({ repeticiones: 40 }).eq('id', ins.data.id);
ok((await a.from('registros').insert({ usuario_id: idB, fecha: '2026-12-15', ejercicio_id: 2, repeticiones: 1 })).error != null, 'A no puede cargar a nombre de B');
ok(((await a.from('credenciales').select('*')).data ?? []).length === 0, 'contraseñas no visibles desde la app');
ok(((await a.from('perfiles').select('*')).data ?? []).length === 1, 'A ve solo su perfil');
const tot = await a.from('totales_dia').select('*');
ok(!tot.error && tot.data.length === 1 && tot.data[0].repeticiones === 40, 'vista de totales respeta al usuario');
ok((await a.from('registros').insert({ fecha: '2026-12-15', ejercicio_id: 99, repeticiones: 1 })).error != null, 'ejercicio inexistente rechazado');

// rutinas
const comunes = (await a.from('rutinas').select('*, pasos:rutina_pasos(*)').is('usuario_id', null)).data ?? [];
ok(comunes.some((r) => r.nombre === 'Mínima de 5 minutos' && r.pasos.length === 3), 'A ve la rutina mínima común con sus pasos');
ok((await a.from('rutinas').insert({ nombre: 'trucha común' })).error != null, 'A no puede crear rutinas comunes');
const idA = (await a.auth.getUser()).data.user.id;
const propia = await a.from('rutinas').insert({ usuario_id: idA, nombre: 'qa rutina' }).select().single();
ok(!propia.error, 'A crea su propia rutina');
ok(((await b.from('rutinas').select('*').eq('id', propia.data?.id ?? 0)).data ?? []).length === 0, 'B no ve la rutina de A');
ok((await b.from('rutina_pasos').insert({ rutina_id: propia.data?.id ?? 0, orden: 1, ejercicio_id: 2, repeticiones: 5 })).error != null, 'B no puede agregar pasos a la rutina de A');
await b.from('rutinas').delete().eq('id', comunes[0]?.id ?? 0);
ok(((await a.from('rutinas').select('id').is('usuario_id', null)).data ?? []).length === comunes.length, 'nadie borra las rutinas comunes');
await a.from('rutinas').delete().eq('usuario_id', idA);

// otros deportes: varios por día, solo del dueño
const d1 = await a.from('otros_deportes').insert({ fecha: '2026-12-15', deporte: 'Bici', cansancio: 5 }).select().single();
const d2 = await a.from('otros_deportes').insert({ fecha: '2026-12-15', deporte: 'Fútbol' }).select().single();
ok(!d1.error && !d2.error, 'A carga dos deportes el mismo día');
ok(((await b.from('otros_deportes').select('*').eq('id', d1.data?.id ?? 0)).data ?? []).length === 0, 'B no ve los deportes de A');
await b.from('otros_deportes').delete().eq('id', d1.data?.id ?? 0);
ok(((await a.from('otros_deportes').select('id').eq('fecha', '2026-12-15')).data ?? []).length === 2, 'B no borra los deportes de A');
ok(!(await a.from('otros_deportes').update({ cansancio: 7 }).eq('id', d1.data?.id ?? 0)).error, 'A edita su deporte');
await a.from('otros_deportes').delete().eq('id', d1.data?.id ?? 0);
ok(((await a.from('otros_deportes').select('id').eq('fecha', '2026-12-15')).data ?? []).length === 1, 'A borra su deporte');
await a.from('otros_deportes').delete().gte('id', 0);

// admin: solo Brian (perfiles.es_admin); un usuario común no puede listar, desactivar ni borrar
ok((await a.rpc('soy_admin')).data === false, 'A no es admin');
ok((await a.rpc('admin_usuarios')).error != null, 'A no puede listar usuarios');
await a.rpc('admin_activar', { objetivo: idB, activar: false });
ok(!(await cli().auth.signInWithPassword({ email: `${env.QA_USER2}@racha.local`, password: env.QA_PASS2 + '::racha' })).error, 'A no puede desactivar a B');
ok((await a.rpc('admin_borrar', { objetivo: idB })).error != null, 'A no puede borrar a B');
ok((await anon.rpc('admin_usuarios')).error != null, 'sin sesión no se listan usuarios');

// limpieza
await a.from('registros').delete().gte('id', 0); await a.from('dias').delete().gte('fecha', '2000-01-01');
console.log(fallas ? `${fallas} FALLAS` : 'todo OK'); process.exit(fallas ? 1 : 0);
