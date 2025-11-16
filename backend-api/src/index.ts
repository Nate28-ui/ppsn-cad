import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { pool } from './db';
import { authRouter } from './auth/routes';
import callsRouter from './routes/calls';
import unitsRouter from './routes/units';
import civRouter from "./civ/routes";

dotenv.config();

const app = express();

app.use(express.json());
app.use(cors());
app.use(helmet());

app.use(express.static(path.join(__dirname, "../public")));

app.get("/admin", (_req, res) => {
  res.sendFile(path.join(__dirname, "../public/admin.html"));
});

// Health check endpoint
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      db: 'connected'
    });
  } catch (err) {
    console.error('DB health error:', err);
    res.status(500).json({
      status: 'error',
      db: 'failed'
    });
  }
});

// Dev-only admin units endpoint (no auth) for building the UI
app.get('/api/admin/units-dev', async (_req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        id,
        callsign,
        badge,
        status,
        last_seen_at,
        lat,
        lng
      FROM units
      WHERE tenant_id = $1
      ORDER BY callsign
      `,
      [1] // hard-coded tenant 1 for now
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Admin units-dev error:', err);
    res.status(500).json({ error: 'Failed to load units' });
  }
});

// Dev-only endpoint to update unit status
app.patch('/api/admin/units-dev/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body as { status?: string };

  // basic validation
  const allowedStatuses = ['available', 'enroute', 'onscene', 'busy'];

  if (!status || !allowedStatuses.includes(status)) {
    return res.status(400).json({
      error: 'Invalid status',
      allowedStatuses,
    });
  }

  try {
    const result = await pool.query(
      `
      UPDATE units
      SET status = $1,
          last_seen_at = NOW()
      WHERE id = $2
      RETURNING id, callsign, badge, status, last_seen_at, lat, lng
      `,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Unit not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Admin units-dev PATCH error:', err);
    res.status(500).json({ error: 'Failed to update unit status' });
  }
});

// Auth
app.use('/api/v1/auth', authRouter);

// CAD calls routes
app.use('/api/v1/tenants', callsRouter);

// Units routes
app.use('/api/v1/tenants', unitsRouter);

// Civ routes
app.use("/api/v1/civ", civRouter);

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`PPSN backend running on http://localhost:${port}`);
  console.log(`Admin UI: http://localhost:${port}/admin`);
});
