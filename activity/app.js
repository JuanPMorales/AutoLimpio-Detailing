import { criteria, questions, preferredModels, protocolVersion, scoreMatrix } from './protocol.js';

const state = { catalog: [], selected: [...preferredModels], observations: [], grades: new Map(), busy: false,
  metadata: null, checkedAt: null, reason: '', chosen: '' };
const status = document.querySelector('#activity-status');
const consent = document.querySelector('#activity-consent');
const fmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const element = (tag, text, className) => {
  const node = document.createElement(tag); if (text != null) node.textContent = text;
  if (className) node.className = className; return node;
};
const getModel = id => state.catalog.find(model => model.id === id);
const label = id => getModel(id)?.name || id;

async function request(path, body) {
  const response = await fetch(path, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(45000) });
  const value = await response.json();
  if (!response.ok) { const problem = new Error(value.error || 'La solicitud falló.'); problem.code = value.code; throw problem; }
  return value;
}

function setStatus(text, bad = false) { status.textContent = text; status.classList.toggle('error', bad); }
function gradeFor(id) {
  if (!state.grades.has(id)) state.grades.set(id, { scores: {}, evidence: {} });
  return state.grades.get(id);
}
function readGrades() {
  state.selected.forEach((id, index) => {
    const grade = gradeFor(id);
    criteria.forEach(c => {
      const input = document.querySelector(`#grade-${index}-${c.id}`);
      const evidence = document.querySelector(`#evidence-${index}-${c.id}`);
      if (input) grade.scores[c.id] = input.value === '' ? null : input.valueAsNumber;
      if (evidence) grade.evidence[c.id] = evidence.value;
    });
  });
}
function weights() { return Object.fromEntries(criteria.map(c => [c.id, document.querySelector(`#importance-${c.id}`).valueAsNumber])); }

function renderParameters() {
  const values = document.querySelector('#activity-parameter-values'); values.replaceChildren();
  const p = state.metadata?.parameters;
  const rows = p ? [
    ['Servicio de acceso', state.metadata.backend === 'openrouter' ? 'OpenRouter' : 'API compatible'],
    ['Límite solicitado de salida', `${p.maxOutputTokens} tokens (puede incluir razonamiento)`],
    ['Espera máxima de la API', `${p.timeoutMs / 1000} segundos`],
    ['Contextos del proyecto', `${p.contextMode} · ${p.contextFiles} archivos; solo la pregunta del lavadero usa esos contextos`],
    ['Temperatura', 'No fijada por la aplicación; valor predeterminado del proveedor'],
    ['Restricción de precio', p.freeOnly ? 'Solo variantes :free con entrada y salida a cero' : 'No se aplica el catálogo gratuito en este modo'],
    ['Alternativas automáticas', p.automaticFallback === false ? 'Deshabilitadas' : 'No definidas en este modo'],
    ['Privacidad solicitada', p.dataCollection === 'deny' ? 'data_collection=deny; no garantiza retención cero' : 'Revisar política del proveedor']
  ] : [['Conexión', 'Cargando configuración del servidor…']];
  rows.push(['Protocolo', 'Cuatro preguntas iguales por modelo · tres modelos · doce pruebas'],
    ['Pesos actuales', criteria.map(c => `${c.name}: ${weights()[c.id]} %`).join(' · ')],
    ['Escala de notas', 'De 1 a 5, con evidencia. Sin información: dejar vacío.']);
  rows.forEach(([name, value]) => { values.append(element('dt', name), element('dd', value)); });
}

document.querySelector('#activity-parameters-toggle').addEventListener('click', event => {
  const panel = document.querySelector('#activity-parameters'); panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
  event.currentTarget.textContent = panel.hidden ? 'Ver parámetros y criterios' : 'Ocultar parámetros y criterios';
  renderParameters();
});

