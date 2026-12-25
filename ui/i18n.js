/* ================= Idiomas de FollowLog (español por defecto · inglés) =================
   - El idioma se guarda en los ajustes (ui.lang) y se lee aqui antes que nada.
   - El texto de la app se escribe en español. En inglés:
       · tr('texto') / tr('plantilla {x}', {x}) traduce desde el código (para textos con <b> o que se componen).
       · Un observador traduce solo cualquier texto que aparezca en pantalla (textos fijos del HTML,
         mensajes que llegan de app.py, avisos...). Busca la frase exacta y, si no, una plantilla.
   - Plantillas: {x} = cualquier texto (que tambien se intenta traducir), {#x} = un número.
   - Para añadir un texto nuevo: añadir la pareja español → inglés en EN (frase fija) o en PAT (con partes que cambian). */
(() => {
  'use strict';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('igt-ui') || '{}'); } catch (e) {}
  const LANG = saved.lang === 'en' ? 'en' : 'es';
  window.LANG = LANG;
  window.LOCALE = LANG === 'en' ? 'en-US' : 'es';
  document.documentElement.lang = LANG;

  /* ------------------------------------------------------------ frases fijas */
  const EN = {
    // cabecera y pestañas
    'Seguidores': 'Followers', 'Relaciones': 'Connections', 'Cambios': 'Changes', 'Seguimiento': 'Watch',
    'Apoyar FollowLog': 'Support FollowLog', 'Apoyar': 'Support', 'Ajustes': 'Settings',
    'Buscar actualizaciones': 'Check for updates', 'Ver el tutorial': 'Show the tutorial', 'Versión —': 'Version —',

    // Track
    'Lee quién te sigue y a quién sigues, y lo compara con el track anterior.': 'Reads who follows you and who you follow, and compares it with the previous track.',
    'Listo para hacer track': 'Ready to track',
    'Se abrirá Instagram para que inicies sesión.': 'Instagram will open so you can sign in.',
    '¿Por qué tarda tanto?': 'Why does it take so long?',
    'Cerrar sesión de Instagram': 'Sign out of Instagram',
    'Te siguieron': 'New followers', 'Te dejaron de seguir': 'Unfollowed you', 'Último track': 'Last track',
    'Seguidores por track': 'Followers per track',
    '¿Tienes el .zip de Instagram?': 'Do you have the Instagram .zip?',
    'Arrástralo aquí como alternativa al track automático. No gasta el cooldown.': 'Drop it here instead of running an automatic track. It doesn’t use up the cooldown.',
    'Elegir archivo': 'Choose file', 'Leyendo el archivo…': 'Reading the file…',
    '¿Cómo pido el .zip?': 'How do I request the .zip?',
    'Instagram → <b>Configuración → Cuenta de Meta → Tu información y permisos → Exportar tu información</b>.': 'Instagram → <b>Settings → Meta Account → Your information and permissions → Export your information</b>.',
    '<b>Crear exportación</b> → Instagram → <b>Exportar al dispositivo</b> → solo <b>Seguidores y seguidos</b>.': '<b>Create export</b> → Instagram → <b>Export to device</b> → only <b>Followers and following</b>.',
    'Intervalo <b>Desde el principio</b>, formato <b>JSON</b> → <b>Iniciar exportación</b>.': 'Date range <b>All time</b>, format <b>JSON</b> → <b>Start export</b>.',
    'Ver la guía paso a paso': 'See the step-by-step guide',
    'Track disponible': 'Track available', 'Haz tu primer track': 'Run your first track', 'Track en cooldown': 'Track on cooldown',
    'Trabajando…': 'Working…', 'Aún no hay tracks': 'No tracks yet',
    'Sesión de Instagram guardada.': 'Instagram session saved.',
    'Se calculará al empezar': 'Calculated when it starts', 'Aún no hay datos para calcularlo': 'Not enough data to estimate it yet',
    '¿Qué quieres trackear?': 'What do you want to track?',
    'Cuantas más personas, más tarda y más hay que esperar para el siguiente track.': 'The more people, the longer it takes and the longer you wait for the next track.',
    'Empezar': 'Start', 'Cancelar': 'Cancel', 'Mejor no': 'Not now', 'Entendido': 'Got it',
    'Entiendo los riesgos, empezar': 'I understand the risks, start',
    'Puede tardar varios minutos.': 'It can take a few minutes.',
    'Usa la ventana de Instagram que se acaba de abrir. La app no ve tu contraseña.': 'Use the Instagram window that just opened. The app never sees your password.',
    'Lista de seguidos guardada': 'Following list saved', 'Sesión de Instagram cerrada': 'Signed out of Instagram',
    '¿Cerrar la sesión de Instagram guardada en la app? La próxima vez tendrás que iniciar sesión de nuevo.': 'Sign out of the Instagram session saved in the app? Next time you’ll have to sign in again.',
    'Con el próximo track verás aquí si subes o bajas.': 'After your next track you’ll see here whether you’re going up or down.',
    'Haz tu primer track para ver el gráfico.': 'Run your first track to see the chart.',
    'desde el primer track': 'since the first track', 'Primer track': 'First track', 'primer track': 'first track',

    // tarjetas, fijados y etiquetas
    'NUEVO': 'NEW', 'Simulación': 'Simulation', 'Fijar o etiquetar': 'Pin or tag', 'Opciones': 'Options',
    'Cuenta verificada': 'Verified account', 'Verificada': 'Verified', 'Fijado': 'Pinned', 'Fijados': 'Pinned',
    'Círculo íntimo': 'Close friends', 'Familia': 'Family', 'Pareja': 'Partner',
    'Fijar': 'Pin', 'Quitar de fijados': 'Unpin', 'Etiqueta': 'Tag', 'Borrar categoría': 'Delete category',
    'Quitar etiqueta': 'Remove tag', 'Nombre de la categoría': 'Category name', 'Crear y asignar': 'Create and assign',
    'Nueva categoría…': 'New category…', 'Fijado ★': 'Pinned ★', 'Quitado de fijados': 'Unpinned', 'Todos': 'All',
    'Cerrar': 'Close',
    'Este error queda guardado en datos\\registro.txt': 'This error is saved in data\\registro.txt',

    // abrir perfil
    '¿Quieres abrir este perfil en Instagram?': 'Open this profile on Instagram?',
    'Se abrirá en tu navegador.': 'It will open in your browser.', 'Abrir perfil': 'Open profile',

    // actualizaciones
    'Nuevo: fijados ★ y etiquetas con color': 'New: pins ★ and colour tags',
    'Nuevo: check de cuentas verificadas': 'New: verified account badge',
    'Mejorado: gráfico de seguidores': 'Improved: followers chart',
    'Arreglado: la interfaz ya no se queda en una versión vieja': 'Fixed: the interface no longer gets stuck on an old version',
    'Simulación · no se instala nada': 'Simulation · nothing gets installed',
    'Verificando si hay actualizaciones…': 'Checking for updates…',
    'Más tarde': 'Later', 'Actualizar': 'Update',
    'Hay un track en marcha: actualiza cuando termine.': 'A track is running: update when it finishes.',
    'Descargando la nueva versión': 'Downloading the new version', 'Reiniciando…': 'Restarting…', 'Instalando…': 'Installing…',
    'FollowLog se abrirá de nuevo en un momento.': 'FollowLog will open again in a moment.',
    'Ya tienes la última versión.': 'You have the latest version.', 'Listo': 'Done',
    'Estás al día': 'You’re up to date', 'Historial de actualizaciones': 'Update history', 'Cargando…': 'Loading…',
    'No se pudo cargar el historial. Revisa tu conexión.': 'Couldn’t load the history. Check your connection.',
    'Instalada': 'Installed', 'Mejoras y correcciones': 'Improvements and fixes',
    // historial de versiones ya publicadas (las nuevas traen su texto en inglés en la release, con "+ ")
    'Nuevo: contador de Cuentas trackeadas junto a Trackeos usados': 'New: “Accounts tracked” counter next to “Tracks run”',
    'Nuevo: pestaña Seguimiento para trackear a una persona con su @': 'New: Watch tab to track one person by their @',
    'Ves sus seguidores, a quién sigue y sus cambios de foto de perfil': 'See their followers, who they follow and their profile picture changes',
    'Al pulsar Track eliges qué trackear': 'When you press Track you choose what to track',
    'Más seguro: máximo 1.500 personas por track, las listas grandes se leen por partes y la espera va de 1 a 5 días': 'Safer: at most 1,500 people per track, big lists are read in parts and the wait goes from 1 to 5 days',
    'Nuevo nombre: IG Tracker ahora es FollowLog': 'New name: IG Tracker is now FollowLog',
    'Nuevo logo': 'New logo',
    'Nuevo: el track va más rápido o más despacio según tus seguidores y seguidos': 'New: tracks go faster or slower depending on your followers and following',
    'Nuevo: antes de empezar te dice cuánto tardará, aproximadamente': 'New: before starting it tells you roughly how long it will take',
    'Nuevo: historial de actualizaciones con sus fechas en «Estás al día»': 'New: update history with dates in “You’re up to date”',
    'Arreglado: el botón Actualizar no instalaba la versión nueva': 'Fixed: the Update button didn’t install the new version',
    'Arreglado: Desinstalar desde Ajustes ahora espera a que la app se cierre': 'Fixed: Uninstall from Settings now waits for the app to close',
    'Prueba del sistema de actualizaciones': 'Test of the update system',
    'La interfaz se refresca sola al actualizar': 'The interface refreshes itself after updating',
    'Primera versión pública': 'First public version',
    'Track automático y por zip, relaciones, cambios, fijados y etiquetas': 'Automatic and zip tracks, connections, changes, pins and tags',
    'Contador online: Trackeos totales en la App': 'Online counter: total tracks in the app',

    // seguidores
    'Tus seguidores': 'Your followers',
    'Según el último track. Haz clic en alguien para abrir su perfil.': 'From your last track. Click someone to open their profile.',
    'Buscar por @ o nombre…': 'Search by @ or name…',
    'Más recientes primero': 'Newest first', 'Más antiguos primero': 'Oldest first', 'Solo verificados': 'Verified only',
    'Exportar': 'Export',
    'Aún no has fijado a nadie. Pasa el ratón por una tarjeta y pulsa ⋯ → Fijar.': 'You haven’t pinned anyone yet. Hover over a card and press ⋯ → Pin.',
    'Nadie en esta lista tiene esa etiqueta. Usa ⋯ en una tarjeta para ponérsela.': 'Nobody in this list has that tag. Use ⋯ on a card to add it.',
    'Todavía no hay seguidores. Haz tu primer track.': 'No followers yet. Run your first track.',
    'Ninguna cuenta verificada.': 'No verified accounts.',
    'Tu último track todavía no guardaba este dato. Aparecerá desde el próximo track.': 'Your last track didn’t save this yet. It will show from your next track.',

    // relaciones
    'Cruza quién te sigue con a quién sigues.': 'Matches who follows you with who you follow.',
    'Seguidos': 'Following', 'Mutuos': 'Mutuals', 'Os seguís los dos': 'You follow each other',
    'No te siguen de vuelta': 'Don’t follow you back', 'Los sigues tú, ellos no': 'You follow them, they don’t',
    'No sigues de vuelta': 'You don’t follow back', 'Te siguen, tú no': 'They follow you, you don’t',
    'Seguiste a': 'You followed', 'Dejaste de seguir a': 'You unfollowed',
    'Personas a las que sigues pero que no te siguen a ti.': 'People you follow who don’t follow you.',
    'Personas que te siguen pero a las que tú no sigues.': 'People who follow you but you don’t follow.',
    'Personas que te siguen y a las que también sigues.': 'People who follow you and you follow too.',
    'Haz tu primer track para empezar.': 'Run your first track to get started.',
    'Leer a quién sigues': 'Read who you follow',
    'En el próximo track se guardará también a quién sigues.': 'Your next track will also save who you follow.',
    '<p>Para ver quién no te sigue de vuelta, la app necesita saber también <b style="color:var(--txt)">a quién sigues</b>. Tus tracks anteriores solo guardaron tus seguidores.</p> <p style="margin-top:8px">Puedes leer esa lista ahora, <b style="color:var(--txt)">una sola vez y sin gastar el cooldown</b>. Desde el próximo track se leerán las dos listas juntas.</p>':
      '<p>To see who doesn’t follow you back, the app also needs to know <b style="color:var(--txt)">who you follow</b>. Your previous tracks only saved your followers.</p> <p style="margin-top:8px">You can read that list now, <b style="color:var(--txt)">just once and without using the cooldown</b>. From your next track both lists will be read together.</p>',
    'Nadie en esta lista.': 'Nobody in this list.',
    'Los cambios de seguidores aparecen desde el segundo track': 'Follower changes show up from your second track',
    'lo que sigues tú aparecerá a partir del segundo track que lea tus seguidos': 'changes in who you follow will show from the second track that reads your following',

    // cambios
    'Quién te siguió y quién se fue': 'Who followed you and who left',
    'Compara un track con el anterior.': 'Compares a track with the previous one.',
    'Abrir carpeta de respaldos': 'Open backups folder', 'Historial': 'History', 'Nadie': 'Nobody',
    'Ya tienes tu primer track. Cuando hagas el siguiente verás aquí quién te siguió y quién se fue.': 'You have your first track. After the next one you’ll see here who followed you and who left.',
    'Te empezaron a seguir': 'Started following you', 'Dejaron de seguirte': 'Unfollowed you', 'Cambiaron de @': 'Changed their @',
    'A quién sigues': 'Who you follow', 'Empezaste a seguir a': 'You started following', 'Eliminar': 'Delete',
    '· sigues': '· following', 'Sin tracks todavía.': 'No tracks yet.',
    '¿Eliminar este track? Se moverá a datos/papelera.': 'Delete this track? It will be moved to data/papelera (trash).',
    'Track movido a la papelera': 'Track moved to the trash',
    'Track automático': 'Automatic track', 'Solo seguidos': 'Following only',

    // seguimiento
    'Trackea a una persona con su @: sus seguidores, a quién sigue y si cambia de foto. Necesita tu sesión de Instagram (con el .zip no se puede).': 'Track one person by their @: their followers, who they follow and whether they change their picture. Needs your Instagram session (it can’t be done with the .zip).',
    '<b>Recomendable:</b> carga tus datos por <b>.zip</b> y usa el trackeo con sesión solo para la otra persona. Así el track tarda menos y hace menos peticiones a Instagram.': '<b>Recommended:</b> load your own data with the <b>.zip</b> and use the signed-in track only for the other person. That way the track is faster and makes fewer requests to Instagram.',
    'usuario de la persona': 'their username', 'Elegir': 'Choose', 'Quitar': 'Remove', 'Cambiar': 'Change',
    'añadir otra persona': 'add another person', 'Añadir': 'Add', 'Color de acento': 'Accent color',
    'Botones, pestañas y gráfico': 'Buttons, tabs and chart', 'Azul niebla': 'Mist blue', 'Lila suave': 'Soft lilac', 'Menta': 'Mint',
    'Otros proyectos': 'Other projects', 'Tu actividad en Discord: juegos, música y más': 'Your Discord activity: games, music and more',
    'Abrir': 'Open',
    'Puedes tener hasta 3 personas en la lista, pero cada track lee solo a la que elijas, para no hacer muchas peticiones. Al pulsar Track eliges qué leer: todo, solo tus listas o solo las suyas. Por seguridad, solo se leen sus listas si tienen hasta 3.000 personas, y como máximo 1.500 personas por track (las más grandes, por partes). Si su perfil es privado y no la sigues, solo se guardan su foto y sus números.': 'You can keep up to 3 people in the list, but each track reads only the one you pick, to avoid too many requests. When you press Track you choose what to read: everything, only your lists or only theirs. For safety, their lists are only read if they have up to 3,000 people, and at most 1,500 people per track (bigger ones in parts). If their profile is private and you don’t follow them, only their picture and numbers are saved.',
    'Elige a una persona para poder trackearla.': 'Choose a person to be able to track them.',
    '¿Dejar de trackear a esta persona? Lo guardado hasta ahora no se borra.': 'Stop tracking this person? What’s been saved so far won’t be deleted.',
    'Fotos de perfil': 'Profile pictures', 'Tracks': 'Tracks',
    'Escribe el @ de una persona para empezar a trackearla.': 'Type a person’s @ to start tracking them.',
    'No se pudo cargar.': 'Couldn’t load.', 'Pública': 'Public',
    'Privada · la sigues': 'Private · you follow them', 'Privada · solo foto y números': 'Private · picture and numbers only',
    'Sin datos todavía.': 'No data yet.', 'Cambios en su perfil': 'Profile changes',
    'Sin cambios de foto, nombre ni @ por ahora.': 'No picture, name or @ changes so far.',
    'sin foto': 'no picture', 'Foto actual': 'Current picture', 'Foto anterior': 'Previous picture',
    'cambió su foto de perfil': 'changed their profile picture', 'puso su perfil en privado': 'made their profile private',
    'puso su perfil en público': 'made their profile public',

    // resultado de un track o un zip
    'te dejó de seguir': 'unfollowed you', 'ya no lo sigues': 'you no longer follow them',
    'Export incompleto: no se guardó como track': 'Incomplete export: not saved as a track',
    'Ver seguidores': 'See followers', 'Primer track guardado': 'First track saved',
    'Sin cambios desde el último track': 'No changes since the last track', 'Ver cambios': 'See changes',

    // ajustes
    'Apariencia': 'Appearance', 'Tamaño': 'Size', 'Letras y tarjetas, todo junto': 'Text and cards, all together',
    'Pequeño': 'Small', 'Normal': 'Normal', 'Grande': 'Large', 'Muy grande': 'Extra large',
    'Tema': 'Theme', 'Color del fondo y de las tarjetas': 'Background and card colour',
    'Gris': 'Grey', 'Negro': 'Black', 'Azul noche': 'Night blue', 'Cálido': 'Warm',
    'Comportamiento': 'Behaviour', 'Animaciones': 'Animations', 'Reducidas: menos movimiento, va más ligera': 'Reduced: less motion, lighter',
    'Normales': 'Normal', 'Reducidas': 'Reduced',
    'Modo captura': 'Capture mode', '● Modo captura': '● Capture mode',
    'Difumina fotos, nombres y @ para grabar o hacer capturas. Atajo: Ctrl + Shift + H': 'Blurs photos, names and @ so you can record or take screenshots. Shortcut: Ctrl + Shift + H',
    'Modo captura activado: fotos, nombres y @ difuminados': 'Capture mode on: photos, names and @ blurred',
    'Modo captura desactivado': 'Capture mode off',
    // dejar de seguir en lote (1.1.8)
    'Dejar de seguir…': 'Unfollow…', 'Dejando de seguir…': 'Unfollowing…', 'Detener': 'Stop', 'Deteniendo…': 'Stopping…',
    'Dejar de seguir a quien no te sigue': 'Unfollow people who don’t follow you back',
    'Seleccionar todos': 'Select all', 'Incluir verificados': 'Include verified', 'Continuar': 'Continue', 'Volver': 'Back',
    'Sí, empezar': 'Yes, start',
    'Las cuentas verificadas quedan fuera salvo que las incluyas. «Seleccionar todos» no marca a tus fijados ni a quien tiene etiqueta (puedes marcarlos a mano).': 'Verified accounts are left out unless you include them. “Select all” skips your pinned and tagged people (you can tick them by hand).',
    'FollowLog no puede deshacerlo: para volver a seguir a alguien tendrás que hacerlo tú en Instagram.': 'FollowLog can’t undo this: to follow someone again you’ll have to do it yourself on Instagram.',
    'Inicia sesión en la ventana de Instagram que se acaba de abrir.': 'Sign in in the Instagram window that just opened.',
    'Espera a que termine de dejar de seguir.': 'Wait until unfollowing is finished.',
    'Ya hay algo en marcha. Espera a que termine.': 'Something is already running. Wait until it finishes.',
    'Primero haz un track que lea a quién sigues.': 'First do a track that reads who you follow.',
    'No hay nadie seleccionado.': 'Nobody is selected.',
    'Instagram limitó esta acción por ahora. FollowLog se detuvo para cuidar tu cuenta: espera al menos un día antes de volver a intentarlo.': 'Instagram limited this action for now. FollowLog stopped to protect your account: wait at least a day before trying again.',
    'Instagram no confirmó el cambio. Se detuvo por seguridad; inténtalo más tarde.': 'Instagram didn’t confirm the change. It stopped for safety; try again later.',
    'FollowLog es gratis. Si te resulta útil, puedes ayudar a que siga mejorando.': 'FollowLog is free. If you find it useful, you can help keep it improving.',
    'Donar con Mercado Pago': 'Donate with Mercado Pago', 'Yape o tarjeta · el monto lo eliges tú': 'Yape or card · you choose the amount',
    'Preguntar antes de abrir un perfil': 'Ask before opening a profile', 'Evita abrir el navegador sin querer': 'Avoids opening the browser by accident',
    'Contador online': 'Online counter',
    'Suma tus tracks a "Trackeos usados" y "Cuentas trackeadas". Solo envía números, nada de tu cuenta': 'Adds your tracks to “Tracks run” and “Accounts tracked”. It only sends numbers, nothing about your account',
    'Información': 'Information', 'Busca actualizaciones al abrir': 'Checks for updates on start',
    'Actualizaciones automáticas: aún no activadas': 'Automatic updates: not enabled yet', 'Buscar': 'Check',
    'Track automático disponible': 'Automatic track available', 'Tutorial': 'Tutorial',
    'Repasa dónde está cada cosa': 'Go over where everything is', 'Ver': 'Show', 'Tus datos': 'Your data',
    'Respaldos .txt, fotos y registro de errores': '.txt backups, pictures and error log', 'Abrir carpeta': 'Open folder',
    'Sesión de Instagram': 'Instagram session', 'Guardada en este PC': 'Saved on this PC', 'Cerrar sesión': 'Sign out',
    'Zona de peligro': 'Danger zone', 'Borrar datos': 'Delete data',
    'Elige qué borrar: tracks, fotos, etiquetas, registro…': 'Choose what to delete: tracks, pictures, tags, log…',
    'Borrar…': 'Delete…', 'Desinstalar FollowLog': 'Uninstall FollowLog', 'Quita la app de este PC': 'Removes the app from this PC',
    'Desinstalar…': 'Uninstall…', 'Los ajustes se guardan solos y se mantienen al volver a abrir la app.': 'Settings save automatically and stay when you reopen the app.',
    'Idioma': 'Language', 'Idioma de la app': 'App language',

    // apoyar y contador
    'Apoya FollowLog': 'Support FollowLog',
    'FollowLog es gratis. Si te resulta útil y quieres ayudar a que siga mejorando, pronto podrás apoyarlo desde aquí.': 'FollowLog is free. If you find it useful and want to help it keep improving, soon you’ll be able to support it from here.',
    'Próximamente': 'Coming soon', 'Trackeos usados': 'Tracks run', 'Cuentas trackeadas': 'Accounts tracked',
    'Tracks hechos con FollowLog por todas las personas que la usan': 'Tracks run with FollowLog by everyone who uses it',
    'Suma de las cuentas leídas en todos los tracks de FollowLog (solo el número, sin nombres)': 'Total accounts read in every FollowLog track (just the number, no names)',
    'Trackeos en este PC': 'Tracks on this PC', 'Tracks guardados en este PC': 'Tracks saved on this PC',

    // exportar
    'Exportar una lista': 'Export a list',
    'Se guarda con @, nombre, verificado, desde cuándo, etiqueta, fijado y enlace.': 'Saved with @, name, verified, since when, tag, pinned and link.',
    'Vacía': 'Empty', 'Guardar': 'Save', '¿Abrir el archivo ahora?': 'Open the file now?',

    // guía del .zip
    'Cómo pedir tu .zip a Instagram': 'How to request your .zip from Instagram', 'Anterior': 'Back', 'Siguiente': 'Next',
    'Abre tu Cuenta de Meta': 'Open your Meta Account',
    'En Instagram ve a <b>Más ☰ → Configuración</b> y entra en <b>Cuenta de Meta</b>.': 'In Instagram go to <b>More ☰ → Settings</b> and open <b>Meta Account</b>.',
    'Antes se llamaba «Centro de cuentas».': 'It used to be called “Accounts Center”.',
    'Exportar tu información': 'Export your information',
    'Pulsa <b>Tu información y permisos</b> y luego <b>Exportar tu información</b>.': 'Tap <b>Your information and permissions</b> and then <b>Export your information</b>.',
    'Crea la exportación': 'Create the export',
    'Pulsa <b>Crear exportación</b> y elige tu perfil de <b>Instagram</b>.': 'Tap <b>Create export</b> and choose your <b>Instagram</b> profile.',
    'Solo seguidores y seguidos': 'Only followers and following',
    'Elige <b>Exportar al dispositivo</b>. En <b>Personalizar información</b> marca solo <b>Seguidores y seguidos</b> y pulsa <b>Guardar</b>. Así el archivo es pequeño y llega antes.': 'Choose <b>Export to device</b>. Under <b>Customize information</b> tick only <b>Followers and following</b> and tap <b>Save</b>. That way the file is small and arrives sooner.',
    'Desde el principio y en JSON': 'All time and in JSON',
    'En <b>Intervalo de fechas</b> elige <b>Desde el principio</b> y en <b>Formato</b> elige <b>JSON</b>. Revisa el resumen y pulsa <b>Iniciar exportación</b>.': 'Under <b>Date range</b> choose <b>All time</b> and under <b>Format</b> choose <b>JSON</b>. Check the summary and tap <b>Start export</b>.',
    'Si eliges otro intervalo de fechas, el .zip viene recortado y FollowLog solo aprovechará las fechas.': 'If you pick another date range, the .zip comes cut short and FollowLog will only use the dates.',
    'Descarga el .zip y arrástralo aquí': 'Download the .zip and drop it here',
    'Instagram te avisa cuando está listo (de minutos a unas horas). Vuelve a <b>Exportar tu información</b>, pulsa <b>Descargar</b> y <b>arrastra el .zip a FollowLog</b> o usa <b>Elegir archivo</b>.': 'Instagram lets you know when it’s ready (from minutes to a few hours). Go back to <b>Export your information</b>, tap <b>Download</b> and <b>drop the .zip into FollowLog</b> or use <b>Choose file</b>.',
    'Tienes 4 días para descargarlo. No hace falta poner ninguna contraseña en FollowLog.': 'You have 4 days to download it. You never need to enter a password in FollowLog.',

    // recordatorio de track
    'Te avisaremos cuando puedas volver a hacer track': 'We’ll let you know when you can track again',
    'Recordatorio desactivado': 'Reminder turned off',
    '¿Te aviso cuando puedas volver a hacer track?': 'Shall I let you know when you can track again?',
    'Windows te mostrará un aviso el día que termine la espera, aunque FollowLog esté cerrado. No arranca nada al encender el PC y puedes quitarlo cuando quieras en Ajustes.': 'Windows will show you a notice on the day the wait ends, even if FollowLog is closed. Nothing starts when you turn on your PC and you can turn it off anytime in Settings.',
    'No, gracias': 'No, thanks', 'Sí, avísame': 'Yes, let me know',
    'Avisarme cuando pueda volver a hacer track': 'Let me know when I can track again',
    'Windows te avisa el día que termina la espera, aunque la app esté cerrada. No arranca nada al encender el PC': 'Windows lets you know on the day the wait ends, even if the app is closed. Nothing starts when you turn on your PC',
    'Recordatorio de track': 'Track reminder',

    // tutorial
    'Tutorial · los datos son de simulación': 'Tutorial · the data is simulated', 'Saltar tutorial': 'Skip tutorial', 'Saltar': 'Skip',
    'Pulsa en la zona iluminada': 'Click the highlighted area', 'Elige una opción del menú': 'Pick an option from the menu',
    'Siguiente →': 'Next →', 'Bienvenido a FollowLog': 'Welcome to FollowLog',
    'Durante el tutorial verás datos de simulación, no los tuyos': 'During the tutorial you’ll see simulated data, not yours',
    '¡Todo listo!': 'All set!',
    'Ya sabes usar FollowLog. Ahora verás tus datos reales; lo que hiciste en el tutorial no se guardó.': 'You know how to use FollowLog now. Next you’ll see your real data; nothing you did in the tutorial was saved.',
    'Empezar a usar FollowLog': 'Start using FollowLog',
    'Tutorial omitido. Puedes verlo cuando quieras con «?».': 'Tutorial skipped. You can watch it anytime with “?”.',
    'Tutorial terminado. Puedes repetirlo con «?».': 'Tutorial finished. You can repeat it with “?”.',
    'No disponible en el tutorial.': 'Not available in the tutorial.',
    'En el tutorial no se abren perfiles: son de simulación.': 'Profiles don’t open in the tutorial: they’re simulated.',
    'En el tutorial no se abre la carpeta de datos.': 'The data folder doesn’t open in the tutorial.',
    'Haz un Track': 'Run a Track', 'Leyendo tus listas…': 'Reading your lists…', 'Tus resultados': 'Your results',
    'Sube o baja': 'Up or down', 'Fija y etiqueta': 'Pin and tag', 'Elige una opción': 'Pick an option', '¡Así se ve!': 'This is how it looks!',
    'Quién te sigue de vuelta': 'Who follows you back', 'Quién llegó y quién se fue': 'Who arrived and who left', 'Siempre a mano': 'Always at hand', 'Una persona a la vez': 'One person at a time',
    'Pulsa Seguimiento para trackear a una persona con su @.': 'Click Watch to track a person by their @.',
    'Escribe su @ y, al pulsar Track, elige qué leer. Si su perfil es público o la sigues, verás sus seguidores, a quién sigue y sus cambios de foto. Necesita tu sesión de Instagram: para tus propios datos es mejor el .zip.': 'Type their @ and, when you click Track, choose what to read. If their profile is public or you follow them, you’ll see their followers, who they follow and their profile photo changes. It needs your Instagram session: for your own data, the .zip is better.',
    'El botón Track lee quién te sigue y a quién sigues, y lo compara con la vez anterior. Púlsalo para probarlo.': 'The Track button reads who follows you and who you follow, and compares it with the last time. Press it to try it.',
    'En la app real va despacio a propósito para cuidar tu cuenta: tarda más o menos según tus seguidores y seguidos. Esto es una simulación rápida.': 'In the real app it goes slowly on purpose to protect your account: it takes more or less time depending on your followers and following. This is a quick simulation.',
    'Aquí ves quién te siguió y quién se fue desde el último track, y tus números de un vistazo.': 'Here you see who followed you and who left since the last track, and your numbers at a glance.',
    'Cada punto del gráfico es un track: verás si ganas o pierdes seguidores. Pasa el ratón por un punto para ver el detalle.': 'Each point on the chart is a track: you’ll see whether you gain or lose followers. Hover over a point to see the details.',
    'Pulsa Seguidores para ver tu lista completa.': 'Click Followers to see your full list.',
    'Cada persona tiene un menú. Pulsa ⋯ en esta.': 'Each person has a menu. Click ⋯ on this one.',
    'Fíjala (★ siempre arriba) o ponle una etiqueta como «Familia». «Círculo íntimo» se rellena sola con tus Amigos cercanos al importar el zip de Instagram.': 'Pin them (★ always on top) or give them a tag like “Family”. “Close friends” fills itself with your Instagram Close friends when you import the zip.',
    'La estrella marca a los fijados y el color, su etiqueta. Arriba puedes filtrar por fijados o por etiqueta. Si alguno te deja de seguir, la app te avisará.': 'The star marks pinned people and the colour shows their tag. At the top you can filter by pinned or by tag. If one of them unfollows you, the app will tell you.',
    'Pulsa Relaciones para cruzar quién te sigue con a quién sigues.': 'Click Connections to match who follows you with who you follow.',
    'Mutuos, quién no te sigue de vuelta y a quién no sigues tú. Con el selector cambias de lista.': 'Mutuals, who doesn’t follow you back and who you don’t follow back. Use the switch to change list.',
    'Pulsa Cambios para ver el detalle de cada track.': 'Click Changes to see the details of each track.',
    'Te siguieron, dejaron de seguirte y cambiaron de @. Más abajo: a quién empezaste o dejaste de seguir, y el historial.': 'Who followed you, unfollowed you and changed their @. Further down: who you started or stopped following, and the history.',
    'Abajo ves la versión (un punto naranja avisa de actualizaciones) y el botón «?» para repetir este tutorial cuando quieras.': 'Down here you see the version (an orange dot means there’s an update) and the “?” button to repeat this tutorial anytime.',

    // borrar datos y desinstalar
    'No se pudo leer qué datos hay.': 'Couldn’t read what data there is.', 'Desinstalar': 'Uninstall', 'Borrar': 'Delete',
    'Marca también los datos que quieras borrar. Lo que no marques se queda en tu PC por si vuelves.': 'Also tick the data you want to delete. Anything you don’t tick stays on your PC in case you come back.',
    'Marca lo que quieres borrar. <b style="color:var(--bad)">No se puede deshacer.</b>': 'Tick what you want to delete. <b style="color:var(--bad)">This can’t be undone.</b>',
    'Todo': 'Everything', 'vacío': 'empty',
    'Datos borrados. La sesión de Instagram se borrará al cerrar la app.': 'Data deleted. The Instagram session will be deleted when you close the app.',
    'Datos borrados.': 'Data deleted.', '¡Espera, me quedo!': 'Wait, I’ll stay!', 'todavía estás a tiempo': 'there’s still time',
    '¡Sabía que no te irías! 💚': 'I knew you wouldn’t leave! 💚', '¿Así que… esto es un adiós?': 'So… is this goodbye?',
    'Tantos seguidores que ya nadie vigilará.': 'So many followers nobody will watch anymore.',
    'Los que te dejen de seguir… se irán sin que lo sepas.': 'Whoever unfollows you… will leave without you knowing.',
    'Las estrellas de tus fijados se apagarán, una a una.': 'The stars of your pinned people will fade, one by one.',
    'Fue bonito mientras duró.': 'It was nice while it lasted.', 'Adiós. 💔': 'Goodbye. 💔',
    'Tracks y respaldos (.txt) y la papelera': 'Tracks, backups (.txt) and the trash', 'Fijados, etiquetas y categorías': 'Pins, tags and categories',
    'Fechas de «te sigue desde»': '“Follows you since” dates', 'Registro de actividad y errores': 'Activity and error log',
    'Sesión de Instagram guardada': 'Saved Instagram session', 'Ajustes, tutorial y contador': 'Settings, tutorial and counter',

    // textos largos con <b> (ventanas de aviso)
    'Para cuentas grandes es más rápido el .zip de Instagram.': 'For big accounts the Instagram .zip is faster.',
    'Leer tantas personas de golpe es lo que más puede hacer que la red social <b>limite o sancione tu cuenta</b>.': 'Reading so many people at once is what’s most likely to make the social network <b>limit or penalise your account</b>.',
    'FollowLog va despacio a propósito, pero <b>no es 100 % seguro</b>: los tracks grandes pueden dejar marcas en el historial de tu cuenta.': 'FollowLog goes slowly on purpose, but <b>it’s not 100% safe</b>: big tracks can leave marks on your account’s history.',
    'Mientras tanto, evita abrir listas de seguidores en el móvil.': 'Meanwhile, avoid opening follower lists on your phone.',
    'Para tus propios datos es mejor el <b>.zip</b> de Instagram: no hace peticiones ni pide contraseña.': 'For your own data the Instagram <b>.zip</b> is better: it makes no requests and asks for no password.',
    'Las redes sociales vigilan la actividad que parece automática. Si una cuenta pide muchas listas muy rápido, pueden limitarla un tiempo, pedirle verificación o incluso sancionarla.': 'Social networks watch for activity that looks automated. If an account requests many lists very fast, they may limit it for a while, ask it to verify, or even penalise it.',
    'Por eso FollowLog va <b>despacio a propósito</b>: lee poco a poco, con pausas al azar, como una persona revisando la lista, y deja días de espera entre un track y otro.': 'That’s why FollowLog goes <b>slowly on purpose</b>: it reads little by little, with random pauses, like a person scrolling the list, and leaves days between one track and the next.',
    'Aun así, <b>no es 100 % seguro</b>: hacer muchos tracks o trackear cuentas muy grandes puede dejar marcas en el historial de tu cuenta.': 'Even so, <b>it’s not 100% safe</b>: running many tracks or tracking very big accounts can leave marks on your account’s history.',
    'Recomendación: para tus propios datos usa el <b>.zip</b> oficial («Descargar tu información»), que no hace peticiones ni pide contraseña, y deja el track con sesión para la otra persona.': 'Tip: for your own data use the official <b>.zip</b> (“Export your information”), which makes no requests and asks for no password, and keep the signed-in track for the other person.',
    'seguidores': 'followers', 'a quién sigues': 'following',

    'Se cerrará la app y se quitará de Windows.': 'The app will close and be removed from Windows.',
    '<b>Esta copia es la de desarrollo:</b> verás la despedida, pero no se desinstalará nada.': '<b>This is the development copy:</b> you’ll see the goodbye, but nothing will be uninstalled.',
    'La sesión de Instagram, si la marcas, se borra al cerrar la app.': 'The Instagram session, if you tick it, is deleted when you close the app.',
    // mensajes que llegan de app.py
    'Abriendo Instagram…': 'Opening Instagram…', 'Leyendo seguidores…': 'Reading followers…', 'Leyendo a quién sigues…': 'Reading who you follow…',
    'Pausa breve para no ir rápido…': 'Short pause so it doesn’t go too fast…', 'Descargando fotos de perfil…': 'Downloading profile pictures…',
    'Inicia sesión en la ventana de Instagram…': 'Sign in in the Instagram window…', 'Sesión iniciada ✓': 'Signed in ✓',
    'Trackear todo': 'Track everything', 'Solo mis seguidores': 'Only my followers', 'Solo mis seguidos': 'Only my following',
    'Se cerró la ventana de Instagram.': 'The Instagram window was closed.',
    'La página de Instagram se quedó cargando. Cierra FollowLog, vuelve a abrirlo y pulsa Track otra vez.': 'The Instagram page got stuck loading. Close FollowLog, open it again and press Track again.',
    'No pude comunicarme con la página de Instagram. Vuelve a intentarlo.': 'Couldn’t talk to the Instagram page. Please try again.',
    'Instagram tardó demasiado en responder. Inténtalo más tarde.': 'Instagram took too long to answer. Try again later.',
    'Instagram pidió esperar un rato. No se gastó el cooldown; prueba más tarde.': 'Instagram asked to wait a while. The cooldown wasn’t used; try again later.',
    'Instagram quiere verificar tu cuenta. Ábrela en la app o web de Instagram, confirma que eres tú y vuelve a intentarlo.': 'Instagram wants to verify your account. Open it in the Instagram app or website, confirm it’s you and try again.',
    'La sesión de Instagram no es válida. Vuelve a pulsar Track e inicia sesión.': 'The Instagram session isn’t valid. Press Track again and sign in.',
    'La ventana de Instagram no llegó a abrirse (no es tu internet). Cierra FollowLog por completo, vuelve a abrirlo y pulsa Track otra vez.': 'The Instagram window didn’t open (it’s not your internet). Close FollowLog completely, open it again and press Track again.',
    'Cerraste la ventana de Instagram antes de iniciar sesión.': 'You closed the Instagram window before signing in.',
    'Pasaron 10 minutos sin iniciar sesión. Vuelve a pulsar Track.': '10 minutes passed without signing in. Press Track again.',
    'Elige primero a una persona en la pestaña Seguimiento.': 'First choose a person in the Watch tab.',
    'Instagram devolvió la lista de seguidores vacía. Inténtalo más tarde.': 'Instagram returned an empty followers list. Try again later.',
    'Ya hay un track en marcha.': 'A track is already running.', 'Todavía estás en cooldown.': 'You’re still on cooldown.',
    'Elige qué quieres trackear.': 'Choose what you want to track.',
    'Ya tienes la lista de seguidos; se actualiza en cada track.': 'You already have the following list; it updates with every track.',
    'El track se interrumpió.': 'The track was interrupted.', 'Espera a que termine el track.': 'Wait for the track to finish.',
    'Ese @ no es válido. Usa solo letras, números, puntos y guiones bajos.': 'That @ isn’t valid. Use only letters, numbers, dots and underscores.',
    'Ese .zip está dañado o no es un zip válido.': 'That .zip is damaged or isn’t a valid zip.',
    'No encontré la lista de seguidores (followers_1.json) en ese archivo. Si el export vino en varias partes, prueba con otra parte.': 'Couldn’t find the followers list (followers_1.json) in that file. If the export came in several parts, try another part.',
    'El archivo de seguidores está vacío o tiene un formato que no reconozco.': 'The followers file is empty or in a format I don’t recognise.',
    'Lista desconocida.': 'Unknown list.',
    'Esta copia es la de desarrollo: solo la versión instalada se actualiza sola.': 'This is the development copy: only the installed version updates itself.',
    'No hay ninguna actualización preparada.': 'There’s no update ready.',
    'La descarga llegó incompleta.': 'The download was incomplete.',
    'El archivo descargado no coincide con el publicado.': 'The downloaded file doesn’t match the published one.',
    'No se pudo descargar la actualización. Revisa tu conexión.': 'Couldn’t download the update. Check your connection.',
    'Escribe un nombre para la categoría.': 'Type a name for the category.',
    'Hay un track en marcha: espera a que termine.': 'A track is running: wait for it to finish.',
    'Esta copia no está instalada (es la de desarrollo): no se puede desinstalar desde aquí.': 'This copy isn’t installed (it’s the development one): it can’t be uninstalled from here.',
    "No pude leer la ruta del archivo. Usa 'elegir archivo'.": 'Couldn’t read the file path. Use “Choose file”.',
  };

  /* ------------------------------------------------------------ plantillas (frases con partes que cambian) */
  const PAT = [
    // fechas, números y tiempos
    ['Desde {x}', 'Since {x}'],
    ['Versión {v}', 'Version {v}'], ['Versión actual {v}', 'Current version {v}'],
    ['unos {a}–{b} min', 'about {a}–{b} min'], ['unos {a} min', 'about {a} min'],
    ['unas {a}–{b} h', 'about {a}–{b} h'], ['unas {a} h', 'about {a} h'],
    ['En {#d} d {#h} h', 'In {d}d {h}h'], ['En {#h} h {#m} min', 'In {h}h {m}min'], ['En {#m} min', 'In {m} min'],
    ['{#a} de {#b}', '{a} of {b}'], ['{a} de {b} MB', '{a} of {b} MB'],
    ['{#n} personas', '{n} people'], ['{#n} persona', '{n} person'],
    ['{#n} seguidores', '{n} followers'], ['{#n} seguidores · {#m} seguidos', '{n} followers · {m} following'],
    ['{#n} track', '{n} track'], ['{#n} tracks', '{n} tracks'],
    ['Siguiente en {#n} día', 'Next in {n} day'], ['Siguiente en {#n} días', 'Next in {n} days'],
    ['{#n} personas · {x}', '{n} people · {x}'],
    ['Por partes: sigue donde se quedó ({#n} ya leídas)', 'In parts: picks up where it left off ({n} already read)'],
    ['Por partes: {#a} en este track y el resto en {#b} track más', 'In parts: {a} in this track and the rest in {b} more track'],
    ['Por partes: {#a} en este track y el resto en {#b} tracks más', 'In parts: {a} in this track and the rest in {b} more tracks'],

    // cabecera, ajustes, actualizaciones
    ['Actualización v{v} disponible', 'Update v{v} available'],
    ['Hay una nueva versión: v{v}', 'There’s a new version: v{v}'],
    ['Tienes la {v}. Tus datos y tu sesión no se tocan.', 'You have {v}. Your data and session aren’t touched.'],
    ['Actualizando a v{v}…', 'Updating to v{v}…'],
    ['Instalando la v{v}. FollowLog se abrirá de nuevo en un momento.', 'Installing v{v}. FollowLog will open again in a moment.'],
    ['Actualizado a v{v}', 'Updated to v{v}'],
    ['Fin de la simulación: sigues en la versión {v}', 'End of the simulation: you’re still on version {v}'],
    ['Tienes la última versión ({v}).', 'You have the latest version ({v}).'],
    ['Tracks guardados: {#n}', 'Saved tracks: {n}'], ['Próximo track automático: {d}', 'Next automatic track: {d}'],

    // track
    ['Conectado como @{u}.', 'Signed in as @{u}.'],
    ['Track grande: {#n} personas', 'Big track: {n} people'], ['Entiendo los riesgos ({#n})', 'I understand the risks ({n})'],
    ['Leyendo seguidores… {n}', 'Reading followers… {n}'], ['Leyendo a quién sigues… {n}', 'Reading who you follow… {n}'],
    ['Leyendo seguidores de @{u}… {n}', 'Reading @{u}’s followers… {n}'], ['Leyendo seguidos de @{u}… {n}', 'Reading who @{u} follows… {n}'],
    ['Leyendo los seguidores de @{u}…', 'Reading @{u}’s followers…'], ['Leyendo a quién sigue @{u}…', 'Reading who @{u} follows…'],
    ['Descargando fotos… {#a} de {#b}', 'Downloading pictures… {a} of {b}'],
    ['Pausa breve para no ir rápido… ({#n} seguidores leídos)', 'Short pause so it doesn’t go too fast… ({n} followers read)'],
    ['Pausa breve para no ir rápido… ({#n} a quién sigues leídos)', 'Short pause so it doesn’t go too fast… ({n} following read)'],
    ['Pausa breve para no ir rápido… ({#n} seguidores de @{u} leídos)', 'Short pause so it doesn’t go too fast… ({n} of @{u}’s followers read)'],
    ['Pausa breve para no ir rápido… ({#n} seguidos de @{u} leídos)', 'Short pause so it doesn’t go too fast… ({n} of @{u}’s following read)'],
    ['Seguidores listos ({#n}). Descanso antes de leer a quién sigues…', 'Followers done ({n}). Resting before reading who you follow…'],
    ['Tus listas están listas. Descanso antes de leer a @{u}…', 'Your lists are done. Resting before reading @{u}…'],
    ['Descanso antes de leer a quién sigue @{u}…', 'Resting before reading who @{u} follows…'],
    ['@{u} tiene el perfil privado: solo se guarda su foto y sus números', '@{u} has a private profile: only their picture and numbers are saved'],
    ['@{u} tiene más de {#n} seguidores y seguidos: por seguridad no se leen', '@{u} has more than {n} followers and following: for safety they aren’t read'],
    ['@{u} tiene más de {#n} seguidores: por seguridad no se leen', '@{u} has more than {n} followers: for safety they aren’t read'],
    ['@{u} tiene más de {#n} seguidos: por seguridad no se leen', '@{u} follows more than {n} people: for safety they aren’t read'],
    ['@{u} tiene más de {#n} seguidores: por seguridad no se trackea', '@{u} has more than {n} followers: for safety it isn’t tracked'],
    ['@{u} tiene más de {#n} seguidos: por seguridad no se trackea', '@{u} follows more than {n} people: for safety it isn’t tracked'],
    ['El perfil de @{u} es privado y no lo sigues', '@{u}’s profile is private and you don’t follow them'],
    ['Son {#n} personas juntas: por seguridad el máximo es {#m} por track. Elige una parte', 'That’s {n} people together: for safety the maximum is {m} per track. Choose one part'],
    ['Trackear todo: {x}.', 'Track everything: {x}.'],
    ['Solo los seguidores de @{u}', 'Only @{u}’s followers'], ['Solo los seguidos de @{u}', 'Only who @{u} follows'],
    ['Seguimiento de @{u} guardado', 'Watch of @{u} saved'], ['También se guardó el seguimiento de @{u}', 'The watch of @{u} was saved too'],
    ['Seguimiento de @{u}', 'Watch of @{u}'],
    ['Quitar a @{u}', 'Remove @{u}'],
    ['Siguiente en {#n} min', 'Next in {n} min'], ['Siguiente en {#n} h', 'Next in {n} h'],
    ['Son {n} personas: tardará {t}. El siguiente track podrá hacerse en {m}.', 'That’s {n} people: it will take {t}. The next track can be run in {m}.'],
    ['Para cuidar tu cuenta, después de cada track hay que esperar un poco: unas horas si se leen pocas personas y hasta 5 días si son muchas (el último: {m}).', 'To protect your account, after each track you wait a bit: a few hours if few people are read and up to 5 days if many (the last one: {m}).'],
    ['Tardará <b>{t}</b> y el siguiente track no podrá hacerse hasta dentro de <b>{m}</b>.', 'It will take <b>{t}</b> and the next track can’t be run for <b>{m}</b>.'],
    ['Trackear todo (tus listas + @{u}): <b>{n}</b> personas, {t}. Siguiente track en <b>{m}</b>.', 'Track everything (your lists + @{u}): <b>{n}</b> people, {t}. Next track in <b>{m}</b>.'],
    ['Ya tienes a {n} personas en la lista. Quita a una para añadir otra.', 'You already have {n} people in the list. Remove one to add another.'],
    ['No encontré la cuenta @{u}. Revisa el @ en la pestaña Seguimiento.', 'Couldn’t find the account @{u}. Check the @ in the Watch tab.'],
    ['Instagram no dejó leer el perfil de @{u}. No significa que el @ esté mal; inténtalo más tarde.', 'Instagram didn’t let the app read @{u}’s profile. It doesn’t mean the @ is wrong; try again later.'],
    ['Instagram respondió algo inesperado (código {c}).', 'Instagram gave an unexpected answer (code {c}).'],
    ['Error inesperado: {e}', 'Unexpected error: {e}'],
    ['Track automático{x}', 'Automatic track{x}'],
    ['↑ {#n} te siguieron', '↑ {n} followed you'], ['↓ {#n} se fueron', '↓ {n} left'],

    // listas
    ['Nadie coincide con "{q}".', 'Nobody matches “{q}”.'],
    // dejar de seguir en lote (1.1.8)
    ['<b>Es lo único de FollowLog que cambia tu cuenta.</b> Instagram limita cuánta gente dejas de seguir y, si vas rápido, puede bloquear la acción unos días. Por eso va despacio (tandas de 10–15 con descansos) y como máximo {#c} cada 24 horas. Antes de cada una se comprueba su perfil: si ahora te sigue, se salta.',
     '<b>This is the only part of FollowLog that changes your account.</b> Instagram limits how many people you unfollow and, if you go fast, it can block the action for a few days. That’s why it goes slowly (batches of 10–15 with breaks) and at most {c} every 24 hours. Each profile is checked first: if they follow you now, they’re skipped.'],
    ['<b>{#n}</b> seleccionadas · hoy puedes hasta {#l}', '<b>{n}</b> selected · up to {l} today'],
    ['Tardará unos {#m} min', 'It will take about {m} min'],
    ['Hoy solo puedes dejar de seguir a {#n} más.', 'You can only unfollow {n} more today.'],
    ['Ya llegaste al máximo de {#c} en 24 horas. Vuelve mañana.', 'You reached the maximum of {c} in 24 hours. Come back tomorrow.'],
    ['¿Dejar de seguir a {#n} personas?', 'Unfollow {n} people?'],
    ['Se hará despacio, en unos {#m} min, con la sesión de Instagram de esta app. Puedes detenerlo cuando quieras.', 'It will go slowly, in about {m} min, with this app’s Instagram session. You can stop it at any time.'],
    ['Descanso de {#s} s para no ir rápido', '{s} s break so it doesn’t go fast'],
    ['Saltado @{u}', 'Skipped @{u}'],
    ['{e} (antes de parar: {#n} dejados de seguir)', '{e} (before stopping: {n} unfollowed)'],
    ['Detenido: dejaste de seguir a {#n}', 'Stopped: you unfollowed {n}'],
    ['Listo: dejaste de seguir a {#n}', 'Done: you unfollowed {n}'],
    ['{#n} saltados (te siguen, verificados o ya no los seguías)', '{n} skipped (they follow you, verified or you no longer followed them)'],
    ['Seguidores del {a} · seguidos del {b}.', 'Followers from {a} · following from {b}.'],
    ['Seguidores comparados con el track del {d}', 'Followers compared with the track from {d}'],
    ['seguidos comparados con el {d}', 'following compared with {d}'],
    ['Cambios entre el {a} y el {b}.', 'Changes between {a} and {b}.'],
    ['antes @{u}', 'was @{u}'], ['cambió de @ (antes @{u})', 'changed their @ (was @{u})'],
    ['¿Borrar la categoría "{c}"? Se quitará de todas las personas que la tengan.', 'Delete the category “{c}”? It will be removed from everyone who has it.'],
    ['Categoría "{c}" borrada', 'Category “{c}” deleted'], ['Categoría "{c}" creada', 'Category “{c}” created'],
    ['Ya existe la categoría "{c}".', 'The category “{c}” already exists.'],
    ['Guardado: {#n} personas', 'Saved: {n} people'], ['La lista «{l}» está vacía.', 'The list “{l}” is empty.'],
    ['No se pudo guardar: {e}', 'Couldn’t save: {e}'],

    // seguimiento
    ['Seguirás a @{u} en tu próximo track', 'You’ll watch @{u} in your next track'],
    ['@{u} · último track {d}', '@{u} · last track {d}'],
    ['El perfil de @{u} es privado y no lo sigues: Instagram no deja ver sus listas.', '@{u}’s profile is private and you don’t follow them: Instagram doesn’t show their lists.'],
    ['Personas que siguen a @{u}.', 'People who follow @{u}.'], ['Personas a las que sigue @{u}.', 'People @{u} follows.'],
    ['Empezaron a seguir a @{u}', 'Started following @{u}'], ['Dejaron de seguir a @{u}', 'Unfollowed @{u}'],
    ['A quién sigue @{u}', 'Who @{u} follows'], ['@{u} empezó a seguir a', '@{u} started following'], ['@{u} dejó de seguir a', '@{u} stopped following'],
    ['Con el próximo track verás quién empezó a seguir a @{u}, quién lo dejó y a quién sigue.', 'After the next track you’ll see who started following @{u}, who stopped and who they follow.'],
    ['Cada foto de perfil distinta que tuvo @{u}, desde que la trackeas.', 'Every different profile picture @{u} has had since you started watching.'],
    ['Todavía no hay fotos guardadas de @{u}.', 'No saved pictures of @{u} yet.'],
    ['cambió de @{a} a @{b}', 'changed from @{a} to @{b}'], ['cambió su nombre a "{n}"', 'changed their name to “{n}”'],

    // resultado de un zip o un track
    ['{#n} seguidores respaldados. En el próximo track verás los cambios.', '{n} followers backed up. You’ll see the changes after your next track.'],
    ['Te siguieron {#n} · te dejaron de seguir {#m}', '{n} followed you · {m} unfollowed you'],
    ['Te siguieron {#n} · te dejaron de seguir {#m} · {#k} cambiaron de @', '{n} followed you · {m} unfollowed you · {k} changed their @'],
    ['Seguiste a {#a} · dejaste de seguir a {#b}. Comparado con el {d}.', 'You followed {a} · you unfollowed {b}. Compared with {d}.'],
    ['Comparado con el {d}.', 'Compared with {d}.'],
    ['Trae {#a} seguidores (desde {d}) y a tu último track le faltarían {#b}: los habría marcado como que te dejaron de seguir. Sí aproveché las fechas: ahora sabes desde cuándo te siguen {#c} personas.',
     'It has {a} followers (since {d}) and {b} from your last track would be missing: they’d have shown up as unfollowing you. I did use the dates: now you know since when {c} people have followed you.'],
    ['Círculo íntimo sincronizado con Instagram: {#n} personas', 'Close friends synced with Instagram: {n} people'],
    ['Círculo íntimo sincronizado con Instagram: {#n} persona', 'Close friends synced with Instagram: {n} person'],
    ['Círculo íntimo sincronizado con Instagram: {#n} personas (+{#a} −{#b})', 'Close friends synced with Instagram: {n} people (+{a} −{b})'],
    ['Círculo íntimo sincronizado con Instagram: {#n} persona (+{#a} −{#b})', 'Close friends synced with Instagram: {n} person (+{a} −{b})'],
    ['({c})', '({c})'],

    // tutorial y despedida
    ['Paso {#a} de {#b}', 'Step {a} of {b}'], ['Paso {#n}', 'Step {n}'], ['Captura del paso {#n}', 'Screenshot of step {n}'],
    ['Te enseño lo importante en {#n} pasos cortos. Es interactivo: te iré señalando qué pulsar.', 'I’ll show you the essentials in {n} short steps. It’s interactive: I’ll point out what to click.'],
    ['{#n} seguidores que ya nadie vigilará.', '{n} followers nobody will watch anymore.'],

    // textos compuestos desde el código (tr con valores)
    ['Son {n} personas: tardará {t}. El siguiente track podrá hacerse en {d} día.', 'That’s {n} people: it will take {t}. The next track can be run in {d} day.'],
    ['Son {n} personas: tardará {t}. El siguiente track podrá hacerse en {d} días.', 'That’s {n} people: it will take {t}. The next track can be run in {d} days.'],
    ['{a} seguidores y {b} seguidos de @{u}', '{a} followers and {b} following of @{u}'],
    ['{a} seguidores y {b} seguidos', '{a} followers and {b} following'],
    ['el perfil de @{u}', '@{u}’s profile'], ['tus {a} + {b}', 'your {a} + {b}'],
    ['Con {w} tardará {t}.', 'With {w} it will take {t}.'],
    ['Para cuidar tu cuenta, después de cada track hay que esperar entre 1 y 5 días según cuántas personas se leyeron (el último: {d} día).', 'To protect your account, after each track you wait between 1 and 5 days depending on how many people were read (last one: {d} day).'],
    ['Para cuidar tu cuenta, después de cada track hay que esperar entre 1 y 5 días según cuántas personas se leyeron (el último: {d} días).', 'To protect your account, after each track you wait between 1 and 5 days depending on how many people were read (last one: {d} days).'],
    ['Va despacio a propósito para cuidar tu cuenta. {e} No cierres la app.', 'It goes slowly on purpose to protect your account. {e} Don’t close the app.'],
    ['Por seguridad, como máximo se leen <b>{n} personas por track</b>; las listas más grandes se leen por partes. La espera va de <b>1 día</b> (pocas personas) a <b>5 días</b> (muchas). Para tus propios datos es mejor el <b>.zip</b>: no gasta espera.',
     'For safety, at most <b>{n} people are read per track</b>; bigger lists are read in parts. The wait goes from <b>1 day</b> (few people) to <b>5 days</b> (many). For your own data the <b>.zip</b> is better: it doesn’t use up any wait.'],
    ['Tardará <b>{t}</b> y el siguiente track no podrá hacerse hasta dentro de <b>{d} día</b>.', 'It will take <b>{t}</b> and the next track can’t be run for <b>{d} day</b>.'],
    ['Tardará <b>{t}</b> y el siguiente track no podrá hacerse hasta dentro de <b>{d} días</b>.', 'It will take <b>{t}</b> and the next track can’t be run for <b>{d} days</b>.'],
    ['{a} de {b} {l}', '{a} of {b} {l}'],
    ['Leído por partes: {m}. El resto se leerá en el siguiente track.', 'Read in parts: {m}. The rest will be read in the next track.'],
    ['seguidores de @{u}', '@{u}’s followers'], ['seguidos de @{u}', 'who @{u} follows'],
    ['El primer track de <b>@{u}</b> calculará cuánto tarda según sus seguidores. Puede tardar si tiene muchos.', 'The first track of <b>@{u}</b> will work out how long it takes from their followers. It may take a while if they have many.'],
    ['Trackear todo (tus listas + @{u}): <b>{n}</b> personas, {t}. Siguiente track en <b>{d} día</b>.', 'Track everything (your lists + @{u}): <b>{n}</b> people, {t}. Next track in <b>{d} day</b>.'],
    ['Trackear todo (tus listas + @{u}): <b>{n}</b> personas, {t}. Siguiente track en <b>{d} días</b>.', 'Track everything (your lists + @{u}): <b>{n}</b> people, {t}. Next track in <b>{d} days</b>.'],
    ['Se trackeará a <b style="color:var(--txt)">@{u}</b> en tu próximo track.', '<b style="color:var(--txt)">@{u}</b> will be tracked in your next track.'],

    ['Tus datos están en <b>{d}</b>.', 'Your data is in <b>{d}</b>.'],
    ['<b>{n}</b> seguidores que ya nadie vigilará.', '<b>{n}</b> followers nobody will watch anymore.'],
    // errores de app.py con detalle
    ['No se pudo buscar actualizaciones: {e}', 'Couldn’t check for updates: {e}'],
    ['Falló la actualización: {e}', 'The update failed: {e}'],
  ];

  /* ------------------------------------------------------------ motor */
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  const EXACT = new Map(Object.entries(EN).map(([k, v]) => [norm(k), v]));
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const COMPILED = PAT.map(([es, en]) => {
    const names = [];
    const src = es.split(/(\{#?\w+\})/).map(part => {
      const m = part.match(/^\{(#?)(\w+)\}$/);
      if (!m) return reEsc(part);
      names.push(m[2]);
      return m[1] ? '([\\d.,]+)' : '(.+?)';
    }).join('');
    return {re: new RegExp('^' + src + '$', 's'), names, en, fixed: es.replace(/\{#?\w+\}/g, '').length};
  }).sort((a, b) => b.fixed - a.fixed);   // primero las plantillas más concretas (más texto fijo)
  // números al estilo inglés: 1.500 -> 1,500 · 38,4 -> 38.4
  const fixNum = v => v.replace(/\b\d+,\d\b/g, m => m.replace(',', '.')).replace(/\b\d{1,3}(?:\.\d{3})+\b/g, m => m.replace(/\./g, ','));

  function lookup(s, depth = 0){
    const k = norm(s);
    if (!k || !/[a-záéíóúñ¿¡]/i.test(k)) return null;
    if (EXACT.has(k)) return EXACT.get(k);
    if (depth > 2) return null;
    for (const p of COMPILED){
      const m = k.match(p.re);
      if (!m) continue;
      const vals = {};
      p.names.forEach((n, i) => { const v = m[i + 1], t = lookup(v, depth + 1);
        vals[n] = fixNum(t == null ? v : v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0]); });
      return p.en.replace(/\{(\w+)\}/g, (_, n) => vals[n] ?? '');
    }
    return null;
  }

  /* tr(texto) o tr(plantilla, {valores}): devuelve el texto en el idioma de la app */
  function tr(s, vars){
    let out = s;
    if (LANG === 'en'){
      const hit = vars ? (EXACT.get(norm(s)) ?? PAT.find(p => norm(p[0]) === norm(s))?.[1]) : lookup(s);
      if (hit != null) out = hit;
    }
    if (vars) out = out.replace(/\{#?(\w+)\}/g, (m, n) => n in vars ? vars[n] : m);
    return out;
  }
  window.tr = tr;
  window.trPlural = (n, one, many, vars = {}) => tr(n === 1 ? one : many, {n, ...vars});

  /* ------------------------------------------------------------ traducir lo que aparece en pantalla */
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const SKIP = 'script,style,textarea,.nm > b,.nm > span,.pn > b,[data-noi18n]';
  function trText(node){
    const p = node.parentElement;
    if (!p || p.closest(SKIP)) return;
    const raw = node.data, t = lookup(raw);
    if (t == null || t === norm(raw)) return;
    const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
    node.data = lead + t + trail;
  }
  function trAttrs(el){
    for (const a of ATTRS){
      if (!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a), t = lookup(v);
      if (t != null && t !== v) el.setAttribute(a, t);
    }
  }
  function trHtml(el){   // elementos con varias partes (<b>...) marcados con data-i18n: se traducen enteros
    const t = lookup(el.innerHTML);
    if (t != null) el.innerHTML = t;
    el.removeAttribute('data-i18n');
  }
  function walk(root){
    if (root.nodeType === 3){ trText(root); return; }
    if (root.nodeType !== 1 || root.closest?.('script,style')) return;
    if (root.hasAttribute('data-i18n')) trHtml(root);
    trAttrs(root);
    root.querySelectorAll('[data-i18n]').forEach(trHtml);
    root.querySelectorAll('[' + ATTRS.join('],[') + ']').forEach(trAttrs);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (it.nextNode()) nodes.push(it.currentNode);
    nodes.forEach(trText);
  }

  if (LANG === 'en'){
    const nConfirm = window.confirm.bind(window), nAlert = window.alert.bind(window);
    window.confirm = m => nConfirm(lookup(m) ?? m);
    window.alert = m => nAlert(lookup(m) ?? m);
    const obs = new MutationObserver(list => {
      for (const m of list){
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (m.type === 'characterData') trText(m.target);
        else if (m.type === 'attributes') trAttrs(m.target);
      }
    });
    const startObs = () => {
      walk(document.body);
      obs.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});
    };
    if (document.body) startObs(); else document.addEventListener('DOMContentLoaded', startObs);
  }
})();
