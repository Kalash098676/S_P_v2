const IST = 'Asia/Kolkata';
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** Calendar day in India as YYYY-MM-DD. */
export const istDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(d);
export const istDayStart = (d = new Date()) => new Date(`${istDay(d)}T00:00:00+05:30`);
export const istMonthStart = (d = new Date()) => new Date(`${istDay(d).slice(0, 7)}-01T00:00:00+05:30`);
