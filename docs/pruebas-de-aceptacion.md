# Pruebas de aceptación

## Automáticas (`npm test`)
Lógica pura (descripción, ramificación de preguntas, pendientes, resumen, ejemplos, aprobación, validación, importación y migración), almacenamiento con `localStorage` simulado y ZIP real abierto con `unzip -t`.

## Manuales en navegador (`npm start`)
Probar al menos estos tres recorridos completos, de la descripción a la descarga:

| Caso | Tipo de trabajo | Qué debe pasar |
|---|---|---|
| Aplicación web | Software | Pregunta de contexto de software; con guía y plantilla mencionadas, propone `references/consulta.md` y `assets/plantilla.md` |
| Iniciativa comunitaria | Iniciativa comunitaria | Pregunta de contexto comunitario; sin señales de recursos, solo `SKILL.md`; una pregunta marcada como pendiente sale como TODO |
| Laboratorio técnico | Laboratorio técnico | Pregunta de laboratorio; con “calcular” en los pasos, ofrece un script y propone `scripts/procesar.py` |
| Ciberseguridad defensiva | Ciberseguridad | Solo preguntas defensivas (sistema, objetivo, evidencia, acceso, informe); no preguntas ofensivas |
| Ciberseguridad ofensiva | Ciberseguridad | Solo preguntas ofensivas (sistema autorizado, autorización y alcance, activos, reglas, informe); advierte que solo aplica a sistemas propios/laboratorios/autorizados y no asume autorización |
| Ciberseguridad ambas | Ciberseguridad | Preguntas de ambos grupos, por separado, sin combinar permisos ni procedimientos |

Comprobaciones comunes:
- [ ] Descripción corta: no avanza, explica qué falta y conserva lo escrito.
- [ ] No se puede entrar a las preguntas sin aceptar el resumen.
- [ ] El botón de descarga no existe hasta aprobar; tras editar un archivo, la aprobación se anula.
- [ ] El ZIP descargado se abre y contiene una carpeta con el nombre de la skill.
- [ ] *Probar con ejemplo*: textos en blanco, nada guardado en el navegador, recargar descarta el ejemplo, *Limpiar ejemplo* pide confirmación.
- [ ] Recargar conserva el proyecto; exportar/importar JSON; importar uno existente pide confirmación; eliminar pide confirmación.
- [ ] Teclado: Tab recorre enlace de salto, etapas y controles con foco visible. Móvil (375 px): sin desplazamiento horizontal.