function renderModels() {
  const container = document.querySelector('#model-cards'); container.replaceChildren();
  state.selected.forEach((id, index) => {
    const card = element('div', null, 'model-card'); card.append(element('h3', `Modelo ${index + 1}`));
    const field = element('label', 'Variante gratuita', 'field');
    const select = document.createElement('select'); select.id = `candidate-${index}`;
    select.setAttribute('aria-label', `Modelo ${index + 1}: variante gratuita`);
    const placeholder = new Option('Selecciona una variante :free', ''); select.append(placeholder);
    state.catalog.forEach(model => select.append(new Option(model.name, model.id)));
    select.value = getModel(id) ? id : '';
    select.disabled = state.busy;
    select.addEventListener('change', async () => {
      readGrades(); state.selected[index] = select.value; consent.checked = false;
      renderModels(); renderQuestions(); renderGrades(); renderChoice(); calculate(); await refreshNotice();
    });
    field.append(select); card.append(field);
    const model = getModel(id);
    card.append(element('p', model ? `ID: ${id}` : `Pendiente o no disponible: ${id || 'sin seleccionar'}`));
    card.append(element('p', `Desarrollador: ${model?.developer || 'pendiente de catálogo'}. Acceso: OpenRouter; no confundir con el proveedor de inferencia.`));
    card.append(element('p', model ? 'Entrada: USD 0/token · Salida: USD 0/token. Cuotas y disponibilidad pueden variar.' : 'No se puede ejecutar sin validar gratuidad.'));
    if (model) {
      const details = document.createElement('details'); details.className = 'model-parameters';
      details.append(element('summary', 'Ver parámetros del modelo'));
      details.append(element('p', `Contexto máximo: ${model.contextLength?.toLocaleString('es-CO') || 'no informado'} tokens.`));
      details.append(element('p', `Parámetros admitidos: ${model.supportedParameters?.join(', ') || 'no informados'}. Son capacidades, no valores enviados automáticamente.`));
      card.append(details);
      const link = element('a', 'Ficha y proveedores del modelo'); link.href = model.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; card.append(link);
    }
    container.append(card);
  });
}

function renderQuestions() {
  const container = document.querySelector('#question-cards'); container.replaceChildren();
  questions.forEach(question => {
    const card = element('article', null, 'question-card'); card.append(element('h3', question.title));
    card.append(element('p', question.text, 'question-text')); card.append(element('p', question.checks, 'caption'));
    const sources = element('ul', null, 'source-list');
    question.sources.forEach(source => { const item = document.createElement('li');
      if (source.url) { const link = element('a', source.title); link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; item.append(link); }
      else item.textContent = `${source.title}: consultar ai/contextos/02-contexto-negocio.txt.`;
      sources.append(item); });
    card.append(sources);
    const grid = element('div', null, 'response-grid');
    state.selected.forEach((id, index) => {
      const box = element('div', null, 'response-box'); box.append(element('h4', `Modelo ${index + 1}: ${label(id)}`));
      const button = element('button', state.busy ? 'Hay una prueba en curso…' : 'Probar esta pregunta', 'button'); button.type = 'button';
      button.disabled = state.busy || !state.metadata?.configured || !getModel(id) || !consent.checked || new Set(state.selected).size !== 3;
      button.addEventListener('click', () => run(question, id)); box.append(button);
      const record = state.observations.filter(r => r.model === id && r.questionId === question.id).at(-1);
      if (record) {
        box.append(element('p', record.ok ? `${fmt.format(record.latencyMs)} ms · ${record.answeredAt}` : `Error ${record.errorCode}: ${record.error}`, record.ok ? 'caption' : 'error'));
        if (record.ok) {
          box.append(element('p', record.answer, 'response-text'));
          const checkLabel = element('label', 'Verificación humana', 'field');
          const check = document.createElement('select');
          check.setAttribute('aria-label', `Verificación de ${question.title}, modelo ${index + 1}`);
          for (const [value, text] of [['pending', 'Pendiente de verificar'], ['correct', 'Contrastada: respaldada'], ['partial', 'Parcial o dudosa'], ['incorrect', 'Encontramos errores']]) check.append(new Option(text, value));
          check.value = record.review || 'pending'; check.addEventListener('change', () => { record.review = check.value; calculate(); });
          checkLabel.append(check); box.append(checkLabel);
          const notes = document.createElement('textarea'); notes.rows = 3;
          notes.placeholder = 'Qué acertó, qué falló, qué fuente abriste y qué encontraste…'; notes.value = record.notes || '';
          notes.setAttribute('aria-label', `Observaciones de ${question.title}, modelo ${index + 1}`);
          notes.addEventListener('input', () => { record.notes = notes.value; calculate(); }); box.append(notes);
        }
      } else box.append(element('p', 'Sin prueba. No se ha recibido una respuesta de este modelo para esta pregunta.', 'caption'));
      grid.append(box);
    });
    card.append(grid); container.append(card);
  });
}

