# API reference

Base path: `/api`. Bodies and answers are JSON unless noted. Times are ISO 8601. Locations are `{ "lng": 77.2, "lat": 28.6 }` and must be in India.

**Login.** The API sets an `httpOnly` cookie called `sp_token`. Browsers that block cross-site cookies can send `Authorization: Bearer <token>` instead.

**Errors** always look like this. `fields` appears for invalid input.

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Please check the highlighted fields", "fields": { "servings": "Enter how many people it can feed" } } }
```

| Status | Meaning |
| --- | --- |
| 400 | Invalid input |
| 401 | Not logged in, or the session ended |
| 403 | Not allowed for this role or account, or the origin is blocked |
| 404 | Not found, or not yours to see |
| 409 | No longer possible, such as an offer that has gone |
| 429 | Too many requests |

**Access** column: *Public*, *User* (logged in), a role, or *verified* (approved by an admin).

## Health and public

| Endpoint | Access | Description |
| --- | --- | --- |
| `GET /health` | Public | `{ status, db, uptime }` |
| `GET /public/stats` | Public | Meals today, active rescues, totals, `series` (meals per day, 30 days) and `change` (% against the same days last month) |
| `GET /public/live-points` | Public | Rounded places of active donations for the landing page |
| `GET /public/map` | Public | `{ donations, ngos, fridges }`. No donation ids, people or addresses |
| `GET /public/leaderboard?role&period&city` | Public | Top 20. `role`: `donor`, `ngo`, `volunteer`. `period`: `month`, `last`, `all`. Returns `rows` (`rank, name, city, meals, rescues, badges, change, isNew`), `topCities`, `cities`, `people`, `resetsAt`, `updatedAt` |
| `GET /public/report?month=YYYY-MM` | Public | One month: `totals, change, daily, foodTypes, cities, highlights`, and the `months` that can be asked for. Only totals and city names |
| `GET /impact/position?period&city` | Donor, NGO, volunteer | Your own rank, meals, and meals to the next rank |
| `GET /public/certificates/:id` | Public | Checks a certificate such as `SP-0123456789AB` |

## Auth

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `POST /auth/register` | Public | `name, email, password, role` (`donor`, `ngo`, `volunteer`), `donorType` for donors, `orgName` for NGOs. Optional `phone, city, address, location, language`. Emails a code |
| `POST /auth/verify-otp` | Public | `email, code`. Confirms the email and logs in |
| `POST /auth/resend-otp` | Public | `email` |
| `POST /auth/login` | Public | `email, password` |
| `GET /auth/demo`, `POST /auth/demo` | Public | Which showcase accounts exist, and `role` (`donor, ngo, volunteer`) to open one without a password. Never an admin. These accounts cannot change their profile or password |
| `POST /auth/logout` | User | `everywhere` (optional) ends every session |
| `POST /auth/forgot-password` | Public | `email`. The answer is the same whether or not the account exists |
| `POST /auth/reset-password` | Public | `email, code, password` |
| `POST /auth/change-password` | User | `currentPassword, password` |
| `GET /auth/me` | User | The current user |

## Profile

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `PATCH /users/me` | User | `name, phone, language, address, city, location` |
| `PATCH /users/me/ngo-profile` | NGO | `orgName, registrationNo, dailyCapacity, acceptsNonVeg, serviceRadiusKm` |
| `PATCH /users/me/availability` | Volunteer, verified | `isAvailable, vehicle` |
| `PATCH /users/me/location` | User | `lng, lat` |
| `GET /users/me/trust` | User | Score, the last 50 changes and the rules |
| `GET /dashboard` | User | Totals, `change`, 30-day `series`, `recent` activity, active rescues and role extras |

## Uploads

Multipart form with one `file`. The type is checked from the file's contents.

| Endpoint | Access | Description |
| --- | --- | --- |
| `POST /uploads/image` | User | JPG, PNG or WebP up to 6 MB. Returns `{ url }` |
| `POST /uploads/document` | NGO, volunteer | PDF or image up to 8 MB, stored privately. Returns `{ ticket }` for `/verification` |

## Donations

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `POST /donations` | Donor | `title, servings, quantityKg, foodType` (`veg`, `egg`, `nonveg`), `pickupFrom, pickupUntil, safeUntil, address, location`. Optional `items, photos, allergens, notes, city, allowFridge, source, aiEstimate, eventId` |
| `GET /donations?scope=active\|past\|all&page&limit` | User | Your own. Admins see all |
| `GET /donations/:id` | On the rescue | Details plus `can`, the actions open to you |
| `PATCH /donations/:id` | Donor | `title, notes, photos, pickupUntil, safeUntil`, before an NGO accepts |
| `POST /donations/:id/cancel` | Donor, admin | `reason` |
| `GET /donations/:id/timeline` | On the rescue | Status history and handover photos |
| `GET /donations/:id/route` | On the rescue | Volunteer's route, only while the delivery is active |

## Offers and tasks

| Endpoint | Access | Description |
| --- | --- | --- |
| `GET /offers` | NGO or volunteer, verified | Open offers with score, reasons and expiry |
| `POST /offers/:id/accept` | Recipient | Accepts the offer |
| `POST /offers/:id/decline` | Recipient | Passes it to the next person |
| `GET /tasks/active` | Volunteer | Current pickup or `null` |
| `GET /tasks/history` | Volunteer | Last 50 deliveries |
| `POST /tasks/:id/location` | Volunteer | `lng, lat`. Shared live with this donor and NGO |
| `POST /tasks/:id/release` | Volunteer | Gives up the pickup. Lowers trust |

## Custody and ratings

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `GET /donations/:id/custody/code` | Donor at pickup, NGO at delivery | `{ step, code, qr }` |
| `POST /donations/:id/custody/pickup` | Volunteer | `code, photo, method` (`otp` or `qr`), `location` |
| `POST /donations/:id/custody/delivery` | Volunteer | Same. Fridge drops need `location` instead of a code |
| `POST /donations/:id/custody/complete` | NGO | `photo` (optional). Creates the certificate |
| `POST /donations/:id/ratings` | On the rescue | `to` (role), `stars` 1 to 5, `comment` |

Five wrong codes lock that step for 10 minutes.

## Verification and complaints

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `GET /verification/me` | NGO, volunteer | Status, reason, and when you can resubmit |
| `POST /verification` | NGO, volunteer | `registrationNo, documents: [{ label, ticket }]`. 24-hour wait after a rejection, at most 3 rejections |
| `POST /complaints` | User | `category, description`. Optional `donationId, against, evidence` |
| `GET /complaints`, `GET /complaints/:id` | User | Your own reports |

## Notifications

| Endpoint | Access | Description |
| --- | --- | --- |
| `GET /notifications?before&limit` | User | Newest first |
| `GET /notifications/unread-count` | User | `{ unread }` |
| `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | User | Marks as read |

