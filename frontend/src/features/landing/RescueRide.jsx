import { useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './rescue-ride.css';

const GROUND = 478;
const STARS = [[46, 112, 2], [92, 176, 1.5], [138, 92, 2.2], [196, 148, 1.6], [248, 60, 2], [284, 190, 1.5], [322, 108, 2.3], [352, 40, 1.6], [474, 34, 2], [492, 168, 1.6], [530, 110, 2.2], [566, 206, 1.8]];

/** A simple person standing at x. Children are drawn smaller. */
function Person({ x, size = 1, skin = '#b9774a', hair = '#2a1a14', top, wave, skirt }) {
  return (
    <g transform={`translate(${x} ${GROUND}) scale(${size})`}>
      {skirt
        ? <path d="M-13 0 L-9 -42 H9 L13 0Z" fill={skirt} />
        : <path d="M-6 0 V-30 M6 0 V-30" stroke="#33414a" strokeWidth="8" strokeLinecap="round" />}
      <rect x="-11" y="-66" width="22" height="36" rx="9" fill={top} />
      <path d="M-9 -58 L-17 -38" stroke={skin} strokeWidth="6" strokeLinecap="round" />
      <path className={wave ? 'ride-wave' : undefined} d={wave ? 'M9 -58 L20 -82' : 'M9 -58 L16 -38'} stroke={skin} strokeWidth="6" strokeLinecap="round" />
      <circle cy="-78" r="11" fill={skin} />
      <path d="M-11 -78 A11 11 0 0 1 11 -78 Q4 -84 -11 -78Z" fill={hair} />
      <path d="M-4 -74 Q0 -70 4 -74" stroke="#5c2f1c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </g>
  );
}

const Tree = ({ x, s = 1 }) => (
  <g transform={`translate(${x} ${GROUND}) scale(${s})`}>
    <rect x="-5" y="-70" width="10" height="70" rx="4" fill="#4a3327" />
    <circle cx="-22" cy="-88" r="28" fill="#17694a" /><circle cx="22" cy="-92" r="30" fill="#1b7853" /><circle cy="-116" r="32" fill="#228a5f" />
  </g>
);

const Lamp = ({ x }) => (
  <g transform={`translate(${x} ${GROUND})`}>
    <path d="M28 -168 L-14 0 H70Z" fill="#ffd98a" opacity=".13" />
    <path d="M0 0 V-160 Q0 -174 14 -174 H30" stroke="#0c2a22" strokeWidth="5" fill="none" strokeLinecap="round" />
    <rect x="18" y="-176" width="22" height="8" rx="4" fill="#ffe9b0" />
  </g>
);

function House({ x, w, h, color, lit = [] }) {
  const cols = Math.floor((w - 16) / 34);
  return (
    <g transform={`translate(${x} ${GROUND - h})`}>
      <rect width={w} height={h} fill={color} /><rect x="-5" y="-8" width={w + 10} height="12" rx="3" fill="#0c3328" />
      {Array.from({ length: cols * Math.floor((h - 70) / 46) }, (_, i) => (
        <rect key={i} x={14 + (i % cols) * 34} y={20 + Math.floor(i / cols) * 46} width="20" height="26" rx="3" fill={lit.includes(i) ? '#ffcf7a' : '#123f33'} />
      ))}
      <rect x={w / 2 - 14} y={h - 46} width="28" height="46" rx="4" fill="#0f3328" />
    </g>
  );
}

function Skyline() {
  return (
    <svg viewBox="0 0 1080 560" className="ride-far" aria-hidden="true">
      <g fill="#215c4b">
        <path d="M0 478V352h52v-34h44v72h30v-96h58v60h36v124Z" />
        <path d="M250 478V360h22c0-44 26-62 48-82l4-22 4 22c22 20 48 38 48 82h22v118Z" />
        <path d="M232 478V300l7-16 7 16v178ZM408 478V300l7-16 7 16v178Z" />
        <path d="M440 478V338h64v-42h40v82h44v100Z" />
        <path d="M622 478V286h18v-16h124v16h18v192h-42v-92a38 38 0 0 0-76 0v92Z" />
        <path d="M800 478V344h46v-64h50v88h34v-44h60v34h90v120Z" />
      </g>
      <g fill="#ffcf7a" opacity=".55">{[[66, 336], [140, 314], [160, 344], [458, 356], [516, 316], [520, 350], [862, 300], [872, 336], [950, 346], [1010, 380]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="8" height="11" rx="1" />)}</g>
    </svg>
  );
}

function World() {
  return (
    <svg viewBox="0 0 1800 560" className="ride-world" aria-hidden="true">
      <rect y={GROUND} width="1800" height="82" fill="#16302a" /><rect y={GROUND} width="1800" height="7" fill="#3d6254" />
      <path d="M0 526H1800" stroke="#f3d9a0" strokeWidth="5" strokeDasharray="46 34" opacity=".6" />

      {/* The dhaba where the food is left over */}
      <rect x="14" y="262" width="204" height="216" rx="6" fill="#f5e3c3" />
      <rect x="26" y="274" width="180" height="40" rx="8" fill="#9c2f22" />
      <text x="116" y="303" textAnchor="middle" fontSize="27" fontWeight="800" fill="#ffe6ae">ढाबा</text>
      <rect x="36" y="346" width="132" height="74" fill="#ffc766" />
      <path d="M50 358h30M50 372h30" stroke="#b86d2a" strokeWidth="4" strokeLinecap="round" />
      <g>
        <rect x="104" y="376" width="38" height="46" rx="10" fill="#fff" /><circle cx="123" cy="366" r="13" fill="#b9774a" />
        <path d="M109 359c-9-12 2-19 8-15 4-9 16-7 17 0 9-2 13 9 3 15Z" fill="#fff" /><path d="M118 371q5 4 10 0" stroke="#5c2f1c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
      <path d="M50 420h40l-4-24H54Z" fill="#5b6a70" /><rect x="48" y="391" width="44" height="7" rx="3" fill="#7d8d94" />
      <g className="ride-steam" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round"><path d="M60 384q-7-9 0-18t0-18" /><path d="M72 384q-7-9 0-18t0-18" /><path d="M84 384q-7-9 0-18t0-18" /></g>
      <rect x="28" y="418" width="150" height="12" rx="4" fill="#8a4b28" /><rect x="34" y="430" width="138" height="48" fill="#c98a4b" />
      <g>{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${18 + i * 33} 318h33v22a16.5 13 0 0 1-33 0Z`} fill={i % 2 ? '#fff6e2' : '#f5a623'} />)}</g>

      <Lamp x={430} /><Tree x={520} />
      <House x={590} w={120} h={230} color="#1f5f4c" lit={[1, 5, 6]} /><House x={718} w={90} h={170} color="#2a7259" lit={[0, 3]} />
      <Tree x={862} s={0.85} /><Lamp x={920} />
      <House x={1000} w={126} h={250} color="#246550" lit={[0, 4, 8]} /><Tree x={1180} s={1.1} />
      <House x={1240} w={96} h={186} color="#2a7259" lit={[2]} /><Lamp x={1380} /><Tree x={1470} s={0.8} />

      {/* The shelter that is waiting for dinner */}
      <rect x="1606" y="246" width="220" height="232" fill="#e9dcc6" /><path d="M1590 250 1702 178 1826 250Z" fill="#12703f" />
      <path d="M1702 238c-18-12-15-27-6-27 4 0 6 4 6 4s2-4 6-4c9 0 12 15-6 27Z" fill="#ffd27a" />
      {[1628, 1712].map((x) => <g key={x}><rect x={x} y="280" width="56" height="54" rx="5" fill="#47584f" /><rect className="ride-lit" x={x} y="280" width="56" height="54" rx="5" fill="#ffcb66" /><path d={`M${x + 28} 280v54M${x} 307h56`} stroke="#8b7a5e" strokeWidth="4" /></g>)}
      <rect x="1712" y="378" width="62" height="100" rx="5" fill="#47584f" /><rect className="ride-lit" x="1712" y="378" width="62" height="100" rx="5" fill="#ffcb66" />
      <g className="ride-jump"><Person x={1612} size={0.78} top="#f5a623" wave /></g>
      <Person x={1658} size={1.08} top="#d8456b" skirt="#a72c52" wave />
      <g className="ride-jump ride-late"><Person x={1704} size={0.72} top="#4aa8e0" wave skin="#9a5f38" /></g>
      <g className="ride-hearts" fill="#ff6b6b">{[[1606, 384, 1], [1656, 362, 1.4], [1708, 390, 0.9]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0 10C-16-1-13-14-5-14c4 0 5 4 5 4s1-4 5-4c8 0 11 13-5 24Z" />)}</g>
    </svg>
  );
}

const Wheel = ({ x }) => (
  <g transform={`translate(${x} 457)`}><g className="ride-wheel">
    <circle r="21" fill="#10201b" /><circle r="11" fill="#c9d6cf" /><path d="M-11 0H11M0-11V11" stroke="#10201b" strokeWidth="3" />
  </g></g>
);

function Scooter() {
  return (
    <svg viewBox="0 0 600 560" className="ride-scooter" aria-hidden="true">
      <ellipse cx="296" cy="481" rx="92" ry="6" opacity=".35" />
      <g className="ride-wind" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".5"><path d="M128 376h54M96 412h74M140 446h44" /></g>
      <g className="ride-bob">
        <path d="M356 378 520 420V478H470Z" fill="#ffe7a6" opacity=".28" />
        <path d="M350 392 356 457" stroke="#9fb3a9" strokeWidth="7" strokeLinecap="round" />
        <path d="M216 452Q212 408 254 404H302Q310 430 298 452Z" fill="#22a06b" /><rect x="288" y="438" width="54" height="13" rx="5" fill="#17784f" />
        <path d="M332 450H346L356 376Q354 362 342 366Z" fill="#22a06b" /><rect x="246" y="394" width="60" height="12" rx="6" fill="#20302a" />
        <path d="M344 368 324 356" stroke="#20302a" strokeWidth="6" strokeLinecap="round" /><circle cx="356" cy="384" r="7" fill="#fff3cd" />
        <path d="M282 392 318 404 314 438H326" stroke="#2b3d58" strokeWidth="13" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M268 392Q264 340 290 332 308 336 302 392Z" fill="#f5a623" /><path d="M267 368H303" stroke="#fff3d0" strokeWidth="6" />
        <path d="M290 346 310 364 328 356" stroke="#d98912" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="298" cy="314" r="15" fill="#b9774a" /><path d="M280 316A18 18 0 0 1 315 308L300 312 296 324Q284 326 280 316Z" fill="#fff" /><path d="M303 321q4 3 7 0" stroke="#5c2f1c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M208 398H252" stroke="#9fb3a9" strokeWidth="5" strokeLinecap="round" />
      </g>
      <Wheel x={238} /><Wheel x={356} />
      <g className="ride-box">
        <rect x="206" y="352" width="46" height="43" rx="6" fill="#fff8e8" /><rect x="206" y="352" width="46" height="12" rx="5" fill="#f5a623" />
        <path d="M229 388c-14-9-12-19-5-19 4 0 5 3 5 3s1-3 5-3c7 0 9 10-5 19Z" fill="#12703f" />
      </g>
    </svg>
  );
}

/** The drawing itself. still: only the last picture, the food being handed over. */
export function RescueScene({ still }) {
  return (
    <div data-still={still || undefined} className="ride absolute inset-0 overflow-hidden">
      <svg viewBox="0 0 600 560" className="ride-sky" aria-hidden="true"><g fill="#fff6dc">
        {STARS.map(([x, y, r], i) => <circle key={x} className={i % 2 ? 'ride-stars' : undefined} cx={x} cy={y} r={r} opacity=".7" />)}
      </g></svg>
      <i className="ride-moon" />
      <Skyline /><World /><Scooter />
      <div className="ride-curtain" />
    </div>
  );
}

/** Looping story: a dhaba's extra food is packed, carried across the city and served. */
export function RescueRide() {
  const { t } = useTranslation();
  const ref = useRef(null);
  const inView = useInView(ref);
  const [paused, setPaused] = useState(false);
  const k = (s) => t(`landing.hero.ride.${s}`);
  return (
    <div ref={ref} data-paused={paused || !inView || undefined} className="ride-frame relative aspect-[4/3] max-h-[min(22rem,27svh)] min-h-48 w-full overflow-hidden rounded-[1.5rem] shadow-card lg:aspect-[60/56] lg:max-h-[min(34rem,70vh)] lg:rounded-[2rem]">
      <div role="img" aria-label={k('alt')} className="absolute inset-0"><RescueScene /></div>
      <div aria-hidden="true">{['pack', 'ride', 'serve'].map((s) => <p key={s} className={`ride-caption ride-${s}`}>{k(s)}</p>)}</div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={k(paused ? 'play' : 'pause')} className="absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-black/35 text-white transition-colors hover:bg-black/55 motion-reduce:hidden lg:top-3 lg:right-3">
        {paused ? <Play className="size-4.5" /> : <Pause className="size-4.5" />}
      </button>
    </div>
  );
}
