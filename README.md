# SharePlate

An AI-powered food rescue platform for India, in English and Hindi. Restaurants, homes, hostels and weddings post surplus food. SharePlate offers it to the best-placed NGO, sends a verified volunteer, and proves every handover.

![SharePlate landing page](docs/screenshots/landing.png)

## Features

**For donors**
- **Snap-to-Donate**: take a photo and AI fills in the dish, servings, veg or non-veg, allergens and safe time. The AI estimate and the donor's final values are stored separately.
- **Voice donation** in Hindi, English or a mix: "aaj 30 log ka khana bacha hai, dal chawal, 9 baje tak".
- **Event surplus mode**: register a wedding in advance. Nearby NGOs and volunteers are alerted 2 hours before it ends.
- **Surplus forecast**: "Expected surplus tomorrow: ~35 meals", from the donor's own history.

**For NGOs and volunteers**
- Timed offers ranked by distance, time left, capacity and trust, with the reasons shown.
- A freshness countdown on every donation. Urgent food comes first and expired food closes itself.
- Handover by one-time code or QR, with a photo each time.
- **Hunger heatmap**: where NGOs can take more than is being donated, by area and time of day.
- **Community fridges** as the fallback when no NGO is free.

**For everyone**
- **Live Rescue Map**, public and anonymised (places rounded to about 500 m).
- **Impact wallet**: meals, kg, CO₂e and water (marked as estimates), badges, and certificates as PNG or PDF. The QR code on each one opens a public page that checks it.
- **Trust score** that explains every change.
- **Leaderboard** (`/leaderboard`): an animated podium, rank changes since last week, badges, filters for period and city, a countdown to the monthly reset, the top cities, and your own position when you are logged in.
- **Impact report** (`/impact-report`): totals, charts and highlights for any month, as a PDF or CSV. Only totals, never names or addresses.
- **Dashboards** for each role, with trends, a 30-day chart and recent activity.
- Role-aware AI assistant, live notifications, light and dark themes.

**For admins**: one page for all donors, NGOs and volunteers (search, full profile and history, approve or reject, suspend, change role), complaints, volunteer reassignment, a read-only "View as role" preview, fridges, matching settings, CSV reports and an audit log of every action.

## What makes SharePlate different

1. **Posting takes seconds.** A photo or one spoken Hinglish sentence fills the form.
2. **Nothing depends on one person saying yes.** Every offer has a timer and moves on by itself, ending at a community fridge if needed.
3. **Proof, not promises.** Code, photo and location are recorded at each handover, and certificates can be checked by anyone.
4. **It plans ahead.** Events, forecasts and the heatmap act before food goes to waste.
5. **It keeps working without AI.** If Gemini is slow or down, speech falls back to a built-in Hindi/English parser and chat to prepared answers.
6. **Privacy by default.** Addresses and phone numbers appear only to people on the same rescue. The AI never receives account names, phones or addresses.

## Screenshots

| Live map | Impact wallet |
| --- | --- |
| ![Live map](docs/screenshots/map.png) | ![Impact wallet](docs/screenshots/impact.png) |

| Leaderboard | Impact report |
| --- | --- |
| ![Leaderboard](docs/screenshots/leaderboard.png) | ![Impact report](docs/screenshots/impact-report.png) |

| Donor dashboard | Admin: People |
| --- | --- |
| ![Donor dashboard](docs/screenshots/dashboard.png) | ![Admin people page](docs/screenshots/admin-people.png) |

| Hunger heatmap | Certificate |
| --- | --- |
| ![Heatmap](docs/screenshots/heatmap.png) | ![Certificate](docs/screenshots/certificate.png) |

Screenshots use demo data.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app on Vercel]
  end
  subgraph Render
    API[Express API]
    IO[Socket.IO]
    JOB[Sweeper, every 20 s:<br/>expiry, offer timers, event alerts]
  end
  UI -- HTTPS + cookie --> API
  UI <-- live updates --> IO
  API --> DB[(MongoDB Atlas)]
  JOB --> DB
  API --> IO
  JOB --> IO
  API -- photos, documents --> CL[Cloudinary]
  API -- photo, voice, chat --> GM[Google Gemini]
  API -- login codes --> EM[Brevo or Resend]
  UI -- tiles --> OSM[OpenStreetMap]
