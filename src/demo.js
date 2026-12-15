// Solo en desarrollo (?demo): datos en memoria para revisar pantallas sin backend.
import { hoyISO, sumarDias } from './logic.js';

const hoy = hoyISO();
const ejercicios = [
  [1, 'Escápula (colgado en barra)', 'Repeticiones'], [2, 'Flexiones', 'Repeticiones', ['flexión', 'lagartijas']], [3, 'Plancha', 'Tiempo'],
  [4, 'Abdominales bajos', 'Repeticiones'], [5, 'Sentadilla isométrica', 'Tiempo'], [6, 'Trote', 'Tiempo'],
  [7, 'Dominadas', 'Repeticiones'], [8, 'Chin-ups', 'Repeticiones'],
].map(([id, nombre, medida, sinonimos = []]) => ({ id, nombre, medida, sinonimos }));
let id = 100;
const r = (dias, ej, rep, seg) => ({ id: id++, fecha: sumarDias(hoy, -dias), ejercicio_id: ej, repeticiones: rep, tiempo_seg: seg, peso_extra_kg: 0, serie: null });
const estado = {
  ejercicios,
  registros: [r(2, 2, 40), r(2, 3, null, 150), r(2, 5, null, 60), r(1, 2, 60), r(1, 3, null, 120), r(1, 5, null, 90), r(1, 7, 7), r(0, 2, 20)],
  dias: [{ fecha: sumarDias(hoy, -3), tipo_dia: 'Otro deporte', deporte: 'Vóley playa', cansancio: 6, entrene: false }],
  usuario: 'demo',
};
const sesion = { user: { id: 'demo' } };
export const demoAuth = {
  getSession: async () => ({ data: { session: sesion } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  signOut: async () => {},
};
export const demo = {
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
  borrarRegistro: async (rid) => { estado.registros = estado.registros.filter((x) => x.id !== rid); },
};
