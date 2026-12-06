# IronOS

Pinecil-V2-Lötkolben (IronOS): Temperatur, Solltemperatur, Spannung, Status

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **IronOS** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Der Pinecil V2 spricht nur Bluetooth LE, und die Integration läuft in einem abgeschotteten Container ohne Bluetooth. Sie erreicht den Lötkolben daher über eine **lokale Bluetooth-Bridge**, die Sie auf einem Rechner in der Nähe starten (z. B. einem Raspberry Pi). Alles bleibt in Ihrem Heimnetz.

Die Bridge muss bereitstellen:

- `GET {Bridge-URL}/pinecil/{Adresse}/live` → `{ "live_data": [ ... ] }`: die IronOS-Livedaten als Liste ganzer Zahlen (Spitzentemperatur, Solltemperatur, Eingangsspannung ×10, Griff-Temperatur ×10, ... Betriebsmodus an Index 12, geschätzte Leistung in Watt an Index 13);
- `POST {Bridge-URL}/pinecil/{Adresse}/setpoint` mit `{ "celsius": 320 }`: ändert die Solltemperatur.

Füllen Sie im Reiter **Konfiguration** aus:

- **URL der Bluetooth-Bridge**, z. B. `http://192.168.1.50:8765`;
- **Pinecil-Adresse**: die Bluetooth-Adresse des Lötkolbens (sie identifiziert das Gerät: danach nicht mehr ändern);
- **Aktualisierungsintervall**: mindestens 60 Sekunden.

Klicken Sie dann auf **Verbindung testen**.

## Verwendung

Das Gerät **Pinecil** erscheint im Reiter Erkennung. Es hat sechs Merkmale: Spitzentemperatur, Solltemperatur (änderbar), Eingangsspannung, Griff-Temperatur, Leistung und Status (Ruhe, Löten, Boost, Ruhemodus, Einstellungen, Debug).

## Szenen und Dashboards

- **Auslöser**: _Status des Lötkolbens geändert_ (Filter nach Lötkolben und neuem Status; Variablen `mode`, `previous_mode`) und _Spitze auf Temperatur_ (Variablen `temperature`, `setpoint`). Sie werden beim Auslesen des Lötkolbens ausgelöst, also im Aktualisierungsintervall.
- **Aktionen**: _Solltemperatur einstellen_ (Ausgabe `setpoint`) und _Lötkolben jetzt auslesen_ (Ausgaben `tip_temperature`, `setpoint`, `status`).
- **Widget** _Lötkolben_: Spitzentemperatur, Solltemperatur und Spannung live, der Status und eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-ironos/issues).
