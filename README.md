# Kammweb Musterstudio

Offlinefähiges Lesezeichen-Hub-Modul für visuelle Kammweb-/Webbrett- und Bildweb-Muster. Die App enthält eine gebündelte Sammlung gängiger, selbst erstellter Rasterklassen, einen reproduzierbaren Zufallsgenerator, Reihenfortschritt, lokale eigene Muster sowie A4-, SVG-, PNG- und JSON-Export.

## Rasterbedeutung

Eine Zelle steht für eine sichtbare Farbposition in einer Schussreihe. Das Raster ist zunächst eine Arbeits- und Sichtvorlage. Die Webbarkeits-Vorschau prüft nur das vereinfachte Modell mit zwei Wendekamm-Stellungen, einem Kettfaden je Musterspalte und einer Schussfarbe je Reihe. Sie ersetzt keine vollständige Fadenführungs- oder Kamm-Anweisung. Historische oder regionale Zuschreibungen werden bewusst nicht behauptet.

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

Im Tab **Planung** zeigt die **Webbarkeits-Vorschau**, welche Farben bei einfacher Leinwandbindung mit wechselnden Kettfäden und einer Schussfarbe je Reihe sichtbar würden. Sie schlägt eine Kettfarbenfolge und Schussfarben vor, prüft beide möglichen Startstellungen und markiert Abweichungen zum Entwurf rot. Eine exakt passende Vorschau ist nur innerhalb dieses vereinfachten Modells eine Aussage zur Webbarkeit. Die tatsächliche Bespannung, insbesondere gekoppelte Fadenpaare, wird nicht geprüft.

Für **Bildweben/Tapisserie** lässt sich im selben Tab ein eigener Webmodus wählen und mit der eigenen Vorlage speichern. Die Ein-Schussfarbe-Prüfung entfällt dann. Stattdessen werden die zusammenhängenden Farbabschnitte der aktuellen Reihe mit Spaltenangaben angezeigt. Eine blätterbare Übersicht zeigt die Abschnitte aller Reihen; der Reihenfortschritt läuft von unten nach oben. Die Abschnitte sind eine Arbeitshilfe, keine automatische Anleitung für die Verbindung benachbarter Farbflächen.

Vor dem **Bildimport** zeigt die App das tatsächlich reduzierte Farbraster mit Anzahl der Rasterzellen und Farben, geschätzter Zellgröße, Quellpixeln pro Zelle und Hinweis bei verändertem Seitenverhältnis. Über **Raster aus Zielmaß übernehmen** werden die geplanten Spalten und Reihen in den Bildimport übertragen. Importierte Bilder können direkt als Bildweben-Muster übernommen werden.

Unter **Druck → Bildvorlage 1:1** lässt sich das aktuelle Raster mit Kettfadenlinien in der aus der Webdichte berechneten physischen Größe ausgeben. Größere Motive werden auf mehrere A4-Seiten verteilt. Im Druckdialog muss 100 % bzw. „Tatsächliche Größe“ gewählt werden; ein 1-cm-Kontrollquadrat auf jeder Seite dient zum Nachmessen.

Im Tab **Planung** lassen sich Zielbreite und Ziellänge in Zentimetern sowie Musterspalten und Schussreihen pro Zentimeter eingeben. Die Vorschau zeigt die benötigte Rastergröße und die geschätzte Größe des aktuellen Musters. **Raster auf Zielmaß anpassen** übernimmt die berechneten Spalten und Reihen in die Vorlage; vorhandene Zellen werden beim Vergrößern wiederholt. Die Planung wird mit einer eigenen Vorlage gespeichert und im JSON-Export mitgeführt.

Der Schulwebrahmen hat 24 lange Kerben und angenommene 24 entsprechende kurze Kerben. Bei einem Kettfaden je Kerbe sind das höchstens 48 Kettfäden. Etwa 13 kurze Kerben auf 10 cm ergeben zusammen mit den langen Kerben näherungsweise **2,6 Musterspalten pro Zentimeter** und für 48 Fäden etwa 18,5 cm Webbreite. Die Planung warnt, wenn das Ziel oder das aktuelle Raster mehr als 48 Spalten benötigt; größere Raster bleiben für andere Rahmen möglich. Kerbenzahl und tatsächlich gespannte Kettfäden nachmessen und die Dichte bei Bedarf anpassen: Eine Musterspalte entspricht hier einem Kettfaden. Bereits gespeicherte individuelle Planungswerte bleiben erhalten.

Die Schussdichte von 3 Reihen pro Zentimeter bleibt ein grober Startwert für mittlere Strickwolle. Für genauere Maße eine Probe im gewünschten Material weben, nach dem Waschen messen und den tatsächlichen Wert eintragen. Bei diesen Startwerten braucht eine Fläche von 10 × 10 cm etwa 26 Spalten × 30 Reihen; bei 15 × 25 cm etwa 39 Spalten × 75 Reihen. Der Editor unterstützt höchstens 160 Spalten und 240 Reihen.

Die Schussdichte orientiert sich an [Webbeispielen mit mittlerer Strickwolle](https://schachtspindle.com/blogs/news/simple-math-for-weavers). Die tatsächliche Webbreite kann je nach Messbeginn, Bespannung und Einzug abweichen; das Raster ersetzt keine technische Fadenplanung.

## Daten

- `data/patterns*.json`: versionierte, mitgelieferte Offline-Sammlung mit 37 nutzbaren Vorlagen (einschließlich erzeugter Varianten).
- Der Bildparser wandelt PNG, JPEG, WebP, GIF oder SVG lokal per Canvas in frei wählbare waagerechte und senkrechte Rasterreihen um. Die Bilddaten verlassen den Browser nicht; 2–7 Modulpalettenfarben werden über den nächsten Farbwert zugeordnet, optional als Graustufen.
- Der Editor bietet zusätzlich zum Farbkatalog einen nativen Farbauswahldialog, exakte Hexeingabe und benannte eigene Farben pro Muster. Pinsel-Drag, Flächenfüllung sowie Rückgängig/Wiederholen unterstützen das Zeichnen. Favoriten werden lokal gespeichert; Bilder können per Datei, Drag & Drop oder Zwischenablage mit Originalfarben importiert werden.
- Recherchierte Bindungsklassen enthalten im Detail eine Quellen-URL und Lizenzangabe. Die Raster werden eigenständig gezeichnet; fremde Vorlagenbilder werden nicht eingebettet.
- IndexedDB: eigene Muster, Fortschritt und lokale Sicherungspunkte im Browserprofil.
- JSON: aktuelles Muster oder komplette lokale Sammlung im Musterpanel importieren/exportieren. Sammlungen werden vor dem Schreiben vollständig validiert; fehlerhafte Dateien erzeugen keinen Teilimport.

Browserdaten sind originspezifisch. Eine Lesezeichen-Hub-URL und die Direktöffnung über einen lokalen Server verwenden getrennte Browser-Speicherbereiche; deshalb ist „Sicherung“ als JSON-Export vorgesehen.

## Druck

A4-Hoch- oder Querformat wird im Werkzeugbereich gewählt. Der normale Musterdruck enthält ausschließlich das Raster und nutzt die verfügbare Seite möglichst vollständig. Farben und Raster werden mit `print-color-adjust: exact` ausgegeben. Auch eine gewählte Zellgröße wird bei Bedarf begrenzt, damit das vollständige Raster auf einem Blatt bleibt.
