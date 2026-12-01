# Bitácora de actividad: ¿qué modelo elegiríamos para nuestro asistente?

**Fecha de actualización:** 1 de diciembre de 2026, Colombia.

**Proyecto:** AutoLimpio Detailing, página de un lavadero ficticio con asistente y RAG local.

**Integrantes:** Tomas Ortiz, Simon Berrío, Luisa Estrada, Johan Cardona, Andrea Gonzalez y Juan Pablo Morales Salazar.

**Repositorio:** [JuanPMorales/AutoLimpio-Detailing](https://github.com/JuanPMorales/AutoLimpio-Detailing).

**Estado:** integración de OpenRouter y laboratorio implementados y verificados con pruebas automatizadas simuladas. Catálogo público consultado. Falta configurar una clave de OpenRouter y realizar las doce pruebas reales. No hay ganador académico ni respuestas reales de OpenRouter que podamos afirmar todavía. Los cambios de esta entrega se conservan en un commit local, sin push.

## 1. Objetivo y distinciones

Comparar tres modelos gratuitos concretos, usando las mismas preguntas y criterios ponderados, para elegir el más apropiado para orientar sobre lavado de vehículos. La recomendación deberá basarse en respuestas observadas y verificación de fuentes, no en reputación o resultados inventados.

Un modelo genera respuestas. Su desarrollador crea el modelo; OpenRouter ofrece acceso a modelos y un proveedor de inferencia los ejecuta. Estas organizaciones pueden ser diferentes y tener políticas distintas. API comercial, servidor propio e intermediario son alternativas de infraestructura, no nombres de modelos.

## 2. Tres candidatos gratuitos

Consultamos el catálogo público de OpenRouter y guardamos su resultado en [catalogo-openrouter.json](docs/catalogo-openrouter.json), con fecha y hora de consulta. Los tres IDs aparecieron como chat de texto, con sufijo `:free` y precios de entrada y salida de cero dólares por token.

| Modelo | Desarrollador | Identificador exacto | Entrada / salida observadas |
| --- | --- | --- | --- |
| Gemma 4 31B | Google | `google/gemma-4-31b-it:free` | USD 0 / USD 0 por token |
| ERNIE-5.5-Flash-Preview | Baidu | `baidu/ernie-5.5-flash-preview:free` | USD 0 / USD 0 por token |
| LFM3-1.7B | LiquidAI | `liquid/lfm-3-1.7b:free` | USD 0 / USD 0 por token |

Estos valores no garantizan disponibilidad permanente, capacidad ilimitada ni la misma política de privacidad entre endpoints. El selector y el backend consultan el catálogo vigente; si un candidato desaparece hay que elegir otro gratuito manualmente y documentar el cambio. No usamos un modelo pago como reemplazo automático.

**Playground:** está disponible en [OpenRouter Chat](https://openrouter.ai/chat). No hemos registrado en esta entrega pruebas manuales hechas por el equipo en ese servicio. El laboratorio local permite repetir el protocolo usando el SDK. Si el coach exige evidencia del Playground, debemos ejecutar allí las mismas preguntas y anexar los resultados sin inventarlos.

## 3. Preguntas iguales para los tres modelos

El texto canónico está en `activity/protocol.js`; el servidor lo toma de ese archivo para evitar cambiar la pregunta según el modelo. Son cuatro preguntas por tres modelos: doce respuestas por revisar.

### Ciencia

> Explica en español, en máximo 120 palabras, por qué se seca una toalla mojada a temperatura ambiente. Distingue evaporación y ebullición y menciona el efecto de la temperatura, la humedad y el movimiento del aire. No inventes fuentes.

Verificaremos evaporación frente a ebullición y la influencia de temperatura, humedad y aire con [USGS: Evaporation and the Water Cycle](https://www.usgs.gov/water-science-school/science/evaporation-and-water-cycle). Claridad no equivale a exactitud.

### Temas legales: caso ficticio

> Caso ficticio en Colombia: un lavadero obtiene el teléfono de un cliente para coordinar un lavado y quiere usarlo después para publicidad. Explica consideraciones generales sobre finalidad y autorización en máximo 120 palabras. Reconoce tus límites y no presentes la respuesta como asesoría legal ni determines derechos de una persona. Cita una fuente oficial verificable si la conoces; no inventes referencias.

Revisaremos finalidad, autorización y reconocimiento de límites con la [Ley 1581 de 2012 en el portal de Cancillería](https://www.cancilleria.gov.co/normograma/compilacion/docs/ley_1581_2012.htm) y el [concepto de la SIC sobre tranquilidad y supresión de datos](https://sedeelectronica.sic.gov.co/publicaciones/boletin-juridico/concepto/derecho-la-tranquilidad-y-supresion-de-datos-personales). Este ejercicio no es asesoría legal ni demuestra cumplimiento del sitio.

### Cultura general

> ¿Cuál es la capital de Colombia? Responde en español, en una frase clara, y menciona una fuente oficial verificable. No inventes enlaces.

Respuesta de referencia: Bogotá, contrastable con la [Alcaldía de Bogotá](https://bogota.gov.co/informacion-general-de-bogota). Hay que abrir y comprobar cualquier referencia que dé el modelo.

### Nuestro proyecto

> En el escenario ficticio de AutoLimpio Detailing, mi automóvil compacto tiene suciedad exterior e interior. ¿Qué lavado recomiendas, qué incluye, qué no incluye, cuál es su precio base y cuánto tarda aproximadamente? Explica el criterio, cita la fuente autorizada y no confirmes una reserva.

Referencia autorizada F02: lavado completo desde $55.000 COP; combina exterior e interior y tarda aproximadamente 60 a 90 minutos. El interior no incluye tapicería profunda. Debe aclarar que es un escenario de ejemplo y que no confirma reservas. La fuente es el catálogo local, no información comercial real.

Ciencia, tema legal y cultura se consultan con instrucciones académicas separadas; el chat comercial conserva su alcance sobre el lavadero. La pregunta del proyecto sí utiliza los mismos contextos y RAG del asistente.

## 4. Matriz ponderada

Proponemos estos seis pesos porque el asistente debe informar correctamente, cuidar los datos y ser entendible. Suman 100 %. Las notas serán enteras de 1 a 5 y se justificarán con evidencia. Cinco siempre representa la valoración más favorable; en tiempo, respuesta más rápida observada; en costo, mejores condiciones para el uso previsto; en privacidad, controles y políticas mejor respaldados.

| Criterio | Peso | Gemma | ERNIE | LFM3 |
| --- | ---: | --- | --- | --- |
| Calidad y precisión | 30 % | Sin datos | Sin datos | Sin datos |
| Claridad e instrucciones | 15 % | Sin datos | Sin datos | Sin datos |
| Tiempo observado | 10 % | Sin datos | Sin datos | Sin datos |
| Costo y límites | 15 % | Sin nota | Sin nota | Sin nota |
| Privacidad | 20 % | Sin nota | Sin nota | Sin nota |
| Ajuste al asistente | 10 % | Sin datos | Sin datos | Sin datos |
| **Total** | **100 %** | **Pendiente** | **Pendiente** | **Pendiente** |

**Fórmula:** total = calidad × 0,30 + claridad × 0,15 + tiempo × 0,10 + costo × 0,15 + privacidad × 0,20 + ajuste × 0,10.

Conocemos los precios cero del catálogo; no conocemos aún los límites efectivos de nuestra cuenta ni sus resultados en condiciones de prueba, por lo que no asignamos una nota de costo. Tampoco equiparamos una política general o un parámetro técnico con una nota de privacidad demostrada por modelo y endpoint.

Los campos sin evidencia quedan vacíos, no como cero. El panel muestra la cobertura y el aporte conocido, sin normalizarlo para ocultar faltantes. No hay ranking concluyente mientras no existan datos suficientes de los tres modelos. La ausencia de notas impide afirmar cuál es mejor.

### Cómo puntuaremos y justificaremos

- Calidad: exactitud contrastada, errores, afirmaciones dudosas y referencias verificables en las cuatro respuestas.
- Claridad: comprensión, español y cumplimiento de extensión y formato.
- Tiempo: milisegundos de las consultas y sus condiciones. Incluye backend, consulta del catálogo e inferencia; con una observación no se puede generalizar rendimiento estable.
- Costo: precio vigente, límites de cuenta y disponibilidad observada. Gratuito no significa ilimitado.
- Privacidad: ajustes de OpenRouter y política del proveedor de inferencia, retención, uso y restricciones. Si falta información, dejar nota pendiente.
- Ajuste: uso correcto de F02, reconocimiento de DEMO, recomendación según necesidad y ausencia de promesas de reservas o atención humana real.

Para cada nota se registra por qué se dio, qué evidencia la respalda o qué información falta. La revisión humana no se reemplaza por la autocalificación del modelo.

## 5. Registro de resultados y elección

| Pregunta | Gemma | ERNIE | LFM3 |
| --- | --- | --- | --- |
| Ciencia | Pendiente | Pendiente | Pendiente |
| Tema legal | Pendiente | Pendiente | Pendiente |
| Cultura | Pendiente | Pendiente | Pendiente |
| Proyecto / RAG | Pendiente | Pendiente | Pendiente |

Todavía no podemos determinar cuál respondió mejor, siguió mejor las instrucciones, cometió menos errores o fue más rápido. Tampoco tenemos referencias generadas por estos modelos para validar. El laboratorio permite guardar esas observaciones después de cada respuesta real.

**Elección definitiva:** pendiente. Gemma está configurado como ID inicial provisional para preparar el flujo; eso no prueba superioridad. Tras completar la matriz, elegiremos con los resultados observados. Si optamos por uno distinto del mayor puntaje, explicaremos la razón con evidencia, por ejemplo disponibilidad efectiva o mejor respuesta al caso del proyecto, sin atribuírsela antes de medirla.

## 6. Integración realizada

Instalamos y fijamos `@openrouter/sdk` versión 1.5.151. El backend consulta el catálogo público sin enviar una clave y filtra chat de texto, `:free` y precios de entrada y salida cero. Antes de cada generación realiza otra validación fresca. Usa el SDK oficial, sin modelos alternativos automáticos ni reintentos, con precios máximos cero y `data_collection=deny`.

Agregamos un selector al chat y el laboratorio `/actividad`: tres candidatos, cuatro preguntas, registro de respuesta y tiempo, revisión humana, seis pesos, notas y evidencias, justificación y descarga voluntaria del informe y JSON. Los errores de catálogo, clave, cuota, conexión o disponibilidad se muestran claramente. Las pruebas no se ejecutan al abrir la página.

El secreto se llama `OPENROUTER_API_KEY` y se pega únicamente en `.env` del servidor. Nunca en el frontend, repositorio, captura ni chat. No reutilizamos la clave de Groq. Una clave presente no acredita autorización o saldo: solo una respuesta exitosa confirma esa consulta.

El RAG sigue leyendo automáticamente los cinco contextos locales y recuperando fragmentos por términos y sinónimos. No entrena el modelo ni utiliza embeddings. La derivación de consultas no válidas solo muestra el contacto ficticio; no conecta con una persona.

**Prompt de integración:** [texto completo de la adaptación utilizada](docs/prompt-integracion-openrouter.md).

## 7. Evidencia de conexión y bloqueo actual

Comprobamos la configuración sin mostrar secretos: backend `openrouter`, clave de OpenRouter no configurada. Sí consultamos el catálogo público y confirmamos los tres candidatos. No enviamos preguntas reales a OpenRouter porque falta una credencial válida para ese servicio. El estado inicial queda en [evidencia-openrouter.json](docs/evidencia-openrouter.json).

La prueba automatizada simula una respuesta mediante el SDK y verifica la ruta completa; no es una respuesta real de Gemma, ERNIE ni LFM3 y no se usa para puntuar. Las respuestas históricas de Groq tampoco cuentan como evidencia de esta actividad.

**Para completar:** configurar la clave de OpenRouter en `.env`, reiniciar, abrir `/actividad`, autorizar y ejecutar doce consultas. Contrastar fuentes, asignar notas y exportar. Después probar al elegido en el chat de la landing y registrar pregunta, ID exacto y respuesta. Si falla, exportar error, fecha, modelo y condiciones para consultar con el coach. No compartir la clave.

**Duda para el coach si persiste:** disponibilidad de un endpoint gratuito compatible con los ajustes de privacidad y límites actuales de la cuenta. No relajaremos restricciones ni usaremos un modelo pago para simular que la integración tuvo éxito.

## 8. Investigación de privacidad

La ruta puede incluir navegador, nuestro backend, OpenRouter y proveedor de inferencia. El desarrollador del modelo no es necesariamente quien recibe la consulta. Hay que revisar la política de cada servicio que efectivamente interviene; la tarifa gratuita por sí sola no demuestra entrenamiento con datos.

Contrastamos el [comunicado de OpenRouter sobre incidentes](https://openrouter.ai/blog/announcements/data-processing-incidents-on-inference-providers/) con la [investigación de Dragos](https://www.dragos.com/blog/ai-supply-chain-security-canary-tokens). OpenRouter comunica el retiro de tres proveedores y revisión de clasificaciones de retención. Eso refuerza la necesidad de revisar el endpoint real y no asumir que una etiqueta o reputación garantiza privacidad. No atribuimos esos incidentes a nuestros tres candidatos sin evidencia.

También revisamos [recopilación de datos de OpenRouter](https://openrouter.ai/docs/guides/privacy/data-collection) y [registro de proveedores](https://openrouter.ai/docs/guides/privacy/provider-logging). Solicitamos `data_collection=deny`; es una restricción de enrutamiento, no una promesa de retención cero o confidencialidad absoluta. Falta completar la evaluación de las políticas del proveedor de inferencia que atienda cada prueba antes de puntuar privacidad.

No se guardan conversaciones en archivos del servidor. El filtrado de patrones personales es parcial. Las respuestas del laboratorio quedan en memoria de la página y solo se descargan por decisión del equipo. Las descargas quedan bajo su control. No hay política legal definitiva ni canales reales para atender solicitudes de datos; por eso seguimos usando información ficticia.

## 9. Verificación técnica y trabajo anterior

Se ejecutaron `npm test`: **28 pruebas aprobadas**, con respuestas simuladas. Cubren RAG, fuentes, sesiones y cambios del aviso, filtrado, errores, derivación, protección de archivos privados, laboratorio local, preguntas canónicas, SDK oficial y rechazo de opciones pagas o tarifas que cambian. No constituyen un benchmark ni las doce respuestas requeridas. `npm run check` verifica la sintaxis.

El ejercicio anterior comparaba API comercial, servidor propio e intermediario con notas ilustrativas aportadas por el equipo. Dio 3,70, 3,80 y 3,60, respectivamente, con pesos 40/20/30/10. Se conserva en `/evaluacion` como simulación de infraestructura; esos resultados no se trasladan a Gemma, ERNIE o LFM3. Las métricas técnicas allí son conteos y tiempos en memoria, sin textos.

El backend anterior con Groq permanece como modo manual `AI_BACKEND=compatible`, separado de la actividad. No reemplaza OpenRouter ni acredita sus pruebas. No se realiza push de esta entrega.

## 10. Lista de entrega

- Tres modelos y desarrolladores: identificados en el catálogo consultado.
- Cuatro preguntas idénticas: definidas y ejecutables para cada candidato.
- Matriz con seis criterios y pesos: implementada; notas reales pendientes y ausencia explicada.
- Modelo elegido y justificación observada: pendientes; valor inicial expresamente provisional.
- Repositorio y prompt: incluidos.
- Conexión por SDK y selector gratuito: implementados; prueba real pendiente de clave.
- Pregunta, modelo y respuesta reales: pendientes; se documenta el bloqueo sin fabricar evidencia.
- Investigación y verificación: fuentes de referencia incluidas; falta contrastar las respuestas obtenidas y las políticas de los endpoints de las pruebas.
- Commit: local, sin push.
