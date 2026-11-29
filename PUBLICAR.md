<!-- coderabbit-ai-generated:v1 -->

# Publicar Flyff Vagrant y trasladar tu partida

## Antes de cambiar de dirección

1. Abre el juego **en el teléfono y navegador antiguos**. En **Web / APK-WEB → Exportar Respaldo (.json)** guarda el archivo en un lugar privado. Si tenías transferencias pendientes, complétalas antes de cambiar de teléfono.
2. Conserva el archivo original y el sitio antiguo. En el nuevo sitio abre **Web / APK-WEB → Importar Respaldo (.json)**. Si allí ya jugabas, exporta también esa partida antes de importar. Comprueba personajes, nivel, Zen, equipo y baúl. Repite en cada teléfono. Cambiar de cuenta de GitHub Pages cambia el origen y el navegador no mueve IndexedDB.

## 1. Activar la web

1. En el PR de **FlyffGro-U-3/Flyff-Vagrant** elige **Create a merge commit** al aceptar; así los commits del juego siguen siendo antepasados de main. Un squash solo conservaría el contenido.
2. Abre el repositorio nuevo → **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. En un ordenador con Git y Node 24 instala el código: abre Terminal, escribe `git clone https://github.com/FlyffGro-U-3/Flyff-Vagrant.git`, y después `cd Flyff-Vagrant`.

## 2. Activar las invitaciones públicas

1. En Cloudflare → **Workers & Pages** conserva **flyff-8080**. Su ruta de señalización contestó texto, mientras que el juego espera JSON. En la lista verifica que **flyff-vagrant-invite** esté libre. Si ya pertenece a otro proyecto, cambia solo el campo **name** de `signaling/wrangler.jsonc` por un nombre disponible antes de continuar.
2. Desde la terminal anterior ejecuta cada línea por separado:

   ```sh
   npx --yes wrangler@4.61.1 login
   npx --yes wrangler@4.61.1 whoami
   npx --yes wrangler@4.61.1 deploy --config signaling/wrangler.jsonc
   ```

   En el navegador autoriza tu cuenta de Cloudflare; comprueba que **whoami** muestre la cuenta correcta antes de desplegar. El archivo crea el binding SQLite **ROOMS → FlyffSignal**, aplica la migración **v1** y añade **ADMISSIONS** (60 creaciones/reservas por minuto por IP y ubicación). El origen permitido de Pages es **https://flyffgro-u-3.github.io**, sin la carpeta. Si usas un dominio propio añade su origen exacto en **GAME_ORIGINS** y vuelve a desplegar.
3. Copia la URL HTTPS que imprimió Wrangler. Ábrela añadiendo **/api/invite/rooms** al final: debe aparecer **{"rooms":[]}** si no hay salas públicas. En GitHub → **Settings → Secrets and variables → Actions → Variables → New repository variable**, pon **VITE_INVITE_SIGNAL_URL** como nombre y la URL HTTPS del Worker **sin** esa ruta como valor.
4. Para redes que impiden conexión directa: en Cloudflare busca **Realtime → TURN**, crea una clave TURN y guarda en privado el identificador y el token asociados. Ejecuta estos comandos en la misma terminal e introduce el valor correspondiente cuando te lo pida. Nunca pongas esos valores en GitHub Pages, en una variable VITE, ni en el chat.

   ```sh
   npx --yes wrangler@4.61.1 secret put TURN_KEY_ID --config signaling/wrangler.jsonc
   npx --yes wrangler@4.61.1 secret put TURN_API_TOKEN --config signaling/wrangler.jsonc
   ```

5. **Costos consultados el 28/11/2026:** [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) incluye 100.000 peticiones/día; el plan de pago parte de USD 5/mes. [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) tiene cuotas separadas: en Free, 100.000 peticiones y 13.000 GB-s/día, además de límites de almacenamiento. El juego consulta el puente aproximadamente cada 1,5 segundos por sala online abierta: una sala abierta todo el día puede generar unas 57.600 consultas, además de las uniones. [TURN y SFU](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) comparten los primeros 1.000 GB/mes de salida; después USD 0,05/GB. Revisa **Billing → Usage** antes de invitar al público. Cierra las salas cuando no las uses.

## 3. Conectar el respaldo privado

