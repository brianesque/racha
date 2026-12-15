import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fasesIntervalos, fasesRutina, gruposDeFecha, gruposRepetidos, pitidosDeFase, precargaDeCircuito, precargaDeFases } from '../src/timer.js';

const EJS = [
  { id: 2, nombre: 'Flexiones', medida: 'Repeticiones', grupo_muscular: 'Pecho y brazos' },
  { id: 3, nombre: 'Plancha', medida: 'Tiempo', grupo_muscular: 'Core' },
  { id: 5, nombre: 'Sentadilla isométrica', medida: 'Tiempo', grupo_muscular: 'Piernas' },
  { id: 7, nombre: 'Dominadas', medida: 'Repeticiones', grupo_muscular: 'Espalda y brazos' },
];

test('intervalos: previa, trabajo y descanso sin descanso al final', () => {
  const f = fasesIntervalos({ trabajo: 60, descanso: 30, rondas: 3, previa: 10 });
  assert.deepEqual(f.map((x) => x.tipo), ['previa', 'trabajo', 'descanso', 'trabajo', 'descanso', 'trabajo']);
  assert.equal(f[1].ronda, 1);
  assert.equal(f.at(-1).ronda, 3);
  assert.deepEqual(fasesIntervalos({ trabajo: 20, descanso: 0, rondas: 2 }).map((x) => x.tipo), ['trabajo', 'trabajo']);
});

test('rutina: series con tiempo y con repeticiones', () => {
  const pasos = [
    { ejercicio_id: 3, series: 1, tiempo_seg: 60, descanso_seg: 30 },
    { ejercicio_id: 2, series: 2, repeticiones: 20, descanso_seg: 30 },
  ];
  const f = fasesRutina(pasos, EJS, 5);
  assert.deepEqual(f.map((x) => x.tipo), ['previa', 'trabajo', 'descanso', 'reps', 'descanso', 'reps']);
  assert.equal(f[3].reps, 20);
  assert.equal(f[5].serie, 2);
});

test('precarga: solo lo completado, agrupado y con número de serie', () => {
  const f = fasesRutina([
    { ejercicio_id: 3, series: 1, tiempo_seg: 60, descanso_seg: 30 },
    { ejercicio_id: 2, series: 2, repeticiones: 20, descanso_seg: 30 },
  ], EJS);
  // fases: 0 plancha, 1 desc, 2 flex s1, 3 desc, 4 flex s2 — se saltó la serie 2
  const p = precargaDeFases(f, new Set([0, 1, 2, 3]));
  assert.deepEqual(p, [
    { ejercicio_id: 3, filas: [{ tiempo_seg: 60, repeticiones: null, serie: null, peso_extra_kg: 0 }] },
    { ejercicio_id: 2, filas: [{ repeticiones: 20, tiempo_seg: null, serie: null, peso_extra_kg: 0 }] },
  ]);
  const todo = precargaDeFases(f, new Set([0, 1, 2, 3, 4]));
  assert.deepEqual(todo[1].filas.map((x) => x.serie), [1, 2]);
});

test('precarga de circuito: repeticiones por rondas', () => {
  assert.deepEqual(precargaDeCircuito([{ ejercicio_id: 7, repeticiones: 5 }, { ejercicio_id: 2, repeticiones: 10 }], 4), [
    { ejercicio_id: 7, filas: [{ repeticiones: 20, tiempo_seg: null, serie: null, peso_extra_kg: 0 }] },
    { ejercicio_id: 2, filas: [{ repeticiones: 40, tiempo_seg: null, serie: null, peso_extra_kg: 0 }] },
  ]);
  assert.deepEqual(precargaDeCircuito([{ ejercicio_id: 7, repeticiones: 5 }], 0), []);
});

test('grupo muscular repetido con ayer', () => {
  const regs = [{ fecha: '2026-12-15', ejercicio_id: 7 }, { fecha: '2026-12-14', ejercicio_id: 3 }];
  const ayer = gruposDeFecha(regs, EJS, '2026-12-15');
  assert.deepEqual([...ayer], ['Espalda y brazos']);
  assert.deepEqual(gruposRepetidos({ pasos: [{ ejercicio_id: 7 }, { ejercicio_id: 2 }] }, EJS, ayer), ['Espalda y brazos']);
  assert.deepEqual(gruposRepetidos({ pasos: [{ ejercicio_id: 3 }] }, EJS, ayer), []);
});

test('pitidos: últimos 3 segundos y mitad del trabajo', () => {
  assert.deepEqual(pitidosDeFase({ tipo: 'trabajo', seg: 60 }).sort((a, b) => a - b), [1, 2, 3, 30]);
  assert.deepEqual(pitidosDeFase({ tipo: 'descanso', seg: 30 }).sort((a, b) => a - b), [1, 2, 3]);
  assert.deepEqual(pitidosDeFase({ tipo: 'trabajo', seg: 60 }, { mitad: false }).sort((a, b) => a - b), [1, 2, 3]);
  assert.deepEqual(pitidosDeFase({ tipo: 'reps', reps: 10 }), []);
});
