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
Die Figur beruht auf dem gemeinfreien Grundkörper von [MakeHuman](http://www.makehumancommunity.org/) (CC0). Darstellung mit [three.js](https://threejs.org/) (MIT).
