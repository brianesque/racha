import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularRacha, diasACompletar, filasDeCarga, formatoTiempo, inicioSemana, parseTiempo,
  progresoMinima, semana, fijosCumplidos, tipoProgramado, totalesPorFecha, totalesSemana,
} from '../src/logic.js';

// Datos reales de la planilla (13 y 14/12/2026)
const reg = (id, fecha, ej, rep, seg) => ({ id, fecha, ejercicio_id: ej, repeticiones: rep, tiempo_seg: seg });
const planilla = [
  reg(1, '2026-12-13', 1, 20, null), reg(2, '2026-12-13', 2, 40, null), reg(3, '2026-12-13', 3, null, 150),
  reg(4, '2026-12-13', 4, 20, null), reg(5, '2026-12-13', 5, null, 60), reg(6, '2026-12-13', 6, null, 133),
  reg(7, '2026-12-14', 2, 60, null), reg(8, '2026-12-14', 3, null, 120), reg(9, '2026-12-14', 5, null, 90),
];

test('los dos días de la planilla cumplen la mínima', () => {
  const t = totalesPorFecha(planilla);
  assert.equal(progresoMinima(t['2026-12-13']).cumple, true);
  assert.equal(progresoMinima(t['2026-12-14']).cumple, true);
});

test('racha: hoy sin cargar sigue viva desde ayer', () => {
  const r = calcularRacha(totalesPorFecha(planilla), '2026-12-15');
  assert.deepEqual(r, { dias: 2, desde: '2026-12-13', hoyCumple: false });
});

test('racha: se corta si ayer no se cumplió', () => {
  assert.equal(calcularRacha(totalesPorFecha(planilla), '2026-12-16').dias, 0);
});

test('racha: suma cargas del mismo día (20 + 20 flexiones)', () => {
  const regs = [reg(1, '2026-12-15', 2, 20), reg(2, '2026-12-15', 2, 20), reg(3, '2026-12-15', 3, null, 60), reg(4, '2026-12-15', 5, null, 30), reg(5, '2026-12-15', 5, null, 30)];
  const r = calcularRacha(totalesPorFecha(regs), '2026-12-15');
  assert.equal(r.dias, 1);
  assert.equal(r.hoyCumple, true);
});

test('racha: faltando un mínimo no cuenta (39 flexiones)', () => {
  const regs = [reg(1, '2026-12-15', 2, 39), reg(2, '2026-12-15', 3, null, 300), reg(3, '2026-12-15', 5, null, 300)];
  assert.equal(calcularRacha(totalesPorFecha(regs), '2026-12-15').dias, 0);
});

test('días fijos: domingo, martes y jueves', () => {
  assert.equal(tipoProgramado('2026-12-13'), 'Entrenamiento'); // domingo
  assert.equal(tipoProgramado('2026-12-14'), 'Descanso'); // lunes
  assert.equal(tipoProgramado('2026-12-15'), 'Entrenamiento'); // martes
  assert.equal(tipoProgramado('2026-12-17'), 'Entrenamiento'); // jueves
  assert.equal(inicioSemana('2026-12-15'), '2026-12-13');
  assert.equal(inicioSemana('2026-12-13'), '2026-12-13');
});

test('semana: el lunes con mínima no suma a los 3 fijos', () => {
  const t = totalesPorFecha(planilla);
  const s = semana('2026-12-15', t, {});
  assert.equal(s.length, 7);
  assert.equal(fijosCumplidos(s), 1);
  assert.equal(s[1].cumple, true);
});

test('totales de la semana', () => {
  const t = totalesSemana(totalesPorFecha(planilla), '2026-12-15');
  assert.equal(t[2].rep, 100);
  assert.equal(t[3].seg, 270);
});

