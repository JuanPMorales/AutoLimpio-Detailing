(() => {
  const form = document.querySelector('#chat-form');
  const field = document.querySelector('#chat-question');
  const log = document.querySelector('#chat-messages');
  const status = document.querySelector('#chat-status');
  const connection = document.querySelector('#chat-connection');
  const consent = document.querySelector('#chat-consent');
  const send = document.querySelector('#chat-send');
  const suggestions = [...document.querySelectorAll('[data-question]')];
  let settings;
  let history = [];
  let accepted = false;
  let busy = false;
  let generation = 0;
  let controller;
  let revocation = Promise.resolve();

  function updateControls() {
    const enabled = Boolean(settings?.ready && consent.checked && !busy);
    field.disabled = !enabled;
    send.disabled = !enabled;
    consent.disabled = !settings?.ready || busy;
    suggestions.forEach(button => { button.disabled = !enabled; });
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
      settings = await request('/api/config', undefined, AbortSignal.timeout(10000));
      document.querySelector('#chat-notice').textContent = settings.notice;
      connection.textContent = settings.ready ? 'IA configurada · Información de ejemplo' : 'Pendiente de configurar';
      if (showGreeting) addMessage(settings.greeting, 'assistant');
      setStatus(settings.ready ? 'Lee y acepta el aviso para comenzar.'
        : 'Falta la clave de la API. Configura AI_API_KEY en el archivo .env del servidor.', !settings.ready);
    } catch {
      settings = undefined;
      connection.textContent = 'Servidor no disponible';
      setStatus('Abre esta página desde el servidor de la aplicación (npm start).', true);
    }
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
        await request('/api/consent', { accepted: true, version: settings.noticeVersion }, signal);
        accepted = true;
      }
      content = addMessage(question, 'user');
      const result = await request('/api/chat', {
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

  loadSettings(true);
})();
