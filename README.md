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
- **Rechts:** Die 100 Programme im Gerät. Klick wählt und lädt, Doppelklick ändert den Namen. „Namen und Effekte einlesen“ liest beim ersten Mal alle Programme; Namen und Effekte merkt sich danach der Browser.
- **Suche:** Links in den geöffneten Dateien, rechts im Gerät. Sie findet Name, Effekt (z. B. Ping-Pong), Signalkette und Nummer, mehrere Wörter in beliebiger Reihenfolge. Enter nimmt den ersten Treffer. Gezeigt wird der eingestellte Effekt, auch wenn sein Pegel im Mix auf 0 steht.

Geschriebene Programme liest der Editor zurück und vergleicht sie, weil der Quadraverb selbst nichts bestätigt.

## Stand

Geprüft gegen ein simuliertes Gerät (`node quadraverb-editor/test/e2e.js`, braucht Playwright), noch nicht am echten Quadraverb.

Grundlage sind Service Manual 1.00, Bedienungsanleitung und Plus-Nachtrag von Alesis. Diese Punkte stehen dort nicht und sind Ableitungen (Abl.):

- Ob Software 1.x einzelne Werte per SysEx annimmt. Beschrieben ist das Verfahren unter der Überschrift „Quadraverb Plus“.
- Speicherplatz für das Feedback von Tap 7 und für den Sample-Pegel.
- Reihenfolge der Modulationsziele für Panning und Tremolo.
- Bezeichnung der Reverb-Eingänge bei Leslie, Ringmodulator und Resonator.

Werksprogramme liegen nicht bei.
