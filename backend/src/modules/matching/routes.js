import { Router } from 'express';
import { Offer } from '../../models/index.js';
import { authenticate, requireApproved, requireRole } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { roundCoords } from '../../utils/geo.js';
import { acceptOffer, declineOffer } from './service.js';

export const offersRouter = Router();
offersRouter.use(authenticate, requireRole('ngo', 'volunteer'), requireApproved);

offersRouter.get('/', async (req, res) => {
  const offers = await Offer.find({ recipient: req.user._id, status: 'pending', expiresAt: { $gt: new Date() } })
    .sort('expiresAt')
    .populate({ path: 'donation', select: 'title photos servings quantityKg foodType allergens pickupFrom pickupUntil safeUntil expiresAt city location notes donor ngo fridge', populate: [{ path: 'donor', select: 'name donorType trustScore' }, { path: 'ngo', select: 'name ngo.orgName' }, { path: 'fridge', select: 'name' }] })
    .lean();
  res.json({
    offers: offers.filter((o) => o.donation).map(({ donation: d, ...o }) => {
      // The exact address is shared only after the offer is accepted.
      const [lng, lat] = roundCoords(d.location.coordinates);
      return {
        id: String(o._id), kind: o.kind, score: o.score, breakdown: o.breakdown, distanceKm: o.distanceKm, expiresAt: o.expiresAt, createdAt: o.createdAt,
        donation: {
          id: String(d._id), title: d.title, photos: d.photos, servings: d.servings, quantityKg: d.quantityKg, foodType: d.foodType, allergens: d.allergens,
          pickupFrom: d.pickupFrom, pickupUntil: d.pickupUntil, safeUntil: d.safeUntil, expiresAt: d.expiresAt, createdAt: o.createdAt, city: d.city, notes: d.notes, lng, lat,
          donor: { name: d.donor?.name, type: d.donor?.donorType, trustScore: d.donor?.trustScore },
          dropTo: d.ngo?.ngo?.orgName ?? d.ngo?.name ?? d.fridge?.name,
        },
      };
    }),
  });
});

offersRouter.post('/:id/accept', validate({ params: idParam }), async (req, res) => {
  const d = await acceptOffer(req.valid.params.id, req.user);
  res.json({ donationId: String(d._id), status: d.status });
});
offersRouter.post('/:id/decline', validate({ params: idParam }), async (req, res) => {
  await declineOffer(req.valid.params.id, req.user);
  res.json({ ok: true });
});
