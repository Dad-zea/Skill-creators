# SkillLab — creador visual de skills (MVP)

Aplicación web personal para ayudar a definir una skill mediante un flujo guiado y decisiones de arquitectura explicables. Esta iteración mantiene el diseño original y añade una primera función real: guardar/restaurar la respuesta seleccionada en el almacenamiento local del navegador.

## Estado real

**MVP parcial, en validación.** La respuesta de entorno (Claude Code, Claude general, Agent Skills portable o aún no definido) se puede guardar, recuperar y borrar localmente. El guardado es explícito y no envía información a ningún servidor.

Todavía no hay cuestionario adaptativo completo, múltiples proyectos, generador de archivos, exportación ZIP, IA, backend, base de datos ni sincronización entre dispositivos. El botón de guardar no avanza a la etapa siguiente; la arquitectura y algunas secciones siguen siendo contenido de demostración/propuesta.

## Ejecutar en local

Se usan módulos JavaScript ES y `localStorage`; por compatibilidad, sirve el sitio con un servidor estático local (no es necesario instalar dependencias):

1. Abre una terminal en la carpeta del proyecto.
2. Ejecuta `python -m http.server 8000` (Windows) o `python3 -m http.server 8000` (Linux/macOS).
3. Abre `http://localhost:8000`.
4. Selecciona una opción y pulsa **Guardar borrador**. Recarga para comprobar que se restaura; usa **Borrar borrador local** para eliminarlo.
5. Detén el servidor con `Ctrl+C`.

Los datos se guardan en `localStorage` del mismo navegador y origen. No se sincronizan con otros dispositivos; borrar datos del navegador puede eliminarlos. En un equipo compartido, no guardes contenido sensible. Publicar el código en un repo público no publica los datos locales de cada usuario.

## Arquitectura modular

```text
web-para-skill-mvp/
├── index.html
├── README.md
├── assets/
│   ├── css/                 # estilos originales, por responsabilidad
│   └── js/
│       ├── app.js           # inicialización y eventos de interfaz
│       ├── storage.js       # lectura/escritura/borrado versionado
│       └── view.js          # lectura de formulario y mensajes de estado
└── docs/
    ├── arquitectura-y-evolucion.md
    ├── preguntas-abiertas.md
    ├── pruebas-de-aceptacion.md
    └── referencias.md
```

Los módulos separan persistencia, presentación y coordinación de eventos; se conserva la estructura existente, sin framework ni dependencias externas.

## Validación manual de esta iteración

- [ ] El HTML abre servido desde localhost y las hojas CSS se cargan.
- [ ] Cada una de las cuatro opciones se puede seleccionar y guardar.
- [ ] Tras recargar en el mismo navegador, se restaura la última opción guardada.
- [ ] Cambiar opción muestra que hay cambios pendientes de guardar.
- [ ] Borrar elimina el borrador y restaura la opción inicial.
- [ ] La interfaz informa que el dato es local y no se envía.
- [ ] Consola sin errores al iniciar, guardar, recargar y borrar.
- [ ] El flujo es utilizable con teclado y en móvil/escritorio.

Este checklist no significa que ya se haya realizado una prueba de usuario ni que todos los navegadores estén certificados.

## Siguientes pasos

1. Probar el guardado en móvil y escritorio y registrar incidencias.
2. Revisar las preguntas abiertas y definir qué datos del proyecto faltan.
3. Añadir solo la siguiente función aprobada (por ejemplo, avanzar entre preguntas con estado explícito y guardado versionado).
4. Diseñar generación/exportación solo después de validar el cuestionario, revisión humana y pruebas.

## Seguridad y privacidad

No incluir tokens, contraseñas, claves API, datos personales ni borradores de usuarios en el repositorio. Los datos del navegador no se suben mediante esta función, pero otros usuarios del mismo perfil local podrían verlos. No se implementó autenticación ni cifrado local.

## Referencias

Ver [`docs/referencias.md`](docs/referencias.md).