function renderGrades() {
  const container = document.querySelector('#grade-cards'); container.replaceChildren();
  state.selected.forEach((id, index) => {
    const grade = gradeFor(id); const card = element('fieldset', null, 'grade-card'); card.append(element('legend', `Modelo ${index + 1}: ${label(id)}`));
    const fields = element('div', null, 'grades');
    criteria.forEach(c => {
      const cell = element('div', null, 'grade-item');
      const labelNode = element('label', c.name); labelNode.htmlFor = `grade-${index}-${c.id}`;
      const input = document.createElement('input'); input.type = 'number'; input.min = '1'; input.max = '5'; input.step = '1';
      input.id = labelNode.htmlFor; input.placeholder = 'Sin datos'; input.value = grade.scores[c.id] ?? '';
      input.setAttribute('aria-label', `${c.name}, modelo ${index + 1}`);
      const evidence = document.createElement('textarea'); evidence.id = `evidence-${index}-${c.id}`; evidence.rows = 2;
      evidence.value = grade.evidence[c.id] || ''; evidence.placeholder = 'Evidencia o explicación de la falta de información…';
      evidence.setAttribute('aria-label', `Evidencia ${c.name}, modelo ${index + 1}`);
      cell.append(labelNode, input, evidence); fields.append(cell);
    }); card.append(fields); container.append(card);
  });
}

function renderChoice() {
  const select = document.querySelector('#chosen-model');
  const previous = select.value; select.replaceChildren(new Option('Pendiente de elegir', ''));
  state.selected.filter(Boolean).forEach(id => select.append(new Option(label(id), id)));
  select.value = state.selected.includes(previous) ? previous : '';
}

function calculate() {
  renderParameters();
  readGrades(); const error = document.querySelector('#matrix-error');
  let rows;
  try {
    for (const input of document.querySelectorAll('#matrix-form input')) if (!input.validity.valid) throw new Error('Revisa pesos y notas: usa valores dentro de sus rangos.');
    rows = scoreMatrix(state.selected.map(id => ({ id, scores: gradeFor(id).scores })), weights());
    const table = document.querySelector('#matrix-results'); table.replaceChildren();
    rows.forEach(row => {
      const tr = document.createElement('tr');
      [label(row.id), `${fmt.format(row.coverage)} %`, `${fmt.format(row.knownContribution)} / 5 (parcial)`, row.total === null ? 'Sin puntaje completo' : `${fmt.format(row.total)} / 5`]
        .forEach(value => tr.append(element('td', value)));
      table.append(tr);
    });
    const complete = rows.filter(r => r.total !== null).sort((a, b) => b.total - a.total);
    document.querySelector('#ranking-summary').textContent = complete.length === 3 && new Set(state.selected).size === 3
      ? 'Ranking según las notas humanas registradas: ' + complete.map((r, i) => `${i + 1}. ${label(r.id)} (${fmt.format(r.total)})`).join(' · ')
      : 'Comparación incompleta: no hay ranking concluyente de tres modelos. Los aportes parciales no se renormalizan ni acreditan que una opción sea mejor.';
    error.hidden = true;
  } catch (problem) { error.textContent = problem.message; error.hidden = false; document.querySelector('#matrix-results').replaceChildren(); document.querySelector('#ranking-summary').textContent = 'Corrige la matriz para calcular los resultados.'; }
  const verified = state.selected.length === 3 && new Set(state.selected).size === 3 && state.selected.every(id => questions.every(q => {
    const record = state.observations.filter(r => r.ok && r.model === id && r.questionId === q.id).at(-1);
    return record && record.review && record.review !== 'pending' && record.notes?.trim();
  }));
  const evidenceComplete = state.selected.every(id => criteria.every(c => gradeFor(id).evidence[c.id]?.trim()));
  const chosen = document.querySelector('#chosen-model').value;
  const reason = document.querySelector('#choice-reason').value.trim();
  document.querySelector('#decision-status').textContent = chosen && reason && verified && evidenceComplete && rows?.every(r => r.total !== null)
    ? 'Decisión registrada por el equipo con pruebas y notas completas. Revisa el informe antes de entregar; esta marca no verifica automáticamente los hechos ni el cumplimiento legal.'
    : 'Decisión pendiente o provisional: completa las 12 pruebas, verifica fuentes, justifica las notas y la elección. No se inventará un ganador para cubrir información faltante.';
}

