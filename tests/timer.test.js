import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avanzar, fasesIntervalos, fasesRutina, gruposDeFecha, gruposRepetidos, planCircuito, planSonidos, precargaDeCircuito, precargaDeFases } from '../src/timer.js';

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

test('avanzar: alcanza el presente saltando fases con tiempo', () => {
  const f = fasesIntervalos({ trabajo: 60, descanso: 30, rondas: 3 }); // T D T D T
  assert.deepEqual(avanzar(f, 0, 60000, 59000), { i: 0, finEn: 60000, hechas: [], terminado: false });
  // 100 s después de empezar: terminó trabajo 1 (60) y está en el descanso que termina a los 90 → ya en trabajo 2
  assert.deepEqual(avanzar(f, 0, 60000, 100000), { i: 2, finEn: 150000, hechas: [0, 1], terminado: false });
  assert.equal(avanzar(f, 0, 60000, 999999).terminado, true);
  const r = fasesRutina([{ ejercicio_id: 3, series: 1, tiempo_seg: 10, descanso_seg: 5 }, { ejercicio_id: 2, series: 1, repeticiones: 5, descanso_seg: 0 }], EJS);
  assert.deepEqual(avanzar(r, 0, 10000, 60000), { i: 2, finEn: null, hechas: [0, 1], terminado: false }); // frena en repeticiones
});

test('plan de sonidos: 3-2-1, mitad distinta y cambio de fase', () => {
  const f = fasesIntervalos({ trabajo: 60, descanso: 30, rondas: 2 }); // T D T
  const p = planSonidos(f, 0, 60000);
  const de = (n) => p.filter((x) => x.sonido === n).map((x) => x.en);
  assert.deepEqual(de('mitad'), [30000, 120000]);
  assert.deepEqual(de('descanso'), [60000]);
  assert.deepEqual(de('trabajo'), [90000]);
  assert.deepEqual(de('fin'), [150000]);
  assert.deepEqual(de('cuenta').slice(0, 3), [57000, 58000, 59000]);
  assert.deepEqual(planSonidos(f, 0, 60000, { mitad: false }).filter((x) => x.sonido === 'mitad'), []);
  assert.deepEqual(planSonidos(f, 0, 60000, { pitidos: false }), []);
  // lo pasado no se agenda
  assert.ok(planSonidos(f, 0, 60000, {}, 61000).every((x) => x.en >= 60950));
});

test('plan del circuito con límite', () => {
  const p = planCircuito(0, 600000);
  assert.deepEqual(p.map((x) => x.sonido), ['mitad', 'cuenta', 'cuenta', 'cuenta', 'fin']);
  assert.deepEqual(planCircuito(0, 0), []);
});

test('precarga: ejercicio de repeticiones hecho por tiempo usa las reps por ronda', () => {
  const f = fasesIntervalos({ trabajo: 60, descanso: 30, rondas: 2, ejercicio: EJS[0] });
  assert.deepEqual(precargaDeFases(f, new Set([0, 2])), []);
  assert.deepEqual(precargaDeFases(f, new Set([0, 2]), 15)[0].filas.map((x) => x.repeticiones), [15, 15]);
  assert.deepEqual(precargaDeCircuito([{ ejercicio_id: 3, tiempo_seg: 30 }], 3)[0].filas[0].tiempo_seg, 90);
});
