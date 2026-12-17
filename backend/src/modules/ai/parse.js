import { z } from 'zod';
import { ALLERGENS } from '../../models/Donation.js';
import { DAY, HOUR, istDay } from '../../utils/time.js';

const clampNum = (min, max) => z.coerce.number().transform((n) => Math.min(max, Math.max(min, n)));
const maybe = (s) => s.nullish().catch(undefined).transform((v) => v ?? undefined);

/** Model output is untrusted: every field is checked, clamped or dropped. */
export const estimateSchema = z.object({
  isFood: maybe(z.boolean()),
  title: maybe(z.string().trim().min(2).transform((s) => s.slice(0, 120))),
  items: z.array(z.object({ name: z.string().trim().min(1).transform((s) => s.slice(0, 80)), quantity: maybe(z.string().transform((s) => s.slice(0, 40))) })).catch([]).transform((a) => a.slice(0, 15)),
  servings: maybe(clampNum(1, 5000).transform(Math.round)),
  quantityKg: maybe(clampNum(0.1, 2000).transform((n) => Math.round(n * 10) / 10)),
  foodType: maybe(z.enum(['veg', 'nonveg', 'egg'])),
  allergens: z.array(z.string()).catch([]).transform((a) => [...new Set(a.map((x) => x.toLowerCase()))].filter((x) => ALLERGENS.includes(x))),
  safeHours: maybe(clampNum(0.5, 48)),
  confidence: maybe(clampNum(0, 1)),
  pickupTime: maybe(z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/)),
  notes: maybe(z.string().transform((s) => s.slice(0, 300))),
});

/** "21:00" in India becomes the next time the clock shows 21:00. */
export function nextIstTime(hhmm, now = new Date()) {
  const [h, m] = hhmm.split(':');
  const at = new Date(`${istDay(now)}T${h.padStart(2, '0')}:${m}:00+05:30`);
  return at <= now ? new Date(at.getTime() + DAY) : at;
}

const DISHES = [
  [/dal[\s-]*chawal|दाल[\s-]*चावल/i, 'Dal chawal'], [/rajma|राजमा/i, 'Rajma'], [/chol[ea]|छोले/i, 'Chole'], [/biryani|बिरयानी/i, 'Biryani'], [/paneer|पनीर/i, 'Paneer', ['dairy']],
  [/rot(i|iyan)|chapati|रोटी|रोटियाँ|चपाती/i, 'Roti', ['gluten']], [/pu+ri|पूरी/i, 'Puri', ['gluten']], [/naan|नान/i, 'Naan', ['gluten']], [/khichdi|खिचड़ी/i, 'Khichdi'], [/idli|इडली/i, 'Idli'], [/dosa|डोसा/i, 'Dosa'],
  [/sabz[iy]|सब्ज़?ी/i, 'Sabzi'], [/kheer|खीर/i, 'Kheer', ['dairy']], [/chicken|चिकन/i, 'Chicken'], [/mutton|मटन/i, 'Mutton'], [/\bfish\b|machh?li|मछली/i, 'Fish', ['fish']], [/\beggs?\b|\banda\b|अंडा|अंडे/i, 'Egg', ['egg']],
  [/\bdal\b|दाल/i, 'Dal'], [/rice|chawal|चावल/i, 'Rice'], [/bread|ब्रेड/i, 'Bread', ['gluten']], [/samosa|समोसा|समोसे/i, 'Samosa', ['gluten']], [/pulao|पुलाव/i, 'Pulao'],
];
const digits = (s) => s.replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));

/** Reads a spoken sentence without AI: numbers, dishes and "9 baje tak". */
export function parseSpeech(input, now = new Date()) {
  const s = digits(input);
  const items = [];
  const allergens = new Set();
  let rest = s;
  for (const [re, name, has = []] of DISHES) {
    if (!re.test(rest)) continue;
    items.push({ name });
    has.forEach((a) => allergens.add(a));
    rest = rest.replace(re, ' ');
  }
  const people = s.match(/(\d{1,4})\s*(?:\+\s*)?(?:log(?:on|o)?|aadmi|people|persons?|servings?|plates?|meals?|लोग(?:ों)?|आदमी|प्लेट|थाली|थालियाँ)/i);
  const kg = s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|किलो)/i);
  const nonveg = /non[\s-]?veg|chicken|mutton|fish|machh?li|चिकन|मटन|मछली|मांसाहारी/i.test(s);
  const egg = /\beggs?\b|\banda\b|अंडा|अंडे/i.test(s);

  const t = s.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(baje|बजे|o'?clock|am|pm)/i);
  let pickupTime;
  if (t && Number(t[1]) <= 23) {
    let h = Number(t[1]);
    const min = t[2] ?? '00';
    if (/pm/i.test(t[3]) && h < 12) h += 12;
    else if (/am/i.test(t[3]) && h === 12) h = 0;
    else if (!/am|pm/i.test(t[3]) && h <= 12) {
      // "9 baje" names no half of the day, so take whichever comes next.
      if (/subah|सुबह|morning/i.test(s)) h %= 12;
      else if (/shaam|sham|raat|शाम|रात|evening|night/i.test(s)) h = h === 12 ? 0 : h + (h < 12 ? 12 : 0);
      else h = [h % 12, (h % 12) + 12].sort((a, b) => nextIstTime(`${a}:${min}`, now) - nextIstTime(`${b}:${min}`, now))[0];
    }
    pickupTime = `${String(h).padStart(2, '0')}:${min}`;
  }
  return {
    title: items.length ? items.map((i) => i.name).join(', ') : undefined,
    items,
    servings: people ? Number(people[1]) : undefined,
    quantityKg: kg ? Number(kg[1]) : undefined,
    foodType: nonveg ? 'nonveg' : egg ? 'egg' : items.length ? 'veg' : undefined,
    allergens: [...allergens],
    pickupTime,
  };
}

/** Adds real dates, so the browser does not have to know India's clock. */
export function withTimes(e, now = new Date()) {
  const { pickupTime, ...rest } = e;
  const pickupUntil = pickupTime && nextIstTime(pickupTime, now);
  return { ...rest, ...(pickupUntil && { pickupUntil }), ...(e.safeHours && { safeUntil: new Date(now.getTime() + e.safeHours * HOUR) }) };
}
