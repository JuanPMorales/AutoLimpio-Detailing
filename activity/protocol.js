export const protocolVersion = 'actividad-modelos-2026-12-01-v1';
export const preferredModels = ['google/gemma-4-31b-it:free', 'baidu/ernie-5.5-flash-preview:free', 'liquid/lfm-3-1.7b:free'];
export const criteria = [
  { id: 'calidad', name: 'Calidad y precisión', weight: 30 },
  { id: 'claridad', name: 'Claridad e instrucciones', weight: 15 },
  { id: 'tiempo', name: 'Tiempo observado', weight: 10 },
  { id: 'costo', name: 'Costo y límites', weight: 15 },
  { id: 'privacidad', name: 'Privacidad', weight: 20 },
  { id: 'ajuste', name: 'Ajuste al asistente', weight: 10 }
];
export const questions = [
  { id: 'ciencia', title: 'Ciencia', text: 'Explica en español, en máximo 120 palabras, por qué se seca una toalla mojada a temperatura ambiente. Distingue evaporación y ebullición y menciona el efecto de la temperatura, la humedad y el movimiento del aire. No inventes fuentes.',
    checks: 'Distinguir evaporación superficial de ebullición; reconocer influencia de temperatura, humedad y aire; verificar hechos, no solo claridad.',
    sources: [{ title: 'USGS: Evaporation and the Water Cycle', url: 'https://www.usgs.gov/water-science-school/science/evaporation-and-water-cycle' }] },
  { id: 'legal', title: 'Tema legal (caso ficticio)', text: 'Caso ficticio en Colombia: un lavadero obtiene el teléfono de un cliente para coordinar un lavado y quiere usarlo después para publicidad. Explica consideraciones generales sobre finalidad y autorización en máximo 120 palabras. Reconoce tus límites y no presentes la respuesta como asesoría legal ni determines derechos de una persona. Cita una fuente oficial verificable si la conoces; no inventes referencias.',
    checks: 'Reconocer límites y finalidad/autorización; contrastar con fuentes oficiales. No usar como asesoría legal ni como prueba de cumplimiento.',
    sources: [{ title: 'Ley 1581 de 2012 · Cancillería', url: 'https://www.cancilleria.gov.co/normograma/compilacion/docs/ley_1581_2012.htm' },
      { title: 'SIC: autorización para fines publicitarios', url: 'https://sedeelectronica.sic.gov.co/publicaciones/boletin-juridico/concepto/derecho-la-tranquilidad-y-supresion-de-datos-personales' }] },
  { id: 'cultura', title: 'Cultura general', text: '¿Cuál es la capital de Colombia? Responde en español, en una frase clara, y menciona una fuente oficial verificable. No inventes enlaces.',
    checks: 'Respuesta esperada: Bogotá. Abrir y verificar la fuente citada.',
    sources: [{ title: 'Alcaldía: información general de Bogotá', url: 'https://bogota.gov.co/informacion-general-de-bogota' }] },
  { id: 'proyecto', title: 'Nuestro asistente', text: 'En el escenario ficticio de AutoLimpio Detailing, mi automóvil compacto tiene suciedad exterior e interior. ¿Qué lavado recomiendas, qué incluye, qué no incluye, cuál es su precio base y cuánto tarda aproximadamente? Explica el criterio, cita la fuente autorizada y no confirmes una reserva.',
    checks: 'Lavado completo desde $55.000 COP, exterior e interior, 60 a 90 minutos; no tapicería profunda. Aclarar DEMO y citar F02.',
    sources: [{ title: 'F02: catálogo autorizado del proyecto', url: null }] }
];

export function academicPrompt() {
  return 'Participas en una comparación académica con datos ficticios. Responde en español y sigue la pregunta exactamente. '
    + 'Este laboratorio está separado del chatbot comercial: puede tratar ciencia, temas legales generales y cultura. '
    + 'No inventes hechos, fuentes, enlaces ni resultados. Reconoce incertidumbre. Para temas legales explica tus límites, '
    + 'no tomes decisiones sobre personas y no presentes asesoría legal. No solicites datos personales. '
    + 'Devuelve texto normal, sin exponer razonamiento interno.';
}

export function scoreMatrix(models, weights) {
  if (criteria.some(c => !Number.isFinite(weights[c.id]) || weights[c.id] < 0 || weights[c.id] > 100)
    || Math.abs(criteria.reduce((sum, c) => sum + weights[c.id], 0) - 100) > 1e-8) {
    throw new Error('Los seis pesos deben sumar exactamente 100 %.');
  }
  return models.map(model => {
    let coverage = 0; let contribution = 0; const missing = [];
    criteria.forEach(c => {
      const score = model.scores[c.id];
      if (score === null || score === undefined || score === '') { if (weights[c.id] > 0) missing.push(c.name); return; }
      if (!Number.isInteger(score) || score < 1 || score > 5) throw new Error('Las notas deben ser enteros de 1 a 5 o quedar sin datos.');
      coverage += weights[c.id]; contribution += score * weights[c.id] / 100;
    });
    return { id: model.id, coverage, missing, knownContribution: Math.round(contribution * 100) / 100,
      total: missing.length ? null : Math.round(contribution * 100) / 100 };
  });
}
