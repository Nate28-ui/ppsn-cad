-- 008_civ_vehicles.sql
-- Vehicles linked to civilian characters

CREATE TABLE IF NOT EXISTS civ_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  tenant_id integer NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES civ_characters(id) ON DELETE CASCADE,

  plate text NOT NULL,
  model text NOT NULL,
  color text,

  is_registered boolean NOT NULL DEFAULT true,
  is_insured boolean NOT NULL DEFAULT true,

  officer_notes text,

  created_at timestamptz NOT NULL DEFAULT now()
);

-- Make sure plates are unique per tenant (optional but nice)
CREATE UNIQUE INDEX IF NOT EXISTS civ_vehicles_tenant_plate_idx
  ON civ_vehicles (tenant_id, plate);