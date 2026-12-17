# Deployment

Everything here has a free plan. The API goes on Render and the website on Vercel. Follow the steps in order, because later steps need values from earlier ones.

Keep all secrets in the Render dashboard. Never commit `backend/.env`.

## Before you start: use new keys

If a key was ever pasted into a chat, an email or a screenshot, create a new one and delete the old one. This applies to the MongoDB password, Cloudinary secret, Gemini key and JWT secret. Use a long random database password.

## 1. GitHub

Create an empty **private** repository, then run this in the project folder:

```bash
git remote add origin https://github.com/YOUR_NAME/shareplate.git
git push -u origin main
```

Replace `main` if `git branch` shows another name.

## 2. MongoDB Atlas (database)

1. Create a free M0 cluster at https://cloud.mongodb.com. Mumbai (`ap-south-1`) or Singapore keeps it quick.
2. **Database Access**: add a user with a long generated password.
3. **Network Access**: add `0.0.0.0/0`. Render's free plan has no fixed IP address, so the password is what protects the database.
4. **Connect > Drivers**: copy the address. Put the database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/shareplate_v2?retryWrites=true&w=majority`

If the password contains characters such as `@` or `/`, URL-encode them.

## 3. Cloudinary (photos and documents)

At https://cloudinary.com open the dashboard and copy the **cloud name**, **API key** and **API secret**. Verification documents are stored as private files and admins open them with links that expire after 10 minutes.

## 4. Email: Brevo or Resend

The API uses HTTPS email services only, because Render's free plan blocks SMTP.

**Brevo (default).** The free plan can email anyone.
1. Create an account at https://www.brevo.com.
2. **Senders**: add and confirm the address you will send from.
3. **SMTP & API > API Keys**: create an API key. It starts with `xkeysib-`. An SMTP key will not work.
4. **Security > Authorised IPs**: turn off blocking of unknown IP addresses. Render's address changes.

**Resend.** Set `EMAIL_PROVIDER=resend` and `RESEND_API_KEY`. On the free plan, **Resend only delivers to the email address that owns the Resend account until you verify a domain.** Nobody else will receive codes before that.

## 5. Google Gemini (AI, optional)

Create a key at https://aistudio.google.com/apikey. Without it the app still works, using the built-in speech parser and prepared chat answers. Check Google's data terms for the free tier: it may use what you send to improve its products.

## 6. Render (API)

1. At https://dashboard.render.com choose **New > Blueprint** and pick your repository. Render reads `render.yaml`.
2. Fill in the values it asks for:

| Variable | Value |
| --- | --- |
| `CLIENT_URL` | Your Vercel address. Use `https://shareplate-v2.vercel.app` for now and correct it in step 8 |
| `MONGO_URI` | From step 2 |
| `BREVO_API_KEY` | From step 4 |
| `EMAIL_FROM` | `SharePlate <you@yourdomain.com>`, the sender you confirmed |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From step 3 |
| `GEMINI_API_KEY` | From step 5 |

`JWT_SECRET` is generated for you. The other settings are in `render.yaml`.

3. Wait for **Live**, then open `https://YOUR-SERVICE.onrender.com/api/health`. It should show `"status":"ok"` and `"db":"connected"`.

If the service does not start, the log names every missing or wrong variable.

## 7. Vercel (website)

1. Open `frontend/.env.production` and set both values to your real Render address, without a trailing slash or `/api`. Commit and push.

```
VITE_API_BASE_URL=https://YOUR-SERVICE.onrender.com
VITE_SOCKET_URL=https://YOUR-SERVICE.onrender.com
```

2. At https://vercel.com/new import the repository.
3. Set **Root Directory** to `frontend`. Leave the other settings alone and deploy.

`vercel.json` adds the page rewrites and security headers. If your API is not on `onrender.com`, also change `connect-src` in that file, or the browser will block every request.

## 8. Connect the two

In Render, set `CLIENT_URL` to the exact Vercel address, for example `https://shareplate-abc.vercel.app`. Several addresses can be separated by commas. Save, and Render restarts.

To allow Vercel preview deployments, also set `VERCEL_PROJECT` (the project name) and `VERCEL_SCOPE` (your Vercel username or team).

## 9. Create the admin

There is exactly one admin, and it can only be created from the command line. On your own computer, make sure `MONGO_URI` in `backend/.env` points at the Atlas database, and set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12 or more characters, in quotes) in the same file. Then run:

```bash
cd backend
npm run create:admin
```

It asks for a value that is missing. Running it again resets the password. If it finds other admins, it lists them and asks for `yes` before removing their admin access. Setting the two values in Render is not enough: the command has to run.

## 10. Check it works

1. Register as a donor with an email address that is not yours. The code should arrive.
2. Post a donation using a photo.
3. Register an NGO and a volunteer, upload documents, and approve them as admin.
4. Complete one rescue on two phones, and scan the QR code at pickup.
5. Open the certificate's QR code.

## Showcase: demo data on the live site

This fills the live site with about 120 invented rescues so it can be shown to people before the launch. Every record is marked `demo: true`. The scripts only add or remove marked records and never touch real ones. Do the steps in this order.

1. **Render first.** Deploy the latest commit and wait for **Live**. The server has to know about the marker before the data arrives, because it keeps demo and real records apart: real food is never offered to a demo NGO.
2. **Website.** Set `VITE_DEMO_MODE=true` in `frontend/.env.production` and push, or add it in Vercel and redeploy. The footer then says that the numbers are sample data, and an info icon beside the totals says the same.
3. **Add the data.** On your own computer, with `MONGO_URI` in `backend/.env` pointing at the live database:

