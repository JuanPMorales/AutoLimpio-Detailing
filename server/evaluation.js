import { opciones, pesos, pesosCalidad, clasificar, elegir } from '../evaluation/scoring.js';

export function createMetrics(now = Date.now) {
  const startedAt = now();
  let successes = 0;
  let failures = 0;
  let advisors = 0;
  let totalMs = 0;
  let lastEvent = null;
  return {
    success(durationMs, advisor) {
      successes += 1;
      if (advisor) advisors += 1;
      totalMs += Math.max(0, durationMs);
      lastEvent = { ok: true, at: new Date(now()).toISOString(), code: null };
    },
    failure(durationMs, code) {
      failures += 1;
      totalMs += Math.max(0, durationMs);
      // Se guardan solamente códigos definidos por el backend, nunca textos ni claves.
      lastEvent = { ok: false, at: new Date(now()).toISOString(), code: code || 'INTERNAL_ERROR' };
    },
    snapshot() {
      const requests = successes + failures;
      return { startedAt: new Date(startedAt).toISOString(), requests, successes, failures,
        advisorResponses: advisors,
        successRate: requests ? Math.round(successes / requests * 10000) / 100 : null,
        averageLatencyMs: requests ? Math.round(totalMs / requests) : null,
        lastEvent: lastEvent ? { ...lastEvent } : null };
    }
  };
}

export function evaluationSnapshot(config, knowledge, metrics) {
  const category = ['api.groq.com', 'openrouter.ai'].includes(config.providerHost) ? 'intermediario'
    : config.providerHost === 'api.openai.com' ? 'comercial' : null;
  return {
    current: {
      provider: config.providerName, providerHost: config.providerHost, model: config.model,
      ragMode: config.mode, keyConfigured: config.configured,
      contextFiles: 5, indexedChunks: knowledge.chunks.length,
      contextVersion: knowledge.version, category,
      categoryNote: category === 'intermediario'
        ? 'La API utiliza infraestructura externa y se asocia a intermediario como referencia orientativa. Este ejemplo no compara tres modelos concretos: usa /actividad para la actividad académica.'
        : category === 'comercial' ? 'Esta configuración se asocia a la opción de API comercial como referencia.'
          : 'Este proveedor no tiene una categoría asignada automáticamente. Evalúalo con criterios documentados.'
    },
    metrics: metrics.snapshot(),
    defaults: { opciones, pesos, pesosCalidad, privacidadMinima: 4 },
    referenceResults: {
      base: clasificar(opciones, pesos),
      prioritizingQuality: clasificar(opciones, pesosCalidad),
      chosenAtPrivacy4: elegir(opciones, pesos, 4),
      chosenAtPrivacy5: elegir(opciones, pesos, 5)
    }
  };
}
