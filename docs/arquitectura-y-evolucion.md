# Arquitectura

## Principios
- Funciona sola, en el navegador: formularios, reglas fijas y plantillas locales. Sin servicios externos, cuentas ni claves.
- Lógica pura (`src/domain`) separada de la interfaz (`src/ui`) para poder probarla sin navegador.
- Nada se aprueba ni se descarga sin una acción explícita de la persona.

## Modelo de proyecto (esquema 2)
`answers` (descripción, tipo de trabajo, nombre y respuestas), `summary` (texto editado y huella de aceptación), `pending` (preguntas marcadas como pendientes), `edits` y `custom` (archivos editados o añadidos), `excluded`, `examples`, `includeExamples`, `approval` (huella del contenido aprobado), `seen` y `stage`. Las ediciones de sección de la revisión final viven en `sectionEdits` y las decisiones de alcance en `scopeDecisions` (estado de sesión; se guarda con el borrador pero no forman parte del esquema de importación).

## Flujo y puertas
`intake → summary → questions → proposal → examples → review`. Las puertas están en `src/domain/stages.js`: descripción válida, resumen aceptado y preguntas obligatorias respondidas o pendientes.

## Módulos de dominio
- `intake.js`: tipos de trabajo y comprobación de la descripción.
- `questions.js`: preguntas y reglas de visibilidad.
- `resolve.js`: respuestas vigentes (descarta las de preguntas ocultas; el resumen aceptado es el propósito).
- `summary.js`, `gaps.js`: faltantes, supuestos, incertidumbres, vacíos y contradicciones de reglas existentes.
- `scope.js` (nuevo): validador determinista de contradicciones de alcance. Revisa propósito, pasos, límites, formato de salida y ejemplos de activación/no activación. Detecta como **conflicto crítico** que la skill diga "solo analizar / no modificar" y a la vez "implementar / crear / editar / ejecutar / publicar", mostrando las frases concretas y el campo de cada una. Es un detector de reglas (palabras clave), no comprensión semántica: puede requerir revisión humana y no se resuelve solo por verlo.
- `coherence.js` (nuevo): reglas de coherencia entre campos como avisos informativos no bloqueantes (descripción que repite ejemplos completos, pasos que duplican el propósito).
- `architecture.js`, `generate.js`, `i18n.js`: recomendación de archivos y plantillas de contenido. `generate.js` genera una descripción de frontmatter breve (sin copiar ejemplos completos) y permite reconstruir `SKILL.md` aplicando ediciones por sección (`renderSkillMd`).
- `examples.js`: plantilla editable de ejemplos ilustrativos.
- `validate.js`: nombre, frontmatter, estructura, rutas y enlaces.
- `approval.js`: huellas para resumen aceptado y contenido aprobado. Cualquier edición de archivo o de sección invalida la huella de aprobación previa.

## Revisión final (etapa 6)
En `review` se pueden editar las secciones de `SKILL.md` directamente sin volver a etapas anteriores. Cada edición:
- recalcula validaciones (`validateSkill`), contradicciones de alcance (`scope.js`) y coherencia (`coherence.js`);
- invalida la aprobación previa (la huella deja de coincidir);
- mantiene bloqueada la descarga hasta que se apruebe explícitamente la versión actual.
Los conflictos críticos bloquean aprobación y descarga; se resuelven corrigiendo el texto conflictivo o, explícitamente, indicando qué instrucción prevalece (queda registrado para trazabilidad). Los avisos de coherencia no bloquean.

## Seguridad de rutas
Se bloquean rutas absolutas, `.` y `..`, barras invertidas, secuencias codificadas, nombres ocultos o reservados y extensiones ejecutables, tanto en archivos como en enlaces de `SKILL.md` y en JSON importados.

## Pendiente
- Generar varias skills a partir de una misma sesión.
- Ejecutar el script propuesto o probar la activación: queda fuera del alcance.

## Historial y estado vigente
- `docs/refactorizacion-diciembre-2026.md` documenta la refactorización de persistencia y servidor (válida índice de borradores, limita el servidor a loopback, añade pruebas de ZIP sin `unzip`). Ese historial se conserva; el estado vigente es el descrito en este archivo y en `README.md`.
- La aplicación no usa la etiqueta "MVP" en la interfaz: se muestra como "Diseñador de skills · local".
