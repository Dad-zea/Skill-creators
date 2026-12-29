# Guía detallada — SkillLab

Documento separado para detalles técnicos y problemas comunes. El README.md contiene solo la nota rápida de inicio (doble clic en `start.bat` / `finalizar.bat`).

---

## 1. Requisitos

- Python 3.11 o superior instalado y disponible en el PATH.
- Windows (los archivos `.bat` requieren asociación estándar con `cmd.exe`).

---

## 2. Cómo funciona el inicio (`start.bat` → `start.ps1`)

1. `start.bat` resuelve la carpeta del proyecto aunque tenga espacios en la ruta (`%~dp0`).
2. Invoca PowerShell con `-ExecutionPolicy Bypass` limitado a esa sesión. **No cambia la política global de Windows.**
3. `start.ps1`:
   - Localiza la raíz del proyecto desde `$PSScriptRoot`.
   - Comprueba que Python exista en el PATH. Si falta, muestra un mensaje indicando dónde descargarlo y se detiene sin crear nada.
   - Crea el entorno virtual en `.venv` si no existe.
   - Instala las dependencias de `requirements.txt` solo si hace falta.
   - Lanza el servidor con `python.exe "<ruta absoluta>\skilllab\main.py"` y `PYTHONPATH` apuntando a la raíz del proyecto, para que el paquete `skilllab` sea importable.
   - Captura el **PID real del proceso Python hijo** (`Start-Process -PassThru`, no `$PID` de PowerShell).
   - Guarda `.skilllab_server.pid` de forma atómica con: `PID`, `RutaProyecto`, `HoraInicio`, `Comando`, `Entrada`.
   - Espera a que `http://127.0.0.1:5173/health` responde. Si el servidor no arranca, informa el fallo, mata solo el proceso que inició y elimina solo `.skilllab_server.pid`.

---

## 3. Cómo funciona el cierre (`finalizar.bat` → `finalizar.ps1`)

1. `finalizar.bat` invoca `finalizar.ps1` con `-ExecutionPolicy Bypass` limitado a esa sesión.
2. `finalizar.ps1` lee `.skilllab_server.pid`.
   - Si falta el archivo: explica que no hay servidor registrado y **no cierra ningún proceso**.
   - Si el archivo está dañado (JSON inválido o campos faltantes): explica que no se puede identificar con certeza y **no cierra ningún proceso**.
3. Valida que exista un proceso con el PID registrado.
4. Valida que el nombre del proceso sea `python.exe`.
5. Valida que la línea de comando del proceso contenga **exactamente** la ruta absoluta del punto de entrada registrada (`skilllab\main.py` desde esta copia). No se usan coincidencias amplias como `main` o `5173` como prueba suficiente.
6. Valida que la ruta del proyecto registrada coincida con la carpeta actual.
7. Si la identidad no coincide exactamente o hay duda: informa qué proceso es (nombre, PID, línea de comando) y **no detiene ningún proceso**.
8. Si todo coincide: `Stop-Process` en ese PID, elimina únicamente `.skilllab_server.pid`, y confirma que el servidor ya no responde en `/health`.
9. Si el puerto 5173 está ocupado por otro proceso distinto al registrado: informa y no cierra nada ajeno.

---

## 4. Solución de problemas comunes

### Falta Python

Mensaje mostrado por `start.ps1`:
```
ERROR: No se encontro Python en el PATH.
Instale Python 3.11+ desde https://www.python.org/downloads/ y asegúrese de marcar 'Add Python to PATH' durante la instalacion.
```

### Puerto 5173 ocupado

- Si otro proceso usa el puerto 5173, `start.bat` informa que el servidor no respondió en `/health` y no inicia un segundo servidor.
- `finalizar.bat` **no mata** procesos ajenos que usen el puerto 5173; solo cierra el proceso identificado por `.skilllab_server.pid`.

### Archivo de estado faltante o dañado

- `finalizar.bat` explica la situación y no cierra ningún proceso desconocido.
- Puede eliminar `.skilllab_server.pid` manualmente si sabe que no hay servidor corriendo.

### Ventana que se cierra sola

- `start.bat` y `finalizar.bat` dejan la ventana visible para que el usuario vea la salida y la confirmación. `finalizar.bat` incluye un `pause` al final.

---

## 5. Archivos creados por los lanzadores

- `.skilllab_server.pid`: archivo temporal de estado creado por `start.ps1` y eliminado por `finalizar.ps1`. Está en `.gitignore`.
- `.venv/`: entorno virtual de Python (no está en el repositorio).

**No se borran ni tocan:** la base de datos SQLite (`%LOCALAPPDATA%\SkillLab\skilllab.db`), respaldos, ni borradores de localStorage.

---

## 6. Limitaciones conocidas

- `-ExecutionPolicy Bypass` a nivel de sesión puede estar bloqueado en entornos con directivas de grupo corporativas restrictivas (`AllSigned`).
- No se hace commit ni push (pendiente de decisión del usuario).