```powershell
cd backend
$env:ALLOW_SHOWCASE_SEED="true"; npm run seed:showcase
```

   On Mac or Linux: `ALLOW_SHOWCASE_SEED=true npm run seed:showcase`

   Type the database name when asked. The password for the demo donor, NGO and volunteer is shown once, at the end. There is no demo admin: the one real admin sees everything.

Good to know:
- The login page then shows buttons that open the demo donor, NGO and volunteer without a password. There is never one for the admin. They disappear after `unseed:showcase`.
- Four rescues stay active. Two open donations end by themselves after a few hours, like real ones.
- The leaderboard starts again on the 1st of each month. `npm run reset:showcase` gives the demo data fresh dates and a new password.
- Admin totals and reports always include demo data while it is in the database.

**Going live**

1. `$env:ALLOW_SHOWCASE_SEED="true"; npm run unseed:showcase`. This also removes what people did while logged in as a demo user, and the files they uploaded. The admin audit log is kept.
   To only hide the demo data from the public numbers, set `INCLUDE_DEMO_DATA=false` in Render instead. The demo logins keep working.
2. Delete `VITE_DEMO_MODE` from `frontend/.env.production` and push. If you also added it in Vercel, delete it there and redeploy.

Never remove the sample-data note while demo data is still being counted: visitors would take invented rescues for real ones.

## Optional: a separate demo site

A demo shows invented rescues, so it needs its own database, API and website. **Never run `seed:demo` on the production database: it deletes everything in it first.** To show demo data on the live site, use the [showcase](#showcase-demo-data-on-the-live-site) instead.

1. **Database user.** In Atlas open **Database Access** and add a new user, for example `shareplate_demo_user`. Under **Specific Privileges** choose `readWrite` on the database `shareplate_demo` only. This user then cannot touch the real data, whatever goes wrong. The demo address is:
   `mongodb+srv://shareplate_demo_user:PASSWORD@cluster.xxxxx.mongodb.net/shareplate_demo?retryWrites=true&w=majority`
2. **Fill it.** Open a new PowerShell window on your computer:

```powershell
cd backend
$env:MONGO_URI = "THE DEMO ADDRESS FROM STEP 1"
$env:ALLOW_DEMO_SEED = "true"
npm run seed:demo
```

   Close the window afterwards, so both settings are forgotten. Do not save them in `backend/.env`. On a hosted database the command refuses to run unless `ALLOW_DEMO_SEED` is `true` **and** the database name contains `demo`. Run it again whenever you want a fresh demo.
3. **API.** In Render choose **New > Web Service** (not Blueprint) and pick the same repository. Root directory `backend`, build command `npm ci`, start command `npm start`, health check `/api/health`. Add the variables from step 6, with these differences:

| Variable | Value for the demo |
| --- | --- |
| `MONGO_URI` | The demo address from step 1 |
| `JWT_SECRET` | A new random value, never the production one |
| `CLIENT_URL` | The demo website's address, from step 4 |

4. **Website.** In Vercel import the repository a second time, with **Root Directory** `frontend`. Before deploying, add these variables. All three are needed, or the demo would talk to the real API:

| Variable | Value |
| --- | --- |
| `VITE_DEMO_MODE` | `true` |
| `VITE_API_BASE_URL` | `https://YOUR-DEMO-SERVICE.onrender.com` |
| `VITE_SOCKET_URL` | The same address |

The footer of the demo then says that the numbers are sample data.

The demo logins are `donor@demo.in`, `ngo@demo.in`, `volunteer@demo.in` and `admin@demo.in`. Their password is in this public code, so anyone can log in, also as admin. Never enter real names, addresses or documents there. Render's free running hours are shared by all your services, so do not keep both awake all the time.

## Free-plan limits

- **Render sleeps after 15 minutes without visitors.** The next visit takes up to a minute. While asleep, offer timers and event alerts do not run; they catch up when it wakes. To keep it awake, see [Keep the API awake](#keep-the-api-awake).
- **Run one API instance.** Timers and live updates assume a single server.
- **OpenStreetMap's public tiles** are for light use. For nicer maps with a real dark style, get a free key at https://carto.com/basemaps/apikey, restrict it to your website's address, and add it in Vercel as `VITE_CARTO_KEY`, then redeploy. CARTO's free limit is 5 million requests a month for non-commercial use and 1 million for commercial use. Neither map's borders match official Survey of India maps; check this before a public launch in India.

### Keep the API awake

Use a free uptime pinger to open `https://YOUR-SERVICE.onrender.com/api/health` every 10 minutes:

- **UptimeRobot** (https://uptimerobot.com): New monitor, type HTTP(s), interval 10 minutes.
- **cron-job.org** (https://cron-job.org): Create cronjob, every 10 minutes.

`/api/health` answers quickly, needs no login and works from any address. Render's free plan has a monthly limit of running hours, which covers about one service that never sleeps.

## Problems

| What you see | Likely cause |
| --- | --- |
| "Cannot reach the server" on every page | `.env.production` has the wrong address, or `CLIENT_URL` does not match the website exactly |
| Login works, then you are logged out on refresh | The browser blocks cross-site cookies. The app falls back to a token for that tab. Putting both on one domain (`app.example.com`, `api.example.com`) fixes it |
| No code arrives | Read the Render log: the email provider's exact error is printed there |
| `querySrv` or `authentication failed` at start | Atlas network access or the password in `MONGO_URI` |
| AI always says it is unavailable | Look for `[gemini]` in the Render log. Models get retired: set `GEMINI_MODEL` to a current one |
