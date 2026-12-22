# Preguntas abiertas de producto

Las preguntas marcadas como pendientes no bloquean este prototipo; sí deben resolverse antes de diseñar la persistencia o el generador final.

1. **Entorno objetivo:** ¿solo Claude Code, Claude en general o el estándar Agent Skills intentando ser portable? Recomendación inicial: elegir Claude/Agent Skills como salida base y documentar diferencias de compatibilidad, pero confirmarlo antes de codificar reglas específicas.
2. **Guardado:** ¿borrador local en un navegador es suficiente para la primera versión funcional, o se necesita retomar desde varios dispositivos? Recomendación: localStorage primero; backend después solo si hace falta sincronización.
3. **Idioma de archivos:** ¿la app conversará en español pero generará `name`/`description`/SKILL.md en inglés cuando el formato o la compatibilidad lo recomiende, o todo en español? Debe dejarlo como elección explícita.
4. **Pruebas:** ¿qué salida debe considerarse “skill lista”: validación de estructura, casos de prueba propuestos, ejecución en Claude, o una combinación?
5. **Referencias:** añadir el enlace y video de EDteam cuando Diego los comparta; la página de Juan José y el video sobre Skill Creator ya están identificados como fuentes, no como requisitos de interfaz.

## Resueltas en el MVP funcional

- Entorno objetivo e idioma de archivos son preguntas explícitas del cuestionario (idioma por defecto: español).
- Guardado: borrador local en el navegador, con exportación/importación JSON.
- Siguen abiertas: qué significa “skill lista” más allá de la validación estructural y las referencias de EDteam pendientes.

## Decisiones no pendientes

- Uso personal de Diego.
- Repositorio público.
- Mejora gradual.
- Revisión y aprobación humana antes de exportar.
- El árbol de archivos debe crecer solo si cada recurso tiene una función concreta.
