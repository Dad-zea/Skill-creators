# finalizar.ps1 — Cierra únicamente el servidor iniciado por Skill-Creators.

$ErrorActionPreference = "Stop"

$repoDir = $PSScriptRoot
$pidFile = Join-Path $repoDir ".skilllab_server.pid"
$mainScript = Join-Path (Join-Path $repoDir "skilllab") "main.py"
$healthUrl = "http://127.0.0.1:5173/health"

if (-not (Test-Path $pidFile)) {
    Write-Host "No se encontro el archivo de estado .skilllab_server.pid." -ForegroundColor Yellow
    Write-Host "No hay un servidor registrado iniciado por Skill-Creators en esta carpeta." -ForegroundColor Yellow
    Write-Host "No se cerrara ningun proceso." -ForegroundColor Gray
    exit 0
}

$json = Get-Content -Path $pidFile -Raw -Encoding UTF8
$state = $null
try {
    $state = $json | ConvertFrom-Json -ErrorAction Stop
} catch {
    $state = $null
}
if (-not $state -or -not $state.PID -or -not $state.RutaProyecto -or -not $state.Entrada) {
    Write-Host "El archivo .skilllab_server.pid esta danado o no contiene los campos esperados." -ForegroundColor Yellow
    Write-Host "No se puede identificar con certeza el proceso a cerrar." -ForegroundColor Yellow
    Write-Host "No se cerrara ningun proceso." -ForegroundColor Gray
    exit 0
}

$registeredPid = [int]$state.PID
$registeredPath = $state.RutaProyecto
$registeredEntrada = $state.Entrada

# Comprobar que exista un proceso con ese PID.
$process = Get-Process -Id $registeredPid -ErrorAction SilentlyContinue
if (-not $process) {
    Write-Host "No existe un proceso con el PID $registeredPid registrado." -ForegroundColor Yellow
    Write-Host "Es posible que el servidor ya se haya detenido." -ForegroundColor Yellow
    if (Test-Path $pidFile) { Remove-Item -Path $pidFile -Force }
    Write-Host "Archivo de estado eliminado." -ForegroundColor Gray
    exit 0
}

# Validar identidad: nombre python.exe y linea de comando contiene la ruta absoluta del punto de entrada.
# En PowerShell 5.1, Get-Process no expone CommandLine; se usa Win32_Process via CIM.
$isPython = $process.ProcessName -eq "python"
$cimProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $registeredPid" -ErrorAction SilentlyContinue
$commandLine = if ($cimProcess) { $cimProcess.CommandLine } else { $null }
$matchesEntrada = $commandLine -like "*$registeredEntrada*"

if (-not $isPython -or -not $matchesEntrada) {
    Write-Host "El proceso con PID $registeredPid no se identifica como el servidor Skill-Creators de esta copia." -ForegroundColor Red
    Write-Host "Nombre del proceso: $($process.ProcessName)" -ForegroundColor Gray
    Write-Host "Linea de comando: $commandLine" -ForegroundColor Gray
    Write-Host "Ruta esperada del punto de entrada: $registeredEntrada" -ForegroundColor Gray
    Write-Host "No se cerrara ningun proceso para evitar afectar procesos ajenos." -ForegroundColor Red
    exit 1
}

# Validacion adicional: la ruta del proyecto registrada debe coincidir con esta carpeta.
if ($registeredPath -ne $repoDir) {
    Write-Host "La ruta del proyecto registrada ($registeredPath) no coincide con esta carpeta ($repoDir)." -ForegroundColor Red
    Write-Host "No se cerrara ningun proceso." -ForegroundColor Red
    exit 1
}

# Cerrar el proceso.
Write-Host "Deteniendo servidor Skill-Creators (PID $registeredPid)..." -ForegroundColor Yellow
try {
    Stop-Process -Id $registeredPid -Force -ErrorAction Stop
} catch {
    Write-Host ("ERROR: No se pudo detener el proceso PID " + $registeredPid + ": " + $_.Exception.Message) -ForegroundColor Red
    exit 1
}

# Eliminar solo el archivo de estado creado por Skill-Creators.
if (Test-Path $pidFile) {
    Remove-Item -Path $pidFile -Force
}

# Confirmar que el servidor ya no responde.
Start-Sleep -Milliseconds 500
$serverStopped = $false
for ($i = 0; $i -lt 10; $i++) {
    try {
        Invoke-RestMethod -Uri $healthUrl -TimeoutSec 1 -ErrorAction Stop | Out-Null
        Start-Sleep -Milliseconds 500
    } catch {
        $serverStopped = $true
        break
    }
}

if ($serverStopped) {
    Write-Host "Servidor detenido correctamente. El puerto 5173 ya no responde." -ForegroundColor Green
} else {
    Write-Host "ADVERTENCIA: El proceso termino pero el puerto 5173 aun parece ocupado." -ForegroundColor Yellow
}
