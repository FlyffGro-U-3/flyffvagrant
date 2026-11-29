<!-- coderabbit-ai-generated:v1 -->

# Flyff Vagrant: publicar y usar INVITAR

Cada jugador abre la web o la PWA con su propio personaje. El teléfono anfitrión coordina la posición de los jugadores, el daño a monstruos, los eventos de Madrigal, el chat y las transferencias durante la partida. La sala admite **1 anfitrión + 31 invitados**. El progreso y la mochila se guardan en **IndexedDB de cada dispositivo**. El puente y el respaldo privado son servicios separados.

## 1. Configurar el puente para jugar desde otros países

1. Acepta el PR en GitHub. Clona o actualiza el repositorio y abre una terminal en su carpeta raíz.
2. Con Node.js instalado, entra en tu cuenta de Cloudflare y ejecuta:

   ```sh
   npx --yes wrangler@4.61.1 login
   npx --yes wrangler@4.61.1 deploy --config signaling/wrangler.jsonc
   ```

   El archivo ya registra el Durable Object que separa las salas y los invitados. Usa el Worker de este repositorio: el fragmento anterior guardaba las salas en un `Map` y compartía una sola oferta entre invitados; ese protocolo no es compatible con esta versión.

3. Copia el **origen completo** mostrado por Wrangler, por ejemplo `https://flyff-vagrant-invite.TU-SUBDOMINIO.workers.dev`. El ejemplo contiene un marcador: debes usar la URL real de tu cuenta. `https://workers.dev` por sí sola no es la URL de un Worker.
4. En el repositorio de GitHub, entra en **Settings → Secrets and variables → Actions → Variables → New repository variable**. Crea **VITE_INVITE_SIGNAL_URL** con ese origen, sin rutas. Si publicas el juego en otro dominio, agrega ese origen exacto a `GAME_ORIGINS` en `signaling/wrangler.jsonc` y vuelve a desplegar el Worker. Para GitHub Pages se indica el origen, sin `/FlyffGroup-OnOff/`.
5. Si vas a jugar desde redes móviles, entre países o desde redes de empresa, habilita **TURN** en el panel **Realtime → TURN** de Cloudflare. Crea una clave TURN, y guarda por separado su identificador y su token en Cloudflare con:

   ```sh
   npx --yes wrangler@4.61.1 secret put TURN_KEY_ID --config signaling/wrangler.jsonc
   npx --yes wrangler@4.61.1 secret put TURN_API_TOKEN --config signaling/wrangler.jsonc
   ```

   Introduce cada valor cuando Wrangler lo pida. El Worker entrega credenciales temporales; el token no va en el juego ni en GitHub Pages. TURN puede usar ancho de banda facturable. Los canales directos no pasan tráfico de partida por el Worker; si se necesita TURN, el tráfico cifrado sí pasa por el relé. [Guía del Worker](https://developers.cloudflare.com/durable-objects/) · [Guía de credenciales TURN](https://developers.cloudflare.com/realtime/turn/generate-credentials/).

6. En GitHub, abre **Actions → Deploy GitHub Pages → Run workflow**. Espera a que termine. Cada jugador debe abrir la nueva publicación o actualizar su PWA. El navegador conserva sus cuentas locales si se mantiene el mismo origen y no se eliminan sus datos.

## 2. Jugar online por código

1. El anfitrión entra con su personaje, abre **INVITAR**, deja desmarcado **Sin Internet**, y pulsa **Crear servidor (OFF)**. Debe mantener el juego abierto y el teléfono conectado.
2. Pulsa **Copiar código** o **Copiar enlace**. Comparte el código de 24 dígitos solo con tus invitados. Si lo envías como texto, conserva los ceros iniciales.
3. Un invitado abre el enlace o abre la misma versión del juego, entra con su propio personaje, abre **INVITAR** y pega el código. Pulsa **Unirse con código**. El enlace abre el panel después de elegir e ingresar con un personaje.
4. Comprueba que se muestre **2/32** o el número correspondiente. Los invitados aparecen en el mapa del anfitrión. Para combatir juntos, manténganse en la misma región y cerca de los monstruos; los aliados cercanos reciben sus propias recompensas y la sala activa EXP ×2. Al alejarse a otra región se puede seguir jugando localmente.
5. **Salir del grupo** afecta solo al invitado. **Apagar servidor (ON)** cierra la habitación para todos. Si el anfitrión pierde conexión, los demás vuelven a la partida local tras detectar la desconexión; el anfitrión debe crear otro código para continuar en grupo.

## 3. Jugar sin Internet en la misma red Wi-Fi

Instala y abre el juego al menos una vez con Internet y espera a que termine la descarga para usarlo sin conexión.

1. Conecta los dos teléfonos a la misma Wi-Fi o a un punto de acceso que permita tráfico entre dispositivos. No hace falta que esa red tenga salida a Internet.
2. En **INVITAR** el anfitrión marca **Sin Internet (misma red)**, crea el servidor y comparte el código.
3. El invitado marca la misma opción, ingresa el código y pulsa **Generar solicitud sin Internet**. Copia la solicitud completa y pásasela al anfitrión por un medio que ya tengan disponible sin Internet, por ejemplo un archivo de texto compartido por Bluetooth.
4. El anfitrión pega la solicitud, pulsa **Generar respuesta** y devuelve esa respuesta completa al invitado que la generó. El invitado la pega y pulsa **Conectar sin Internet**. Hazlo dentro de dos minutos y repite el proceso para cada invitado.
5. Si la Wi-Fi aísla dispositivos (por ejemplo, una red de invitados), la conexión directa no funcionará. Prueba un punto de acceso distinto. El código identifica la sala; por sí solo no permite descubrir un teléfono en una red sin Internet. El navegador usa Wi-Fi para la conexión WebRTC y no empareja los equipos directamente por Bluetooth.

## 4. Intercambiar objetos o Zen

1. Dentro de la sala entra a **INVITAR**, elige a un jugador y selecciona un objeto sin equipar o escribe una cantidad de Zen. Pulsa **Proponer transferencia**. Un intercambio recíproco se hace con dos transferencias confirmadas, una de cada jugador.
2. El otro jugador pulsa **Aceptar** o **Rechazar**. Si acepta, el juego aparta el objeto o debita el Zen del emisor, y espera a que el destinatario confirme el guardado local.
3. Esperen a ver **Transferencia confirmada** antes de salir. Si se interrumpió después de apartar el bien, **Transferencias pendientes de recibo** lo conserva separado de la mochila: reúnete con ese destinatario con los mismos personajes y dispositivos, pulsa **Reintentar** y completa la entrega. El recibo evita que el mismo envío se acredite dos veces. Un envío pendiente no se devuelve automáticamente porque el destinatario podría haberlo recibido.
4. Juega con un anfitrión de confianza. Esta modalidad es cooperativa entre dispositivos y no ofrece la autoridad ni las garantías de una economía administrada centralmente.

## 5. Respaldar la cuenta y recuperar el progreso

- El juego no escribe el progreso en archivos del repositorio ni lo sube al Worker. Las ganancias confirmadas ya están en el dispositivo y persisten al dejar la sala.
- Para poder recuperar la cuenta en otro teléfono, configura el servidor de respaldo privado siguiendo el [README](README.md): configura un volumen persistente y `MU_BACKUP_DIR`, `MU_BACKUP_ORIGINS` y `MU_RECOVERY_KEY` en el servidor Node; configura `VITE_BACKUP_URL` en GitHub y publica la web. En el juego, abre **Web / APK-WEB**, enlaza el respaldo privado y guarda el código de recuperación fuera del teléfono.
- Cuando regrese Internet, abre el juego con esa cuenta para que reintente el respaldo pendiente. Usa **Web / APK-WEB → Sincronizar** y comprueba que el respaldo se completó antes de cambiar de dispositivo. Los objetos y Zen confirmados forman parte de la partida respaldada.
- También puedes **Exportar respaldo (.json)** y guardar el archivo en privado. El respaldo completo incluye las transferencias aún apartadas en ese dispositivo; el respaldo privado de cuenta se centra en el progreso y los objetos confirmados. Evita restaurar una copia antigua para reemplazar una partida activa o una transferencia pendiente.

## 6. Prueba rápida para quien mantiene el repositorio

Con las dependencias instaladas, ejecuta `bun run dev` y abre `http://localhost:3000` con dos perfiles o dos cuentas de prueba. Si no se configura una URL externa, el servidor de desarrollo ofrece su propio puente para pruebas; no hace falta Cloudflare. Para verificar el Worker en local, ejecuta `npx --yes wrangler@4.61.1 dev --config signaling/wrangler.jsonc --port 8787 --local` y arranca el juego con `VITE_INVITE_SIGNAL_URL=http://localhost:8787 bun run dev`. Verifica creación, unión, combate, chat, transferencia, cierre, y que el destinatario conserve el saldo tras volver a entrar. La publicación con la URL de producción y la conexión entre redes físicas se verifican desde dos teléfonos reales.
