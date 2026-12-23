# Ping Radar Card

Dashboard-Karte für Home Assistant, die Ping-Antwortzeiten sichtbar macht: Home Assistant steht in der Mitte, und je länger ein Gerät für die Antwort braucht, desto weiter außen liegt es.

*Home Assistant dashboard card that shows ping response times as a radar: the slower a device answers, the further out it sits. The card and its editor switch to English automatically.*

![Radar](images/radar.png)

| Netzwerk | Radar nach Bereichen |
|---|---|
| ![Netzwerk](images/netzwerk.png) | ![Bereiche](images/bereiche.png) |

## Installation über HACS

1. HACS öffnen, oben rechts im Menü **Benutzerdefinierte Repositories** wählen.
2. `https://github.com/BreitiDE/ha-ping-radar-card` eintragen, Typ **Dashboard**.
3. **Ping Radar Card** herunterladen und den Browser neu laden.

**Ohne HACS:** `dist/ha-ping-radar-card.js` nach `/config/www/` kopieren und unter *Einstellungen → Dashboards → Ressourcen* als JavaScript-Modul mit der URL `/local/ha-ping-radar-card.js` eintragen.

## Einrichten

Dashboard bearbeiten, **Karte hinzufügen**, nach „Ping Radar Card“ suchen. Im Editor wählst Du die Sensoren einzeln aus oder übernimmst mit **Alle Ping-Sensoren hinzufügen** alle, deren Entitäts-ID nach einer Antwortzeit aussieht, zum Beispiel `sensor.device_1_last_response_time`.

![Editor](images/editor.png)

## YAML

```yaml
type: custom:ha-ping-radar-card
title: Netzwerk-Antwortzeiten
view: radar
entities:
  - sensor.device_1_last_response_time
  - entity: sensor.device_2_last_response_time
    name: NAS
    icon: mdi:nas
```

| Option | Standard | Bedeutung |
|---|---|---|
| `entities` | – | Liste der Sensoren, als ID oder mit `entity`, `name`, `icon` |
| `title` | – | Überschrift |
| `view` | `radar` | `radar`, `network` oder `areas` |
| `scale` | `log` | `log` (kleine Zeiten bekommen mehr Platz) oder `linear` |
| `warning_ms` | `20` | ab diesem Wert gelb |
| `critical_ms` | `100` | ab diesem Wert rot |
| `max_ms` | automatisch | Wert des äußersten Rings. Automatisch: 200 ms, bei langsameren Geräten mehr |
| `hub_size` | automatisch | Durchmesser des Home-Assistant-Symbols in Pixeln, mindestens 16. Automatisch: 46 px, auf kleinen Karten 34 px |
| `show_title` | `true` | Titel oben |
| `show_count` | `true` | „x von y erreichbar“ oben |
| `show_legend` | `true` | Farblegende unten |
| `show_offline` | `true` | nicht erreichbare Geräte auf dem gestrichelten Außenring |

## Gut zu wissen

- `unknown` und `unavailable` gelten als „keine Antwort“.
- Sensoren in µs, ms, s oder min werden umgerechnet.
- Ein Klick auf ein Gerät öffnet dessen Details mit Verlauf.
- Die Ansicht „Radar nach Bereichen“ nutzt den Bereich der Entität oder ihres Geräts.
- Ein Ping zeigt nur die Antwortzeit, nicht den Weg durchs Netz. Die Linien sind deshalb keine echten Verbindungen, und die Richtung hat keine Bedeutung.
- Wird es eng, lässt die Karte einzelne Beschriftungen weg. Sie erscheinen beim Überfahren mit der Maus, die Details per Klick.

Getestet mit Home Assistant 2026.12.3.

## Unterstützen

Wenn Dir die Karte gefällt: [paypal.me/breitide](https://paypal.me/breitide)

## Lizenz

[MIT](LICENSE)
