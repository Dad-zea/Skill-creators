# start.ps1 - Inicia SkillLab en Windows con entorno virtual de Python.
# Requisito: Python 3.11+ instalado y disponible en el PATH.

$ErrorActionPreference = "Stop"

# Raiz del proyecto: carpeta donde esta este script (funciona con espacios en la ruta).
$repoDir = $PSScriptRoot
$venvDir = Join-Path $repoDir ".venv"
$pythonExe = Join-Path $venvDir "Scripts\python.exe"
$pipExe = Join-Path $venvDir "Scripts\pip.exe"
$reqFile = Join-Path $repoDir "requirements.txt"
$mainScript = Join-Path (Join-Path $repoDir "skilllab") "main.py"
$pidFile = Join-Path $repoDir ".skilllab_server.pid"
$healthUrl = "http://127.0.0.1:5173/health"

Write-Host "SkillLab - iniciando entorno local..." -ForegroundColor Cyan

# 1. Comprobar que Python existe en el PATH.
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: No se encontro Python en el PATH." -ForegroundColor Red
    Write-Host "Instale Python 3.11+ desde https://www.python.org/downloads/ y asegúrese de marcar 'Add Python to PATH' durante la instalacion." -ForegroundColor Red
    exit 1
}

# 2. Crear entorno virtual si no existe.
if (-not (Test-Path $pythonExe)) {
    Write-Host "Creando entorno virtual en .venv..." -ForegroundColor Yellow
    python -m venv $venvDir
    if (-not (Test-Path $pythonExe)) {
        Write-Host "ERROR: No se pudo crear el entorno virtual." -ForegroundColor Red
        exit 1
    }
}

# 3. Instalar dependencias si requirements.txt existe.
if (Test-Path $reqFile) {
    Write-Host "Instalando dependencias..." -ForegroundColor Yellow
    # Actualizar pip es opcional; no debe bloquear el inicio si falla.
    try {
        & $pipExe install --upgrade pip > $null 2>&1
    } catch {
        Write-Host "ADVERTENCIA: No se pudo actualizar pip, se continua con la version instalada." -ForegroundColor Yellow
    }
    & $pipExe install -r $reqFile
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Fallo la instalacion de dependencias." -ForegroundColor Red
        exit 1
    }
}

# 4. Iniciar el servidor local en 127.0.0.1:5173 mediante ruta absoluta al punto de entrada.
Write-Host "Iniciando SkillLab en http://127.0.0.1:5173" -ForegroundColor Green
Write-Host "Presiona Ctrl+C o ejecuta finalizar.bat para detener." -ForegroundColor Gray

# Establecer PYTHONPATH para que el paquete skilllab sea importable desde su propia ruta.
$env:PYTHONPATH = $repoDir

try {
    $arg = "`"$mainScript`""
    $proc = Start-Process -FilePath $pythonExe -ArgumentList $arg -WorkingDirectory $repoDir -PassThru
} catch {
    Write-Host "ERROR: No se pudo iniciar el servidor Python: $_" -ForegroundColor Red
    exit 1
}

$serverPid = $proc.Id
$startTime = Get-Date -Format "o"

# 5. Guardar estado de forma atomica (solo el proceso que iniciamos).
$pidState = @{
    PID         = $serverPid
    RutaProyecto = $repoDir
    HoraInicio   = $startTime
    Comando      = ($pythonExe + ' ' + $mainScript)
    Entrada      = $mainScript
} | ConvertTo-Json

$tempPidFile = $pidFile + ".tmp"
try {
    $pidState | Set-Content -Path $tempPidFile -Encoding UTF8
    Move-Item -Path $tempPidFile -Destination $pidFile -Force
} catch {
    Write-Host "ADVERTENCIA: No se pudo guardar el archivo de estado .skilllab_server.pid" -ForegroundColor Yellow
}

# 6. Esperar disponibilidad de /health.
Write-Host "Esperando a que el servidor responda en /health..." -ForegroundColor Gray
$healthOk = $false
$maxAttempts = 30  # unos 15 segundos
for ($i = 0; $i -lt $maxAttempts; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $response = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2 -ErrorAction Stop
        if ($response) {
            $healthOk = $true
            break
        }
    } catch {
        # El servidor aun no esta listo; seguir esperando.
    }
}

if (-not $healthOk) {
    Write-Host "ERROR: El servidor no respondio en /health despues de $maxAttempts intentos." -ForegroundColor Red
    # Limpiar solo el proceso que iniciamos y su estado.
    try {
        Stop-Process -Id $serverPid -Force -ErrorAction Stop
    } catch {
        # Ya pudo haber terminado.
    }
    if (Test-Path $pidFile) {
        Remove-Item -Path $pidFile -Force
    }
    exit 1
}

Write-Host ("Servidor iniciado correctamente. PID: " + $serverPid) -ForegroundColor Green
Write-Host "Acceda a http://127.0.0.1:5173 en el navegador." -ForegroundColor Green
