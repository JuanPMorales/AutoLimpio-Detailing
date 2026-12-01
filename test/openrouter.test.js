import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpenRouterGateway, isFreeTextModel } from '../server/openrouter.js';
import { readConfig } from '../server/config.js';
import { criteria, scoreMatrix, preferredModels } from '../activity/protocol.js';

export const freeModel = { id: preferredModels[0], name: 'Google: Gemma 4 31B (free)',
  pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text'], output_modalities: ['text'] },
  supported_parameters: ['response_format'], context_length: 262144 };
export const completion = content => ({ id: 'gen-test', created: 1, model: freeModel.id,
  object: 'chat.completion', system_fingerprint: null,
  choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
  usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 } });

test('solo admite variantes :free con precios verificados y modalidades de texto', () => {
  assert.ok(isFreeTextModel(freeModel));
  for (const changes of [{ id: 'google/paid' }, { pricing: {} }, { pricing: { prompt: '0', completion: '0.1' } },
    { pricing: { prompt: '1e-9999', completion: '0' } },
    { pricing: { prompt: '0', completion: '0', request: '1' } }, { architecture: { input_modalities: ['image'], output_modalities: ['text'] } }]) {
    assert.ok(!isFreeTextModel({ ...freeModel, ...changes }));
  }
});

test('OpenRouter no reutiliza una clave de Groq y es el backend predeterminado', () => {
  const config = readConfig({ AI_API_KEY: 'clave-ficticia-groq' });
  assert.equal(config.backend, 'openrouter'); assert.equal(config.configured, false); assert.equal(config.apiKey, '');
});

test('SDK oficial envía el modelo validado sin alternativas pagas ni clave en catálogo', async () => {
  const calls = [];
  const fetcher = async (input, init) => {
    const req = input instanceof Request ? input : new Request(input, init);
    calls.push({ url: req.url, headers: req.headers, body: req.method === 'POST' ? await req.json() : null });
    return req.method === 'GET' ? Response.json({ data: [freeModel] }) : Response.json(completion('Respuesta de prueba'));
  };
  const gateway = createOpenRouterGateway(readConfig({ OPENROUTER_API_KEY: 'clave-ficticia' }), fetcher);
  const result = await gateway.send('Sistema', [{ role: 'user', content: 'Pregunta ficticia' }], freeModel.id);
  assert.equal(result.text, 'Respuesta de prueba'); assert.equal(result.usage.completionTokens, 20);
  assert.equal(calls[0].headers.has('authorization'), false);
  assert.equal(calls[1].headers.get('authorization'), 'Bearer clave-ficticia');
  assert.equal(calls[1].body.model, freeModel.id);
  assert.equal(calls[1].body.provider.allow_fallbacks, false);
  assert.equal(calls[1].body.provider.data_collection, 'deny');
  assert.deepEqual(calls[1].body.provider.max_price, { prompt: '0', completion: '0', request: '0' });
  assert.equal(calls[1].body.models, undefined);
});

test('revalida precio antes de generar y falla cerrado si cambió o falta catálogo', async () => {
  let catalogCalls = 0; let generationCalls = 0;
  const gateway = createOpenRouterGateway(readConfig({ OPENROUTER_API_KEY: 'clave-ficticia' }), async (url) => {
    if (typeof url !== 'string' || !url.endsWith('/models')) { generationCalls++; throw new Error('No debe generar'); }
    catalogCalls++;
    return Response.json({ data: [{ ...freeModel, pricing: { prompt: catalogCalls === 1 ? '0' : '1', completion: '0' } }] });
  });
  await gateway.catalog();
  await assert.rejects(gateway.send('Sistema', [], freeModel.id), { code: 'FREE_MODEL_UNAVAILABLE' });
  await assert.rejects(gateway.validate('google/paid'), { code: 'FREE_MODEL_REQUIRED' });
  assert.equal(generationCalls, 0); assert.equal(catalogCalls, 2);
  const unavailable = createOpenRouterGateway(readConfig({ OPENROUTER_API_KEY: 'clave-ficticia' }), async () => { throw new Error('Red'); });
  await assert.rejects(unavailable.send('Sistema', [], freeModel.id), { code: 'CATALOG_UNAVAILABLE' });
});

test('errores 401 y 429 del SDK son claros y nunca exponen el cuerpo del proveedor', async () => {
  for (const [status, code] of [[401, 'PROVIDER_AUTH'], [429, 'PROVIDER_LIMIT']]) {
    const gateway = createOpenRouterGateway(readConfig({ OPENROUTER_API_KEY: 'clave-ficticia' }), async (input, init) => {
      const req = input instanceof Request ? input : new Request(input, init);
      return req.method === 'GET' ? Response.json({ data: [freeModel] }) : Response.json({ error: { message: 'contenido privado', code: status } }, { status });
    });
    await assert.rejects(gateway.send('Sistema', [], freeModel.id), error => error.code === code && !error.message.includes('contenido privado'));
  }
});

test('matriz de seis criterios no transforma ausencia de evidencia en una nota cero', () => {
  const weights = Object.fromEntries(criteria.map(c => [c.id, c.weight]));
  const rows = scoreMatrix([{ id: 'A', scores: { calidad: 5 } }, { id: 'B', scores: Object.fromEntries(criteria.map(c => [c.id, 4])) }], weights);
  assert.equal(rows[0].total, null); assert.equal(rows[0].coverage, 30); assert.equal(rows[0].knownContribution, 1.5);
  assert.equal(rows[1].total, 4);
  assert.throws(() => scoreMatrix([], { ...weights, calidad: 20 }), /100/);
});

test('429 distingue límite diario y saturación del proveedor, respeta espera y oculta detalles', async () => {
  for (const scenario of [
    { message: 'Rate limit exceeded: free-models-per-day', expected: /cuota diaria gratuita/, raw: '' },
    { message: 'Provider returned error', raw: 'temporarily rate-limited upstream contenido-privado', expected: /proveedor que ejecuta este modelo/ },
    { message: 'Rate limit exceeded contenido-privado', raw: '', expected: /no confirma que se agotó tu cuota diaria/ }
  ]) {
    let calls = 0;
    const gateway = createOpenRouterGateway(readConfig({ OPENROUTER_API_KEY: 'clave-ficticia' }), async (input, init) => {
      const req = input instanceof Request ? input : new Request(input, init);
      if (req.method === 'GET') return Response.json({ data: [freeModel] });
      calls++;
      return Response.json({ error: { code: 429, message: scenario.message, metadata: { raw: scenario.raw } } }, { status: 429, headers: { 'Retry-After': '60' } });
    });
    await assert.rejects(gateway.send('Sistema', [], freeModel.id), error => {
      assert.equal(error.code, 'PROVIDER_LIMIT'); assert.match(error.message, scenario.expected);
      assert.ok(!error.message.includes('contenido-privado'));
      if (scenario.raw || !scenario.message.includes('per-day')) assert.match(error.message, /60 segundos/);
      return true;
    });
    assert.equal(calls, 1);
  }
});
