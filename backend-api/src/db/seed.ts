import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './index';

async function seed() {
  const client = await pool.connect();

  try {
    console.log('Starting PPSN seed...');

    await client.query('BEGIN');

    // 1) Create demo tenant if not exists
    const tenantName = 'PPSN Demo Tenant';

    const tenantRes = await client.query(
      'SELECT id FROM tenants WHERE name = $1',
      [tenantName]
    );

    let tenantId: string;

    if (tenantRes.rowCount === 0) {
      const insertTenant = await client.query(
        `INSERT INTO tenants (name, config, billing_plan)
         VALUES ($1, $2, $3) RETURNING id`,
        [tenantName, JSON.stringify({ demo: true }), 'demo']
      );
      tenantId = insertTenant.rows[0].id;
      console.log('Created demo tenant with id:', tenantId);
    } else {
      tenantId = tenantRes.rows[0].id;
      console.log('Demo tenant already exists with id:', tenantId);
    }

    // 2) Create demo admin user if not exists
    const adminEmail = 'admin@ppsn.local';
    const adminPasswordPlain = 'ChangeMe123!';

    const userRes = await client.query(
      'SELECT id FROM users WHERE tenant_id = $1 AND email = $2',
      [tenantId, adminEmail]
    );

    if (userRes.rowCount === 0) {
      const passwordHash = await bcrypt.hash(adminPasswordPlain, 10);

      const insertUser = await client.query(
        `INSERT INTO users (tenant_id, email, password_hash, display_name, role, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [tenantId, adminEmail, passwordHash, 'Demo Admin', 'admin', true]
      );

      console.log('Created demo admin user:', insertUser.rows[0].id);
      console.log('Login email:', adminEmail);
      console.log('Login password:', adminPasswordPlain);
    } else {
      console.log('Demo admin user already exists.');
    }

    await client.query('COMMIT');
    console.log('Seed complete.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed error:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    process.exit();
  }
}

seed();
