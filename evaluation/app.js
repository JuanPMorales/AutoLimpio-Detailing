import { opciones, pesos, pesosCalidad, criterios, puntaje, clasificar, elegir, normalizarPesos } from './scoring.js';

const names = { calidad: 'Calidad', costo: 'Costo', privacidad: 'Privacidad', latencia: 'Latencia' };
const form = document.querySelector('#evaluation-form');
const scores = document.querySelector('#scores');
const error = document.querySelector('#input-error');
const results = document.querySelector('#results');
const formatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
let current = null;

function drawInputs() {
  scores.replaceChildren();
  opciones.forEach(option => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = option.nombre;
    if (current?.category === option.id) {
      const badge = document.createElement('span');
      badge.className = 'current-label';
      badge.textContent = 'Referencia asociada a nuestra configuración';
      name.append(badge);
    }
    row.append(name);
    criterios.forEach(criterion => {
      const cell = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number'; input.min = '1'; input.max = '5'; input.step = '1'; input.required = true;
      input.value = String(option[criterion]);
      input.id = `score-${option.id}-${criterion}`;
      input.setAttribute('aria-label', `${names[criterion]}: ${option.nombre}`);
      cell.append(input); row.append(cell);
    });
    scores.append(row);
  });
}

function applyPreset(preset) {
  criterios.forEach(c => { document.querySelector(`#weight-${c}`).value = String(preset[c] * 100); });
  calculate();
}

function calculate() {
  try {
    const importance = normalizarPesos(Object.fromEntries(criterios.map(c => {
      const field = document.querySelector(`#weight-${c}`);
      if (!field.validity.valid) throw new Error('Revisa los pesos: deben estar entre 0 y 100.');
      return [c, field.valueAsNumber];
    })));
    const alternatives = opciones.map(option => ({ ...option, ...Object.fromEntries(criterios.map(c => {
      const input = document.querySelector(`#score-${option.id}-${c}`);
      if (!input.validity.valid) throw new Error('Usa calificaciones enteras entre 1 y 5.');
      return [c, input.valueAsNumber];
    })) }));
    const minimum = Number(document.querySelector('#privacy-minimum').value);
    const sorted = clasificar(alternatives, importance);
    const selected = elegir(alternatives, importance, minimum);
    document.querySelector('#normalized-weights').textContent = 'Pesos utilizados: '
      + criterios.map(c => `${names[c]} ${formatter.format(importance[c] * 100)} %`).join(' · ');
    const list = document.querySelector('#ranking');
    list.replaceChildren();
    sorted.forEach(option => {
      const item = document.createElement('li');
      const line = document.createElement('div'); line.className = 'rank-line';
      const name = document.createElement('span'); name.textContent = option.nombre;
      const score = document.createElement('span'); score.className = 'rank-score';
      score.textContent = `${formatter.format(option.puntaje)} / 5`;
      line.append(name, score);
      const meter = document.createElement('meter');
      meter.min = 0; meter.max = 5; meter.value = option.puntaje;
      meter.setAttribute('aria-label', `Puntaje de ${option.nombre}`);
      const eligibility = document.createElement('p');
      eligibility.className = 'eligibility';
      eligibility.textContent = option.privacidad >= minimum ? 'Cumple la privacidad mínima del escenario.'
        : 'Excluida de la elección: no cumple la privacidad mínima del escenario.';
      eligibility.classList.toggle('excluded', option.privacidad < minimum);
      item.append(line, meter, eligibility); list.append(item);
    });
    document.querySelector('#chosen').textContent = selected || 'Ninguna opción cumple la privacidad mínima.';
    const reference = alternatives.find(option => option.id === current?.category);
    document.querySelector('#current-assessment').textContent = reference
      ? `La referencia asociada a nuestra IA obtiene ${formatter.format(puntaje(reference, importance))}/5 con tus notas. `
        + (reference.privacidad >= minimum ? 'Cumple el mínimo de privacidad que definiste en esta simulación.'
          : 'No cumple el mínimo de privacidad que definiste en esta simulación.')
        + ' Este resultado no es una evaluación comprobada del proveedor.'
      : 'No hay una referencia asociada al proveedor actual. El ranking sigue siendo una simulación independiente.';
    error.hidden = true; error.textContent = ''; results.hidden = false;
  } catch (problem) {
    error.textContent = problem.message; error.hidden = false; results.hidden = true;
    document.querySelector('#normalized-weights').textContent = '';
  }
}

