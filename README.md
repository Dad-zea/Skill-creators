# SkillLab — creador local de Agent Skills

Aplicación web local para diseñar y generar Agent Skills. La interfaz y las interacciones permanecen en JavaScript + Bootstrap; la lógica de dominio y negocio se ejecuta en Python a través de una API local. La persistencia de proyectos usa SQLite (fuera del repositorio). No usa servicios externos, cuentas, claves ni conexión de red (Bootstrap va incluido en `assets/vendor/`, sin CDN).

---

## Inicio rápido en Windows (doble clic)

### Abrir la aplicación

1. Haga doble clic en **`start.bat`**.
2. Se abrirá una ventana de PowerShell que:
   - Prepara o reutiliza el entorno virtual en `.venv`.
   - Instala las dependencias de `requirements.txt` si hace falta.
   - Inicia el servidor Python en `http://127.0.0.1:5173`.
3. Cuando la ventana muestre `Servidor iniciado correctamente`, abra en el navegador:
   ```
   http://127.0.0.1:5173
   ```

El servidor escucha **solo en `127.0.0.1` (loopback)**. Nunca expone `0.0.0.0`.

### Cerrar la aplicación

1. Haga doble clic en **`finalizar.bat`**.
2. Se cerrará únicamente el servidor iniciado por Skill-Creators y se mostrará una confirmación.

### Alternativa desde PowerShell

```powershell
.\start.ps1
.\finalizar.ps1
```

---

## Documentación detallada

Para detalles sobre requisitos, solución de problemas comunes (falta de Python, puerto 5173 ocupado, archivo de estado faltante o dañado), pruebas del proyecto y estructura, consulte el documento separado:

- **[GUIA_DETALLADA.md](./GUIA_DETALLADA.md)**

---

## Pruebas

### Pruebas JavaScript (Node.js)

```bash
npm test
```

Resultado esperado: 67 pruebas, 0 fallidas.

### Pruebas Python

Desde la carpeta del proyecto, con el entorno virtual activo:

```powershell
.venv\Scripts\python.exe -m unittest skilllab.domain.test_domain skilllab.repository.test_repository skilllab.domain.test_parity skilllab.api.test_api
```

Resultado esperado: 98 pruebas, 0 fallidas.

---

## Estado

La migración a Python + FastAPI + SQLite está publicada en `main`. Sprint 6 fue revisado y aceptado por Diego el 29 de diciembre de 2026 tras completar el recorrido de la aplicación hasta aprobación y descarga. La revisión manual observó que el indicador permanecía en 83% después de aprobar; este comportamiento queda como mejora pendiente. La inspección directa del ZIP exportado y la ejecución local de las pruebas Python deben registrarse por separado: el CI publicado ejecutó las pruebas JavaScript, no las 98 pruebas Python documentadas como esperadas.
