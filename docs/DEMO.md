# Two-minute demo

**Prepare:** run `npm run dev:local` and the frontend. Open three browser windows with separate sessions (a normal window, an incognito window and another browser):

| Window | Login | Page |
| --- | --- | --- |
| A | donor@demo.in | Donate |
| B | ngo@demo.in | Home |
| C | volunteer@demo.in, phone size | Home |

The password is `Demo@12345`. Keep a food photo ready. Allow location and the microphone. Do one practice run, then restart `dev:local` for fresh data.

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | Landing page, the delivery story playing | "Good food gets thrown away every night, close to people who need it. SharePlate moves it in time." |
| 0:10 | **Snap-to-Donate.** A: choose the food photo | "One photo. AI reads the dish, veg or non-veg, allergens and how long it is safe." |
| 0:25 | **Voice.** A: Say it. "Aaj 30 log ka khana bacha hai, dal chawal, 9 baje tak" | "Or just say it, in Hinglish. The donor always checks before posting." Press Post. |
| 0:40 | **Matching and freshness.** B: the offer appears with its timer and score | "The best NGO is picked by distance, time, capacity and trust, and it can see why. If it does not answer, the next one is asked." Accept. |
| 0:55 | **Custody.** C: accept the pickup. Enter the code from A, add a photo | "Each handover needs a one-time code and a photo." |
| 1:05 | A: show the live route | "Only this donor and this NGO can see the volunteer." |
| 1:10 | C: deliver with B's code. B: confirm receipt, confetti | "Delivered and confirmed." |
| 1:20 | **Impact wallet.** A: badge flips in, open the certificate, then its check page | "Every certificate can be checked by anyone." |
| 1:30 | **Live map**, then **Hunger heatmap** in B | "The public sees rescues without addresses. NGOs see where need is higher than supply." |
| 1:40 | **Events and forecast.** A: home, then Events | "It predicts tomorrow's surplus, and weddings alert helpers 2 hours before the end." |
| 1:48 | **Fridges and assistant.** Open Fridges, then ask the chat "What is happening with my donations?" | "If no NGO is free, food goes to a community fridge. The assistant answers in Hindi or English." |
| 1:55 | Switch the language to Hindi | "SharePlate. Tonight's leftovers, someone's dinner." |

**If something goes wrong**
- AI is slow or offline: type the sentence into "Or type it". The built-in parser fills the form.
- The offer does not reach the NGO: check that the pickup pin is in Delhi and the servings fit its daily capacity.
- No camera: type the 6-digit code instead of scanning.