## AI

Limited to 30 requests per 10 minutes. Gemini is called with a time limit and one retry on a second model. If both fail, the endpoints still answer.

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `POST /ai/analyze-photo` | Donor | Multipart `file`. `{ available: true, estimate }`, or `{ available: false, reason }` with `unavailable` or `not_food` |
| `POST /ai/parse-voice` | Donor | `{ text }`, or multipart `file` (WAV, OGG, MP3 and others). `source` is `ai` or `fallback` |
| `POST /ai/chat` | User | `message, language`. `{ reply, source }` |
| `GET /ai/chat/history`, `DELETE /ai/chat/history` | User | Reads or clears your chat |

## Impact, insights, events, fridges

| Endpoint | Access | Body or description |
| --- | --- | --- |
| `GET /impact/me` | Donor, NGO, volunteer | Totals, this month, last 20 certificates |
| `GET /impact/badges` | Donor, NGO, volunteer | Progress and earned dates |
| `GET /impact/certificates/:id` | On the rescue | Data for the certificate. The browser draws the PNG or PDF |
| `GET /insights/heatmap?band&days` | NGO verified, admin | Supply and demand per 5 km square and by hour. `band`: `all, morning, lunch, evening, night` |
| `GET /insights/forecast` | Donor | Tomorrow's expected surplus, or `null` with fewer than 4 donation days |
| `GET /events`, `GET /events/:id` | Donor | Your events |
| `POST /events`, `PATCH /events/:id` | Donor | `name, type, guests, foodType, startsAt, endsAt, address, location` |
| `POST /events/:id/cancel` | Donor | Cancels it |
| `GET /fridges`, `GET /fridges/:id` | User | Fridges, nearest first |
| `POST /fridges/:id/updates` | Volunteer, verified | `status` (`stocked, low, empty, out_of_service`), `photo` |

To donate from an event, send its id as `eventId` in `POST /donations`.

## Admin

All need the admin role. Every change is written to the audit log. Lists take `page` and return `{ items, total, page, pages }`.

| Endpoint | Body or description |
| --- | --- |
| `GET /admin/users?q&role&active&verification` | Search, with `counts` of open work |
| `GET /admin/users/:id` | Full profile and history. Opening it is written to the audit log |
| `PATCH /admin/users/:id/role` | `role` (`donor, ngo, volunteer`), `reason`. Signs the person out and resets verification. Refused while a rescue is in progress |
| `GET /admin/preview/:role` | Read-only dashboard of a role, with the numbers of all its members together |
| `PATCH /admin/users/:id/status` | `isActive, reason` |
| `GET /admin/verifications?status`, `GET /admin/verifications/:id` | Queue, and one case with document links valid for 10 minutes |
| `POST /admin/verifications/:id/approve` | Also `/reject`, `/suspend` (both need `reason`) and `/reinstate` |
| `GET /admin/donations/:id/volunteers` | Free volunteers nearby |
| `POST /admin/donations/:id/reassign` | `volunteerId`, or leave it out to match automatically |
| `GET /admin/complaints?status`, `PATCH /admin/complaints/:id` | `status` (`investigating, upheld, dismissed`), `resolution` |
| `POST /admin/fridges`, `PATCH /admin/fridges/:id` | `name, address, location`, plus `status, isActive` when changing |
| `GET /admin/settings`, `PATCH /admin/settings` | Offer times, radius, matching weights, impact factors |
| `GET /admin/audit-logs?action` | Who changed what |
| `GET /admin/reports/:type.csv?from&to` | `donations, users, impact, complaints, audit` |

## Live events (Socket.IO)

Connect to the API address with credentials. Each person receives only their own events.

| Event | Data |
| --- | --- |
| `notification:new` | `{ id, type, params, link }` |
| `donation:status` | `{ id, status }` |
| `offer:new`, `offer:expired` | Offer changes |
| `task:location` | `{ donationId, lng, lat, at }`, to this donor and NGO only |
