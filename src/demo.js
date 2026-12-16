// Solo en desarrollo (?demo): datos en memoria para revisar pantallas sin backend.
import { hoyISO, sumarDias } from './logic.js';
import { CATALOGO } from '../tests/catalogo.js';

const hoy = hoyISO();
const ZONA = { 1: 'Tren superior', 2: 'Tren superior', 3: 'Core', 4: 'Core', 5: 'Tren inferior', 6: 'Cardio', 7: 'Tren superior', 8: 'Tren superior' };
const zonaDe = (id) => ZONA[id] ?? (id <= 30 ? 'Tren superior' : id <= 38 ? 'Tren inferior' : id <= 43 ? 'Core' : id <= 45 ? 'Cardio' : id <= 48 ? 'Equilibrio' : 'Elongación');
const ejercicios = CATALOGO.map((e) => ({ ...e, zona: zonaDe(e.id) }));
let id = 100;
const r = (dias, ej, rep, seg) => ({ id: id++, fecha: sumarDias(hoy, -dias), ejercicio_id: ej, repeticiones: rep, tiempo_seg: seg, peso_extra_kg: 0, serie: null });
const estado = {
  ejercicios,
  registros: [r(2, 2, 40), r(2, 3, null, 150), r(2, 5, null, 60), r(1, 2, 60), r(1, 3, null, 120), r(1, 5, null, 90), r(1, 7, 7), r(0, 2, 20)],
  dias: [{ fecha: sumarDias(hoy, -3), tipo_dia: 'Otro deporte', deporte: 'Vóley playa', cansancio: 6, entrene: false }],
  deportes: [{ id: 900, fecha: sumarDias(hoy, -3), deporte: 'Vóley playa', cansancio: 6 }],
  usuario: 'demo',
  esAdmin: true,
  rutinas: [
    { id: 1, nombre: 'Mínima de 5 minutos', descripcion: '1 min de plancha, 40 flexiones, 1 min de sentadilla isométrica', lugar: 'Casa', plan: null, para: 'cualquiera', tipo: 'series', minutos: 5, nivel: 'Mínima', orden: 1,
      pasos: [{ id: 1, orden: 1, ejercicio_id: 3, series: 1, tiempo_seg: 60, descanso_seg: 30 }, { id: 2, orden: 2, ejercicio_id: 2, series: 1, repeticiones: 40, descanso_seg: 30 }, { id: 3, orden: 3, ejercicio_id: 5, series: 1, tiempo_seg: 60, descanso_seg: 30 }] },
    { id: 2, nombre: 'Circuito de prueba (demo)', descripcion: '5 dominadas, 10 flexiones', lugar: 'Afuera', plan: 'A', para: 'entrenamiento', tipo: 'circuito', minutos: 10, nivel: 'Completa', orden: 2,
      pasos: [{ id: 4, orden: 1, ejercicio_id: 7, series: 1, repeticiones: 5, descanso_seg: 0 }, { id: 5, orden: 2, ejercicio_id: 2, series: 1, repeticiones: 10, descanso_seg: 0 }] },
    { id: 3, nombre: 'Series de prueba (demo)', descripcion: null, lugar: 'Casa', plan: 'B', para: 'entrenamiento', tipo: 'series', minutos: 8, nivel: 'Completa', orden: 3,
      pasos: [{ id: 6, orden: 1, ejercicio_id: 7, series: 2, repeticiones: 6, descanso_seg: 5 }, { id: 7, orden: 2, ejercicio_id: 3, series: 2, tiempo_seg: 6, descanso_seg: 3 }] },
  ],
};
const sesion = { user: { id: 'demo' } };
export const demoAuth = {
  getSession: async () => ({ data: { session: sesion } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  signOut: async () => {},
};
let usuariosDemo = [
  { id: 'demo', usuario: 'demo', creado: '2026-12-15T15:00:00Z', ultimo_ingreso: '2026-12-16T15:00:00Z', activo: true, es_admin: true, cargas: 8, ultima_carga: hoy },
  { id: 'u2', usuario: 'qa_prueba', creado: '2026-12-15T14:32:00Z', ultimo_ingreso: '2026-12-16T14:02:00Z', activo: true, es_admin: false, cargas: 0, ultima_carga: null },
  { id: 'u3', usuario: 'juan', creado: '2026-12-16T10:00:00Z', ultimo_ingreso: null, activo: false, es_admin: false, cargas: 3, ultima_carga: sumarDias(hoy, -1) },
];
export const demo = {
  listarUsuarios: async () => structuredClone(usuariosDemo),
  activarUsuario: async (uid, activo) => { usuariosDemo = usuariosDemo.map((u) => (u.id === uid ? { ...u, activo } : u)); },
  borrarUsuario: async (uid) => { usuariosDemo = usuariosDemo.filter((u) => u.id !== uid); },
  cargarTodo: async () => structuredClone(estado),
  completarDiasVacios: async () => 0,
  guardarDia: async (fecha, cambios, existente) => {
    estado.dias = estado.dias.filter((d) => d.fecha !== fecha);
    estado.dias.push({ fecha, tipo_dia: 'Descanso', entrene: false, ...existente, ...cambios, sin_actividad: false });
  },
  guardarRegistros: async (filas) => { for (const f of filas) estado.registros.push({ id: id++, ...f }); },
  reemplazarCargas: async (ids, filas) => {
    estado.registros = estado.registros.filter((x) => !ids.includes(x.id));
    for (const f of filas) estado.registros.push({ id: id++, ...f });
  },
  guardarDeporte: async (x) => {
    if (x.id) estado.deportes = estado.deportes.map((y) => (y.id === x.id ? { ...y, ...x } : y));
    else estado.deportes.push({ ...x, id: id++ });
  },
  borrarDeporte: async (did) => { estado.deportes = estado.deportes.filter((y) => y.id !== did); },
  borrarRegistro: async (rid) => { estado.registros = estado.registros.filter((x) => x.id !== rid); },
};
