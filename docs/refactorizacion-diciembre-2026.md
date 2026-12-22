# Refactorización y límites de verificación

## Cambios realizados

- `src/storage/store.js`: valida el índice de borradores; si está dañado, listar o guardar devuelve un error explícito en vez de ocultar proyectos al tratarlo como lista vacía. Valida IDs antes de formar claves e intenta restaurar el estado previo ante fallos parciales de escritura.
- `scripts/serve.mjs`: limita el servidor a loopback, archivos públicos y métodos GET/HEAD; añade `nosniff` y evita caché durante el desarrollo.
- `tests/storage-zip.test.mjs`: pruebas para índice inválido, IDs no válidos, rollback ante error parcial y verificación del ZIP en Node.js sin depender del comando `unzip` del sistema.
- `GUIA_DE_INICIO_Y_ENSAYO.md`: comandos y recorrido manual de las seis etapas.

## Verificación

Las pruebas usan `node:test`. En el entorno de preparación no están disponibles Node.js ni npm; por tanto no se ejecutó `npm test` ni se inició el servidor. Ejecutar esas verificaciones en el equipo local con Node.js 18 o superior antes de dar el MVP por aceptado.

## Alcance conservado

No se añadieron modelos, APIs, backend de datos ni credenciales. Se conserva el flujo local, las seis etapas, los borradores del navegador, la aprobación explícita y la exportación.