1. El sitio anterior publicó `server-connection.json` con el origen vacío. Si ya contrataste un servidor privado, conserva su volumen y **la misma MU_RECOVERY_KEY**; añade el nuevo origen a sus listas **MU_BACKUP_ORIGINS** y **MU_WORLD_ORIGINS** conservando los anteriores durante la mudanza. No crees otra base vacía para recuperar cuentas de la anterior.
2. Si aún no existe servidor, en Render → **New → Blueprint** conecta el repositorio nuevo y selecciona **render.yaml**. Revisa el precio del servicio y disco persistente antes de aceptar. El archivo configura el disco en **/var/data/flyff-vagrant** y los respaldos en **/var/data/flyff-vagrant/accounts**. En **Environment** define **MU_RECOVERY_KEY** (32 bytes aleatorios; genera el valor en privado con `openssl rand -hex 32`) y una contraseña nueva y exclusiva para **MU_ADMIN_PASSWORD**. Guarda la clave de recuperación del servidor fuera del disco. No des la contraseña ADMIN a anfitriones.
3. Abre la URL de Render seguida de **/api/account-service?protocol=2** y verifica **recovery: true**. En el mismo menú de variables de GitHub crea **VITE_BACKUP_URL** con el origen HTTPS del servidor Node, sin rutas. El Worker de invitaciones no almacena partidas.
4. GitHub → **Actions → Deploy GitHub Pages → Run workflow → main → Run workflow**. Espera el indicador verde. En **Settings → Pages → Visit site** abre la web; la dirección prevista es **https://flyffgro-u-3.github.io/Flyff-Vagrant/**. Pulsa **Instalar APK-WEB** y después **Web / APK-WEB → Comprobar descarga sin conexión**. Espera a que termine antes de desconectar Internet.
5. Con una cuenta de prueba, enlaza el respaldo en **Web / APK-WEB**, guarda su código de recuperación en privado y pulsa **Sincronizar**. Gana algo sin conexión, vuelve a abrir el juego con Internet y comprueba la sincronización. En otro perfil de navegador recupera la cuenta y verifica el saldo. GitHub almacena el código; recuperar la cuenta depende del servicio privado o del JSON exportado.

## 4. Invitar y jugar

- **Con Internet:** entra con tu personaje → **INVITAR**. Para que cualquiera pueda entrar, marca **Mostrar mi sala al público** antes de crearla. Para jugar solo con conocidos, déjalo desmarcado. Pulsa **Crear servidor**. Los invitados usan **Buscar salas públicas**, un enlace o el código de 24 dígitos, incluidos sus ceros iniciales. El teléfono anfitrión debe permanecer activo. Comprueba que diga **2/32 · EXP ×2**.
- **Sin Internet:** los teléfonos necesitan tener el juego descargado y estar en la misma Wi-Fi o punto de acceso que permita comunicación entre dispositivos. Ambos marcan **Sin Internet**. El anfitrión crea la sala y comparte el código. El invitado pega el código, genera la **solicitud** y la pasa completa al anfitrión. Este la pega, genera una **respuesta** y la devuelve al mismo invitado. El invitado pega la respuesta y pulsa **Conectar sin Internet**. Repite con cada invitado. Bluetooth puede servir para pasar esos textos mediante otra aplicación; la PWA no descubre teléfonos ni ejecuta el juego sobre Bluetooth.
- **Objetos y Zen:** elige destinatario y bien en INVITAR. El receptor acepta; esperen **Transferencia confirmada**. Si alguien se desconecta, reúnanse con los mismos personajes y dispositivos y pulsen **Reintentar**. No borren datos ni restauren una copia antigua durante una transferencia. El emisor conserva la reserva y el receptor un recibo para que repetir la entrega no vuelva a acreditar el bien.
- **Protección real:** alojar una sala no concede acceso al panel ADMIN. El anfitrión coordina los monstruos y comprueba mapa, distancia y estado; el cliente comunica su posición y daño. Un cliente modificado, un anfitrión deshonesto o la restauración de una copia antigua pueden alterar resultados. Para una economía competitiva se necesita un servidor confiable que autentique jugadores, calcule acciones y recompensas y lleve un único registro transaccional de inventarios. Las partidas offline tendrían que quedar separadas o reconciliarse bajo reglas restringidas.
