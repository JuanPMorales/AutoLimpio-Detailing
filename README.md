# AutoLimpio Detailing

Página de un lavadero ficticio con chat, RAG local y laboratorio para comparar tres modelos gratuitos de OpenRouter. Los precios, horarios y contactos son de demostración. No hay reservas ni atención humana real.

## 1. Instalar y pegar la clave

Necesitas Node.js 24.6 o superior y una cuenta de OpenRouter. Desde la carpeta del proyecto:

```powershell
npm ci
```

Si no tienes `.env`, créalo con `Copy-Item .env.example .env`. No sobrescribas un archivo existente. Genera una clave en [OpenRouter API Keys](https://openrouter.ai/settings/keys) y pégala **únicamente en `.env`**, después del signo igual:

```dotenv
AI_BACKEND=openrouter
OPENROUTER_API_KEY=PEGA_AQUI_TU_CLAVE
OPENROUTER_MODEL=google/gemma-4-31b-it:free
CONTEXT_MODE=rag
```

La clave de Groq no sirve para OpenRouter. El backend no reutiliza `AI_API_KEY`. No pegues claves en HTML, JavaScript del navegador, contextos, informes ni chats. `.env` está excluido de Git y no se sirve por HTTP. Revoca en su proveedor cualquier clave compartida anteriormente.

```powershell
npm start
```

Abre [la aplicación](http://127.0.0.1:3000), selecciona un modelo gratuito en el chat, lee el aviso y marca la autorización antes del primer envío. No uses doble clic en HTML ni Live Server: necesitas el backend. Después de cambiar `.env`, detén con Ctrl+C y ejecuta otra vez `npm start`. `npm run dev` reinicia al editar código.

**Estado de la entrega:** catálogo público consultado y tres candidatos gratuitos verificados el 1 de diciembre de 2026. Falta `OPENROUTER_API_KEY` en el entorno revisado; las doce respuestas y la elección académica están pendientes. No se ha usado una clave de Groq para probar OpenRouter.

## 2. Completar la actividad

Abre [el laboratorio local](http://127.0.0.1:3000/actividad). También puedes realizar las primeras pruebas manualmente en el [Playground](https://openrouter.ai/chat) y registrar sus resultados en la bitácora.

1. Revisa tres candidatos y sus desarrolladores. Si uno desaparece, elige otra variante gratuita y documenta el cambio. No hay sustitución automática.
2. Lee el aviso, autoriza pruebas con datos ficticios y ejecuta las cuatro preguntas en cada modelo: doce consultas. Cada botón ejecuta una sola consulta.
3. Contrasta cada respuesta con las fuentes indicadas. Registra aciertos, errores, referencias dudosas y límites. La pregunta del proyecto usa RAG; ciencia, tema legal y cultura usan un contexto académico separado para conservar el alcance comercial del chat.
4. Compara el tiempo observado, que incluye backend, catálogo, OpenRouter e inferencia: no es un benchmark aislado del modelo. Revisa costo y límites actuales de tu cuenta.
5. Asigna notas enteras de 1 a 5 con evidencia y seis pesos que sumen 100 %. Deja vacías las notas sin respaldo. El aporte parcial no se renormaliza ni produce un ganador concluyente.
6. Elige un modelo y justifica la decisión. Si eliges otro distinto al primero del ranking, explica los resultados que lo justifican. Antes de las pruebas, la elección es provisional.
7. Descarga el informe Markdown y la evidencia JSON **antes de recargar**: respuestas y notas solo están en memoria. Revisa los archivos antes de entregar. No se suben automáticamente.
8. Selecciona el ganador en el chat de la landing, envía una pregunta ficticia y guarda pregunta, modelo y respuesta como prueba de conexión. Si falla, registra error y duda para el coach.
9. Para dejarlo como modelo inicial, cambia `OPENROUTER_MODEL` en `.env` y reinicia. La elección en el informe no modifica automáticamente el backend.

| Candidato | Desarrollador | ID exacto |
| --- | --- | --- |
| Gemma 4 31B | Google | `google/gemma-4-31b-it:free` |
| ERNIE-5.5-Flash-Preview | Baidu | `baidu/ernie-5.5-flash-preview:free` |
| LFM3-1.7B | LiquidAI | `liquid/lfm-3-1.7b:free` |

Gemma es el valor inicial **provisional**, no un ganador demostrado. El [catálogo guardado](docs/catalogo-openrouter.json) acredita IDs y tarifas observados, no calidad ni respuestas. Disponibilidad y cuotas pueden cambiar.

## 3. Conexión y archivos

Navegador → backend Node.js → SDK oficial `@openrouter/sdk` → OpenRouter → proveedor de inferencia → respuesta al navegador.

El desarrollador crea el modelo; OpenRouter facilita el acceso; el proveedor de inferencia lo ejecuta. Pueden ser organizaciones distintas. Una categoría de infraestructura no es un modelo concreto.

| Archivo | Responsabilidad |
| --- | --- |
| `server/config.js` | Carga variables y separa credenciales de OpenRouter y del adaptador anterior. |
| `server/openrouter.js` | Catálogo público sin clave, filtro gratuito y generación con SDK oficial. |
| `server/index.js` | Rutas, modelo, origen, sesión de autorización, validación y límites de consumo. |
| `chat.js` | Selector, autorización, historial en memoria, espera, respuesta, fuentes y errores rojos. |
| `server/advisor.js` | Contrato `{answer, needsAdvisor}` y derivación ante consultas fuera del alcance o respuestas mal formadas. |
| `activity/protocol.js` | Candidatos, cuatro preguntas canónicas iguales y seis criterios. |
| `activity/app.js` | Pruebas individuales, revisión humana, notas, decisión y exportación. |
| `server/evaluation.js`, `evaluation/` | Simulación anterior de infraestructura y métricas, accesible en `/evaluacion`. Sus notas de ejemplo no son resultados actuales. |

`/api/models` publica solo variantes de chat de texto `:free` con precios de entrada y salida a cero. La lista visual tiene caché de un minuto; antes de **cada generación** se revalida con un catálogo fresco. Si falla, desaparece el modelo o cambia la tarifa, se bloquea el envío. El SDK usa máximos de precio cero, `allow_fallbacks=false`, `data_collection=deny` y ningún reintento automático. No hay alternativas pagas ni cambios silenciosos de modelo.

`/api/activity/run` toma las preguntas del servidor, no un texto diferente por cada modelo. La respuesta de ciencia/legal/cultura se evalúa aparte del asistente comercial. “Hablar con un asesor” solo lleva a contacto ficticio: no transfiere a una persona.

## 4. Agregar los contextos (RAG)

El contexto es la información que recibe el modelo. RAG recupera información relevante y la entrega junto con la pregunta; no entrena ni modifica el modelo.

| Archivo del backend | Contenido |
| --- | --- |
| `ai/contextos/01-instrucciones-sistema.txt` | Reglas, variables, saludo y formato. |
| `ai/contextos/02-contexto-negocio.txt` | Servicios, precios, horarios, condiciones y restricciones ficticias. |
| `ai/contextos/03-fuentes-autorizadas.txt` | Identificadores F01–F07 y respaldo de cada dato. |
| `ai/contextos/04-politica-privacidad.txt` | Borrador, controles parciales y pendientes. |
| `ai/contextos/05-capacidades.txt` | Funciones implementadas y no disponibles. |

Edita esos archivos manteniendo fuentes y capacidades consistentes. `server/context.js` lee los cinco en cada consulta y sustituye las variables. `server/rag.js` recupera fragmentos por términos y sinónimos, conservando instrucciones y restricciones obligatorias. Es RAG léxico: no usa embeddings ni base vectorial. `CONTEXT_MODE=full` envía los contextos completos. No debes subirlos al proveedor ni pegarlos en cada mensaje.

Al cambiar contextos o modelo cambia la versión del aviso y se requiere aceptar de nuevo. Los datos DEMO nunca acreditan información de un negocio real. No agregues claves a los contextos.

## 5. Variables

| Variable | Uso inicial |
| --- | --- |
| `AI_BACKEND` | `openrouter`; `compatible` habilita manualmente el adaptador anterior. |
| `OPENROUTER_API_KEY` | Secreto del backend, vacío en la plantilla. |
| `OPENROUTER_MODEL` | ID inicial `:free`, sujeto a validación en vivo. |
| `BUSINESS_NAME` | Nombre que se sustituye en las instrucciones. |
| `CONTEXT_MODE` | `rag` o `full`. |
| `HOST` / `PORT` | `127.0.0.1` / `3000`. |
| `AI_TIMEOUT_MS` | 30000 ms. |
| `AI_MAX_OUTPUT_TOKENS` | 1200, puede incluir presupuesto interno del modelo. |
| `SECURE_COOKIES` | `false` localmente; `true` por HTTPS. |

Para conservar Groq, configura explícitamente `AI_BACKEND=compatible`, `AI_API_KEY`, `AI_URL=https://api.groq.com/openai/v1/chat/completions`, `AI_MODEL=openai/gpt-oss-20b` y `AI_PROVIDER_NAME=Groq`. Este modo manual no realiza la actividad ni usa el catálogo gratuito de OpenRouter. El adaptador REST puede ajustarse a APIs compatibles; no existe compatibilidad automática con cualquier API.

## 6. Privacidad y límites

No se escriben mensajes ni respuestas en archivos o registros del servidor. El chat mantiene hasta cinco turnos en memoria de la página y la autorización dura hasta una hora en memoria del servidor. Limpiar el chat o desmarcar la casilla revoca esa sesión. El laboratorio conserva respuestas y notas en memoria; sus descargas voluntarias quedan en el equipo del usuario. Las métricas no contienen conversaciones.

El filtro de patrones de datos personales **no garantiza anonimato**. No hay constancia persistente de autorizaciones por doce meses, canal real de privacidad, agenda, pagos ni transferencia humana. Las fotos externas pueden contactar a sus proveedores. Antes de tratar datos reales deben revisarse políticas, canales y controles.

`data_collection=deny` restringe el enrutamiento, pero no garantiza retención cero. Revisa ajustes de OpenRouter y políticas del endpoint de inferencia. Gratis no significa automáticamente entrenamiento. Fuentes: [datos de OpenRouter](https://openrouter.ai/docs/guides/privacy/data-collection), [políticas de inferencia](https://openrouter.ai/docs/guides/privacy/provider-logging), [comunicado de incidentes](https://openrouter.ai/blog/announcements/data-processing-incidents-on-inference-providers/) e [investigación de Dragos](https://www.dragos.com/blog/ai-supply-chain-security-canary-tokens).

`/actividad` y `/evaluacion` son de acceso local directo: rechazan hosts públicos y solicitudes reenviadas. No sustituyen autenticación para publicar paneles. Límite local: 20 consultas por IP cada diez minutos y cuatro simultáneas por instancia. El proveedor puede imponer límites adicionales.

## 7. Errores y comprobaciones

| Situación | Acción |
| --- | --- |
| Falta clave | Completa `OPENROUTER_API_KEY`, reinicia y recarga. |
| 401 | Revisa que la clave sea de OpenRouter, esté activa y tenga permisos. |
| 402 / cuota | Revisa condiciones de la cuenta; no se usarán modelos pagos. |
| 429 | Espera y revisa los límites gratuitos vigentes. |
| Modelo no disponible | Actualiza catálogo y elige manualmente otro `:free`; documenta el cambio. |
| Endpoint incompatible con privacidad | Revisa disponibilidad y políticas; no se rebajan restricciones automáticamente. |
| Catálogo sin conexión | Se bloquea el envío; intenta más tarde. |
| Certificados TLS | Se usa `--use-system-ca`; revisa los certificados del sistema. No desactives la validación HTTPS. |
| 409 / aviso | Lee y acepta la versión actual después de cambiar modelo o contextos. |

```powershell
npm run check
npm test
```

Las 28 pruebas automatizadas usan respuestas simuladas para validar SDK, rutas, RAG, privacidad, gratuidad y matrices. No son evidencia de rendimiento de los tres modelos. La prueba real se realiza desde la página con una clave válida y se exporta por separado.

Entrega: [bitácora](bitacora.md), [requisitos y pendientes](docs/actividad-requisitos.md), [prompt de integración](docs/prompt-integracion-openrouter.md), [estado inicial](docs/evidencia-openrouter.json), [SDK oficial](https://openrouter.ai/docs/client-sdks/typescript/overview), [límites vigentes](https://openrouter.ai/docs/api_reference/limits).
