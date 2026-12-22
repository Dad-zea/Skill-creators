# SkillLab — creador local de Agent Skills

Aplicación web local para diseñar y generar Agent Skills. Funciona sola: formularios, reglas fijas y plantillas incluidas en el proyecto. No usa servicios externos, cuentas, claves ni conexión de red (Bootstrap va incluido en `assets/vendor/`, sin CDN), y tus textos no salen del navegador.

## Ejecutar

Para una guía paso a paso de inicio y ensayo, consulta [`GUIA_DE_INICIO_Y_ENSAYO.md`](GUIA_DE_INICIO_Y_ENSAYO.md).


Requisito: Node.js 18 o superior (solo para el servidor estático local y las pruebas; no hay dependencias que instalar).

```bash
npm start        # abre http://127.0.0.1:5173
npm test         # pruebas node:test; no requiere el comando externo unzip
```

Los módulos ES no cargan abriendo `index.html` con doble clic (`file://`); por eso `scripts/serve.mjs` sirve los archivos solo en 127.0.0.1. Cualquier servidor estático equivalente sirve. Los borradores se guardan por dirección y puerto del navegador.

## Flujo (6 etapas)

1. **Descripción:** campo amplio (qué skill, qué problema, para quién), tipo de trabajo y nombre opcional. Si falta información, explica qué y conserva lo escrito.
2. **Resumen:** resumen estructurado armado con una plantilla local a partir de lo escrito (no es un análisis). Editable; se acepta o se vuelve a la descripción. Datos que faltan, supuestos e incertidumbres se muestran por separado.
3. **Preguntas:** breves y con ramificación fija: la de “quién la usará” solo sale si la descripción no menciona a nadie; las de recursos (`references/`, `assets/`, `scripts/`) solo si hay palabras clave en tus respuestas; la de contexto cambia según el tipo de trabajo (software, comunitario, académico, laboratorio, varios). Cualquier pregunta se puede omitir o marcar como pendiente (sale como `TODO` en los archivos).
4. **Propuesta:** `SKILL.md` editable y recursos adicionales solo si una respuesta los justifica, cada uno con su razón. Árbol de archivos, edición por archivo y origen de cada sección.
5. **Ejemplos:** cómo invocarla, una petición que sí la activa y una que no. Plantilla editable armada con tus respuestas; es contenido ilustrativo y no se prueba ninguna activación. Opcionalmente se incluye en `SKILL.md`.
6. **Revisión y aprobación:** todos los archivos, supuestos, pendientes, avisos y ejemplos. La descarga solo se habilita tras pulsar *Aprobar contenido*; cualquier cambio posterior anula la aprobación. Descarga en ZIP o archivo por archivo.

Las etapas se bloquean hasta cumplir lo previo (descripción válida → resumen aceptado → preguntas obligatorias respondidas o pendientes) y se puede volver atrás sin perder cambios.

### Borradores y ejemplo de demostración

- Autoguardado en `localStorage` (versión de esquema 2, con migración desde la 1), varios proyectos, renombrar, abrir, eliminar con confirmación, exportar/importar JSON validado (pide confirmación antes de reemplazar uno existente).
- *Probar con ejemplo: organizar proyectos* (en “Proyectos y borradores”) carga solo opciones de demostración; los textos quedan en blanco con una sugerencia. No se guarda solo: se puede **Limpiar ejemplo y empezar una skill nueva** o **Guardar como proyecto**.

## Estructura

```text
index.html
assets/vendor/bootstrap/   Bootstrap 5.3.3 (CSS y JS, copia local, licencia MIT)
assets/css/                tokens, base, layout y components (identidad original) + app.css (tema y vistas)
src/domain/                lógica pura: preguntas, intake, resumen, vacíos, arquitectura, generación, validación, ejemplos, aprobación, etapas
src/storage/               persistencia en localStorage (inyectable)
src/export/                escritor ZIP propio (método “store”, sin compresión)
src/ui/                    DOM y vistas de cada etapa, proyectos, demo y modal
scripts/serve.mjs          servidor estático local
tests/                     pruebas con node:test
docs/                      arquitectura, preguntas abiertas, pruebas de aceptación, referencias
```

## Verificación de esta entrega

Se endurecieron la recuperación del índice local, la validación de IDs y la reversión ante fallos parciales de guardado; el servidor de desarrollo limita métodos y rutas públicas. Se añadieron pruebas para esos casos. Las pruebas y el servidor deben ejecutarse en un equipo con Node.js 18+ (`npm test`, `npm start`); el entorno de preparación no incluye Node/npm, así que no se afirma que hayan pasado aquí. Ver la guía de ensayo.

## Decisiones técnicas

- JavaScript modular sin framework. Bootstrap solo para el aspecto y los componentes (rejilla, formularios, botones, alertas, acordeón y modal); la identidad visual del prototipo (tokens, barra lateral, tarjetas) se conserva.
- Lógica pura separada de la interfaz; la interfaz no usa `innerHTML`.
- ZIP propio de ~40 líneas en lugar de una biblioteca.
- Las respuestas de preguntas que dejan de ser visibles se ignoran al generar.
- La aprobación guarda una huella simple del contenido; si cambia un archivo, deja de valer. No es una medida de seguridad.

## Limitaciones

- La recomendación de separar en varias skills es solo un aviso: se exporta la skill principal.
- El script propuesto es un esqueleto en Python que lanza `NotImplementedError`.
- Los textos fijos de los archivos están en español, inglés, portugués y francés; lo que escribes se copia sin traducir.
- Las reglas usan palabras clave en español; pueden fallar o dar falsos positivos.
- La validación comprueba estructura, nombres, rutas y enlaces, no que la skill se active bien.
- La descarga se inicia desde el navegador; la aplicación no puede confirmar dónde la guarda.
- La prueba de navegador se ejecutó con un script de Playwright que no forma parte del repositorio (ver `docs/pruebas-de-aceptacion.md`); no se probó con lector de pantalla ni en navegadores distintos de Chromium.
- No hay repositorio Git en este proyecto ni se hicieron commits.
