# quadraverb_free_browser_editor

Browser-Editor für den Alesis Quadraverb (Original und Plus). Eine einzige Datei ohne Installation und ohne Internetzugriff: [quadraverb-editor/index.html](quadraverb-editor/index.html). Chrome oder Edge, weil der Editor Web MIDI mit SysEx braucht.

## Einrichten

1. Beide MIDI-Kabel anschließen, IN und OUT.
2. Am Quadraverb die MIDI-Taste drücken und mit PAGE blättern: MIDI CHANNEL wie im Editor, PROGRAM CHANGE auf ON, SYSEX ENABLE auf ON (ab Werk OFF).
3. `index.html` öffnen, MIDI-Zugriff erlauben, Eingang und Ausgang wählen.
4. Vor dem ersten Schreiben sichern: ⋮ rechts, „Alle 100 Programme lesen → Datei…“.

Der Schalter oben rechts richtet den Editor auf die Software des Geräts ein: Original (1.x, 5 Signalketten) oder Plus (2.x, 8 Signalketten, Multi Tap, Panning, Tremolo). Beide PAGE-Tasten zusammen zeigen die Version (laut Anwenderbericht, nicht aus den Alesis-Unterlagen).

## Bedienung

- **Signalkette:** Das Bild zeigt die Effekte in ihrer Reihenfolge, ein Klick auf einen Block öffnet seine Regler. Die Tasten darunter wählen die Kette: E = EQ, P = Pitch, D = Delay, R = Reverb, L = Leslie, G = Graphic EQ, RM = Ringmodulator, RS = Resonator, S = Sampling. E.P.D ist die Kette mit 5-Band-EQ.
- **Regler:** Bis zu vier Gruppen nebeneinander, Doppelklick stellt den Grundwert ein. Bei „Live“ geht jede Änderung sofort in den Edit-Buffer.
- **Tempo:** Im Delay-Block BPM eingeben und an der Delay-Zeit einen Notenwert wählen (1/1 bis 1/16T, Punkt = punktiert, T = Triole). Das Gerät kennt nur Millisekunden, der Editor rechnet um. Zeiten mit Notenwert folgen dem Tempo, von Hand eingestellte bleiben. Das Tempo merkt sich der Browser, es steht nicht im Programm und folgt nicht der DAW.
- **Links:** `.syx`-Dateien öffnen, Programme laden, in die Bank einfügen, exportieren, Bank ins Gerät schreiben.
- **Rechts:** Die Speicher des Quadraverbs.
  - **Edit-Buffer:** Das Programm, das gerade klingt, mit Herkunft (Gerät, ROM, Datei). „● im Gerät“ heißt, dass Gerät und Editor denselben Stand haben, „○ nur im Editor“, dass das Programm noch nicht gesendet ist. „Vom Gerät holen“ lädt den Edit-Buffer des Geräts, „Speichern auf…“ schreibt ihn in den Programmspeicher.
  - **Programmspeicher 00–99:** Die 100 Programme im Gerät. Klick wählt und lädt, Doppelklick ändert den Namen. „Namen und Effekte einlesen“ liest beim ersten Mal alle Programme; Namen und Effekte merkt sich danach der Browser.
  - **ROM 00–89:** Die Werksprogramme. Klick lädt in den Edit-Buffer, der Programmspeicher bleibt unverändert. „→“ schreibt ein Werksprogramm auf einen wählbaren Platz, „Alle … → 00–…“ überschreibt den Programmspeicher. Beides fragt vorher nach.
- **Suche:** Links in den geöffneten Dateien, rechts im Gerät. Sie findet Name, Effekt (z. B. Ping-Pong), Signalkette und Nummer, mehrere Wörter in beliebiger Reihenfolge. Enter nimmt den ersten Treffer. Gezeigt wird der eingestellte Effekt, auch wenn sein Pegel im Mix auf 0 steht.

### ROM einlesen

Der Quadraverb kann sein ROM nicht per MIDI senden. „ROM einlesen…“ sichert deshalb zuerst die 100 Programme in eine Datei und in den Browser. Dann am Gerät STORE, PAGE ▲ bis RECALL ALL 90 ALESIS PROGRAMS, STORE. Der Editor liest 00–89, schreibt die eigenen Programme zurück und prüft sie. Bricht das ab, bleibt die Sicherung erhalten: ⋮ rechts, „Sicherung deiner 100 Programme zurückschreiben“.

Bis dahin zeigt der Editor eine mitgelieferte Werksliste. Sie stammt aus einem Bank-Dump der Software 2.x. Die Namen 00–79 stimmen mit der [Liste des Originals](https://quadraverb.nl/charts/quad.txt) überein (66 mit anderer Schreibweise), einzelne Werte können abweichen, weil Alesis die Werksprogramme mehrfach geändert hat. 80–89 brauchen dort die Plus-Software. Beim Original stehen auf 80–89 andere Programme, die erst nach „ROM einlesen…“ verfügbar sind.

Geschriebene Programme liest der Editor zurück und vergleicht sie, weil der Quadraverb selbst nichts bestätigt.

## Stand

Geprüft gegen ein simuliertes Gerät (`node quadraverb-editor/test/e2e.js`, braucht Playwright), noch nicht am echten Quadraverb.

Grundlage sind Service Manual 1.00, Bedienungsanleitung und Plus-Nachtrag von Alesis. Diese Punkte stehen dort nicht und sind Ableitungen (Abl.):

- Ob Software 1.x einzelne Werte per SysEx annimmt. Beschrieben ist das Verfahren unter der Überschrift „Quadraverb Plus“.
- Speicherplatz für das Feedback von Tap 7 und für den Sample-Pegel.
- Reihenfolge der Modulationsziele für Panning und Tremolo.
- Bezeichnung der Reverb-Eingänge bei Leslie, Ringmodulator und Resonator.
- Ob die Werksprogramme 00–79 der Software 1.x Wert für Wert der mitgelieferten Liste entsprechen.
