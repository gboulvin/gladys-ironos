# IronOS

Fer à souder Pinecil V2 (IronOS) : température, consigne, tension, état

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le catalogue des intégrations externes.
2. Cherchez **IronOS** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Le Pinecil V2 ne parle qu'en Bluetooth LE, et l'intégration tourne dans un conteneur isolé sans Bluetooth. Elle joint donc le fer par un **pont Bluetooth local** que vous lancez sur une machine proche du fer (un Raspberry Pi, par exemple). Tout reste dans votre réseau domestique.

Le pont doit exposer :

- `GET {URL du pont}/pinecil/{adresse}/live` → `{ "live_data": [ ... ] }` : les données en direct d'IronOS, sous forme de liste d'entiers (température de la panne, consigne, tension d'entrée ×10, température de la poignée ×10, ... mode de fonctionnement à l'indice 12, puissance estimée en watts à l'indice 13) ;
- `POST {URL du pont}/pinecil/{adresse}/setpoint` avec `{ "celsius": 320 }` : change la consigne.

Dans l'onglet **Configuration**, renseignez :

- **URL du pont Bluetooth**, par exemple `http://192.168.1.50:8765` ;
- **Adresse du Pinecil** : l'adresse Bluetooth du fer (elle identifie l'appareil : ne la changez pas ensuite) ;
- **Intervalle de rafraîchissement** : 60 secondes minimum.

Cliquez ensuite sur **Tester la connexion**.

## Utilisation

L'appareil **Pinecil** apparaît dans l'onglet Découverte. Il a six fonctionnalités : température de la panne, consigne (modifiable), tension d'entrée, température de la poignée, puissance et état (repos, soudure, boost, veille, réglages, débogage).

## Scènes et tableaux de bord

- **Déclencheurs** : _État du fer modifié_ (filtre par fer et nouvel état ; variables `mode`, `previous_mode`) et _Panne à température_ (variables `temperature`, `setpoint`). Ils sont émis à la lecture du fer, donc à l'intervalle de rafraîchissement.
- **Actions** : _Régler la consigne du fer_ (sortie `setpoint`) et _Lire le fer maintenant_ (sorties `tip_temperature`, `setpoint`, `status`).
- **Widget** _Fer à souder_ : température de la panne, consigne et tension en direct, l'état, et un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-ironos/issues).