function definitionList(id, entries) {
  const container = document.querySelector(id); container.replaceChildren();
  entries.forEach(([label, value]) => {
    const item = document.createElement('div');
    const term = document.createElement('dt'); term.textContent = label;
    const description = document.createElement('dd'); description.textContent = String(value);
    item.append(term, description); container.append(item);
  });
}

async function refresh() {
  const button = document.querySelector('#refresh'); button.disabled = true;
  const status = document.querySelector('#status');
  status.textContent = 'Consultando el servidor local…'; status.classList.remove('error');
  try {
    const response = await fetch('/api/evaluation', { signal: AbortSignal.timeout(10000), cache: 'no-store' });
    if (!response.ok) throw new Error('El panel solo está disponible desde la conexión local al servidor actualizado.');
    const data = await response.json();
    current = data.current;
    definitionList('#configuration', [
      ['Proveedor', current.provider], ['Modelo', current.model], ['Dominio de API', current.providerHost],
      ['Contextos', `${current.contextFiles} archivos · ${current.indexedChunks} fragmentos`],
      ['Modo de contexto', current.ragMode === 'rag' ? 'RAG léxico' : 'Contexto completo'],
      ['Clave', current.keyConfigured ? 'Configurada (no valida su autenticidad)' : 'Sin configurar']
    ]);
    document.querySelector('#category-note').textContent = current.categoryNote;
    const metrics = data.metrics;
    definitionList('#metrics', [
      ['Llamadas finalizadas', metrics.requests], ['API respondió', metrics.successes], ['Errores de API', metrics.failures],
      ['Respuestas con opción de asesor', metrics.advisorResponses],
      ['Éxito técnico', metrics.successRate === null ? 'Sin datos' : `${formatter.format(metrics.successRate)} %`],
      ['Latencia media de llamadas', metrics.averageLatencyMs === null ? 'Sin datos' : `${formatter.format(metrics.averageLatencyMs)} ms`]
    ]);
    document.querySelector('#last-event').textContent = metrics.lastEvent
      ? `Última llamada: ${metrics.lastEvent.ok ? 'la API respondió' : `falló (${metrics.lastEvent.code})`}. `
        + new Date(metrics.lastEvent.at).toLocaleString('es-CO')
      : 'Todavía no hay llamadas a la API en este proceso. No se ha comprobado una respuesta real desde este arranque.';
    status.textContent = 'Estado actualizado. No se realizaron llamadas al proveedor.';
    // Actualiza solo las etiquetas de referencia, sin descartar las notas editadas.
    [...scores.querySelectorAll('.current-label')].forEach(label => label.remove());
    const reference = opciones.findIndex(option => option.id === current.category);
    if (reference >= 0) {
      const label = document.createElement('span'); label.className = 'current-label';
      label.textContent = 'Referencia asociada a nuestra configuración';
      scores.rows[reference].querySelector('th').append(label);
    }
    calculate();
  } catch (problem) {
    status.textContent = `${problem.message} Inicia con npm start y abre /evaluacion desde ese servidor.`;
    status.classList.add('error');
  } finally { button.disabled = false; }
}

form.addEventListener('input', calculate);
form.addEventListener('change', calculate);
form.addEventListener('submit', event => event.preventDefault());
document.querySelector('#base-preset').addEventListener('click', () => applyPreset(pesos));
document.querySelector('#quality-preset').addEventListener('click', () => applyPreset(pesosCalidad));
document.querySelector('#reset').addEventListener('click', () => {
  drawInputs(); document.querySelector('#privacy-minimum').value = '4'; applyPreset(pesos);
});
document.querySelector('#refresh').addEventListener('click', refresh);
drawInputs(); applyPreset(pesos); refresh();
