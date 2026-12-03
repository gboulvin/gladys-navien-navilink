# Navien NaviLink

Controle y supervise sus calderas y calentadores Navien mediante la nube NaviLink.

## Instalación

En Gladys, abra **Integraciones**, luego la tienda de integraciones externas, busque **Navien NaviLink** y haga clic en **Instalar**. Espere a que arranque el contenedor.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Correo electrónico** y **Contraseña** de su cuenta de la app NaviLink;
- **Unidad de su cuenta**: la unidad en que la app NaviLink muestra las temperaturas (se convierten a °C);
- **Intervalo de actualización**: frecuencia de lectura de la nube (mínimo 60 s);
- **Dirección de la API en la nube**: cambie solo si Navien indica otro servidor para su región.

Guarde y use **Probar la conexión**: la integración indica cuántos aparatos encontró. Vaya a **Descubrimiento** para añadirlos.

## Dispositivos

Cada aparato aparece como un dispositivo de Gladys: encendido/apagado, temperatura objetivo, temperatura del agua caliente, quemador activo y código de error.

## Escenas y paneles

- **Disparadores**: _Error notificado_ (un aparato notifica un nuevo código de error, variable `error_code`) y _Aparato sin conexión_. Cada uno se dispara una vez por cambio, no en cada actualización.
- **Acciones**: _Ajustar la temperatura objetivo_ (30 a 70 °C), _Encender o apagar un aparato_ y _Actualizar los datos_.
- **Widget** _Estado Navien_: temperatura del agua caliente y conexión de cada aparato, con botón de actualización.

## Límites

La integración funciona solo a través de la nube de Navien (sin modo local): necesita internet y su cuenta NaviLink. La API de la nube no está documentada oficialmente; si su región usa otro servidor, indíquelo en **Dirección de la API en la nube**.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-navien-navilink/issues).
