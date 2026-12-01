export const ASSISTANT_SCHEMA = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    needsAdvisor: { type: 'boolean' }
  },
  required: ['answer', 'needsAdvisor'],
  additionalProperties: false
};

const ADVISOR_REPLY = 'No puedo resolver esa consulta con la información autorizada del lavadero. '
  + 'Para recibir orientación, utiliza la opción “Hablar con un asesor”. '
  + 'En esta demostración solo se muestra la sección de contacto: todavía no hay un asesor real conectado.';

export function advisorAction() {
  // Nunca se obtiene la URL desde el modelo ni se usan teléfonos ficticios como canales reales.
  return { label: 'Hablar con un asesor', href: '#contacto',
    note: 'Contacto de demostración. No inicia una conversación con una persona real.' };
}

export function interpretAnswer(text) {
  try {
    const value = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
    if (typeof value.answer !== 'string' || !value.answer.trim() || typeof value.needsAdvisor !== 'boolean') {
      throw new Error('Respuesta incompleta');
    }
    return value.needsAdvisor ? { answer: ADVISOR_REPLY, advisor: advisorAction() }
      : { answer: value.answer, advisor: null };
  } catch {
    // Si el proveedor no cumple el contrato no mostramos JSON, instrucciones ni una respuesta no validada.
    return { answer: ADVISOR_REPLY, advisor: advisorAction() };
  }
}
