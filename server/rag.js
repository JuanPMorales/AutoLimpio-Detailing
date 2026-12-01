const HEADINGS = [
  'HORARIOS', 'SERVICIOS Y PRECIOS DE EJEMPLO', 'CONDICIONES',
  'PROMOCIÓN DE EJEMPLO', 'RESERVAS', 'SERVICIOS NO OFRECIDOS', 'REGLAS PARA RECOMENDAR'
];
const FIXED = new Set(['FICHA', 'CONDICIONES', 'RESERVAS', 'SERVICIOS NO OFRECIDOS', 'REGLAS PARA RECOMENDAR']);
const SOURCES = { FICHA: 'F01', HORARIOS: 'F03', RESERVAS: 'F04', 'PROMOCIÓN DE EJEMPLO': 'F05' };
const STOP = new Set('que como los las del una unos unas por para con tengo tiene tienen quiero necesito cual cuanto cuesta lavado lavados carro vehiculo'.split(' '));
const ALIASES = { asientos: 'tapiceria', asiento: 'tapiceria', textiles: 'tapiceria', manchas: 'tapiceria',
  afuera: 'exterior', dentro: 'interior', abren: 'horarios', abre: 'horarios', horario: 'horarios',
  domingo: 'domingos', descuentos: 'promocion', descuento: 'promocion', promociones: 'promocion',
  reservar: 'reservas', cita: 'reservas', citas: 'reservas', agendar: 'reservas', encerado: 'cera' };

export function tokens(text) {
  const words = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) || [];
  return [...new Set(words.filter(w => w.length > 2 && !STOP.has(w)).map(w => ALIASES[w] || w))];
}

export function createChunks(text) {
  const positions = HEADINGS.map(title => ({ title, start: text.indexOf(`\n${title}\n`) }));
  if (positions.some(p => p.start < 0) || positions.some((p, i) => i && p.start <= positions[i - 1].start)) {
    throw new Error('Revisa los encabezados de 02-contexto-negocio.txt.');
  }
  const sections = [{ title: 'FICHA', text: text.slice(0, positions[0].start).trim() },
    ...positions.map((p, i) => ({ title: p.title, text: text.slice(p.start, positions[i + 1]?.start).trim() }))];
  return sections.flatMap(section => {
    const texts = section.title === 'SERVICIOS Y PRECIOS DE EJEMPLO'
      ? section.text.slice(section.title.length).trim().split(/\n\s*\n/)
      : [section.text];
    return texts.filter(Boolean).map((content, index) => ({
      id: `${section.title}-${index}`, title: section.title,
      source: SOURCES[section.title] || 'F02', fixed: FIXED.has(section.title),
      demo: true, text: content
    }));
  });
}

export function retrieve(chunks, query, previousQuery = '') {
  const current = tokens(query);
  const previous = tokens(previousQuery);
  const allServices = /servicios|tipos|cat[aá]logo|listado|opciones/i.test(query);
  const candidates = chunks.filter(c => !c.fixed).map(chunk => {
    const terms = tokens(chunk.text);
    const score = current.reduce((sum, term) => {
      if (!terms.includes(term)) return sum;
      const frequency = chunks.filter(c => tokens(c.text).includes(term)).length;
      return sum + Math.log(1 + chunks.length / (1 + frequency));
    }, 0) + previous.filter(term => terms.includes(term)).length * 0.15;
    return { ...chunk, score };
  }).sort((a, b) => b.score - a.score);
  const selected = allServices ? candidates.filter(c => c.title === 'SERVICIOS Y PRECIOS DE EJEMPLO')
    : candidates[0]?.score >= 0.3 ? candidates.filter(c => c.score >= 0.3).slice(0, 4) : candidates;
  // Los paquetes deben conservar las inclusiones y exclusiones de sus componentes.
  const needsComplete = selected.some(c => /^- Lavado (completo|premium):/m.test(c.text));
  const related = needsComplete ? chunks.filter(c => /^- Lavado (exterior|interior|completo):/m.test(c.text)) : [];
  const unique = new Map([...chunks.filter(c => c.fixed), ...selected, ...related].map(c => [c.id, c]));
  return [...unique.values()];
}
