# Kheti Sathi: frontend

React + Vite + Tailwind CSS. Nepali and English.

## Run it
1. Install Node.js 22.12 or newer (nodejs.org).
2. Unzip, open a terminal in this folder, then:
```
npm install
npm run dev
```
3. Open http://localhost:5173

Without the backend the app still opens, and data pages say the server cannot be reached.

## Settings (optional)
Copy `.env.example` to `.env`, edit it, and restart `npm run dev`.
- `VITE_API_BASE_URL` (default `http://localhost:8000/api/v1`)
- `VITE_CONTACT_EMAIL` shown in the Contact section

## Other commands
`npm run lint`, `npm test`, `npm run build`, `npm run preview`

When hosting the built `dist/` folder, send unknown paths to `index.html` so page links work.

## Folders
`src/pages` screens, `src/components` shared parts, `src/services` backend calls,
`src/hooks` and `src/lib` logic, `src/i18n` all visible text.

## Completed
- Home, About, Dashboard, Assistant, Diagnosis, Weather, Market and "not found" pages
- Phone, tablet and desktop layouts
- Nepali / English interface
- Loading, empty and error states
- Chat history and recent activity, saved on the device
- Photo selection and preview
- API calls with response checking (see `API_CONTRACT.md`)

## Waiting for the backend
- Chat answers, diagnosis results, weather, spray/harvest advice, market prices
- Photo diagnosis (photos are not sent until `/health` reports support)
- Voice input (the button only says it is not ready)

## Before real use
- Test against the real FastAPI backend; this has not been done.
- Ask a native speaker to review the Nepali text in `src/i18n/translations.js`.
- Text sent by the backend (answers, market names, sources) appears in the language the backend sends.
- Test on a real Android phone.
