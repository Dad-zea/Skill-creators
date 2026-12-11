# Pruebas de aceptación del prototipo visual

- [ ] Se entiende que la app está en fase de definición y no genera skills todavía.
- [ ] Se distingue con claridad lo confirmado de lo pendiente.
- [ ] La pregunta de entorno permite elegir Claude Code, Claude general, portabilidad o dejarlo sin resolver.
- [ ] Se entiende que `SKILL.md` es obligatorio y que los directorios de recursos son opcionales.
- [ ] La arquitectura recomendada explica sus razones y se puede cambiar.
- [ ] La revisión y aprobación humana aparece antes de exportar.
- [ ] La vista es usable en móvil y escritorio, con foco visible y etiquetas accesibles.
- [ ] No se afirma que el botón “Guardar y continuar” persista o procese la respuesta: en este prototipo es solo visual.

## Pruebas de contenido para la siguiente iteración

Usar tres solicitudes de distinta complejidad: una skill simple solo de instrucciones; una skill con referencias/plantillas; y una solicitud que parezca requerir subagente. Comprobar que el cuestionario no obliga a crear recursos innecesarios, pregunta por vacíos importantes y explica qué supuestos siguen sin confirmar.


## Pruebas de la iteración localStorage (por ejecutar)

- [ ] Servir con `python -m http.server 8000`; cargar la página sin errores de módulos.
- [ ] Guardar cada una de las cuatro opciones y verificar recuperación tras recargar el mismo origen.
- [ ] Cambiar una respuesta y verificar aviso de cambios sin guardar.
- [ ] Borrar el borrador, recargar y confirmar que no se restaura.
- [ ] Comprobar mensaje de error si `localStorage` está bloqueado o lleno.
- [ ] Verificar teclado, lector de pantalla mediante `role=status` y diseño móvil.
- [ ] Confirmar que el navegador no realiza peticiones de red con contenido del borrador.

Estado: la función está implementada, pero estos checks aún no se marcan como aprobados hasta probarla en un navegador.