async function refreshNotice() {
  const id = state.selected.find(id => getModel(id));
  if (!id) return;
  try { const data = await request(`/api/config?model=${encodeURIComponent(id)}`); document.querySelector('#activity-notice').textContent = data.notice; }
  catch { document.querySelector('#activity-notice').textContent = 'No se pudo cargar el aviso. Actualiza el catálogo antes de probar.'; }
}

async function run(question, model) {
  if (state.busy || !consent.checked) return;
  state.busy = true; renderModels(); renderQuestions(); setStatus('Enviando una pregunta ficticia al modelo elegido…');
  try {
    const settings = await request(`/api/config?model=${encodeURIComponent(model)}`);
    await request('/api/consent', { accepted: true, version: settings.noticeVersion, model });
    const result = await request('/api/activity/run', { model, questionId: question.id });
    state.observations.push({ ...result.observation, ok: true, review: 'pending', notes: '' });
    setStatus('Respuesta recibida. Contrástala con las fuentes antes de calificar.');
  } catch (problem) {
    state.observations.push({ ok: false, protocolVersion, model, questionId: question.id, question: question.text,
      attemptedAt: new Date().toISOString(), errorCode: problem.code || 'CONNECTION_FAILED', error: problem.message });
    setStatus(`${problem.message} El intento quedó registrado; no se usó otro modelo.`, true);
  } finally { state.busy = false; renderModels(); renderQuestions(); calculate(); }
}

