import { Router } from 'express';
import { authenticateUser } from '../auth/service';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

/**
 * POST /api/v1/auth/login
 * Body: { email, password }
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({
      error: 'email_and_password_required'
    });
  }

  try {
    const result = await authenticateUser(email, password);

    if (!result) {
      return res.status(401).json({
        error: 'invalid_credentials'
      });
    }

    return res.json({
      token: result.token,
      user: result.user
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({
      error: 'internal_error'
    });
  }
});

/**
 * GET /api/v1/auth/me
 * Requires: Authorization: Bearer <token>
 */
router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'not_authenticated' });
  }

  return res.json({
    user: req.user
  });
});

export default router;
