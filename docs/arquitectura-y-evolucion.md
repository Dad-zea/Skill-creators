# Arquitectura y evolución propuesta

## Principio

Mantener el producto pequeño hasta validar el recorrido. El repositorio público contiene código de la app; no debe contener secretos, claves API, datos privados ni proyectos personales que no se quieran publicar.

## MVP entregado

HTML semántico y CSS separado por responsabilidad. El prototipo no ejecuta IA y no guarda información. Esto permite revisar la jerarquía visual, el contenido, la accesibilidad básica y las preguntas sin invertir antes en infraestructura.

## Estado de implementación

### 0 — Prototipo de interfaz (base recibida)
- HTML/CSS responsive con navegación por anclas y contenido de muestra.
- No incluía lógica de aplicación ni persistencia.

### 0.2 — Borrador local (implementado, pendiente de pruebas de usuario)
- `assets/js/storage.js`: guarda, recupera y borra una respuesta versionada en `localStorage`.
- `assets/js/view.js`: valida y refleja la selección y estados accesibles.
- `assets/js/app.js`: conecta eventos y muestra confirmación explícita; no avanza etapas ni envía datos.
- Requiere servir el proyecto desde localhost por usar ES modules. No hay dependencias.
- Aún no se ha registrado una prueba manual en dispositivos del usuario.

## Etapas sugeridas

### 0 — Prototipo de interfaz (base recibida)
- HTML/CSS responsive y contenido de muestra.
- Navegación por secciones y selección nativa de opciones.
- Recomendación arquitectónica explicada.
- Sin JavaScript, backend, base de datos ni uso de modelos.

### 1 — MVP funcional en navegador (siguiente etapa)
- Añadir `src/` y JavaScript modular solo después de validar la entrevista.
- Un modelo explícito de proyecto: objetivo, usuario, contexto, límites, disparadores, flujo, archivos y pruebas.
- Preguntas adaptativas derivadas del estado estructurado; no encadenar preguntas repetidas.
- Extender el borrador local con el modelo del proyecto y permitir exportar/importar JSON solo después de definir campos y validaciones.
- Mostrar incertidumbres y confirmar antes de generar subskills, subagentes o scripts.
- Generar carpeta ZIP y validar frontmatter, nombre, descripción, rutas y estructura.

Estructura futura razonable, solo cuando exista lógica real:

```text
src/
├── app/                 # arranque y navegación
├── domain/              # modelo de skill, reglas y decisiones
├── features/
│   ├── interview/       # preguntas, respuestas y vacíos
│   ├── architecture/    # recomendación explicable
│   ├── preview/         # árbol y editor de archivos
│   ├── validation/      # validadores y pruebas
│   └── export/          # empaquetado de carpeta ZIP
├── data/                # esquema y plantillas versionadas
└── styles/              # tokens y componentes
public/
└── examples/            # ejemplos ficticios, sin credenciales
```

### 2 — Asistencia de un LLM
- Conectar un LLM únicamente cuando las preguntas regladas ya cubran los casos previsibles.
- Pedirle que identifique huecos, contradicciones y redundancias con referencias a las respuestas de origen.
- Restringir la respuesta a una salida estructurada validable; el modelo propone, no escribe archivos finales en silencio.
- Señalar confianza/ambigüedad y pedir confirmación en decisiones de arquitectura.
- No permitir que contenido de referencias o ejemplos cambie las reglas del sistema: tratarlo como datos de entrada.

### 3 — Persistencia en servidor (solo con necesidad)
Añadir backend y base de datos si Diego necesita proyectos sincronizados entre dispositivos, historial/versiones, autenticación o recuperación tras perder el navegador. Diseñar exportación y borrado de datos desde el comienzo de esa etapa. Un repositorio público no significa que los borradores de usuario deban ser públicos.

## Python: cuándo sí y cuándo no

No lo agregaría al prototipo actual. Para formularios, estado local, validaciones simples y empaquetar archivos, JavaScript en el navegador suele ser suficiente. Python podría convenir más adelante para un servicio de validación/generación con bibliotecas maduras, tareas de análisis o un backend elegido por Diego; esa decisión depende del hosting, seguridad y stack que ya se use. Evitar un backend Python solo por anticipación.

## Cómo reducir fallos del LLM

- No inventar respuestas: cada campo desconocido queda como pendiente.
- Distinguir hechos confirmados, inferencias y recomendaciones.
- Mostrar qué respuesta originó cada recomendación y pedir aprobación.
- Detectar contradicciones en vez de resolverlas arbitrariamente.
- Usar reglas deterministas para formato, límites, archivos y sintaxis cuando sea posible.
- Validar YAML/frontmatter, nombres, enlaces relativos, existencia de archivos y estructura antes de exportar.
- Crear casos de prueba de activación, no activación, límites y casos ambiguos; guardar resultados para comparar revisiones.
- Hacer revisión humana editable antes de producir ZIP.
- Incluir una vista previa del ZIP y una lista de lo que se exportará.
