export const DISCLAIMER = 'Respuesta generada por IA. No compartas datos personales en este chat.';

// Minimización por patrones, no detección universal ni anonimización garantizada.
export function redactPersonalData(text) {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[correo oculto]')
    .replace(/\b(?:c[eé]dula|documento|cc|contrase[nñ]a|password|c[oó]digo de verificaci[oó]n)\s*[:=#-]?\s*\S+/gi, '[dato privado oculto]')
    .replace(/\b[A-Z]{3}[- ]?\d{3}\b/gi, '[placa oculta]')
    .replace(/\+?\d(?:[ ().-]*\d){6,15}\b/g, '[número oculto]');
}

export function prepareMessages(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 11) {
    throw new Error('Envía entre 1 y 11 mensajes.');
  }
  const messages = value.map((message, index) => {
    const expectedRole = index % 2 === 0 ? 'user' : 'assistant';
    if (!message || message.role !== expectedRole || typeof message.content !== 'string'
      || !message.content.trim() || message.content.length > (expectedRole === 'user' ? 1500 : 8000)) {
      throw new Error('La conversación no tiene un formato válido.');
    }
    return { role: expectedRole, content: redactPersonalData(message.content.trim()) };
  });
  if (messages.at(-1).role !== 'user') throw new Error('Falta la pregunta del usuario.');
  return messages;
}

export function formatReply(text) {
  const clean = redactPersonalData(text).replaceAll(DISCLAIMER, '').trim();
  return `${clean}\n\n${DISCLAIMER}`;
}
