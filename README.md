# AutoLimpio Detailing

Página de un lavadero ficticio con asistente de IA, RAG local, selector de modelos gratuitos y paneles para consultar parámetros y comparar respuestas. Servicios, precios, horarios y contactos son de demostración. No se confirman reservas ni se transfiere a un asesor real.

## Instalar e iniciar

Requiere Node.js 24.6 o superior. Abre PowerShell en la carpeta del proyecto:

```powershell
cd C:\Users\JuanP\Documents\asistente
npm ci
```

Si todavía no tienes `.env`, copia la plantilla. Si ya existe, edítalo sin sobrescribirlo:

```powershell
Copy-Item .env.example .env
```

Genera tu clave en [OpenRouter API Keys](https://openrouter.ai/settings/keys) y guárdala únicamente en `.env`:

```dotenv
AI_BACKEND=openrouter
OPENROUTER_API_KEY=PEGA_AQUI_TU_CLAVE
OPENROUTER_MODEL=baidu/ernie-5.5-flash-preview:free
CONTEXT_MODE=rag
```

El ID mostrado es una opción de configuración, no una garantía de disponibilidad. El servidor valida el modelo con el catálogo vigente. Una clave de Groq no sirve para OpenRouter. `.env` está excluido de Git y no se sirve por HTTP; no pegues claves en HTML, JavaScript del navegador, contextos ni chats. Revoca cualquier clave compartida anteriormente.

```powershell
npm start
```

Abre [http://127.0.0.1:3000](http://127.0.0.1:3000). No abras el HTML con doble clic ni uses Live Server: el chat necesita el backend. Para aplicar cambios en `.env`, detén con Ctrl+C y vuelve a ejecutar `npm start`. `npm run dev` reinicia el servidor al editar código.

## Usar la aplicación

1. Pulsa **Hablar con asistente** y selecciona un modelo gratuito.
2. Lee el aviso, marca la autorización y envía una pregunta sin datos personales.
3. Consulta **Ver parámetros de IA** para ver modelo, contexto, límite de salida, espera máxima y capacidades admitidas. Abrir el panel no envía preguntas al modelo ni muestra credenciales.
4. Ante preguntas fuera del alcance o respuestas sin respaldo, aparece **Hablar con un asesor**. Este enlace lleva a contacto ficticio.
5. **Limpiar chat** borra el historial de la página y revoca su sesión de autorización.

La lista permite variantes de chat de texto con sufijo `:free` y precios de entrada y salida cero. Antes de generar, el backend consulta de nuevo el catálogo. Si el modelo desaparece, cambia de precio o no está disponible, bloquea el envío. No cambia automáticamente a modelos de pago ni reintenta las generaciones.

### Paneles locales

- [Actividad](http://127.0.0.1:3000/actividad): tres modelos, cuatro preguntas iguales, revisión humana, matriz ponderada y descargas voluntarias de los resultados de la sesión. **Ver parámetros y criterios** muestra la configuración y los pesos actuales; cada tarjeta despliega las capacidades del modelo.
- [Evaluación](http://127.0.0.1:3000/evaluacion): simulación de alternativas de infraestructura y métricas técnicas en memoria. Sus notas de ejemplo no representan calidad medida de modelos reales.

Los paneles requieren acceso local directo; rechazan hosts públicos y solicitudes reenviadas. No sustituyen autenticación para publicarlos en Internet. Las respuestas y notas del laboratorio se pierden al recargar: descarga los resultados si quieres conservarlos. El botón de elección del informe no modifica `.env`; para cambiar el modelo inicial edita `OPENROUTER_MODEL` y reinicia.

## Contextos y RAG

El contexto es la información que recibe la IA. RAG selecciona fragmentos relevantes para acompañar la pregunta; no entrena el modelo.

| Archivo | Contenido |
| --- | --- |
| `ai/contextos/01-instrucciones-sistema.txt` | Reglas, variables, saludo y formato. |
| `ai/contextos/02-contexto-negocio.txt` | Servicios, precios, horarios y condiciones ficticias. |
| `ai/contextos/03-fuentes-autorizadas.txt` | Fuentes F01–F07 que respaldan el contexto. |
| `ai/contextos/04-politica-privacidad.txt` | Borrador y controles parciales de privacidad. |
| `ai/contextos/05-capacidades.txt` | Funciones disponibles y pendientes. |

El servidor lee los cinco archivos en cada consulta. Edita los datos y sus fuentes de manera consistente; no necesitas cargarlos manualmente al proveedor. La recuperación usa términos y sinónimos, sin embeddings ni base vectorial. `CONTEXT_MODE=full` envía el contexto completo. Cambiar los contextos o el modelo actualiza la versión del aviso y requiere aceptar de nuevo.

En el laboratorio, ciencia, tema legal y cultura usan instrucciones académicas separadas. La pregunta del lavadero utiliza el RAG del proyecto.

## Estructura

| Ruta | Función |
| --- | --- |
| `index.html`, `style.css`, `chat.js` | Landing e interfaz del asistente. |
| `assets/` | Imagen local del vehículo. |
| `server/index.js` | Servidor HTTP, rutas, validaciones y sesiones. |
| `server/config.js` | Variables y selección explícita de backend. |
| `server/openrouter.js` | SDK oficial, catálogo, restricciones gratuitas y errores. |
| `server/provider.js` | Adaptador anterior para APIs compatibles con Chat Completions. |
| `server/context.js`, `server/rag.js` | Lectura de contextos y recuperación. |
| `server/privacy.js`, `server/advisor.js` | Filtro parcial de datos y derivación segura. |
| `server/errors.js`, `server/evaluation.js` | Errores y métricas en memoria. |
| `activity/`, `evaluation/` | Paneles locales de actividad y evaluación. |
| `test/` | Pruebas automatizadas con respuestas simuladas. |
| `.env.example`, `package.json`, `package-lock.json` | Plantilla, comandos y dependencias. |

## Variables de configuración

| Variable | Uso |
| --- | --- |
| `AI_BACKEND` | `openrouter` por defecto; `compatible` para el adaptador anterior. |
| `OPENROUTER_API_KEY` | Clave privada del backend. |
| `OPENROUTER_MODEL` | ID inicial de una variante `:free`, validado en vivo. |
| `BUSINESS_NAME` | Nombre utilizado en las instrucciones. |
| `CONTEXT_MODE` | `rag` o `full`. |
| `HOST` / `PORT` | `127.0.0.1` / `3000` por defecto. |
| `AI_TIMEOUT_MS` | Espera máxima de la API: 30000 ms por defecto. |
| `AI_MAX_OUTPUT_TOKENS` | Límite solicitado de salida: 1200; puede incluir razonamiento. |
| `SECURE_COOKIES` | `false` localmente; `true` al servir por HTTPS. |

La temperatura no se fija desde la aplicación; se utiliza el valor predeterminado del proveedor. Las capacidades publicadas por el modelo no significan que todos sus parámetros se envíen.

Para utilizar la integración anterior con Groq, configura manualmente `AI_BACKEND=compatible`, `AI_API_KEY`, `AI_URL=https://api.groq.com/openai/v1/chat/completions`, `AI_MODEL=openai/gpt-oss-20b` y `AI_PROVIDER_NAME=Groq`. Es una configuración distinta que no aplica el catálogo gratuito de OpenRouter. Otras APIs requieren compatibilidad con el adaptador; no se conectan automáticamente.

## Privacidad y límites

La conexión pasa por el backend, OpenRouter y el proveedor de inferencia. El SDK solicita `data_collection=deny`, máximos de precio cero y `allow_fallbacks=false`; estas restricciones no garantizan retención cero, anonimato ni cumplimiento legal completo. Revisa [las políticas de OpenRouter](https://openrouter.ai/docs/guides/privacy/data-collection) y [del proveedor de inferencia](https://openrouter.ai/docs/guides/privacy/provider-logging) antes de tratar datos reales.

No se escriben conversaciones en archivos o registros del servidor. El historial del chat mantiene hasta cinco turnos en memoria de la página; la autorización permanece en memoria del servidor hasta una hora. El filtrado de patrones personales es parcial. El laboratorio conserva sus respuestas y notas en memoria; las descargas voluntarias quedan bajo el control del usuario.

El límite local es de 20 consultas por IP cada diez minutos y cuatro simultáneas por instancia. El proveedor puede imponer otros límites. Las fotos externas pueden contactar a sus proveedores. El negocio sigue siendo ficticio y no hay agenda, pagos, canal operativo de privacidad ni transferencia humana.

## Errores y verificaciones

| Error | Acción |
| --- | --- |
| Falta clave / 401 | Revisa `OPENROUTER_API_KEY`, reinicia y recarga. |
| 402 | Revisa las condiciones de cuota o saldo de la cuenta; no hay sustitución paga automática. |
| 429 | Respeta la espera indicada. Puede ser un límite temporal o diario; cambiar de modelo no renueva la cuota diaria. |
| Modelo o endpoint no disponible | Actualiza el catálogo y elige manualmente otra variante gratuita compatible. |
| Catálogo sin conexión | Se bloquea el envío; intenta más tarde. |
| 409 | Lee y acepta la versión actual del aviso. |
| Certificados TLS | El arranque usa `--use-system-ca`; revisa los certificados del sistema sin desactivar HTTPS. |

```powershell
npm run check
npm test
```

Las pruebas usan respuestas simuladas para validar rutas, SDK, RAG, privacidad, restricciones gratuitas y matrices. No consumen la API real ni califican el rendimiento de los modelos.

Documentación externa: [SDK oficial de OpenRouter](https://openrouter.ai/docs/client-sdks/typescript/overview) y [límites vigentes](https://openrouter.ai/docs/api_reference/limits).
