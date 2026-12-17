import { useEffect, useRef } from 'react';
import lottie from 'lottie-web/build/player/lottie_light';
import { prefersReducedMotion } from '@/lib/device.js';

const still = (k) => ({ a: 0, k });
const ease = { i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } };
const loop = (a, b) => ({ a: 1, k: [{ t: 0, s: a, ...ease }, { t: 60, s: b, ...ease }, { t: 120, s: a }] });
const tr = { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) };
const stroke = (c, w) => ({ ty: 'st', c: still(c), o: still(100), w: still(w), lc: 2, lj: 2 });
const layer = (ind, ks, shapes) => ({ ddd: 0, ind, ty: 4, nm: `l${ind}`, sr: 1, ks: { o: still(100), r: still(0), p: still([100, 100, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]), ...ks }, ao: 0, shapes: [{ ty: 'gr', it: [...shapes, tr] }], ip: 0, op: 120, st: 0, bm: 0 });
const steam = (ind, x, lag) => layer(ind, { p: { a: 1, k: [{ t: 0, s: [x, 78 - lag, 0], ...ease }, { t: 120, s: [x, 56 - lag, 0] }] }, o: { a: 1, k: [{ t: 0, s: [0], ...ease }, { t: 45, s: [90], ...ease }, { t: 120, s: [0] }] } }, [
  { ty: 'sh', ks: still({ i: [[0, 0], [-6, 6], [0, 0]], o: [[6, -6], [0, 0], [0, 0]], v: [[0, 12], [0, 0], [0, -12]], c: false }) },
  stroke([0.96, 0.65, 0.14, 1], 4),
]);

/** A bowl with rising steam, drawn in code so there is no file to download. */
const data = {
  v: '5.7.0', fr: 30, ip: 0, op: 120, w: 200, h: 200, nm: 'plate', ddd: 0, assets: [],
  layers: [
    steam(1, 82, 0), steam(2, 100, 6), steam(3, 118, 0),
    layer(4, { p: loop([100, 112, 0], [100, 108, 0]) }, [
      { ty: 'sh', ks: still({ i: [[0, 0], [0, 0], [28, 0], [0, 28]], o: [[0, 0], [0, 28], [-28, 0], [0, 0]], v: [[-50, 0], [50, 0], [0, 46], [-50, 0]], c: true }) },
      { ty: 'fl', c: still([0.3, 0.74, 0.52, 1]), o: still(100), r: 1 },
    ]),
    layer(5, { p: still([100, 168, 0]), s: loop([100, 100, 100], [92, 100, 100]) }, [
      { ty: 'el', p: still([0, 0]), s: still([96, 10]) },
      { ty: 'fl', c: still([0.5, 0.6, 0.54, 1]), o: still(25), r: 1 },
    ]),
  ],
};

export default function PlateLottie() {
  const ref = useRef(null);
  useEffect(() => {
    const still1 = prefersReducedMotion();
    const anim = lottie.loadAnimation({ container: ref.current, renderer: 'svg', loop: !still1, autoplay: !still1, animationData: structuredClone(data) });
    if (still1) anim.goToAndStop(45, true);
    return () => anim.destroy();
  }, []);
  return <div ref={ref} className="size-full" />;
}
