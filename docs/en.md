# IronOS

Pinecil V2 soldering iron (IronOS): temperature, setpoint, voltage, status

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **IronOS** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

The Pinecil V2 only speaks Bluetooth LE, and the integration runs in a sandboxed container without Bluetooth. It therefore reaches the iron through a **local Bluetooth bridge** that you run on a machine near the iron (a Raspberry Pi, for example). Everything stays on your home network.

The bridge must expose:

- `GET {bridge URL}/pinecil/{address}/live` → `{ "live_data": [ ... ] }`: the IronOS bulk live data, as a list of integers (tip temperature, setpoint, input voltage ×10, handle temperature ×10, ... operating mode at index 12, estimated power in watts at index 13);
- `POST {bridge URL}/pinecil/{address}/setpoint` with `{ "celsius": 320 }`: change the setpoint.

In the **Configuration** tab, fill in:

- **Bluetooth bridge URL**, e.g. `http://192.168.1.50:8765`;
- **Pinecil address**: the Bluetooth address of the iron (it identifies the device: do not change it afterwards);
- **Refresh interval**: 60 seconds minimum.

Then click **Test the connection**.

## Usage

The **Pinecil** device appears in the Discovery tab. It has six features: tip temperature, setpoint (writable), input voltage, handle temperature, power and status (idle, soldering, boost, sleeping, settings, debug).

## Scenes and dashboards

- **Triggers**: _Iron status changed_ (filter by iron and new status; variables `mode`, `previous_mode`) and _Tip at temperature_ (variables `temperature`, `setpoint`). They are fired when the iron is read, so at the refresh interval.
- **Actions**: _Set the iron setpoint_ (output `setpoint`) and _Read the iron now_ (outputs `tip_temperature`, `setpoint`, `status`).
- **Widget** _Soldering iron_: live tip temperature, setpoint and voltage, the status, and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-ironos/issues).
