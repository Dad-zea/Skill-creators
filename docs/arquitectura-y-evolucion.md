# Arquitectura

## Principios
- Funciona sola, en el navegador: formularios, reglas fijas y plantillas locales. Sin servicios externos, cuentas ni claves.
- Lógica pura (`src/domain`) separada de la interfaz (`src/ui`) para poder probarla sin navegador.
- Nada se aprueba ni se descarga sin una acción explícita de la persona.

## Modelo de proyecto (esquema 2)
`answers` (descripción, tipo de trabajo, nombre y respuestas), `summary` (texto editado y huella de aceptación), `pending` (preguntas marcadas como pendientes), `edits` y `custom` (archivos editados o añadidos), `excluded`, `examples`, `includeExamples`, `approval` (huella del contenido aprobado), `seen` y `stage`. `sectionEdits` (título de sección → texto, edición por sección de la revisión final) y `scopeDecisions` (id de conflicto → campo que prevalece, decisión explícita de alcance) se guardan con el borrador, forman parte del esquema de importación y se validan al importar (tipos y tamaños acotados, sin propiedades arbitrarias). Borradores del esquema 1 se migran a esquema 2 sin perder datos válidos; los campos nuevos quedan vacíos.

## Flujo y puertas
`intake → summary → questions → proposal → examples → review`. Las puertas están en `src/domain/stages.js`: descripción válida, resumen aceptado y preguntas obligatorias respondidas o pendientes.

## Módulos de dominio
- `intake.js`: tipos de trabajo y comprobación de la descripción.
- `questions.js`: preguntas y reglas de visibilidad.
- `resolve.js`: respuestas vigentes (descarta las de preguntas ocultas; el resumen aceptado es el propósito).
- `summary.js`, `gaps.js`: faltantes, supuestos, incertidumbres, vacíos y contradicciones de reglas existentes.
- `questions.js`: preguntas y reglas de visibilidad. Incluye la categoría **Ciberseguridad** con enfoque (defensiva / ofensiva autorizada-laboratorio / ambas) y sus preguntas condicionales separadas por enfoque. Nunca asume autorización por elegir la categoría ofensiva.
- `resolve.js`: respuestas vigentes (descarta las de preguntas ocultas; el resumen aceptado es el propósito).
- `summary.js`, `gaps.js`: faltantes, supuestos, incertidumbres, vacíos y contradicciones de reglas existentes.
- `scope.js` (nuevo): validador determinista de contradicciones de alcance sobre la **versión final efectiva** (SKILL.md generado más ediciones por sección y edición completa de archivo, más todos los archivos descargables). Detecta como **conflicto crítico** que la skill diga "solo analizar / no modificar" y a la vez "implementar / crear / editar / ejecutar / publicar", mostrando las frases concretas, el campo de cada una y su origen (respuestas o SKILL.md). También detecta contenido ofensivo fuera del alcance autorizado (robo de credenciales, malware, evasión, persistencia, exfiltración, sabotaje). Es un detector de reglas (palabras clave), no comprensión semántica: puede requerir revisión humana y no se resuelve solo por registrar una decisión; desaparece solo cuando el contenido deja de contradecirse.
- `coherence.js` (nuevo): reglas de coherencia entre campos como avisos informativos no bloqueantes (descripción que repite ejemplos completos, pasos que duplican el propósito).
- `coherence.js` (nuevo): reglas de coherencia entre campos como avisos informativos no bloqueantes (descripción que repite ejemplos completos, pasos que duplican el propósito).
- `architecture.js`, `generate.js`, `i18n.js`: recomendación de archivos y plantillas de contenido. `generate.js` genera una descripción de frontmatter breve (sin copiar ejemplos completos) y permite reconstruir `SKILL.md` aplicando ediciones por sección (`renderSkillMd`).
- `examples.js`: plantilla editable de ejemplos ilustrativos.
- `validate.js`: nombre, frontmatter, estructura, rutas y enlaces.
- `approval.js`: huellas para resumen aceptado y contenido aprobado. Cualquier edición de archivo o de sección invalida la huella de aprobación previa.

## Revisión final (etapa 6)
En `review` se pueden editar las secciones de `SKILL.md` directamente sin volver a etapas anteriores. Cada edición:
- reconstruye la **versión final efectiva** (SKILL.md con ediciones de sección y edición completa de archivo, más todos los archivos adicionales);
- recalcula validaciones (`validateSkill`), contradicciones de alcance (`scope.js`) y coherencia (`coherence.js`) sobre esa versión final, no solo sobre las respuestas originales;
- invalida la aprobación previa (la huella deja de coincidir);
- mantiene bloqueada la aprobación y la descarga mientras exista un conflicto crítico en el contenido final.
Los conflictos críticos bloquean aprobación y descarga; se resuelven corrigiendo el texto conflictivo o, explícitamente, indicando qué instrucción prevalece (queda registrado para trazabilidad). Una decisión por sí sola no oculta el conflicto: el detector deja de encontrarlo solo cuando el contenido ya no contradecirse. Los avisos de coherencia no bloquean.

## Categoría Ciberseguridad
Cuando el tipo de trabajo es `ciberseguridad`, la persona elige un enfoque: **defensiva**, **ofensiva autorizada / laboratorio** o **ambas**. La interfaz explica que el enfoque ofensivo solo aplica a sistemas propios, laboratorios o entornos con autorización explícita y alcance definido, y que elegir la categoría no asume autorización.
- Enfoque defensivo: preguntas por sistema/entorno, objetivo defensivo, fuentes de evidencia, límites de acceso y tratamiento de datos, y formato del informe.
- Enfoque ofensivo autorizado: preguntas por sistema/laboratorio autorizado, autorización y alcance, activos incluidos y excluidos, reglas de participación, y formato del informe.
- Ambos: los datos de cada enfoque se recogen por separado, sin combinar permisos ni procedimientos por inferencia.
La skill generada incluye una sección "Seguridad y alcance" que declara lo faltante como pendiente y nunca inventa autorización. El alcance ofensivo nunca genera instrucciones de robo de credenciales, malware, evasión, persistencia, exfiltración, sabotaje ni ataques a sistemas reales; fuera del alcance declarado se limita a análisis defensivo, recomendaciones generales o laboratorio autorizado.

## Seguridad de rutas
Se bloquean rutas absolutas, `.` y `..`, barras invertidas, secuencias codificadas, nombres ocultos o reservados y extensiones ejecutables, tanto en archivos como en enlaces de `SKILL.md` y en JSON importados.

## Persistencia de ediciones y decisiones
`sectionEdits` (título de sección → texto editado) y `scopeDecisions` (conflicto → campo que prevalece) se conservan al navegar entre etapas, al guardar y reabrir un borrador, al recargar, al exportar/importar JSON y al migrar borradores del esquema 1 al 2. Al importar se validan tipos y tamaños; no se aceptan propiedades arbitrarias ni se borran datos válidos previos. Los borradores del esquema sin estos campos quedan con ellos vacíos.

## Pendiente
- Generar varias skills a partir de una misma sesión.
- Ejecutar el script propuesto o probar la activación: queda fuera del alcance.

## Historial y estado vigente
- `docs/refactorizacion-diciembre-2026.md` documenta la refactorización de persistencia y servidor (válida índice de borradores, limita el servidor a loopback, añade pruebas de ZIP sin `unzip`). Ese historial se conserva; el estado vigente es el descrito en este archivo y en `README.md`.
- La aplicación no usa la etiqueta "MVP" en la interfaz: se muestra como "Diseñador de skills · local".
