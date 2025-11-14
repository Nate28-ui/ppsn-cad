import { pool } from '../db';

export interface CreateCallInput {
  priority: string;      // e.g. "1", "2", "3" or "low/med/high"
  type: string;          // e.g. "911", "311", "traffic", etc.
  description: string;
  postalCode?: string;
  lat: number;
  lng: number;
}

export async function createCall(
  tenantId: string,
  userId: string,
  data: CreateCallInput
) {
  const { priority, type, description, postalCode, lat, lng } = data;

  const result = await pool.query(
    `
    INSERT INTO calls (
      tenant_id,
      status,
      priority,
      type,
      description,
      postal_code,
      location,
      assigned_units,
      attachments,
      created_by,
      created_at,
      updated_at
    ) VALUES (
      $1,
      'open',
      $2,
      $3,
      $4,
      $5,
      ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography,
      '[]'::jsonb,
      '[]'::jsonb,
      $8,
      NOW(),
      NOW()
    )
    RETURNING
      id,
      status,
      priority,
      type,
      description,
      postal_code,
      created_at,
      updated_at
    `,
    [
      tenantId,
      priority,
      type,
      description,
      postalCode ?? null,
      lng,  // Note: lng = X
      lat,  // lat = Y
      userId
    ]
  );

  return result.rows[0];
}

export async function listCalls(tenantId: string, status: string) {
  const result = await pool.query(
    `
    SELECT
      id,
      status,
      priority,
      type,
      description,
      postal_code,
      ST_X(location::geometry) AS lng,
      ST_Y(location::geometry) AS lat,
      created_at,
      updated_at
    FROM calls
    WHERE tenant_id = $1
      AND status = $2
    ORDER BY created_at DESC
    `,
    [tenantId, status]
  );

  return result.rows;
}
