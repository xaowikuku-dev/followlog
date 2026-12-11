; Instalador de FollowLog, antes IG Tracker (Inno Setup 6)
; Se compila con build_instalador.ps1, que pasa la version (/DAppVersion=x.y.z).
; Los datos del usuario (tracks, fotos, sesion) viven en %USERPROFILE%\IG Tracker:
; ni la instalacion, ni las actualizaciones, ni la desinstalacion los tocan.

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
#define AppName "FollowLog"
#define AppExe "FollowLog.exe"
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
SetupIconFile={#Root}\icono\followlog.ico
WizardStyle=modern
Compression=lzma2/ultra
SolidCompression=yes
OutputDir={#Root}\build\instalador
OutputBaseFilename=FollowLog-Setup-{#AppVersion}
; si la app esta abierta: en silencio (actualizacion/desinstalacion desde la app) espera a que se cierre;
; con ventanas, pide cerrarla. Se hace en [Code] y no con AppMutex, porque AppMutex en modo silencioso
; cancela la instalacion si la app aun no ha terminado de cerrarse (fallo de la v1.0.0).
CloseApplications=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "Crear un acceso directo en el &escritorio"; GroupDescription: "Accesos directos:"

[Files]
Source: "{#Root}\build\dist\FollowLog\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[InstallDelete]
; restos del nombre antiguo (IG Tracker): el programa y sus accesos directos
Type: files; Name: "{app}\IGTracker.exe"
Type: files; Name: "{autodesktop}\IG Tracker.lnk"
Type: files; Name: "{userdesktop}\IG Tracker.lnk"
Type: filesandordirs; Name: "{autoprograms}\IG Tracker"
Type: filesandordirs; Name: "{userprograms}\IG Tracker"

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{group}\Desinstalar {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
; instalacion normal: casilla "Abrir FollowLog" al terminar
Filename: "{app}\{#AppExe}"; Description: "Abrir {#AppName}"; Flags: nowait postinstall skipifsilent
; actualizacion automatica (silenciosa): vuelve a abrir la app sola
Filename: "{app}\{#AppExe}"; Flags: nowait; Check: WizardSilent

[UninstallRun]
; quita el recordatorio de track si el usuario lo habia activado
Filename: "schtasks.exe"; Parameters: "/Delete /TN ""FollowLog\Recordatorio"" /F"; Flags: runhidden; RunOnceId: "QuitarRecordatorio"

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Code]
const
  AppMutexName = 'IGTrackerAppMutex';

function WaitForAppClosed(Seconds: Integer): Boolean;
var
  i: Integer;
begin
  i := 0;
  while CheckForMutexes(AppMutexName) and (i < Seconds * 4) do
  begin
    Sleep(250);
    i := i + 1;
  end;
  Result := not CheckForMutexes(AppMutexName);
end;

function AskToCloseApp(): Boolean;
begin
  Result := True;
  while CheckForMutexes(AppMutexName) do
    if MsgBox('FollowLog está abierto. Ciérralo y pulsa Aceptar para continuar.', mbInformation, MB_OKCANCEL) = IDCANCEL then
    begin
      Result := False;
      Exit;
    end;
end;

function InitializeSetup(): Boolean;
begin
  if WizardSilent() then
    Result := WaitForAppClosed(60)
  else
    Result := AskToCloseApp();
end;

function InitializeUninstall(): Boolean;
begin
  if UninstallSilent() then
    Result := WaitForAppClosed(60)
  else
    Result := AskToCloseApp();
end;
