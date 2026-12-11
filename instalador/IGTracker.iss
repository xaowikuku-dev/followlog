; Instalador de IG Tracker (Inno Setup 6)
; Se compila con build_instalador.ps1, que pasa la version (/DAppVersion=x.y.z).
; Los datos del usuario (tracks, fotos, sesion) viven en %USERPROFILE%\IG Tracker:
; ni la instalacion, ni las actualizaciones, ni la desinstalacion los tocan.

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
#define AppName "IG Tracker"
#define AppExe "IGTracker.exe"
#define Root ".."

[Setup]
AppId={{7C2B1F4E-5A2D-4C6B-9E1A-3F8D2B6A9C41}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=xaowikuku-dev
AppPublisherURL=https://github.com/xaowikuku-dev
VersionInfoVersion={#AppVersion}
; instalacion por usuario (sin permisos de administrador); se puede elegir la carpeta
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
DefaultDirName={autopf}\{#AppName}
DisableDirPage=no
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
SetupIconFile={#Root}\icono\ig_gris.ico
WizardStyle=modern
Compression=lzma2/ultra
SolidCompression=yes
OutputDir={#Root}\build\instalador
OutputBaseFilename=IGTracker-Setup-{#AppVersion}
; si la app esta abierta, la cierra antes de instalar o actualizar
AppMutex=IGTrackerAppMutex
CloseApplications=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "Crear un acceso directo en el &escritorio"; GroupDescription: "Accesos directos:"

[Files]
Source: "{#Root}\build\dist\IGTracker\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{group}\Desinstalar {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
; instalacion normal: casilla "Abrir IG Tracker" al terminar
Filename: "{app}\{#AppExe}"; Description: "Abrir {#AppName}"; Flags: nowait postinstall skipifsilent
; actualizacion automatica (silenciosa): vuelve a abrir la app sola
Filename: "{app}\{#AppExe}"; Flags: nowait; Check: WizardSilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
