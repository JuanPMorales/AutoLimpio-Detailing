import { OpenRouter, HTTPClient } from '@openrouter/sdk';
import { ProviderError } from './errors.js';
import { ASSISTANT_SCHEMA } from './advisor.js';

const MODELS_URL = 'https://openrouter.ai/api/v1/models';
const zero = value => typeof value === 'string' && /^0+(\.0+)?([eE][+-]?\d+)?$/.test(value);

function rateLimitMessage(error) {
  // Clasificar sin mostrar cuerpos del proveedor, identificadores o mensajes privados.
  let detail = error.error;
  if (!detail) { try { detail = JSON.parse(error.body).error; } catch {} }
  const message = String(detail?.message || '');
  const upstream = String(detail?.metadata?.raw || '');
  const retry = error.headers?.get('retry-after') || error.rawResponse?.headers?.get('retry-after');
  const seconds = /^\d+$/.test(retry || '') ? Number(retry) : NaN;
  const wait = Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 86400
    ? ` Espera ${seconds} segundos antes de reintentar.` : ' Espera antes de reintentar; no envíes varias consultas seguidas.';
  if (/free-models-per-day|daily.*(?:limit|quota)|(?:limit|quota).*per day/i.test(message)) {
    return 'OpenRouter indicó que se agotó la cuota diaria gratuita. Espera su renovación; cambiar de modelo no restablece esa cuota.';
  }
  if (/upstream|temporarily rate.limited|provider.*rate.limit/i.test(message + ' ' + upstream)) {
    return 'El proveedor que ejecuta este modelo está limitado temporalmente (429).' + wait
      + ' Puedes seleccionar manualmente otra variante :free; este error no confirma que se agotó tu cuota diaria.';
  }
  return 'OpenRouter o el proveedor del modelo rechazó la consulta por un límite de solicitudes (429).' + wait
    + ' Puede ser un límite temporal o diario; este error por sí solo no confirma que se agotó tu cuota diaria.';
}

export function isFreeTextModel(model) {
  return typeof model?.id === 'string' && model.id.endsWith(':free')
    && zero(model.pricing?.prompt) && zero(model.pricing?.completion)
    && (model.pricing?.request == null || zero(model.pricing.request))
    && model.architecture?.input_modalities?.includes('text')
    && model.architecture?.output_modalities?.includes('text')
    && (!Array.isArray(model.endpoints) || model.endpoints.includes('/api/v1/chat/completions'));
}

export function publicModel(model) {
  return { id: model.id, name: model.name || model.id,
    developer: model.name?.includes(':') ? model.name.split(':')[0].trim() : model.id.split('/')[0],
    organization: model.id.split('/')[0], promptPrice: model.pricing.prompt,
    completionPrice: model.pricing.completion, contextLength: model.context_length,
    supportedParameters: model.supported_parameters || [],
    url: `https://openrouter.ai/${model.id.split('/').map(encodeURIComponent).join('/')}` };
}

export function createOpenRouterGateway(config, fetchImpl = fetch) {
  let cached;
  async function catalog({ force = false } = {}) {
    if (!force && cached && Date.now() - cached.fetched < 60000) return cached.value;
    let response;
    let body;
    try {
      // Catálogo público: no enviar ninguna clave en esta solicitud.
      response = await fetchImpl(MODELS_URL, { signal: AbortSignal.timeout(config.timeoutMs), redirect: 'error' });
      if (response.ok) body = await response.json();
    } catch {
      throw new ProviderError(503, 'No se pudo consultar el catálogo gratuito. No se enviará la consulta al modelo.', 'CATALOG_UNAVAILABLE');
    }
    if (!response.ok || !Array.isArray(body?.data)) {
      throw new ProviderError(503, 'El catálogo no está disponible. Intenta actualizarlo más tarde.', 'CATALOG_UNAVAILABLE');
    }
    const value = { checkedAt: new Date().toISOString(), models: body.data.filter(isFreeTextModel).map(publicModel) };
    cached = { fetched: Date.now(), value };
    return value;
  }
  async function validate(modelId, force = false) {
    if (typeof modelId !== 'string' || modelId.length > 200 || !modelId.endsWith(':free')) {
      throw new ProviderError(400, 'Solo se permiten identificadores concretos terminados en :free.', 'FREE_MODEL_REQUIRED');
    }
    const result = await catalog({ force });
    const model = result.models.find(m => m.id === modelId);
    if (!model) throw new ProviderError(400, 'El modelo no figura como chat de texto gratuito con entrada y salida a cero. Selecciona otra variante :free.', 'FREE_MODEL_UNAVAILABLE');
    return model;
  }
  const client = new OpenRouter({ apiKey: config.apiKey || undefined, appTitle: 'AutoLimpio · Actividad académica',
    httpClient: new HTTPClient({ fetcher: fetchImpl }), timeoutMs: config.timeoutMs,
    retryConfig: { strategy: 'none' } });

  async function send(system, messages, modelId, { structured = true } = {}) {
    if (!config.configured) throw new ProviderError(503, 'Falta OPENROUTER_API_KEY en .env. Una clave de Groq no sirve para OpenRouter.', 'NOT_CONFIGURED');
    // Validación fresca por consulta: no aceptar una tarifa que cambió tras abrir el selector.
    const model = await validate(modelId, true);
    const parameters = { model: modelId, stream: false,
      messages: [{ role: 'system', content: system }, ...messages], maxTokens: config.maxOutputTokens,
      provider: { allowFallbacks: false, dataCollection: 'deny',
        maxPrice: { prompt: '0', completion: '0', request: '0' } } };
    if (model.supportedParameters.includes('reasoning')) parameters.reasoning = { effort: 'low', exclude: true };
    if (structured && model.supportedParameters.includes('structured_outputs')) {
      parameters.responseFormat = { type: 'json_schema', jsonSchema: { name: 'autolimpio_answer', strict: true, schema: ASSISTANT_SCHEMA } };
    } else if (structured && model.supportedParameters.includes('response_format')) {
      parameters.responseFormat = { type: 'json_object' };
    }
    let result;
    try {
      result = await client.chat.send({ chatRequest: parameters }, { retries: { strategy: 'none' }, timeoutMs: config.timeoutMs, redirect: 'error' });
    } catch (error) {
      const status = error.statusCode || error.rawResponse?.status;
      if (status === 401) throw new ProviderError(502, 'OpenRouter rechazó la clave. Revisa OPENROUTER_API_KEY y reinicia.', 'PROVIDER_AUTH');
      if (status === 402) throw new ProviderError(503, 'OpenRouter rechazó la cuota disponible. No se intentarán modelos de pago.', 'PROVIDER_CREDITS');
      if (status === 429) throw new ProviderError(503, rateLimitMessage(error), 'PROVIDER_LIMIT');
      if ([403, 404, 503].includes(status)) throw new ProviderError(503, 'No hay un endpoint gratuito disponible con las restricciones de privacidad. Elige otro :free o revisa su disponibilidad.', 'MODEL_UNAVAILABLE');
      throw new ProviderError(502, 'Falló la conexión con OpenRouter. No se cambió a otro modelo ni a una opción de pago.', 'CONNECTION_FAILED');
    }
    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new ProviderError(502, 'El modelo no devolvió texto. Selecciona otra variante gratuita.', 'EMPTY_RESPONSE');
    return { text: text.slice(0, 12000), model: model.id, modelInfo: model,
      usage: result.usage ? { promptTokens: result.usage.promptTokens, completionTokens: result.usage.completionTokens } : null };
  }
  return { catalog, validate, send };
}
