# Apex

Ruhige Trainings-App für den Home-Bildschirm: Wochenplan, 3D-Animation zu jeder Übung, Sätze schnell eintragen, Pausen-Timer, Fortschritt. Läuft auch ohne Netz.

**Auf das iPhone:** Seite in Safari öffnen, auf Teilen tippen, dann „Zum Home-Bildschirm“.

**Privatsphäre:** Trainingswerte bleiben auf dem Gerät. Fotos werden dort verschlüsselt gespeichert, diese Fassung lädt sie nirgendwo hoch. In diesem Speicherort liegen keine Fotos und keine Körperwerte.

## Aufbau
- `docs/` fertige App, wird von GitHub Pages ausgeliefert
- `src/` Quelltext, `src/plan.js` enthält den Trainingsplan
- `tools/` erzeugt App und 3D-Modell

## Bauen
```
npm install
npm run build
```
Der Offline-Speicher bekommt dabei von selbst eine neue Nummer, offene Apps aktualisieren sich dann.

## Quellen
Die Figur beruht auf dem gemeinfreien Grundkörper von [MakeHuman](http://www.makehumancommunity.org/) (CC0). Kopfform und Mimik: [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) (MIT, © 2020 USC Institute for Creative Technologies). Hautfarbe und Poren am Kopf: „Infinite, 3D Head Scan“ von Lee Perry-Smith ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), based on a work at www.triplegangers.com), verändert. Das Gesicht zeigt keine echte Person. Darstellung mit [three.js](https://threejs.org/) (MIT).
