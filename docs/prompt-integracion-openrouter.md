# Prompt de integración utilizado

Adaptación del prompt de la actividad al proyecto Node.js existente, sin secretos:

> Revisa AutoLimpio Detailing y conecta su interfaz de chat con modelos gratuitos de OpenRouter. Conserva diseño, RAG local, contextos autorizados, aviso previo y derivación ante preguntas fuera del alcance.
>
> Usa el SDK oficial de OpenRouter en el backend. Consulta el catálogo actualizado y agrega un selector que solo muestre variantes :free compatibles con chat de texto y precios de entrada y salida de cero. Valida también en el backend antes de generar. No uses modelos de pago como alternativa automática.
>
> Prepara tres candidatos concretos: google/gemma-4-31b-it:free (Google), baidu/ernie-5.5-flash-preview:free (Baidu) y liquid/lfm-3-1.7b:free (LiquidAI). El primero es provisional para la conexión; no lo presentes como ganador antes de las pruebas.
>
> Agrega un laboratorio local con las mismas cuatro preguntas para los tres: ciencia, caso legal ficticio, cultura y proyecto. Usa RAG para el proyecto y contexto académico separado para las otras. Registra respuestas reales, tiempos, revisión de fuentes y errores. No inventes notas ni resultados.
>
> Implementa seis criterios con pesos que sumen 100 %, notas de 1 a 5 y campos de evidencia o falta de información. Permite justificar una elección y descargar el informe y los datos. Conserva el ejercicio anterior de infraestructura identificado como simulación.
>
> Muestra respuestas, carga y errores claros de disponibilidad, límites y conexión. Configura la clave exclusivamente como secreto OPENROUTER_API_KEY en .env. No reutilices Groq ni incluyas secretos en frontend, repositorio, registros o chat.
>
> Actualiza README y bitácora con lo implementado y pendiente. Verifica restricciones y crea un commit local. No hagas push.

Esta es la adaptación de la especificación usada para implementar el código; no afirma un envío a Lovable. La elección definitiva y las doce respuestas quedan pendientes hasta ejecutar y verificar las pruebas.
