# IG Tracker

App de escritorio para Windows que lleva el control de tus seguidores de Instagram: quién te siguió, quién se fue, a quién sigues, quién no te sigue de vuelta y quién cambió de @.

## Descargar

Descarga el instalador `IGTracker-Setup-x.y.z.exe` desde la página de **[Releases](../../releases/latest)**.

- No necesita permisos de administrador.
- Windows puede mostrar "Windows protegió su PC" porque el instalador no está firmado: **Más información → Ejecutar de todas formas**.
- La app avisa sola cuando hay una versión nueva.

## Privacidad

- Inicias sesión en Instagram tú mismo, dentro de la app. La app nunca ve tu contraseña.
- Todos tus datos (tracks, fotos, sesión) se guardan solo en tu PC, en `%USERPROFILE%\IG Tracker`. Nada se envía a ningún servidor.
- La única conexión extra es la consulta de actualizaciones a GitHub.

## Aviso

Proyecto personal, no afiliado a Instagram ni a Meta. El track automático lee tus listas como lo hace la web de Instagram, despacio y con pausas; úsalo con moderación y bajo tu responsabilidad.

## Compilar

```powershell
powershell -ExecutionPolicy Bypass -File instalador\build_instalador.ps1
```

Requiere Python 3.11 con `pywebview` y `pyinstaller`, e Inno Setup 6.
