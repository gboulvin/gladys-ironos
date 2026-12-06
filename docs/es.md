# IronOS

Soldador Pinecil V2 (IronOS): temperatura, consigna, voltaje y estado

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **IronOS** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

El Pinecil V2 solo habla Bluetooth LE, y la integración se ejecuta en un contenedor aislado sin Bluetooth. Por ello alcanza el soldador mediante un **puente Bluetooth local** que usted ejecuta en un equipo cercano (por ejemplo una Raspberry Pi). Todo queda en su red doméstica.

El puente debe exponer:

- `GET {URL del puente}/pinecil/{dirección}/live` → `{ "live_data": [ ... ] }`: los datos en vivo de IronOS como lista de enteros (temperatura de la punta, consigna, voltaje de entrada ×10, temperatura del mango ×10, ... modo de funcionamiento en el índice 12, potencia estimada en vatios en el índice 13);
- `POST {URL del puente}/pinecil/{dirección}/setpoint` con `{ "celsius": 320 }`: cambia la consigna.

En la pestaña **Configuración**, rellene:

- **URL del puente Bluetooth**, por ejemplo `http://192.168.1.50:8765`;
- **Dirección del Pinecil**: la dirección Bluetooth del soldador (identifica el dispositivo: no la cambie después);
- **Intervalo de actualización**: 60 segundos como mínimo.

Haga clic después en **Probar la conexión**.

## Uso

El dispositivo **Pinecil** aparece en la pestaña Descubrimiento. Tiene seis características: temperatura de la punta, consigna (modificable), voltaje de entrada, temperatura del mango, potencia y estado (reposo, soldando, boost, dormido, ajustes, depuración).

## Escenas y paneles

- **Disparadores**: _Estado del soldador cambiado_ (filtro por soldador y nuevo estado; variables `mode`, `previous_mode`) y _Punta a temperatura_ (variables `temperature`, `setpoint`). Se emiten al leer el soldador, es decir, en el intervalo de actualización.
- **Acciones**: _Ajustar la consigna del soldador_ (salida `setpoint`) y _Leer el soldador ahora_ (salidas `tip_temperature`, `setpoint`, `status`).
- **Widget** _Soldador_: temperatura de la punta, consigna y voltaje en vivo, el estado y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-ironos/issues).
