import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unirResultados, interpretar, pregunta, responder, prepararCatalogo, responderPregunta, esPregunta, textoItem } from '../src/voz.js';
import { CATALOGO } from './catalogo.js';
import { totalesPorFecha } from '../src/logic.js';

const cat = prepararCatalogo(CATALOGO);
const I = (t) => interpretar(t, CATALOGO, cat);
const resumen = (r) => r.items.map((i) => ({ id: i.ej?.id ?? null, v: i.valores, falta: i.falta, ...(i.peso ? { kg: i.peso } : {}) }));

test('frase completa con varios ejercicios', () => {
  const r = I('Hice 40 flexiones, un minuto de plancha y un minuto y medio de sentadilla isométrica');
  assert.deepEqual(resumen(r), [{ id: 2, v: [40], falta: null }, { id: 3, v: [60], falta: null }, { id: 5, v: [90], falta: null }]);
  assert.deepEqual(r.noEntendido, []);
});

test('series: "tres series de siete", "3x10", "3 por 12"', () => {
  assert.deepEqual(resumen(I('tres series de siete chin-ups')), [{ id: 8, v: [7, 7, 7], falta: null }]);
  assert.deepEqual(resumen(I('remo invertido 3x10')), [{ id: 23, v: [10, 10, 10], falta: null }]);
  assert.deepEqual(resumen(I('zancadas 3 por 12')), [{ id: 32, v: [12, 12, 12], falta: null }]);
});

test('series distintas: "chin-ups 8, 7 y 6"', () => {
  assert.deepEqual(resumen(I('chin-ups 8, 7 y 6')), [{ id: 8, v: [8, 7, 6], falta: null }]);
});

test('peso: "con cinco kilos", "2,5 kg"', () => {
  assert.deepEqual(resumen(I('3 series de 8 fondos en paralelas con cinco kilos')), [{ id: 11, v: [8, 8, 8], falta: null, kg: 5 }]);
  assert.deepEqual(resumen(I('peso muerto 10 con 2,5 kg')), [{ id: 35, v: [10], falta: null, kg: 2.5 }]);
});

test('tiempos: 1:30, 2 minutos y 30 segundos, media hora, 45 segundos', () => {
  assert.deepEqual(resumen(I('plancha 1:30')), [{ id: 3, v: [90], falta: null }]);
  assert.deepEqual(resumen(I('plancha 2 minutos y 30 segundos')), [{ id: 3, v: [150], falta: null }]);
  assert.deepEqual(resumen(I('media hora de trote')), [{ id: 6, v: [1800], falta: null }]);
  assert.deepEqual(resumen(I('45 segundos de plancha')), [{ id: 3, v: [45], falta: null }]);
  assert.deepEqual(resumen(I('treinta y cinco minutos de bicicleta')), [{ id: 44, v: [2100], falta: null }]);
});

test('dominadas a secas pregunta la variante; la respuesta la resuelve', () => {
  const r = I('8 dominadas');
  assert.equal(r.items[0].falta, 'variante');
  assert.deepEqual(r.items[0].opciones.map((e) => e.id), [7, 19, 20, 21, 22]);
  assert.match(pregunta(r.items[0]).texto, /dominadas/);
  assert.equal(responder(r.items[0], 'agarre ancho', cat).ej.id, 19);
  assert.equal(responder(r.items[0], 'con banda', cat).ej.id, 22);
  assert.equal(responder(r.items[0], 'normales', cat).ej.id, 7);
  assert.equal(responder(r.items[0], 'la segunda', cat).ej.id, 19);
  assert.equal(responder(r.items[0], 7, cat).ej.id, 7);
  assert.equal(responder(r.items[0], 'cualquiera', cat), null);
});

test('flexiones a secas (de la mínima) no pregunta; con variante dicha, va directo', () => {
  assert.deepEqual(resumen(I('40 flexiones')), [{ id: 2, v: [40], falta: null }]);
  assert.deepEqual(resumen(I('20 flexiones diamante')), [{ id: 10, v: [20], falta: null }]);
  assert.deepEqual(resumen(I('3 series de 8 dominadas negativas')), [{ id: 21, v: [8, 8, 8], falta: null }]);
});

test('la unidad elige entre sentadillas y sentadilla isométrica', () => {
  assert.deepEqual(resumen(I('20 sentadillas')), [{ id: 31, v: [20], falta: null }]);
  assert.deepEqual(resumen(I('sentadilla 1 minuto')), [{ id: 5, v: [60], falta: null }]);
});

test('abdominales a secas pregunta entre Abdominales y Abdominales bajos', () => {
  const r = I('30 abdominales');
  assert.equal(r.items[0].falta, 'variante');
  assert.deepEqual(r.items[0].opciones.map((e) => e.id), [39, 4]);
  assert.equal(responder(r.items[0], 'bajos', cat).ej.id, 4);
});

test('falta el número o la unidad', () => {
  const sinNum = I('remo bajo').items[0];
  assert.equal(sinNum.falta, 'cantidad');
  assert.deepEqual(responder(sinNum, '3 series de 12', cat).valores, [12, 12, 12]);
  const sinUnidad = I('plancha 90').items[0];
  assert.equal(sinUnidad.falta, 'unidad');
  assert.deepEqual(responder(sinUnidad, 'seg', cat).valores, [90]);
  assert.deepEqual(responder(I('plancha 2').items[0], 'minutos', cat).valores, [120]);
});