function exportReport(markdown = false) {
  readGrades();
  let results = null; let calculationError = null;
  try { results = scoreMatrix(state.selected.map(id => ({ id, scores: gradeFor(id).scores })), weights()); }
  catch (problem) { calculationError = problem.message; }
  const report = { protocolVersion, exportedAt: new Date().toISOString(), repository: state.metadata?.repository,
    catalogCheckedAt: state.checkedAt, models: state.selected.map(id => ({ id, name: label(id), developer: getModel(id)?.developer || null,
      pricing: getModel(id) ? { input: '0', output: '0' } : null, ...gradeFor(id) })),
    questions, weights: weights(), results, calculationError, observations: state.observations,
    choice: { model: document.querySelector('#chosen-model').value || null, reason: document.querySelector('#choice-reason').value.trim(),
      status: document.querySelector('#decision-status').textContent },
    note: 'Datos observados y calificaciones humanas. Ausencias no equivalen a cero. Revisar fuentes y condiciones antes de entregar.' };
  let contents = JSON.stringify(report, null, 2);
  if (markdown) {
    contents = '# Informe de comparación de modelos\n\n' + `Protocolo: ${protocolVersion}\n\nRepositorio: ${report.repository}\n\n`
      + '## Modelos\n\n' + report.models.map(m => `- ${m.name} — ${m.id} — Desarrollador: ${m.developer || 'pendiente'}`).join('\n')
      + '\n\n## Pesos y notas\n\n' + '| Criterio | Peso | ' + report.models.map(m => m.name).join(' | ') + ' |\n'
      + '| --- | ---: | --- | --- | --- |\n' + criteria.map(c => `| ${c.name} | ${report.weights[c.id]} % | ` + report.models.map(m => m.scores[c.id] ?? 'Sin datos').join(' | ') + ' |').join('\n')
      + '\n\n## Cálculo ponderado\n\n' + (calculationError || '| Modelo | Cobertura | Aporte parcial | Total / 5 |\n| --- | ---: | ---: | --- |\n'
        + results.map(r => `| ${label(r.id)} | ${r.coverage} % | ${r.knownContribution} | ${r.total ?? 'Pendiente: faltan notas'} |`).join('\n'))
      + '\n\nFórmula: suma de cada nota multiplicada por su peso / 100. Los faltantes no equivalen a cero ni permiten un ranking concluyente.\n'
      + '\n\n## Evidencias de las notas\n\n' + report.models.map(m => `### ${m.name}\n\n` + criteria.map(c => `- ${c.name}: ${m.evidence[c.id] || 'Sin evidencia registrada.'}`).join('\n')).join('\n\n')
      + '\n\n## Preguntas y respuestas\n\n' + questions.map(q => `### ${q.title}\n\n${q.text}\n\n` + report.models.map(m => {
        const record = report.observations.filter(r => r.model === m.id && r.questionId === q.id).at(-1);
        return `#### ${m.name}\n\n` + (!record ? 'Pendiente: no hay prueba registrada.' : !record.ok ? `Intento fallido: ${record.errorCode}. ${record.error}`
          : `Latencia observada: ${record.latencyMs} ms.\n\n${record.answer}\n\nVerificación: ${record.review}. ${record.notes || 'Sin observaciones.'}`);
      }).join('\n\n')).join('\n\n')
      + `\n\n## Decisión\n\n${report.choice.model || 'Pendiente'}\n\n${report.choice.reason || 'Sin justificación registrada.'}\n\n${report.choice.status}\n`;
  }
  contents = contents.replace(/\b(?:sk-or-v1-|gsk_)[A-Za-z0-9_-]+/g, '[clave oculta]');
  const blob = new Blob([contents], { type: markdown ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url;
  link.download = markdown ? 'informe-modelos.md' : 'evidencia-modelos.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function initialize() {
  const fields = document.querySelector('#activity-weights');
  criteria.forEach(c => { const label = element('label', c.name); const input = document.createElement('input');
    input.type = 'number'; input.min = '0'; input.max = '100'; input.step = '1'; input.required = true;
    input.id = `importance-${c.id}`; input.value = String(c.weight); label.append(input); fields.append(label); });
  renderModels(); renderQuestions(); renderGrades(); renderChoice(); calculate();
  try {
    state.metadata = await request('/api/activity');
    const catalog = await request('/api/models'); state.catalog = catalog.models; state.checkedAt = catalog.checkedAt;
    document.querySelector('#catalog-date').textContent = `Catálogo consultado: ${catalog.checkedAt || 'no disponible'}. Los modelos pueden cambiar o alcanzar límites.`;
    setStatus(state.metadata.configured ? 'Selecciona tres modelos distintos y autoriza cada sesión de prueba.'
      : 'Pendiente: configura OPENROUTER_API_KEY en .env y reinicia. La clave de Groq no se utiliza para esta actividad.', !state.metadata.configured);
    renderModels(); renderQuestions(); renderGrades(); renderChoice(); calculate(); await refreshNotice();
  } catch (problem) { setStatus(`${problem.message} No se han generado resultados de comparación.`, true); }
}

document.querySelector('#matrix-form').addEventListener('input', calculate);
document.querySelector('#matrix-form').addEventListener('submit', event => event.preventDefault());
document.querySelector('#choice-reason').addEventListener('input', calculate);
document.querySelector('#chosen-model').addEventListener('change', calculate);
consent.addEventListener('change', renderQuestions);
document.querySelector('#export-json').addEventListener('click', () => exportReport(false));
document.querySelector('#export-md').addEventListener('click', () => exportReport(true));
document.querySelector('#refresh-catalog').addEventListener('click', async () => {
  if (state.busy) return;
  readGrades();
  try { const data = await request('/api/models?refresh=1'); state.catalog = data.models; state.checkedAt = data.checkedAt;
    document.querySelector('#catalog-date').textContent = `Catálogo consultado: ${data.checkedAt}`;
    renderModels(); renderQuestions(); calculate(); setStatus('Catálogo actualizado. No se ejecutó ninguna pregunta.');
  } catch (problem) { setStatus(problem.message, true); }
});
initialize();
