import { Router, Response } from "express";
import { pool } from "../db";
import { requireAuth, AuthedRequest } from "../auth/routes";

const civRouter = Router();

/**
 * GET /api/v1/civ/characters
 * Returns all civilian characters for the currently authenticated user.
 */
civRouter.get(
  "/characters",
  requireAuth,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }

    const userId = req.user.sub;
    const tenantId = req.user.tenantId;

    try {
      const result = await pool.query(
        `
        SELECT
          id,
          first_name,
          last_name,
          dob,
          sex,
          is_active
        FROM civ_characters
        WHERE tenant_id = $1
          AND user_id = $2
        ORDER BY last_name, first_name
        `,
        [tenantId, userId]
      );

      const characters = result.rows.map((row) => ({
        id: row.id,
        firstName: row.first_name,
        lastName: row.last_name,
        dob: row.dob,
        sex: row.sex,
        isActive: row.is_active,
      }));

      res.json(characters);
    } catch (err) {
      console.error("GET /civ/characters error", err);
      res.status(500).json({ error: "Failed to load civilian characters" });
    }
  }
);

/**
 * POST /api/v1/civ/characters
 * Creates a new civilian character for the current user.
 */
civRouter.post(
  "/characters",
  requireAuth,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }

    const userId = req.user.sub;
    const tenantId = req.user.tenantId;

    const {
      firstName,
      lastName,
      dob,        // expect "YYYY-MM-DD"
      sex,
      heightCm,
      weightKg,
      hairColor,
      eyeColor,
      address,
      phone,
    } = req.body || {};

    // Basic validation
    if (!firstName || !lastName || !dob) {
      res.status(400).json({
        error: "firstName, lastName, and dob are required",
      });
      return;
    }

    try {
      const result = await pool.query(
        `
        INSERT INTO civ_characters (
          tenant_id,
          user_id,
          first_name,
          last_name,
          middle_name,
          dob,
          sex,
          height_cm,
          weight_kg,
          hair_color,
          eye_color,
          address,
          phone,
          is_active
        )
        VALUES (
          $1, $2,
          $3, $4, NULL,
          $5, $6,
          $7, $8,
          $9, $10,
          $11, $12,
          FALSE
        )
        RETURNING
          id,
          first_name,
          last_name,
          dob,
          sex,
          is_active
        `,
        [
          tenantId,
          userId,
          firstName,
          lastName,
          dob,
          sex || null,
          heightCm || null,
          weightKg || null,
          hairColor || null,
          eyeColor || null,
          address || null,
          phone || null,
        ]
      );

      const row = result.rows[0];

      res.status(201).json({
        id: row.id,
        firstName: row.first_name,
        lastName: row.last_name,
        dob: row.dob,
        sex: row.sex,
        isActive: row.is_active,
      });
    } catch (err) {
      console.error("POST /civ/characters error", err);
      res.status(500).json({ error: "Failed to create civilian character" });
    }
  }
);

/**
 * GET /api/v1/civ/vehicles
 * Returns vehicles for all of the current user's characters.
 */
civRouter.get(
  "/vehicles",
  requireAuth,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }

    const userId = req.user.sub;
    const tenantId = req.user.tenantId;

    try {
      const result = await pool.query(
        `
        SELECT
          v.id,
          v.plate,
          v.model,
          v.color,
          v.is_registered,
          v.is_insured,
          v.officer_notes,
          v.created_at,
          c.id AS character_id,
          c.first_name,
          c.last_name
        FROM civ_vehicles v
        INNER JOIN civ_characters c
          ON v.character_id = c.id
        WHERE v.tenant_id = $1
          AND c.user_id = $2
        ORDER BY v.created_at DESC
        `,
        [tenantId, userId]
      );

      const vehicles = result.rows.map((row) => ({
        id: row.id,
        plate: row.plate,
        model: row.model,
        color: row.color,
        registered: row.is_registered,
        insured: row.is_insured,
        officerNotes: row.officer_notes,
        createdAt: row.created_at,
        character: {
          id: row.character_id,
          firstName: row.first_name,
          lastName: row.last_name,
        },
      }));

      res.json(vehicles);
    } catch (err) {
      console.error("GET /civ/vehicles error", err);
      res.status(500).json({ error: "Failed to load vehicles" });
    }
  }
);

/**
 * POST /api/v1/civ/vehicles
 * Creates a vehicle linked to one of the current user's characters.
 */
civRouter.post(
  "/vehicles",
  requireAuth,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }

    const userId = req.user.sub;
    const tenantId = req.user.tenantId;

    const {
      characterId,
      plate,
      model,
      color,
      registered,
      insured,
      officerNotes,
    } = req.body || {};

    if (!characterId || !plate || !model) {
      res.status(400).json({
        error: "characterId, plate, and model are required",
      });
      return;
    }

    try {
      // Make sure the character belongs to this user + tenant
      const characterCheck = await pool.query(
        `
        SELECT id
        FROM civ_characters
        WHERE id = $1
          AND user_id = $2
          AND tenant_id = $3
        `,
        [characterId, userId, tenantId]
      );

      if (characterCheck.rowCount === 0) {
        res.status(403).json({ error: "Character not found for this user" });
        return;
      }

      const result = await pool.query(
        `
        INSERT INTO civ_vehicles (
          tenant_id,
          character_id,
          plate,
          model,
          color,
          is_registered,
          is_insured,
          officer_notes
        )
        VALUES (
          $1, $2,
          $3, $4, $5,
          COALESCE($6, true),
          COALESCE($7, true),
          $8
        )
        RETURNING
          id,
          plate,
          model,
          color,
          is_registered,
          is_insured,
          officer_notes,
          created_at
        `,
        [
          tenantId,
          characterId,
          plate,
          model,
          color || null,
          registered,
          insured,
          officerNotes || null,
        ]
      );

      const row = result.rows[0];

      res.status(201).json({
        id: row.id,
        plate: row.plate,
        model: row.model,
        color: row.color,
        registered: row.is_registered,
        insured: row.is_insured,
        officerNotes: row.officer_notes,
        createdAt: row.created_at,
      });
    } catch (err) {
      console.error("POST /civ/vehicles error", err);
      res.status(500).json({ error: "Failed to create vehicle" });
    }
  }
);


export default civRouter;