```

How a rescue moves:

```mermaid
stateDiagram-v2
  [*] --> posted
  posted --> matched: offer sent to best NGO
  matched --> posted: declined or timed out
  matched --> accepted: NGO accepts
  posted --> accepted: no NGO, fridge fallback
  accepted --> volunteer_assigned: volunteer accepts
  volunteer_assigned --> accepted: volunteer drops out
  volunteer_assigned --> picked_up: code + photo
  picked_up --> delivered: code + photo
  delivered --> completed: NGO confirms
  completed --> [*]
  posted --> expired: time runs out
  posted --> cancelled
```

| Part | Built with |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind 4, TanStack Query, Framer Motion, Leaflet, Recharts |
| Backend | Node 22, Express 5, MongoDB (Mongoose 9), Socket.IO, Zod |

```
backend/src/modules/<feature>/   routes, service and schema of one feature
backend/src/jobs/sweeper.js      timed work
backend/tests/                   API tests
frontend/src/pages/              one file per screen
frontend/src/features/           feature components
frontend/src/locales/strings/    every text, written once as [English, Hindi]
```

## Run locally

You need Node.js 22 or newer. Use two terminals.

**Quickest: demo data, no accounts needed.** Uses a throwaway database on your computer. The first start downloads MongoDB, which is about 880 MB.

```bash
cd backend
npm install
cp .env.example .env
# put any 32+ random characters after JWT_SECRET= in .env
npm run dev:local
```

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Every demo account uses the password `Demo@12345`:

| Role | Email |
| --- | --- |
| Donor | donor@demo.in |
| NGO | ngo@demo.in |
| Volunteer | volunteer@demo.in |
| Admin | admin@demo.in |
| NGO waiting for verification | newngo@demo.in |

**With your own database:** fill in `backend/.env` and use `npm run dev` instead of `npm run dev:local`. Without an email key, login codes are printed in the backend terminal.

| Command (in `backend`) | What it does |
| --- | --- |
| `npm test` | Runs the API tests on a throwaway database |
| `npm run create:admin` | Creates the one admin, or resets its password. See [Admin access](#admin-access) |
| `npm run seed:demo` | Deletes everything and adds demo data. Refuses a hosted database unless `ALLOW_DEMO_SEED=true` is set and its name contains "demo" |
| `npm run seed:showcase` | Adds marked demo data next to the real data and deletes nothing. Asks for confirmation. See [Deployment](docs/DEPLOYMENT.md#showcase-demo-data-on-the-live-site) |
| `npm run reset:showcase` | Replaces the showcase data with fresh dates |
| `npm run unseed:showcase` | Removes the showcase data only |

`npm test` and `npm run build` also work in `frontend`.

**Windows Smart App Control** blocks unsigned native files, which breaks the newest Vite (8) and the normal Rollup. This project therefore uses Vite 7 with the WebAssembly build of Rollup, set under `overrides` in `frontend/package.json`.

## Admin access

SharePlate has exactly **one** admin account, which manages donors, NGOs and volunteers.

- **Admin email:** `kalashtyagi23339+admin@gmail.com`
- **Password:** never written here or in the code. It is the value of `ADMIN_PASSWORD` at the time `npm run create:admin` was last run. Keep it in `backend/.env` on your computer (this file is ignored by Git) and, for production, in the Render service's **Environment** page.

To create the admin or reset the password:

1. Open `backend/.env` and set both values. The password needs at least 12 characters; keep the quotes.
   ```
   ADMIN_EMAIL=kalashtyagi23339+admin@gmail.com
   ADMIN_PASSWORD="your new password"
   ```
2. In a terminal:
   ```bash
   cd backend
   npm run create:admin
   ```
3. Check the database name it prints. If other admin accounts exist, it lists them and changes nothing until you type `yes`. Real accounts then become donors, and demo admins are deleted.

The password is stored in the database, so **changing `ADMIN_PASSWORD` in Render does nothing by itself**: the command has to run. Run it on your computer with `MONGO_URI` pointing at the production database, or in Render's Shell (paid plans).

Log in at `/login` like everyone else. The admin role cannot be given out on the website.

## Documentation

- [Deployment, step by step](docs/DEPLOYMENT.md)
- [API reference](docs/API.md)
- [Two-minute demo script](docs/DEMO.md)
