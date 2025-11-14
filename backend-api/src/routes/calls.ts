import { Router } from 'express';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth';
import { createCall, listCalls } from '../calls/service';

const router = Router();

/**
 * POST /api/v1/tenants/:tid/calls
 * Body: { priority, type, description, postalCode?, lat, lng }
 */
router.post('/:tid/calls', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { tid } = req.params;

    if (!req.user) {
      return res.status(401).json({ error: 'not_authenticated' });
    }

    // Ensure token tenant matches route tenant
    if (req.user.tenantId !== tid) {
      return res.status(403).json({ error: 'tenant_mismatch' });
    }

    const { priority, type, description, postalCode, lat, lng } = req.body || {};

    if (!priority || !type || !description || lat === undefined || lng === undefined) {
      return res.status(400).json({
        error: 'missing_required_fields',
        required: ['priority', 'type', 'description', 'lat', 'lng']
      });
    }

    const call = await createCall(tid, req.user.sub, {
      priority: String(priority),
      type: String(type),
      description: String(description),
      postalCode: postalCode ? String(postalCode) : undefined,
      lat: Number(lat),
      lng: Number(lng)
    });

    return res.json({ call });
  } catch (err) {
    console.error('Create call error:', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /api/v1/tenants/:tid/calls?status=open
 */
router.get('/:tid/calls', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { tid } = req.params;
    const status = (req.query.status as string) || 'open';

    if (!req.user) {
      return res.status(401).json({ error: 'not_authenticated' });
    }

    if (req.user.tenantId !== tid) {
      return res.status(403).json({ error: 'tenant_mismatch' });
    }

    const calls = await listCalls(tid, status);

    return res.json({ calls });
  } catch (err) {
    console.error('List calls error:', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
