import { ASSISTANT_SCHEMA } from './advisor.js';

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
  if (config.providerHost === 'api.groq.com' && /^openai\/gpt-oss-(20b|120b)$/.test(config.model)) {
    body.reasoning_effort = 'low';
    body.include_reasoning = false;
    body.response_format = { type: 'json_schema', json_schema: {
      name: 'autolimpio_answer', strict: true, schema: ASSISTANT_SCHEMA
    } };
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
    else {
      try { data = await response.json(); } catch { /* Solo se usa el código, nunca el cuerpo en los registros. */ }
    }
  } catch (error) {
    const certificateCodes = new Set(['SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT',
      'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY']);
    if (certificateCodes.has(error.cause?.code || error.code)) {
      throw new ProviderError(502, 'El servidor no pudo validar el certificado HTTPS de la API. '
        + 'Usa Node.js actualizado e inicia con npm start para cargar los certificados del sistema.', 'TLS_CERTIFICATE');
    }
    const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
    throw new ProviderError(502, timeout ? 'La respuesta tardó demasiado. Vuelve a intentarlo.'
      : 'No pudimos conectar con el servicio de IA. Intenta nuevamente.', timeout ? 'TIMEOUT' : 'CONNECTION_FAILED');
  }
  if (!response.ok) {
    if (response.status === 404 || ['model_not_found', 'model_decommissioned'].includes(data?.error?.code)) {
      throw new ProviderError(502, 'El modelo configurado no está disponible para tu cuenta. '
        + 'Revisa AI_MODEL en .env y reinicia el servidor.', 'MODEL_UNAVAILABLE');
    }
    if (response.status === 401) {
      throw new ProviderError(502, 'La API rechazó la clave (401). Genera una clave válida del proveedor, '
        + 'reemplaza AI_API_KEY en .env y reinicia el servidor.', 'PROVIDER_AUTH');
    }
    if (response.status === 403) {
      throw new ProviderError(502, 'La API rechazó el acceso (403). Revisa los permisos de la clave y del modelo.', 'PROVIDER_AUTH');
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
