# Mora Magic KFT. – weboldal

Mora állapotfelmérés és kezelés (5624 Doboz, Kölcsey utca 14/A) bemutató oldala online időpontfoglalással.
Stílus: Health Center (Tooplate) sablon alapján – Poppins betűtípus, zöld (#a5c422) kiemelőszín, Bootstrap 5.

## Felépítés
- `index.html`, `css/style.css`, `js/main.js` – statikus frontend
- `api/book.js` – Vercel serverless függvény (`POST /api/book`): e-mail visszaigazolás a páciensnek + értesítés a rendelőnek, opcionálisan SMS

## Vercel környezeti változók
| Név | Leírás |
|---|---|
| `GMAIL_USER` | küldő Gmail cím |
| `GMAIL_APP_PASS` | Gmail alkalmazásjelszó |
| `NOTIFY_EMAIL` | ide érkezik az új foglalás értesítője |
| `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` | opcionális SMS |

A naptár a rendelési időt követi (H, Sze 9–17, P 9–15, 30 perces sávok).
