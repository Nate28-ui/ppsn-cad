import { pool } from '../db';

export interface CreateUnitInput {
  badge: string;
  callsign: string;
  status?: string;
}

export async function createUnit(
  tenantId: string,
  data: CreateUnitInput
) {
  const { badge, callsign, status = 'off_duty' } = data;

  const result = await pool.query(
    `
    INSERT INTO units (
      tenant_id,
      badge,
      callsign,
      status,
      last_seen_at
    ) VALUES (
      $1, $2, $3, $4, NOW()
    )
    RETURNING
      id,
      badge,
      callsign,
      status,
      last_seen_at
    `,
    [tenantId, badge, callsign, status]
  );

  return result.rows[0];
}

export async function listUnits(tenantId: string) {
  const result = await pool.query(
    `
    SELECT
      id,
      badge,
      callsign,
      status,
      ST_X(location::geometry) AS lng,
      ST_Y(location::geometry) AS lat,
      last_seen_at
    FROM units
    WHERE tenant_id = $1
    ORDER BY callsign
    `,
    [tenantId]
  );

  return result.rows;
}

export interface UpdateUnitStatusInput {
  status: string;
  lat?: number;
  lng?: number;
}

export async function updateUnitStatus(
  tenantId: string,
  unitId: string,
  data: UpdateUnitStatusInput
) {
  const { status, lat, lng } = data;

  // If we got coordinates, update location too
  if (lat !== undefined && lng !== undefined) {
    const result = await pool.query(
      `
      UPDATE units
      SET
        status = $3,
        location = ST_SetSRID(
          ST_MakePoint($4::double precision, $5::double precision),
          4326
        )::geometry,
        last_seen_at = NOW()
      WHERE tenant_id = $1
        AND id = $2
      RETURNING
        id,
        badge,
        callsign,
        status,
        ST_X(location::geometry) AS lng,
        ST_Y(location::geometry) AS lat,
        last_seen_at
      `,
      [
        tenantId,
        unitId,
        status,
        lng,
        lat
      ]
    );

    return result.rows[0] || null;
  }

  // No coordinates passed, just update status + last_seen_at
  const result = await pool.query(
    `
    UPDATE units
    SET
      status = $3,
      last_seen_at = NOW()
    WHERE tenant_id = $1
      AND id = $2
    RETURNING
      id,
      badge,
      callsign,
      status,
      ST_X(location::geometry) AS lng,
      ST_Y(location::geometry) AS lat,
      last_seen_at
    `,
    [
      tenantId,
      unitId,
      status
    ]
  );

  return result.rows[0] || null;
}
