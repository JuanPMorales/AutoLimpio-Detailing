export class ProviderError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function queryProvider(system, messages, config, fetchImpl = fetch) {
  if (!config.configured) {
    throw new ProviderError(503, 'El asistente aún no está configurado. Falta la clave API en el servidor.', 'NOT_CONFIGURED');
  }
  const body = { model: config.model, messages: [{ role: 'system', content: system }, ...messages] };
  if (config.providerHost === 'api.openai.com') {
    body.store = false;
  }
  if (['api.openai.com', 'api.groq.com'].includes(config.providerHost)) {
    body.max_completion_tokens = config.maxOutputTokens;
  } else {
    body.max_tokens = config.maxOutputTokens;
  }
  let response;
  let data;
  try {
    response = await fetchImpl(config.apiUrl, {
      method: 'POST', redirect: 'error',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(config.timeoutMs)
    });
    if (response.ok) data = await response.json();
  } catch (error) {
    const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
    throw new ProviderError(502, timeout ? 'La respuesta tardó demasiado. Vuelve a intentarlo.'
      : 'No pudimos conectar con el servicio de IA. Intenta nuevamente.', timeout ? 'TIMEOUT' : 'CONNECTION_FAILED');
  }
  if (!response.ok) {
    if ([401, 403].includes(response.status)) {
      throw new ProviderError(502, 'La API rechazó las credenciales. Revisa AI_API_KEY en el servidor.', 'PROVIDER_AUTH');
    }
    if (response.status === 429) {
      throw new ProviderError(503, 'La API alcanzó su cuota o límite de uso. Intenta más tarde.', 'PROVIDER_LIMIT');
    }
    throw new ProviderError(502, 'El servicio de IA no pudo responder. Revisa el modelo y la configuración.', 'PROVIDER_ERROR');
  }
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new ProviderError(502, 'El servicio de IA no devolvió una respuesta de texto.', 'EMPTY_RESPONSE');
  }
  return text.slice(0, 12000);
}
