# Kammweb Musterstudio

Offlinefähiges Lesezeichen-Hub-Modul für visuelle Kammweb-/Webbrett-Muster. Die App enthält eine gebündelte Sammlung gängiger, selbst erstellter Rasterklassen, einen reproduzierbaren Zufallsgenerator, Reihenfortschritt, lokale eigene Muster sowie A4-, SVG-, PNG- und JSON-Export.

## Rasterbedeutung

Eine Zelle steht für eine sichtbare Farbposition in einer Schussreihe. Das Raster ist eine Arbeits- und Sichtvorlage, keine automatisch nachweisbare Faden-, Kamm- oder Schubmechanik-Anweisung. Historische oder regionale Zuschreibungen werden bewusst nicht behauptet.

## Lokal im Lesezeichen-Hub

1. Lesezeichen-Hub starten.
2. Unter den Modulen diesen Ordner als lokalen Modulpfad eintragen:
   `C:\Users\A92220317\Documents\div_git\kammweben_mustererstellung`
3. Das Start-Lesezeichen öffnet `/modules/{id}/index.html`.

Das Modul verwendet ausschließlich relative Pfade und benötigt keine Hub-API. Das Verzeichnis kann auch als GitHub-Katalogmodul oder ZIP mit der Repository-Wurzel `index.html` verteilt werden. Die Versionsprüfung verwendet `version.json`.

## Entwicklung

```powershell
npm test
npm run serve
```

Der lokale Testserver läuft danach unter `http://127.0.0.1:18770`.

## Planung nach Maß

Im Tab **Planung** lassen sich Zielbreite und Ziellänge in Zentimetern sowie Musterspalten und Schussreihen pro Zentimeter eingeben. Die Vorschau zeigt die benötigte Rastergröße und die geschätzte Größe des aktuellen Musters. **Raster auf Zielmaß anpassen** übernimmt die berechneten Spalten und Reihen in die Vorlage; vorhandene Zellen werden beim Vergrößern wiederholt. Die Planung wird mit einer eigenen Vorlage gespeichert und im JSON-Export mitgeführt.

Die Startwerte von 2 Musterspalten und 3 Schussreihen pro Zentimeter sind eine grobe Annahme für einen Schulwebrahmen mit Wendekamm, glattes Baumwoll-Häkelgarn als Kette und mittlere Strickwolle als Schuss. Für die Spaltendichte die **tatsächlich gespannten Kettfäden** auf 10 cm Webbreite zählen und durch 10 teilen; eine Kerbe kann je nach Bespannung zu einem Fadenpaar gehören. Für die Schussdichte eine Probe im gewünschten Material weben, nach dem Waschen messen und den tatsächlichen Wert eintragen. Eine Musterspalte entspricht nur dann einem Kettfaden, wenn die Vorlage so angelegt ist; das Raster ersetzt keine technische Fadenplanung.

Bei diesen vorläufigen Startwerten braucht eine Fläche von 10 × 10 cm etwa 20 Spalten × 30 Reihen; bei 15 × 25 cm etwa 30 Spalten × 75 Reihen. Der Editor unterstützt höchstens 160 Spalten und 240 Reihen.

Die vorläufige Spaltendichte berücksichtigt die [Bespannung eines Schulwebrahmens mit Fadenpaaren über dem Wendekamm](https://www.aduis.com/Pics/Arbeitsblaetter/102756_AS_B_D.pdf); die Schussdichte orientiert sich an [Webbeispielen mit mittlerer Strickwolle](https://schachtspindle.com/blogs/news/simple-math-for-weavers). Die genaue Dichte des gezeigten Rahmens lässt sich ohne Maßstab nicht aus dem Foto bestimmen.

## Daten

- `data/patterns*.json`: versionierte, mitgelieferte Offline-Sammlung mit 37 nutzbaren Vorlagen (einschließlich erzeugter Varianten).
- Der Bildparser wandelt PNG, JPEG, WebP, GIF oder SVG lokal per Canvas in frei wählbare waagerechte und senkrechte Rasterreihen um. Die Bilddaten verlassen den Browser nicht; 2–7 Modulpalettenfarben werden über den nächsten Farbwert zugeordnet, optional als Graustufen.
- Der Editor bietet zusätzlich zum Farbkatalog einen nativen Farbauswahldialog, exakte Hexeingabe und benannte eigene Farben pro Muster. Pinsel-Drag, Flächenfüllung sowie Rückgängig/Wiederholen unterstützen das Zeichnen. Favoriten werden lokal gespeichert; Bilder können per Datei, Drag & Drop oder Zwischenablage mit Originalfarben importiert werden.
- Recherchierte Bindungsklassen enthalten im Detail eine Quellen-URL und Lizenzangabe. Die Raster werden eigenständig gezeichnet; fremde Vorlagenbilder werden nicht eingebettet.
- IndexedDB: eigene Muster, Fortschritt und lokale Sicherungspunkte im Browserprofil.
- JSON: aktuelles Muster oder komplette lokale Sammlung im Musterpanel importieren/exportieren. Sammlungen werden vor dem Schreiben vollständig validiert; fehlerhafte Dateien erzeugen keinen Teilimport.

Browserdaten sind originspezifisch. Eine Lesezeichen-Hub-URL und die Direktöffnung über einen lokalen Server verwenden getrennte Browser-Speicherbereiche; deshalb ist „Sicherung“ als JSON-Export vorgesehen.

## Druck

A4-Hoch- oder Querformat wird im Werkzeugbereich gewählt. Die Druckansicht nutzt bewusst weißen Hintergrund und schwarze Beschriftungen, während die App selbst ein dunkles Arbeitsdesign verwendet. Farben und Raster werden mit `print-color-adjust: exact` ausgegeben. Die Option „Auf eine A4-Seite einpassen“ skaliert immer so, dass das vollständige gewählte Raster auf einem Blatt bleibt.
