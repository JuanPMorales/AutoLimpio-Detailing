import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { readConfig } from './config.js';
import { loadKnowledge, buildPrompt, publicSettings, publicParameters } from './context.js';
import { prepareMessages, formatReply, redactPersonalData } from './privacy.js';
import { queryProvider, ProviderError } from './provider.js';
import { interpretAnswer } from './advisor.js';
import { createMetrics, evaluationSnapshot } from './evaluation.js';
import { createOpenRouterGateway } from './openrouter.js';
import { questions, criteria, preferredModels, protocolVersion, academicPrompt } from '../activity/protocol.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SESSION_MS = 60 * 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function send(res, status, data, extra = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    throw new ProviderError(415, 'La solicitud debe ser JSON.', 'INVALID_TYPE');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024) throw new ProviderError(413, 'La conversación es demasiado grande.', 'TOO_LARGE');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ProviderError(400, 'La solicitud no contiene un JSON válido.', 'INVALID_JSON'); }
}

export function createApp({ config = readConfig(), root = ROOT, fetchImpl = fetch, now = Date.now } = {}) {
  const sessions = new Map();
  const limits = new Map();
  let activeRequests = 0;
  const metrics = createMetrics(now);
  const openRouter = createOpenRouterGateway(config, fetchImpl);
  const maintenance = () => {
    const time = now();
    for (const [token, session] of sessions) if (session.expires <= time) sessions.delete(token);
    for (const [ip, limit] of limits) if (limit.expires <= time) limits.delete(ip);
  };
  const timer = setInterval(maintenance, 60000).unref();
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https://images.unsplash.com; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    let pathname;
    try {
      const requestUrl = new URL(req.url, 'http://localhost');
      pathname = decodeURIComponent(requestUrl.pathname);
      const localEvaluation = pathname === '/evaluacion' || pathname === '/evaluacion/'
        || pathname.startsWith('/evaluation/') || pathname === '/api/evaluation'
        || pathname === '/actividad' || pathname === '/actividad/' || pathname.startsWith('/activity/')
        || pathname.startsWith('/api/activity');
      const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
      const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(`http://${req.headers.host}`).hostname);
      if (localEvaluation && (!loopback || !localHost || req.headers['x-forwarded-for'] || req.headers.forwarded)) {
        return send(res, 403, { error: 'La evaluación solo está disponible mediante acceso local directo.' });
      }
      if (req.method === 'GET' && pathname === '/api/evaluation') {
        const knowledge = await loadKnowledge(resolve(root, 'ai/contextos'), config);
        return send(res, 200, evaluationSnapshot(config, knowledge, metrics));
      }
      if (req.method === 'GET' && pathname === '/api/models') {
        return send(res, 200, config.backend === 'openrouter' ? await openRouter.catalog({ force: requestUrl.searchParams.get('refresh') === '1' })
          : { models: [], checkedAt: null });
      }
      if (req.method === 'GET' && pathname === '/api/activity') {
        return send(res, 200, { protocolVersion, questions, criteria, preferredModels,
          provider: 'OpenRouter', configured: config.backend === 'openrouter' && config.configured,
          backend: config.backend, parameters: publicParameters(config), repository: 'https://github.com/JuanPMorales/AutoLimpio-Detailing' });
      }
      if (req.method === 'GET' && pathname === '/api/config') {
        let activeConfig = config;
        if (config.backend === 'openrouter' && requestUrl.searchParams.has('model')) {
          const model = requestUrl.searchParams.get('model');
          await openRouter.validate(model);
          activeConfig = { ...config, model };
        }
        const knowledge = await loadKnowledge(resolve(root, 'ai/contextos'), activeConfig);
        return send(res, 200, publicSettings(knowledge, activeConfig));
      }
      if (pathname.startsWith('/api/')) {
        if (req.method !== 'POST' || !['/api/chat', '/api/consent', '/api/revoke', '/api/activity/run'].includes(pathname)) {
          return send(res, 404, { error: 'Ruta no disponible.' });
        }
        // No CORS abierto: se aceptan envíos solamente desde el origen de la página.
        const origin = req.headers.origin;
        const scheme = config.secureCookies ? 'https' : 'http';
        if (origin !== `${scheme}://${req.headers.host}` || req.headers['sec-fetch-site'] === 'cross-site') {
          return send(res, 403, { error: 'Origen de la solicitud no permitido.', code: 'INVALID_ORIGIN' });
        }
        maintenance();
        const token = /(?:^|;\s*)autolimpio_session=([a-f0-9]{48})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
        const cookie = value => `autolimpio_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${value ? 3600 : 0}${config.secureCookies ? '; Secure' : ''}`;
        if (pathname === '/api/revoke') {
          if (token) sessions.delete(token);
          return send(res, 200, { revoked: true }, { 'Set-Cookie': cookie('') });
        }
        const data = await readJson(req);
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          return send(res, 400, { error: 'La solicitud debe contener un objeto JSON.', code: 'INVALID_JSON' });
        }
        const activeConfig = config.backend === 'openrouter' ? { ...config, model: data.model || config.model } : config;
        const knowledge = await loadKnowledge(resolve(root, 'ai/contextos'), activeConfig);
        if (pathname === '/api/consent') {
          if (data.accepted !== true || data.version !== knowledge.version) {
            return send(res, 409, { error: 'Lee y acepta la versión actual del aviso.', code: 'CONSENT_REQUIRED' });
          }
          if (!config.configured) throw new ProviderError(503, config.backend === 'openrouter'
            ? 'Falta OPENROUTER_API_KEY en .env. No reutilices la clave de Groq.' : 'Falta configurar la clave API.', 'NOT_CONFIGURED');
          if (config.backend === 'openrouter') await openRouter.validate(activeConfig.model);
          if (sessions.size >= 1000) throw new ProviderError(503, 'Hay demasiadas sesiones. Intenta más tarde.', 'BUSY');
          if (token) sessions.delete(token);
          const newToken = randomBytes(24).toString('hex');
          sessions.set(newToken, { version: knowledge.version, expires: now() + SESSION_MS, acceptedAt: now(), busy: false });
          return send(res, 200, { accepted: true }, { 'Set-Cookie': cookie(newToken) });
        }
        const session = sessions.get(token);
        if (!session || session.version !== knowledge.version) {
          return send(res, 409, { error: 'Lee y acepta el aviso antes de enviar tu mensaje.', code: 'CONSENT_REQUIRED' });
        }
        if (!config.configured) throw new ProviderError(503, 'Falta configurar la clave API.', 'NOT_CONFIGURED');
        const laboratory = pathname === '/api/activity/run';
        const question = laboratory ? questions.find(q => q.id === data.questionId) : null;
        if (laboratory && (config.backend !== 'openrouter' || !question)) {
          return send(res, 400, { error: 'Selecciona una de las cuatro preguntas oficiales y utiliza OpenRouter.', code: 'INVALID_EXPERIMENT' });
        }
        let messages;
        try { messages = prepareMessages(laboratory ? [{ role: 'user', content: question.text }] : data.messages); }
        catch (error) { return send(res, 400, { error: error.message, code: 'INVALID_MESSAGES' }); }
        const ip = req.socket.remoteAddress;
        const limit = limits.get(ip) || { count: 0, expires: now() + WINDOW_MS };
        if (limit.count >= 20 || session.busy) {
          return send(res, 429, { error: 'Espera un momento antes de volver a enviar.', code: 'RATE_LIMIT' }, { 'Retry-After': '60' });
        }
        if (activeRequests >= 4) throw new ProviderError(503, 'El asistente está ocupado. Intenta nuevamente.', 'BUSY');
        limit.count += 1;
        limits.set(ip, limit);
        const projectQuestion = !laboratory || question.id === 'proyecto';
        const { system, sources } = projectQuestion ? buildPrompt(knowledge, messages, activeConfig)
          : { system: academicPrompt(), sources: [] };
        session.busy = true;
        activeRequests += 1;
        const callStarted = now();
        try {
          const completion = config.backend === 'openrouter'
            ? await openRouter.send(system, messages, activeConfig.model, { structured: projectQuestion }) : null;
          const text = completion?.text || await queryProvider(system, messages, activeConfig, fetchImpl);
          const result = projectQuestion ? interpretAnswer(text) : { answer: text, advisor: null };
          const permitted = new Set(sources.map(source => source.id));
          const safeText = result.answer.replace(/\bF\d{2}\b/g, id => permitted.has(id) ? id : '[fuente no verificada]');
          const cited = sources.filter(source => new RegExp(`\\b${source.id}\\b`).test(safeText));
          metrics.success(now() - callStarted, Boolean(result.advisor));
          const reply = formatReply(safeText);
          return send(res, 200, { reply, sources: cited, advisor: result.advisor, acceptedMessage: messages.at(-1).content,
            observation: laboratory ? { protocolVersion, questionId: question.id, question: question.text,
              model: activeConfig.model, modelName: completion.modelInfo.name, developer: completion.modelInfo.developer,
              answeredAt: new Date(now()).toISOString(), latencyMs: Math.max(0, now() - callStarted),
              answer: reply, usage: completion.usage, promptPrice: '0', completionPrice: '0',
              verification: 'pending', scope: projectQuestion ? 'RAG del lavadero' : 'Laboratorio académico separado' } : undefined,
            redacted: !laboratory && data.messages.some(m => redactPersonalData(m.content.trim()) !== m.content.trim()) });
        } catch (error) {
          metrics.failure(now() - callStarted, error instanceof ProviderError ? error.code : 'INTERNAL_ERROR');
          throw error;
        } finally { session.busy = false; activeRequests -= 1; }
      }
      if (!['GET', 'HEAD'].includes(req.method)) return send(res, 405, { error: 'Método no permitido.' });
      const publicFiles = { '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css', '/chat.js': 'chat.js',
        '/evaluacion': 'evaluation/index.html', '/evaluacion/': 'evaluation/index.html',
        '/evaluation/app.js': 'evaluation/app.js', '/evaluation/style.css': 'evaluation/style.css',
        '/evaluation/scoring.js': 'evaluation/scoring.js', '/actividad': 'activity/index.html',
        '/actividad/': 'activity/index.html', '/activity/app.js': 'activity/app.js',
        '/activity/protocol.js': 'activity/protocol.js', '/activity/style.css': 'activity/style.css' };
      let file = publicFiles[pathname];
      if (!file && pathname.startsWith('/assets/') && !pathname.includes('\\') && !pathname.includes('\0')) {
        const candidate = await realpath(resolve(root, pathname.slice(1)));
        const assets = await realpath(resolve(root, 'assets'));
        if (candidate.startsWith(`${assets}${sep}`) && MIME[extname(candidate)]) file = candidate;
      }
      if (!file) return send(res, 404, { error: 'Archivo no disponible.' });
      const content = await readFile(resolve(root, file));
      res.writeHead(200, { 'Content-Type': MIME[extname(file)], 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      if (res.headersSent) return res.end();
      if (error instanceof ProviderError) return send(res, error.status, { error: error.message, code: error.code });
      if (error instanceof URIError) return send(res, 400, { error: 'Dirección inválida.' });
      if (pathname?.startsWith('/api/')) return send(res, 500, { error: 'No se pudo cargar la configuración del asistente.', code: 'CONTEXT_ERROR' });
      return send(res, 404, { error: 'Archivo no disponible.' });
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.on('close', () => { clearInterval(timer); sessions.clear(); limits.clear(); });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = readConfig();
  const server = createApp({ config });
  server.listen(config.port, config.host, () => {
    console.log(`AutoLimpio: http://${config.host}:${config.port}`);
    console.log(config.configured ? `Asistente configurado · RAG: ${config.mode}` : `Pega tu clave en ${config.backend === 'openrouter' ? 'OPENROUTER_API_KEY' : 'AI_API_KEY'} dentro de .env y reinicia el servidor.`);
  });
}
