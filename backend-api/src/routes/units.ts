import { Router } from 'express';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth';
import { createUnit, listUnits, updateUnitStatus } from '../units/service';

const router = Router();

/**
 * POST /api/v1/tenants/:tid/units
 * Body: { badge, callsign, status? }
 */
router.post('/:tid/units', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { tid } = req.params;

    if (!req.user) {
      return res.status(401).json({ error: 'not_authenticated' });
    }

    if (req.user.tenantId !== tid) {
      return res.status(403).json({ error: 'tenant_mismatch' });
    }

    const { badge, callsign, status } = req.body || {};

    if (!badge || !callsign) {
      return res.status(400).json({
        error: 'missing_required_fields',
        required: ['badge', 'callsign']
      });
    }

    const unit = await createUnit(tid, {
      badge: String(badge),
      callsign: String(callsign),
      status: status ? String(status) : undefined
    });

    return res.json({ unit });
  } catch (err) {
    console.error('Create unit error:', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /api/v1/tenants/:tid/units
 */
router.get('/:tid/units', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { tid } = req.params;

    if (!req.user) {
      return res.status(401).json({ error: 'not_authenticated' });
    }

    if (req.user.tenantId !== tid) {
      return res.status(403).json({ error: 'tenant_mismatch' });
    }

    const units = await listUnits(tid);

    return res.json({ units });
  } catch (err) {
    console.error('List units error:', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * PATCH /api/v1/tenants/:tid/units/:unitId
 * Body: { status, lat?, lng? }
 */
router.patch('/:tid/units/:unitId', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { tid, unitId } = req.params;
    const { status, lat, lng } = req.body || {};

    if (!req.user) {
      return res.status(401).json({ error: 'not_authenticated' });
    }

    if (req.user.tenantId !== tid) {
      return res.status(403).json({ error: 'tenant_mismatch' });
    }

    if (!status) {
      return res.status(400).json({
        error: 'missing_required_fields',
        required: ['status']
      });
    }

    const updated = await updateUnitStatus(tid, unitId, {
      status: String(status),
      lat: typeof lat === 'number' ? lat : lat !== undefined ? Number(lat) : undefined,
      lng: typeof lng === 'number' ? lng : lng !== undefined ? Number(lng) : undefined
    });

    if (!updated) {
      return res.status(404).json({ error: 'unit_not_found' });
    }

    return res.json({ unit: updated });
  } catch (err) {
    console.error('Update unit error:', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
