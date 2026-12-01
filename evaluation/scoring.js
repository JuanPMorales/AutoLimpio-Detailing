export const criterios = ['calidad', 'costo', 'privacidad', 'latencia'];

// Datos aportados por el usuario. Son valoraciones de ejemplo, no benchmarks.
export const opciones = [
  { id: 'comercial', nombre: 'Modelo comercial de IA por API', calidad: 5, costo: 2, privacidad: 3, latencia: 4 },
  { id: 'propio', nombre: 'Modelo de IA en servidor propio', calidad: 3, costo: 4, privacidad: 5, latencia: 3 },
  { id: 'intermediario', nombre: 'Modelo de IA mediante intermediario', calidad: 4, costo: 4, privacidad: 3, latencia: 3 }
];
export const pesos = { calidad: 0.4, costo: 0.2, privacidad: 0.3, latencia: 0.1 };
export const pesosCalidad = { calidad: 0.6, costo: 0.1, privacidad: 0.2, latencia: 0.1 };

function validarPesos(valores) {
  if (!valores || criterios.some(c => !Number.isFinite(valores[c]) || valores[c] < 0 || valores[c] > 1)
    || Math.abs(criterios.reduce((suma, c) => suma + valores[c], 0) - 1) > 1e-9) {
    throw new Error('Los pesos deben sumar 1 (100 %) y no pueden ser negativos.');
  }
}

export function normalizarPesos(valores) {
  if (!valores || criterios.some(c => !Number.isFinite(valores[c]) || valores[c] < 0)) {
    throw new Error('Utiliza pesos numéricos mayores o iguales a cero.');
  }
  const suma = criterios.reduce((total, c) => total + valores[c], 0);
  if (suma <= 0) throw new Error('Asigna importancia a por lo menos un criterio.');
  return Object.fromEntries(criterios.map(c => [c, valores[c] / suma]));
}

export function puntaje(opcion, importancia) {
  validarPesos(importancia);
  if (!opcion || criterios.some(c => !Number.isFinite(opcion[c]) || opcion[c] < 1 || opcion[c] > 5)) {
    throw new Error('Todas las calificaciones deben estar entre 1 y 5.');
  }
  const total = criterios.reduce((suma, c) => suma + opcion[c] * importancia[c], 0);
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export function clasificar(alternativas, importancia) {
  validarPesos(importancia);
  if (!Array.isArray(alternativas)) throw new Error('Las opciones deben ser una lista.');
  return alternativas.map(o => ({ ...o, puntaje: puntaje(o, importancia) }))
    .sort((a, b) => b.puntaje - a.puntaje);
}

export function ranking(alternativas, importancia) {
  return clasificar(alternativas, importancia).map(o => o.nombre);
}

export function elegir(alternativas, importancia, minimo) {
  if (!Number.isFinite(minimo) || minimo < 1 || minimo > 5) {
    throw new Error('La privacidad mínima debe estar entre 1 y 5.');
  }
  // Validar también las opciones excluidas para no ocultar errores de entrada.
  return clasificar(alternativas, importancia).find(o => o.privacidad >= minimo)?.nombre || null;
}