test('lo que no entiende queda aparte; "ayer" cambia el día', () => {
  const r = I('ayer hice 40 flexiones y 10 burpees');
  assert.equal(r.fecha, -1);
  assert.deepEqual(r.noEntendido, ['10 burpees']);
});

test('texto del ítem para la lista', () => {
  assert.equal(textoItem(I('chin-ups 8, 7 y 6').items[0]), 'Chin-ups: 8 + 7 + 6 rep');
  assert.equal(textoItem(I('3 series de 10 flexiones con 5 kilos').items[0]), 'Flexiones: 3 × 10 rep con 5 kg');
  assert.equal(textoItem(I('plancha 1:30').items[0]), 'Plancha: 1:30');
});

test('preguntas sobre los datos', () => {
  const reg = (fecha, ej, rep, seg) => ({ fecha, ejercicio_id: ej, repeticiones: rep, tiempo_seg: seg });
  const registros = [reg('2026-12-15', 2, 40, null), reg('2026-12-15', 3, null, 60), reg('2026-12-15', 5, null, 60), reg('2026-12-16', 2, 20, null), reg('2026-12-16', 7, 8, null)];
  const d = { registros, totales: totalesPorFecha(registros), ejercicios: CATALOGO };
  assert.equal(esPregunta('¿cuántas flexiones esta semana?'), true);
  assert.equal(esPregunta('40 flexiones'), false);
  assert.match(responderPregunta('cuántas flexiones esta semana', d, '2026-12-16', cat), /Flexiones: 60 esta semana/);
  assert.match(responderPregunta('qué hice ayer', d, '2026-12-16', cat), /Ayer: Flexiones 40, Plancha 1:00, Sentadilla isométrica 1:00/);
  assert.match(responderPregunta('cómo va la racha', d, '2026-12-16', cat), /Racha de 1 día.*flexiones 20\/40/);
  assert.match(responderPregunta('mejor serie de dominadas', d, '2026-12-16', cat), /mejor serie es 8/);
});

test('varios ejercicios sin pausas, cada uno con su medida (frase de Brian del 16/12)', () => {
  assert.deepEqual(resumen(I('30 flexiones 15 sentadillas dos minutos de plancha')), [{ id: 2, v: [30], falta: null }, { id: 31, v: [15], falta: null }, { id: 3, v: [120], falta: null }]);
  assert.deepEqual(resumen(I('30 flexiones. 15 sentadillas. Dos minutos de plancha.')), [{ id: 2, v: [30], falta: null }, { id: 31, v: [15], falta: null }, { id: 3, v: [120], falta: null }]);
  assert.deepEqual(resumen(I('flexiones 30 sentadillas 15 plancha 2 minutos')), [{ id: 2, v: [30], falta: null }, { id: 31, v: [15], falta: null }, { id: 3, v: [120], falta: null }]);
  assert.deepEqual(resumen(I('3 series de 8 chin-ups 1 minuto de sentadilla isométrica 20 abdominales bajos')), [{ id: 8, v: [8, 8, 8], falta: null }, { id: 5, v: [60], falta: null }, { id: 4, v: [20], falta: null }]);
  assert.deepEqual(resumen(I('10 elevación de piernas colgado 12 zancadas')), [{ id: 40, v: [10], falta: null }, { id: 32, v: [12], falta: null }]);
});

test('frase de Brian del 16/12: trote y estocadas; las palabras desconocidas no se pegan', () => {
  assert.deepEqual(resumen(I('trote cinco minutos Estocadas dos series de 15 repeticiones')), [{ id: 6, v: [300], falta: null }, { id: 32, v: [15, 15], falta: null }]);
  const r = I('trote cinco minutos burpees dos series de 15 repeticiones');
  assert.deepEqual(resumen(r), [{ id: 6, v: [300], falta: null }]);
  assert.deepEqual(r.noEntendido, ['burpees 2 series de 15 repeticiones']);
  const r2 = I('10 burpees 20 flexiones');
  assert.deepEqual(resumen(r2), [{ id: 2, v: [20], falta: null }]);
  assert.deepEqual(r2.noEntendido, ['10 burpees']);
  assert.deepEqual(resumen(I('bueno hice 40 flexiones entonces 1 minuto de plancha')), [{ id: 2, v: [40], falta: null }, { id: 3, v: [60], falta: null }]);
});

test('micrófono: tramos repetidos no se duplican', () => {
  const R = (...ts) => ts.map((t) => [{ transcript: t }]);
  assert.equal(unirResultados(R('30 flexiones', '30 flexiones 15 sentadillas')), '30 flexiones 15 sentadillas');
  assert.equal(unirResultados(R('30 flexiones.', '30 flexiones')), '30 flexiones');
  assert.equal(unirResultados(R('Trote cinco minutos', 'trote cinco minutos', 'Estocadas dos series')), 'trote cinco minutos Estocadas dos series');
  assert.equal(unirResultados(R('30 flexiones', '15 sentadillas')), '30 flexiones 15 sentadillas');
});
