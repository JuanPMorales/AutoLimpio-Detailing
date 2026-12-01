# AutoLimpio Detailing

Landing de lavado de vehículos con un asistente de IA y **RAG local**. Los precios, horarios, promociones y contactos siguen siendo ficticios. No hay reservas ni atención humana real.

## Iniciar: pega tu clave y ejecuta

1. Instala **Node.js 24.6 o superior**, preferiblemente una versión LTS.
2. Abre una terminal en la carpeta del proyecto.
3. Abre **`.env`** en tu computadora. Si descargaste el repositorio de GitHub, crea ese archivo copiando la plantilla:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Pega tu clave después del signo `=` en esta línea de **`.env`**:

   ```dotenv
   AI_API_KEY=pega_aqui_tu_clave_real
   ```

   **Ese es el único lugar donde debes pegar la clave.** No la pongas en `chat.js`, el HTML ni los contextos. `.env` está excluido de Git y el servidor no permite descargarlo.

5. La configuración inicial utiliza **Groq** y `openai/gpt-oss-20b`. Crea tu clave en [GroqCloud](https://console.groq.com/keys). Necesitas acceso al modelo y cuota disponible. Si tu cuenta utiliza otro modelo, cambia `AI_MODEL` por uno de los [modelos disponibles](https://console.groq.com/docs/models). El anterior modelo `llama-3.3-70b-versatile` puede no estar disponible para tu cuenta; no lo conserves al migrar una configuración anterior.
6. Inicia la aplicación:

   ```powershell
   npm start
   ```

7. Abre **[http://127.0.0.1:3000](http://127.0.0.1:3000)**, despliega “Hablar con asistente”, lee el aviso, marca la autorización y escribe una consulta sin datos personales.

Para aplicar cambios en `.env`, detén con `Ctrl+C` y ejecuta nuevamente `npm start`. No necesitas `npm install`: el servidor utiliza exclusivamente módulos incluidos en Node.js. `npm run dev` reinicia el backend al editar su código.

El arranque usa `--use-system-ca` para confiar en los certificados ya instalados en el sistema operativo. Resuelve redes con certificados de empresa/antivirus sin desactivar la validación HTTPS. No uses `NODE_TLS_REJECT_UNAUTHORIZED=0` ni deshabilites certificados.

Si una clave se compartió en un chat o captura, revócala en GroqCloud y genera una nueva. Pégala solo en `.env`, sin barras `\` al final de la línea, y reinicia. “IA configurada” solo indica que el servidor cargó una clave, no que Groq la haya validado.

No abras el HTML con doble clic ni uses Live Server: el chat necesita el backend. Sin clave, la landing funciona y el panel indica que falta configurar el asistente; no se simulan respuestas de IA.

## Variables privadas

| Variable | Valor inicial / función |
| --- | --- |
| `AI_API_KEY` | Vacía: pega aquí tu clave. |
| `AI_URL` | `https://api.groq.com/openai/v1/chat/completions` |
| `AI_MODEL` | `openai/gpt-oss-20b` |
| `AI_PROVIDER_NAME` | `Groq`, nombre mostrado en el aviso. |
| `BUSINESS_NAME` | `AutoLimpio Detailing`, sustituye la variable de la plantilla. |
| `CONTEXT_MODE` | `rag`; utiliza `full` para enviar todo el catálogo. |
| `HOST` / `PORT` | `127.0.0.1` / `3000`. |
| `AI_TIMEOUT_MS` | `30000`, espera máxima de la API. |
| `AI_MAX_OUTPUT_TOKENS` | `1200`, límite de salida solicitado, incluidos tokens internos del modelo. |
| `SECURE_COOKIES` | `false` localmente; `true` al servir por HTTPS. |

## Cambiar de proveedor

El adaptador utiliza **API compatibles con Chat Completions**. No conecta cualquier API nativa sin cambios. Modifica la URL, nombre, modelo y clave en `.env`:

- Gemini compatible: `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`
- DeepSeek compatible: `https://api.deepseek.com/chat/completions`
- OpenAI: `https://api.openai.com/v1/chat/completions` (con un modelo de OpenAI disponible en tu cuenta).

Elige un identificador de modelo disponible en tu proveedor. Para otro formato, adapta `server/provider.js`: encabezados, cuerpo y extracción de respuesta. No cambies la interfaz del navegador ni coloques claves en ella.

Se limita la salida con `max_completion_tokens` para Groq/OpenAI y `max_tokens` para los demás; verifica su compatibilidad. Se envía `store: false` únicamente a OpenAI, que **no equivale a retención cero** en sus sistemas. No se envía ese parámetro a Groq.

En GPT-OSS 20B/120B de Groq se configura `reasoning_effort=low` y `include_reasoning=false`. Así se reserva un presupuesto adecuado y la interfaz recibe únicamente la respuesta final.

## Cómo funciona el RAG

```text
Chat → aceptación del aviso → servidor → filtrado de mensajes
     → lectura de los cinco contextos → recuperación local
     → API de IA → respuesta con fuentes → chat
```

La búsqueda es **léxica**, con normalización de tildes, equivalencias sencillas y puntuación por relevancia. No usa embeddings ni entrena el modelo. Selecciona hasta cuatro fragmentos variables y añade los servicios componentes cuando recupera paquetes como completo o premium, conservando sus exclusiones. Para preguntas sobre el catálogo incluye todos los servicios. Sin coincidencias suficientes utiliza todo el catálogo, que actualmente es pequeño.

Las reglas, el estado DEMO, condiciones, reservas, servicios no ofrecidos, criterios de recomendación, política, capacidades y registro de fuentes se incluyen siempre. Se añade el aviso final a cada respuesta y se muestran los IDs citados que estaban permitidos en la recuperación. Esto no demuestra que todas las afirmaciones sean correctas: deben evaluarse.

### Actualizar la información automáticamente

Edita estos archivos en UTF-8:

| Archivo | Uso |
| --- | --- |
| `ai/contextos/01-instrucciones-sistema.txt` | Rol, reglas y plantilla. |
| `ai/contextos/02-contexto-negocio.txt` | Servicios, precios, horarios y datos ficticios. |
| `ai/contextos/03-fuentes-autorizadas.txt` | Registro F01–F07. |
| `ai/contextos/04-politica-privacidad.txt` | Borrador y controles parciales implementados. |
| `ai/contextos/05-capacidades.txt` | Funciones disponibles y límites. |

**La siguiente consulta vuelve a leer los archivos e indexa en memoria la información actualizada.** No se necesita un comando de indexación ni una base vectorial. Si cambian los documentos o el proveedor/modelo, cambia la versión del aviso y se exige aceptarlo de nuevo.

Conserva los encabezados del archivo 02. Si los renombras, adapta `server/rag.js`. Añadir un PDF a esa carpeta no basta: este cargador lee los cinco TXT conocidos. Puedes contrastar resultados con `CONTEXT_MODE=full`. `BUSINESS_NAME` sustituye la variable de la plantilla, pero no reescribe las menciones dentro de los documentos.

## Consultas inválidas o sin respaldo

El modelo clasifica cada consulta y devuelve una respuesta estructurada con `answer` y `needsAdvisor`. Cuando está fuera del ámbito del negocio, es incomprensible, no tiene información suficiente, requiere una acción no habilitada o pide una persona, el chat muestra **“Hablar con un asesor”**. El servidor reemplaza la respuesta por un aviso de derivación y no contesta sobre temas ajenos.

La opción lleva a `#contacto` y cierra el panel para que se vea esa sección. **No conecta a una persona real**: los contactos actuales son ficticios. Saludos, agradecimientos, errores ortográficos entendibles y preguntas de seguimiento no se rechazan por sí solos. Si una pregunta adicional permite recomendar un lavado, la IA puede hacerla.

GPT-OSS en Groq utiliza JSON Schema estricto para este contrato. Otros proveedores reciben el formato en las instrucciones; si no devuelven una respuesta válida, se muestra la opción de asesor como respaldo, sin exponer JSON al usuario. La clasificación semántica del modelo requiere evaluación y puede cometer errores.

## Estructura

```text
index.html / style.css / assets/    Landing
chat.js                            Interfaz, historial y autorización
server/index.js                    HTTP, archivos permitidos, sesiones y límites
server/config.js                   Variables privadas del entorno
server/context.js                  Carga de contextos y plantilla
server/rag.js                      Fragmentación y recuperación local
server/provider.js                 Llamada a la API
server/advisor.js                  Contrato de respuesta y derivación a contacto
server/privacy.js                  Validación, filtrado y aviso final
ai/contextos/                      Información autorizada
test/                              Pruebas sin claves reales
.env.example                       Plantilla pública sin credenciales
.env                               Clave privada local, no se sube
```

## Privacidad y límites reales

- Antes de enviar se muestra qué recibe el proveedor y se exige aceptación explícita de la versión del aviso. El servidor mantiene token aleatorio, fecha y versión en memoria hasta una hora. No es una constancia persistente de doce meses.
- La cookie es `HttpOnly` y `SameSite=Strict`. El servidor rechaza solicitudes de otro origen. `localhost` y `127.0.0.1` son orígenes diferentes.
- El navegador conserva hasta cinco turnos. Recargar o “Limpiar chat” elimina el historial local; cerrar el panel lo conserva. Limpiar o desmarcar la autorización solicita además revocar la sesión. El backend no escribe conversaciones en archivos ni logs.
- Se filtran patrones de correos, números largos, placas, documentos y contraseñas **en mensajes e historial** antes de llamar a la API. No detecta todos los nombres, direcciones ni datos personales. También se filtra la respuesta. No envíes datos reales o sensibles.
- Hay un límite de 20 consultas por IP cada diez minutos, una consulta simultánea por sesión y cuatro por instancia. No se confía en `X-Forwarded-For`; detrás de un proxy sus visitantes pueden compartir límite.
- Limpiar el chat no elimina solicitudes ya recibidas por el proveedor. Revisa sus condiciones y retención antes de atender clientes reales.
- La política sigue siendo un borrador con controles parciales. No existe agenda, pagos ni transferencia humana. Los teléfonos, correo y redes de demostración no son operativos.

## Pruebas

```powershell
npm test
npm run check
```

Las pruebas cubren recuperación y actualización de contextos, restricciones obligatorias, archivos privados, validación y filtrado de historial, autorización, límites y errores de proveedor. Utilizan un proveedor simulado, sin gastar saldo ni usar una clave real.

Para probar realmente, pega tu clave, inicia la app y consulta qué incluye el lavado completo o el horario de los domingos. Debe indicar que es un escenario de ejemplo y citar F02/F03. Ante festivos desconocidos o reservas, no debe inventar disponibilidad ni afirmar que agendó una cita. La conducta del modelo requiere evaluación con el proveedor real.

## Publicación

Se necesita un alojamiento con **Node.js**. GitHub Pages y otros alojamientos exclusivamente estáticos no ejecutan `/api/chat`. Configura las variables como secretos del alojamiento, `HOST=0.0.0.0` si su plataforma lo requiere y HTTPS con `SECURE_COOKIES=true`. El proxy debe conservar el Host público para la comprobación de origen.

Sesiones y límites son de una instancia y se pierden al reiniciar. Para varias instancias o auditoría de autorizaciones, usa almacenamiento compartido y revisa la política antes de prometer conservación persistente. Un push a GitHub no despliega por sí solo este backend.

## Solucionar problemas

| Mensaje | Solución |
| --- | --- |
| Falta la clave API | Completa `AI_API_KEY` en `.env` y reinicia. |
| La API rechazó la clave (401) | Genera una clave válida de Groq, pégala en `.env` y reinicia. La clave anterior puede estar revocada o ser incorrecta. |
| La API rechazó el acceso (403) | Revisa permisos del proyecto, clave y modelo en GroqCloud. |
| Modelo no disponible (404) | Usa `AI_MODEL=openai/gpt-oss-20b` u otro ID disponible para tu cuenta; reinicia el servidor. |
| Error de certificado HTTPS | Actualiza Node.js y reinicia con `npm start`, que usa los certificados del sistema. No desactives TLS. |
| Cuota o límite de API | Revisa saldo y cuotas en el panel del proveedor. |
| Lee y acepta el aviso | Lee la versión actual y vuelve a marcar la casilla. |
| Servidor no disponible | Ejecuta `npm start` y abre su URL, no el archivo HTML. |
| Error de contextos | Revisa los cinco nombres, encabezados, fuentes y variables. |

Documentación: [Node.js](https://nodejs.org/), [Groq compatible con OpenAI](https://console.groq.com/docs/openai), [inicio rápido Groq](https://console.groq.com/docs/quickstart), [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Gemini compatible](https://ai.google.dev/gemini-api/docs/openai), [DeepSeek](https://api-docs.deepseek.com/).
