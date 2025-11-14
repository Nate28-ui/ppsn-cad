import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { pool } from '../db';

interface UserRow {
  id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  display_name: string;
  role: string;
  is_active: boolean;
}

const JWT_TTL = '12h'; // token lifetime

export async function authenticateUser(email: string, password: string) {
  const client = await pool.connect();
  try {
    const result = await client.query<UserRow>(
      `SELECT id, tenant_id, email, password_hash, display_name, role, is_active
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rowCount === 0) {
      return null;
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return null;
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return null;
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET not set');
    }

    const payload = {
      sub: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      email: user.email,
      displayName: user.display_name
    };

    const token = jwt.sign(payload, jwtSecret, {
      expiresIn: JWT_TTL
    });

    return {
      token,
      user: {
        id: user.id,
        tenantId: user.tenant_id,
        email: user.email,
        displayName: user.display_name,
        role: user.role
      }
    };
  } finally {
    client.release();
  }
}
