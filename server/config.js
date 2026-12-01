export function readConfig(env = process.env) {
  const integer = (key, fallback, min, max) => {
    const value = Number(env[key] || fallback);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`Configuración inválida: ${key}`);
    }
    return value;
  };
  const backend = env.AI_BACKEND || 'openrouter';
  if (!['openrouter', 'compatible'].includes(backend)) throw new Error('AI_BACKEND debe ser openrouter o compatible.');
  const apiUrl = backend === 'openrouter' ? 'https://openrouter.ai/api/v1/chat/completions'
    : env.AI_URL || 'https://api.groq.com/openai/v1/chat/completions';
  const url = new URL(apiUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('AI_URL debe ser una URL HTTPS sin credenciales ni parámetros.');
  }
  const mode = env.CONTEXT_MODE || 'rag';
  if (!['rag', 'full'].includes(mode)) throw new Error('CONTEXT_MODE debe ser rag o full.');
  // Nunca reutilizar una clave de Groq con OpenRouter.
  const apiKey = (backend === 'openrouter' ? env.OPENROUTER_API_KEY || '' : env.AI_API_KEY || '').trim();
  return {
    backend, apiUrl, apiKey,
    model: backend === 'openrouter' ? env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free'
      : env.AI_MODEL || 'openai/gpt-oss-20b', mode,
    providerName: backend === 'openrouter' ? 'OpenRouter' : env.AI_PROVIDER_NAME || (url.hostname === 'api.groq.com' ? 'Groq' : url.hostname),
    providerHost: url.hostname,
    businessName: env.BUSINESS_NAME || 'AutoLimpio Detailing',
    configured: Boolean(apiKey && !/REEMPLAZAR|TU_CLAVE|PEGA_AQUI/i.test(apiKey)),
    host: env.HOST || '127.0.0.1',
    port: integer('PORT', 3000, 1, 65535),
    timeoutMs: integer('AI_TIMEOUT_MS', 30000, 100, 120000),
    maxOutputTokens: integer('AI_MAX_OUTPUT_TOKENS', 1200, 100, 4000),
    secureCookies: env.SECURE_COOKIES === 'true'
  };
}
