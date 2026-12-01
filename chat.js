(() => {
  const form = document.querySelector('#chat-form');
  const field = document.querySelector('#chat-question');
  const log = document.querySelector('#chat-messages');
  const status = document.querySelector('#chat-status');
  const connection = document.querySelector('#chat-connection');
  const consent = document.querySelector('#chat-consent');
  const send = document.querySelector('#chat-send');
  const modelSelect = document.querySelector('#chat-model');
  let selectedModel = '';
  let catalogReady = false;
  let catalogModels = [];
  const suggestions = [...document.querySelectorAll('[data-question]')];
  let settings;
  let history = [];
  let accepted = false;
  let busy = false;
  let generation = 0;
  let controller;
  let revocation = Promise.resolve();

  function renderParameters() {
    const list = document.querySelector('#chat-parameter-values'); list.replaceChildren();
    if (!settings?.parameters) { list.textContent = 'Configuración no disponible.'; return; }
    const p = settings.parameters;
    const model = catalogModels.find(m => m.id === (selectedModel || settings.model));
    const rows = [
      ['Servicio de acceso', settings.backend === 'openrouter' ? 'OpenRouter' : 'API compatible'],
      ['Modelo', selectedModel || settings.model], ['Desarrollador', model?.developer || 'No disponible en el catálogo'],
      ['Contexto máximo del modelo', model?.contextLength ? `${model.contextLength.toLocaleString('es-CO')} tokens` : 'No disponible'],
      ['Límite solicitado de salida', `${p.maxOutputTokens} tokens (puede incluir razonamiento)`],
      ['Espera máxima de la API', `${p.timeoutMs / 1000} segundos`],
      ['Recuperación de contexto', `${p.contextMode === 'rag' ? 'RAG por términos y sinónimos' : 'Contexto completo'} · ${p.contextFiles} archivos`],
      ['Temperatura', 'No fijada por la aplicación; valor predeterminado del proveedor'],
      ['Tarifa de entrada / salida', model ? `USD ${model.promptPrice} / ${model.completionPrice} por token` : 'Sin verificación de catálogo'],
      ['Alternativa automática', p.automaticFallback === false ? 'Deshabilitada; no se cambia a modelos pagos' : 'No definida en este modo'],
      ['Recopilación para entrenamiento', p.dataCollection === 'deny' ? 'Se solicita data_collection=deny; no garantiza retención cero' : 'Revisar política del proveedor'],
      ['Parámetros admitidos por el modelo', model?.supportedParameters?.join(', ') || 'Sin información del catálogo']
    ];
    rows.forEach(([name, value]) => { const term = document.createElement('dt'); term.textContent = name;
      const description = document.createElement('dd'); description.textContent = value; list.append(term, description); });
  }

  document.querySelector('#chat-parameters-toggle').addEventListener('click', event => {
    const panel = document.querySelector('#chat-parameters'); panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
    event.currentTarget.textContent = panel.hidden ? 'Ver parámetros de IA' : 'Ocultar parámetros de IA';
    renderParameters();
  });

  function updateControls() {
    const enabled = Boolean(settings?.ready && (settings.backend !== 'openrouter' || catalogReady) && consent.checked && !busy);
    field.disabled = !enabled;
    send.disabled = !enabled;
    consent.disabled = !settings?.ready || busy;
    suggestions.forEach(button => { button.disabled = !enabled; });
    modelSelect.disabled = busy || !catalogReady;
  }

  function setStatus(text, error = false) {
    status.textContent = text;
    status.classList.toggle('error', error);
  }

  function addMessage(text, role, sources = [], advisor = null) {
    const bubble = document.createElement('div');
    bubble.className = `chat-message ${role}`;
    const name = document.createElement('strong');
    name.textContent = role === 'user' ? 'Tú' : 'Asistente de IA';
    const content = document.createElement('p');
    content.textContent = text;
    bubble.append(name, content);
    if (sources.length) {
      const references = document.createElement('p');
      references.className = 'chat-sources';
      references.textContent = `Fuentes citadas (demostración): ${sources.map(s => `${s.id} — ${s.name}`).join('; ')}.`;
      bubble.append(references);
    }
    if (advisor) {
      const link = document.createElement('a');
      link.className = 'chat-advisor-button';
      link.href = '#contacto';
      link.textContent = 'Hablar con un asesor';
      link.addEventListener('click', () => {
        document.querySelector('.chat-widget').open = false;
      });
      const note = document.createElement('p');
      note.className = 'chat-advisor-note';
      note.textContent = 'Contacto de demostración. No inicia una conversación con una persona real.';
      bubble.append(link, note);
    }
    log.append(bubble);
    bubble.scrollIntoView({ block: 'nearest' });
    return content;
  }

  async function request(path, data, signal) {
    const response = await fetch(path, {
      method: data === undefined ? 'GET' : 'POST', credentials: 'same-origin',
      headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data), signal
    });
    const result = await response.json();
    if (!response.ok) {
      const error = new Error(result.error || 'El asistente no pudo responder.');
      error.code = result.code;
      throw error;
    }
    return result;
  }

  async function loadSettings(showGreeting = false) {
    try {
      settings = await request(`/api/config${selectedModel ? `?model=${encodeURIComponent(selectedModel)}` : ''}`, undefined, AbortSignal.timeout(15000));
      document.querySelector('#chat-notice').textContent = settings.notice;
      connection.textContent = settings.ready ? 'IA configurada · Información de ejemplo' : 'Pendiente de configurar';
      if (showGreeting) addMessage(settings.greeting, 'assistant');
      setStatus(settings.ready ? 'Lee y acepta el aviso para comenzar.'
        : `Falta la clave de la API. Configura ${settings.backend === 'openrouter' ? 'OPENROUTER_API_KEY' : 'AI_API_KEY'} en el archivo .env del servidor.`, !settings.ready);
    } catch {
      settings = undefined;
      connection.textContent = 'Servidor no disponible';
      setStatus('Abre esta página desde el servidor de la aplicación (npm start).', true);
    }
    renderParameters();
    updateControls();
  }

  consent.addEventListener('change', () => {
    accepted = false;
    if (!consent.checked) {
      revocation = request('/api/revoke', {}).catch(() => {});
      setStatus('No se enviarán consultas mientras el aviso no esté aceptado.');
    } else setStatus('Puedes escribir tu consulta. No incluyas datos personales.');
    updateControls();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const question = field.value.trim();
    if (!question || busy || !settings?.ready || !consent.checked) return;
    busy = true;
    const currentGeneration = generation;
    controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]);
    updateControls();
    log.setAttribute('aria-busy', 'true');
    setStatus('El asistente está escribiendo…');
    let content;
    try {
      await revocation;
      if (!accepted) {
        await request('/api/consent', { accepted: true, version: settings.noticeVersion, model: selectedModel || settings.model }, signal);
        accepted = true;
      }
      content = addMessage(question, 'user');
      const result = await request('/api/chat', {
        model: selectedModel || settings.model,
        messages: [...history.slice(-10), { role: 'user', content: question }]
      }, signal);
      if (currentGeneration !== generation) return;
      if (typeof result.reply !== 'string' || typeof result.acceptedMessage !== 'string') {
        throw new Error('El asistente devolvió una respuesta inválida.');
      }
      content.textContent = result.acceptedMessage;
      addMessage(result.reply, 'assistant', result.sources || [], result.advisor);
      history = [...history, { role: 'user', content: result.acceptedMessage },
        { role: 'assistant', content: result.reply.slice(0, 8000) }].slice(-10);
      field.value = '';
      setStatus(result.redacted ? 'Se ocultaron posibles datos personales antes del envío. Evita compartirlos.' : '');
    } catch (error) {
      if (currentGeneration !== generation) return;
      content?.parentElement.remove();
      if (error.code === 'CONSENT_REQUIRED') {
        consent.checked = false;
        accepted = false;
        await loadSettings();
      }
      setStatus(error.name === 'TimeoutError' ? 'La respuesta tardó demasiado. Intenta nuevamente.' : error.message, true);
    } finally {
      if (currentGeneration === generation) {
        busy = false;
        log.setAttribute('aria-busy', 'false');
        updateControls();
        if (!field.disabled) field.focus();
      }
    }
  });

  suggestions.forEach(button => button.addEventListener('click', () => {
    field.value = button.dataset.question;
    form.requestSubmit();
  }));

  document.querySelector('#chat-clear').addEventListener('click', async () => {
    generation += 1;
    controller?.abort();
    history = [];
    accepted = false;
    busy = false;
    consent.checked = false;
    field.value = '';
    log.replaceChildren();
    log.setAttribute('aria-busy', 'false');
    revocation = request('/api/revoke', {}).catch(() => {});
    if (settings) addMessage(settings.greeting, 'assistant');
    setStatus('Conversación borrada de esta página. Lee el aviso para iniciar otra.');
    updateControls();
  });

  modelSelect.addEventListener('change', async () => {
    selectedModel = modelSelect.value;
    catalogReady = Boolean(selectedModel);
    history = []; accepted = false; consent.checked = false;
    log.replaceChildren();
    revocation = request('/api/revoke', {}).catch(() => {});
    await loadSettings(true);
  });

  async function initialize() {
    await loadSettings(true);
    if (settings?.backend !== 'openrouter') return;
    document.querySelector('#chat-model-picker').hidden = false;
    try {
      const catalog = await request('/api/models', undefined, AbortSignal.timeout(15000));
      catalogModels = catalog.models;
      modelSelect.replaceChildren();
      catalog.models.forEach(model => {
        const option = document.createElement('option'); option.value = model.id;
        option.textContent = `${model.name} · entrada/salida $0`; modelSelect.append(option);
      });
      catalogReady = catalog.models.length > 0;
      if (!catalogReady) throw new Error('No hay variantes :free disponibles.');
      const available = catalog.models.some(model => model.id === settings.model);
      if (available) { modelSelect.value = settings.model; selectedModel = settings.model; }
      else {
        const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Selecciona otra variante gratuita';
        modelSelect.prepend(placeholder); modelSelect.value = ''; catalogReady = false;
        modelSelect.disabled = false;
      }
      document.querySelector('#chat-catalog-status').textContent = 'Solo variantes :free verificadas. Sin cambios automáticos a modelos de pago.';
      renderParameters();
      updateControls();
      if (!available) { modelSelect.disabled = false; setStatus('El modelo configurado ya no está en el catálogo. Elige otra variante gratuita.', true); }
    } catch {
      catalogReady = false; updateControls();
      setStatus('No se pudo cargar el catálogo gratuito. Recarga para reintentar; no se usarán modelos de pago.', true);
    }
  }
  initialize();
})();
