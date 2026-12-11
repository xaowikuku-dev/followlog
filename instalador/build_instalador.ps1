# Crea FollowLog.exe (PyInstaller) y el instalador FollowLog-Setup-<version>.exe (Inno Setup).
# Uso:  powershell -ExecutionPolicy Bypass -File instalador\build_instalador.ps1
# La version se lee de APP_VERSION en app.py. El resultado queda en build\instalador\.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$version = (Select-String -Path "$root\app.py" -Pattern '^APP_VERSION\s*=\s*"([^"]+)"').Matches[0].Groups[1].Value
Write-Host "FollowLog v$version"

# 1) app -> carpeta con FollowLog.exe (la interfaz y los iconos van dentro; los datos del usuario NO)
$work = Join-Path $env:TEMP 'igtracker-pyi'
python -m PyInstaller --noconfirm --clean --windowed --name FollowLog --icon "$root\icono\followlog.ico" `
  --add-data "$root\ui;ui" --add-data "$root\icono;icono" --exclude-module tkinter --exclude-module unittest --exclude-module numpy --exclude-module PIL --exclude-module lxml --exclude-module cryptography --exclude-module pandas `
  --distpath "$root\build\dist" --workpath $work --specpath "$root\build" "$root\app.py"
if ($LASTEXITCODE) { throw "PyInstaller fallÃ³" }

# 2) carpeta -> instalador
$iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw "No se encontrÃ³ Inno Setup (winget install JRSoftware.InnoSetup)" }
& $iscc /Q "/DAppVersion=$version" "$PSScriptRoot\IGTracker.iss"
if ($LASTEXITCODE) { throw "Inno Setup fallÃ³" }

$out = "$root\build\instalador\FollowLog-Setup-$version.exe"
# copia con nombre fijo: es la que usa el link de descarga directa
#   https://github.com/xaowikuku-dev/followlog/releases/latest/download/FollowLog-Setup.exe
Copy-Item $out "$root\build\instalador\FollowLog-Setup.exe" -Force
$hash = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
Write-Host "Instalador: $out ($([math]::Round((Get-Item $out).Length/1MB,1)) MB)"
Write-Host "SHA256: $hash"
