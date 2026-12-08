# Funke

**Jeden Tag ein Funke Wissen: ein kurzes Erklärvideo zu genau den Themen, die dich interessieren.**

(Projektname im Repo: SmartVids)

## So funktioniert es

1. **Onboarding wie bei Spotify** (`app/`): Erst Überthemen als farbige Blasen (Wissenschaft, Weltall, Geschichte …), dann Unterthemen (Physik, Antike …), dann optional Nischen (Schwarze Löcher, Römisches Reich …). Die Auswahl landet in der Datenbank der App.
2. **Täglicher Drop** (`generator/`): Jeden Morgen startet eine geplante Claude-Code-Sitzung, liest dein Profil, zieht mit `pick.mjs` ein Thema (gewichtet, ohne Wiederholungen, lernt aus „Mehr davon / Weniger davon“) und einen passenden Stil aus [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar), recherchiert einen konkreten Fakt und produziert damit einen 40–60-Sekunden-Film im Hochformat. Der Film wird in die App hochgeladen.
3. **App** (Claude-Artifact, läuft im Handy-Browser und in der Claude-App): Video des Tages, Archiv, Interessen ändern.

## Dateien

| Pfad | Inhalt |
|---|---|
| `app/index.html` | Die App (eine Seite, ohne Build) |
| `app/taxonomy.json` | Themenbaum: 7 Überthemen, 32 Unterthemen, 118 Nischen, je Unterthema passende Stile |
| `generator/pick.mjs` | Wählt Thema und Stil für einen Tag |
| `generator/styles.json` | Stilkatalog aus Lemo-Opuscar (MIT) |
| `generator/setup.sh` | Werkzeuge für den Tageslauf (ffmpeg 7+, Bibliothek, Stimme) |
| `generator/DAILY.md` | Anleitung, der die tägliche Sitzung folgt |

## Datenmodell (Datenbank der App)

- `profile/main`: `{ tops, subs, leaves, updatedAt }`
- `drops/<YYYY-MM-DD>`: `{ status: producing|ready|failed, title, fact, top, sub, leaf, style, styleName, video, poster, sources, reaction }`

Stile und Technik: [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) von Lemomo, MIT-Lizenz.
