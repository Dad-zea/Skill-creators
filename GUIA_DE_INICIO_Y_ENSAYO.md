# Guía de inicio y ensayo — SkillLab

## Requisitos

- Node.js 18 o superior (incluye `npm`).
- No requiere instalar paquetes ni configurar claves. La app es local y no usa modelos, APIs ni servicios externos.

## Iniciar

1. Descomprime el ZIP del proyecto.
2. Abre una terminal en la carpeta `web-para-skill-mvp` (donde está `package.json`).
3. Ejecuta:

```bash
npm start
```

4. Abre `http://127.0.0.1:5173` en el navegador.
5. Para detener el servidor, vuelve a la terminal y pulsa `Ctrl+C`.

Los borradores quedan en el almacenamiento local de ese navegador y origen. Si borras los datos del navegador, cambias de navegador o de puerto, esos borradores no se trasladan automáticamente. Usa la exportación de borrador si quieres conservar una copia.

## Ensayo sugerido

1. Confirma que la app abre en blanco.
2. En “Proyectos y borradores”, elige **Probar con ejemplo: organizar proyectos** y verifica que se identifica como demostración y no se guarda automáticamente.
3. Recorre las seis etapas: descripción, resumen, preguntas, propuesta, ejemplos y revisión.
4. Cambia el resumen y confirma que puedes aceptarlo sin preguntas repetidas.
5. Edita `SKILL.md` y los tres ejemplos; vuelve a etapas anteriores y comprueba que los cambios se conservan.
6. Revisa los archivos propuestos y sus razones; no deberían aparecer recursos sin justificación.
7. En la revisión, verifica que la descarga no esté disponible hasta pulsar **Aprobar contenido**, y que no se apruebe ni descargue mientras haya conflictos de alcance críticos sin resolver (por ejemplo: "solo analizar/no modificar" junto con un ejemplo de "implementar/crear/editar").
8. Descarga el ZIP y ábrelo para comprobar que incluye la carpeta de la skill y sus archivos.
9. Edita una sección de SKILL.md en la revisión y comprueba que el texto se conserva; edita después de aprobar y comprueba que la aprobación se invalida y hay que aprobar de nuevo para descargar.
10. Guarda un proyecto, recarga la página y confirma que puedes reabrir el borrador. Prueba también exportar e importar un JSON.
11. Repite un recorrido con una skill propia para confirmar que el ejemplo no es obligatorio.
10. Guarda un proyecto, recarga la página y confirma que puedes reabrir el borrador. Prueba también exportar e importar un JSON.
11. Repite un recorrido con una skill propia para confirmar que el ejemplo no es obligatorio.

## Ejecutar las pruebas automatizadas

En otra terminal, desde la carpeta del proyecto:

```bash
npm test
```

El proyecto usa `node:test`; no requiere dependencias adicionales ni el comando externo `unzip`. La prueba del ZIP verifica su directorio central, CRC y contenido UTF-8 directamente desde Node.js. Las pruebas también validan reglas del dominio, migración/importación, persistencia local y aprobación.

## Alcance y privacidad

La app arma resúmenes, preguntas y archivos con reglas y plantillas locales. No se conecta a ningún modelo ni servicio externo. Los borradores viven en el navegador y no se sincronizan entre dispositivos.

## Estado de verificación de esta entrega

La refactorización de persistencia y servidor se revisó en el código y se añadieron pruebas para el índice dañado, identificadores no válidos y fallo parcial de escritura. En el entorno donde se preparó este ZIP no está instalado Node.js/npm, por lo que no fue posible ejecutar `npm test` ni iniciar la aplicación aquí. Ejecuta ambos comandos en un equipo con Node.js 18+ antes de considerar completada la verificación local.
