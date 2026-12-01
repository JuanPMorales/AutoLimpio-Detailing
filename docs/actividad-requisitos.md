# Correspondencia con los requisitos de la actividad

| Requisito | Implementación o evidencia | Estado |
| --- | --- | --- |
| Tres modelos concretos y desarrolladores | `docs/catalogo-openrouter.json`, `activity/protocol.js` | Catálogo consultado; candidatos verificados. |
| Pruebas en Playground | Enlace en `/actividad`, protocolo idéntico disponible | Ejecución manual del equipo pendiente; no se afirma que se haya hecho. |
| Cuatro preguntas iguales por modelo | `activity/protocol.js`; el servidor elige el texto canónico | Listo; doce consultas reales pendientes. |
| Ciencia, legal, cultura y proyecto | Contexto académico separado y RAG solo para proyecto | Implementado, con fuentes de contraste. |
| Comparar calidad, claridad, rapidez, costo, privacidad y ajuste | Seis criterios, evidencias y revisión humana en `/actividad` | Formulario listo; notas pendientes de datos. |
| Pesos 100 %, notas 1–5, datos faltantes explícitos | `scoreMatrix` valida rangos y evita totales concluyentes con notas faltantes | Probado automáticamente. |
| Elegir con resultados y justificar excepciones al ranking | Selector y justificación del informe | Elección definitiva pendiente. Gemma es provisional. |
| SDK oficial en backend | `server/openrouter.js`, dependencia fijada en `package-lock.json` | Probado con solicitudes simuladas. |
| Selector gratuito y validación backend | `:free`, chat de texto, entrada/salida cero, validación fresca por llamada | Probado. |
| Sin fallback pago | Sin lista alternativa; `allow_fallbacks=false`, precios máximos cero | Probado. |
| Mensajes, carga y errores | `chat.js` y laboratorio; clave, límites, red y catálogo | Implementado. |
| Secreto OPENROUTER_API_KEY | Solo backend; `.env` ignorado; nunca reutiliza Groq | Pendiente pegar una clave local válida. |
| Repositorio y prompt | `bitacora.md`, `docs/prompt-integracion-openrouter.md` | Documentados. |
| Evidencia real o bloqueo honesto | `docs/evidencia-openrouter.json`, sección 7 de bitácora | No hay clave configurada; no se simulan resultados académicos. |
| Privacidad y revisión de incidentes | Fuentes oficiales y Dragos en bitácora y README | Investigación general documentada; revisión del endpoint efectivo pendiente. |
| Entrega | Informe Markdown y JSON descargables de `/actividad` | Disponibles; solo incluyen datos registrados en esa sesión. |

Las pruebas automáticas no consumen una API real ni completan por sí mismas la actividad. Antes de entregar, ejecutar las consultas con una clave propia, contrastar respuestas, anotar limitaciones y descargar el informe. Si un modelo desaparece, registrar ID anterior, reemplazo gratuito, motivo y fecha; repetir las cuatro preguntas al reemplazo.

No se hizo push. La creación de un commit local no publica los cambios en GitHub.