test('completar días vacíos', () => {
  const filas = diasACompletar({ primeraFecha: '2026-12-10', hoy: '2026-12-15', fechasDias: new Set(['2026-12-13']), fechasRegistros: new Set(['2026-12-14']) });
  assert.deepEqual(filas.map((f) => [f.fecha, f.sin_actividad, f.entrene, f.tipo_dia]), [
    ['2026-12-10', true, false, 'Entrenamiento'],
    ['2026-12-11', true, false, 'Descanso'],
    ['2026-12-12', true, false, 'Descanso'],
    ['2026-12-14', false, true, 'Descanso'],
  ]);
  assert.deepEqual(diasACompletar({ primeraFecha: '2026-12-15', hoy: '2026-12-15', fechasDias: new Set(), fechasRegistros: new Set() }), []);
});

test('tiempos', () => {
  assert.equal(parseTiempo('1:30'), 90);
  assert.equal(parseTiempo('90'), 90);
  assert.equal(parseTiempo('2:30'), 150);
  assert.equal(parseTiempo('1:a'), null);
  assert.equal(parseTiempo(''), null);
  assert.equal(formatoTiempo(133), '2:13');
  assert.equal(formatoTiempo(3600), '1:00:00');
});

test('series: 3 series de 7 dominadas son 3 filas', () => {
  const { filas } = filasDeCarga({ fecha: '2026-12-15', ejercicio: { id: 7, medida: 'Repeticiones' }, series: 3, valor: '7', peso: '5' });
  assert.equal(filas.length, 3);
  assert.deepEqual(filas.map((f) => f.serie), [1, 2, 3]);
  assert.ok(filas.every((f) => f.repeticiones === 7 && f.peso_extra_kg === 5 && f.tiempo_seg === null));
});

test('una sola serie queda sin número y peso vacío es 0', () => {
  const { filas } = filasDeCarga({ fecha: '2026-12-15', ejercicio: { id: 3, medida: 'Tiempo' }, series: 1, valor: '1:00', peso: '' });
  assert.deepEqual(filas[0], { fecha: '2026-12-15', ejercicio_id: 3, serie: null, repeticiones: null, tiempo_seg: 60, peso_extra_kg: 0 });
});

test('valores inválidos', () => {
  assert.ok(filasDeCarga({ fecha: 'x', ejercicio: { id: 2, medida: 'Repeticiones' }, series: 1, valor: 'abc', peso: '' }).error);
  assert.ok(filasDeCarga({ fecha: 'x', ejercicio: { id: 3, medida: 'Tiempo' }, series: 1, valor: '0', peso: '' }).error);
  assert.ok(filasDeCarga({ fecha: 'x', ejercicio: { id: 2, medida: 'Repeticiones' }, series: 1, valor: '10', peso: '-1' }).error);
});

import { premioRacha, detalleDia } from '../src/logic.js';
test('premios de la racha', () => {
  assert.deepEqual(premioRacha(0), { logrado: null, proximo: 3, faltan: 3 });
  assert.deepEqual(premioRacha(2), { logrado: null, proximo: 3, faltan: 1 });
  assert.deepEqual(premioRacha(7), { logrado: 7, proximo: 14, faltan: 7 });
  assert.deepEqual(premioRacha(400), { logrado: 365, proximo: null, faltan: 0 });
});
test('detalle del día agrupa por ejercicio', () => {
  const ej = [{ id: 2, nombre: 'Flexiones', medida: 'Repeticiones' }, { id: 3, nombre: 'Plancha', medida: 'Tiempo' }];
  const regs = [
    { id: 1, ejercicio_id: 2, repeticiones: 20, tiempo_seg: null },
    { id: 2, ejercicio_id: 3, repeticiones: null, tiempo_seg: 60 },
    { id: 3, ejercicio_id: 2, repeticiones: 15, tiempo_seg: null },
  ];
  const d = detalleDia(regs, ej);
  assert.equal(d.length, 2);
  assert.equal(d[0].ejercicio.nombre, 'Flexiones');
  assert.equal(d[0].rep, 35);
  assert.deepEqual(d[0].cargas.map((c) => c.id), [1, 3]);
  assert.equal(d[1].seg, 60);
});
