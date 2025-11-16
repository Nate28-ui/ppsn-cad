import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db";

export const authRouter = Router();

export interface AuthenticatedUser {
  id: string;
  tenantId: number;
  email: string;
  displayName: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";

interface JwtPayload {
  sub: string; // user id
  tenantId: number;
}

export interface AuthedRequest extends Request {
  user?: JwtPayload;
}

// Small helper to generate JWT for a user
function signToken(userId: string, tenantId: number) {
  const payload: JwtPayload = { sub: userId, tenantId };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "12h" });
}

// Middleware to require auth using Bearer token
export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization || "";
  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res
      .status(401)
      .json({ error: "Missing or invalid Authorization header" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.user = decoded;
    next();
  } catch (err) {
    console.error("JWT verify error", err);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

/**
 * POST /api/v1/auth/register
 * Body: { email, password, displayName }
 * NOTE: For now, this will auto-assign tenant_id = 1 and UHP department if available.
 */
authRouter.post(
  "/register",
  async (req: Request, res: Response): Promise<void> => {
    const { email, password, displayName } = req.body as {
      email?: string;
      password?: string;
      displayName?: string;
    };

    if (!email || !password || !displayName) {
      res
        .status(400)
        .json({ error: "email, password and displayName are required" });
      return;
    }

    try {
      const tenantId = 1; // TODO: later derive from hostname / config

      // Check if user already exists
      const existing = await pool.query(
        "SELECT id FROM users WHERE email = $1 AND tenant_id = $2",
        [email.toLowerCase(), tenantId]
      );

      if ((existing.rowCount ?? 0) > 0) {
        res
          .status(409)
          .json({ error: "User with that email already exists" });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const insertUser = await pool.query(
        `
        INSERT INTO users (tenant_id, email, password_hash, display_name)
        VALUES ($1, $2, $3, $4)
        RETURNING id, tenant_id, email, display_name, is_active, created_at
        `,
        [tenantId, email.toLowerCase(), passwordHash, displayName]
      );

      const user = insertUser.rows[0] as {
        id: string;
        tenant_id: number;
        email: string;
        display_name: string;
        is_active: boolean;
        created_at: string;
      };

        // Auto-link new users to the Civilian department by default
        await pool.query(
        `
          INSERT INTO user_departments (user_id, department_id, role)
        SELECT $1, d.id, 'civilian'
          FROM departments d
          WHERE d.tenant_id = $2 AND d.code = 'CIV'
          ON CONFLICT DO NOTHING
          `,
          [user.id, user.tenant_id]
        );

      const token = signToken(user.id, user.tenant_id);

      res.status(201).json({
        token,
        user: {
          id: user.id,
          tenantId: user.tenant_id,
          email: user.email,
          displayName: user.display_name,
          isActive: user.is_active,
          createdAt: user.created_at,
        },
      });
    } catch (err) {
      console.error("Register error", err);
      res.status(500).json({ error: "Failed to register user" });
    }
  }
);

/**
 * POST /api/v1/auth/login
 * Body: { email, password }
 */
authRouter.post(
  "/login",
  async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      res.status(400).json({ error: "email and password are required" });
      return;
    }

    try {
      const tenantId = 1; // TODO: derive from hostname later

      const result = await pool.query(
        `
        SELECT id, tenant_id, email, password_hash, display_name, is_active
        FROM users
        WHERE email = $1 AND tenant_id = $2
        `,
        [email.toLowerCase(), tenantId]
      );

      if ((result.rowCount ?? 0) === 0) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const user = result.rows[0] as {
        id: string;
        tenant_id: number;
        email: string;
        password_hash: string;
        display_name: string;
        is_active: boolean;
      };

      if (!user.is_active) {
        res.status(403).json({ error: "User is disabled" });
        return;
      }

      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const token = signToken(user.id, user.tenant_id);

      res.json({
        token,
        user: {
          id: user.id,
          tenantId: user.tenant_id,
          email: user.email,
          displayName: user.display_name,
          isActive: user.is_active,
        },
      });
    } catch (err) {
      console.error("Login error", err);
      res.status(500).json({ error: "Failed to login" });
    }
  }
);

/**
 * GET /api/v1/auth/me
 * Header: Authorization: Bearer <token>
 */
authRouter.get(
  "/me",
  requireAuth,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }

    try {
      const result = await pool.query(
        `
        SELECT
          u.id,
          u.tenant_id,
          u.email,
          u.display_name,
          u.is_active,
          u.created_at,
          json_agg(
            json_build_object(
              'id', d.id,
              'name', d.name,
              'code', d.code,
              'role', ud.role
            )
          ) FILTER (WHERE d.id IS NOT NULL) AS departments
        FROM users u
        LEFT JOIN user_departments ud ON ud.user_id = u.id
        LEFT JOIN departments d ON d.id = ud.department_id
        WHERE u.id = $1 AND u.tenant_id = $2
        GROUP BY u.id
        `,
        [req.user.sub, req.user.tenantId]
      );

      if ((result.rowCount ?? 0) === 0) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const row = result.rows[0];

      res.json({
        id: row.id,
        tenantId: row.tenant_id,
        email: row.email,
        displayName: row.display_name,
        isActive: row.is_active,
        createdAt: row.created_at,
        departments: row.departments || [],
      });
    } catch (err) {
      console.error("Me error", err);
      res.status(500).json({ error: "Failed to load current user" });
    }
  }
);