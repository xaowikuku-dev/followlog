# FollowLog

<img src="icono/followlog.png" width="96" alt="Logo de FollowLog">


App de escritorio para Windows (antes llamada IG Tracker) que lleva el control de tus seguidores de Instagram: quién te siguió, quién se fue, a quién sigues, quién no te sigue de vuelta y quién cambió de @.

## Capturas

*Datos de ejemplo (cuenta inventada).*

| Track | Seguidores |
|---|---|
| <img src="capturas/track.png" alt="Pestaña Track con el gráfico de seguidores"> | <img src="capturas/followers.png" alt="Pestaña Seguidores"> |
| **Relaciones** | **Cambios** |
| <img src="capturas/relations.png" alt="Pestaña Relaciones: quién no te sigue de vuelta"> | <img src="capturas/changes.png" alt="Pestaña Cambios: quién te siguió y quién se fue"> |

## Requisitos

- **Windows 10 u 11 de 64 bits.**
- **Microsoft Edge WebView2 Runtime**, que viene incluido en Windows 11 y en Windows 10 actualizado. Si la app no abre, descárgalo gratis de [Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/) (opción "Evergreen Bootstrapper").
- **Conexión a internet** para el track automático, las actualizaciones y el contador.
- **Tu cuenta de Instagram.** También puedes usar solo el archivo .zip de "Exportar tu información" de Instagram (la app trae una guía paso a paso): con el zip no hace falta poner ninguna contraseña dentro de la app.

## Descargar

**[⬇ Descargar FollowLog](https://github.com/xaowikuku-dev/followlog/releases/latest/download/FollowLog-Setup.exe)** (siempre la última versión). También en la página **[followlog.willig.workers.dev](https://followlog.willig.workers.dev)** y en **[Releases](../../releases/latest)**.

- No necesita permisos de administrador.
- Windows puede mostrar "Windows protegió su PC" porque el instalador no está firmado: **Más información → Ejecutar de todas formas**.
- La app avisa sola cuando hay una versión nueva.
- Disponible en español e inglés (Ajustes → Idioma).

## Privacidad

- Inicias sesión en Instagram tú mismo, dentro de la app. La app nunca ve tu contraseña.
- Todos tus datos (tracks, fotos, sesión) se guardan solo en tu PC, en `%USERPROFILE%\IG Tracker`. Nada de tu cuenta se envía a ningún servidor.
- Conexiones extra: la consulta de actualizaciones a GitHub y los contadores **"Trackeos usados"** y **"Cuentas trackeadas"**. Al terminar un track, la app envía solo "+1", cuántas cuentas leyó, un número al azar de la instalación y la versión (nada de tu cuenta ni nombres). Se puede apagar en **Ajustes → Contador online**. El código del contador está en [`contador/`](contador).

## Aviso

Proyecto personal e independiente, no afiliado a Instagram ni a Meta. Instagram es una marca de Meta. El track automático lee tus listas como lo hace la web de Instagram, despacio y con pausas; úsalo con moderación y bajo tu responsabilidad.

## Licencia

Copyright (C) 2026 xaowikuku-dev. FollowLog es software libre bajo la licencia [GPL-3.0](LICENSE): puedes usarlo, estudiarlo y modificarlo, pero si publicas una versión modificada tiene que ser también de código abierto, con la misma licencia y manteniendo este aviso de autoría.
