import test from 'node:test';
import assert from 'node:assert/strict';
import { opciones, pesos, pesosCalidad, puntaje, ranking, elegir, clasificar, normalizarPesos } from '../evaluation/scoring.js';
import { createMetrics, evaluationSnapshot } from '../server/evaluation.js';
import { readConfig } from '../server/config.js';

test('puntajes y ranking reproducen el cálculo aportado sin mutar las opciones', () => {
  const before = structuredClone(opciones);
  assert.deepEqual(opciones.map(o => puntaje(o, pesos)), [3.7, 3.8, 3.6]);
  assert.deepEqual(ranking(opciones, pesos), [opciones[1].nombre, opciones[0].nombre, opciones[2].nombre]);
  assert.deepEqual(ranking(opciones, pesosCalidad), [opciones[0].nombre, opciones[2].nombre, opciones[1].nombre]);
  assert.deepEqual(clasificar(opciones, pesosCalidad).map(o => o.puntaje), [4.2, 3.7, 3.5]);
  assert.deepEqual(opciones, before);
});

test('la privacidad mínima es un filtro obligatorio aunque gane otra opción por calidad', () => {
  assert.equal(elegir(opciones, pesos, 4), opciones[1].nombre);
  assert.equal(elegir(opciones, pesos, 5), opciones[1].nombre);
  assert.equal(elegir(opciones, pesosCalidad, 4), opciones[1].nombre);
  assert.equal(elegir(opciones, pesosCalidad, 3), opciones[0].nombre);
  assert.equal(elegir(opciones.filter(o => o.id !== 'propio'), pesos, 4), null);
  assert.equal(elegir([], pesos, 5), null);
});

test('normaliza pesos y rechaza datos inválidos, cero importancia y notas fuera de escala', () => {
  assert.deepEqual(normalizarPesos({ calidad: 40, costo: 20, privacidad: 30, latencia: 10 }), pesos);
  const normalized = normalizarPesos({ calidad: 60, costo: 20, privacidad: 30, latencia: 10 });
  assert.equal(normalized.calidad, 0.5);
  assert.throws(() => normalizarPesos({ calidad: 0, costo: 0, privacidad: 0, latencia: 0 }));
  assert.throws(() => normalizarPesos({ ...pesos, costo: -1 }));
  assert.throws(() => puntaje(opciones[0], { ...pesos, calidad: 1 }));
  assert.throws(() => puntaje({ ...opciones[0], calidad: NaN }, pesos));
  assert.throws(() => puntaje({ ...opciones[0], costo: 0 }, pesos));
  assert.throws(() => elegir(opciones, pesos, 6));
});

test('las métricas carecen de notas inventadas y distinguen ausencia de datos de cero errores', () => {
  let clock = 1000;
  const metrics = createMetrics(() => clock);
  assert.equal(metrics.snapshot().averageLatencyMs, null);
  assert.equal(metrics.snapshot().successRate, null);
  clock += 50;
  metrics.success(100, true);
  clock += 100;
  metrics.failure(300, 'PROVIDER_LIMIT');
  const state = metrics.snapshot();
  assert.equal(state.requests, 2);
  assert.equal(state.successes, 1);
  assert.equal(state.failures, 1);
  assert.equal(state.advisorResponses, 1);
  assert.equal(state.successRate, 50);
  assert.equal(state.averageLatencyMs, 200);
  assert.equal(state.lastEvent.code, 'PROVIDER_LIMIT');
  state.lastEvent.code = 'cambio-externo';
  assert.equal(metrics.snapshot().lastEvent.code, 'PROVIDER_LIMIT');
  const snapshot = evaluationSnapshot(readConfig({ AI_BACKEND: 'compatible', AI_API_KEY: 'clave-ficticia' }),
    { chunks: [{ id: 'uno' }], version: 'contexto-1' }, metrics);
  assert.equal(snapshot.current.category, 'intermediario');
  assert.equal(snapshot.current.keyConfigured, true);
  assert.equal(snapshot.referenceResults.chosenAtPrivacy4, opciones[1].nombre);
  assert(!JSON.stringify(snapshot).includes('clave-ficticia'));
  assert(!('apiKey' in snapshot.current));
});
