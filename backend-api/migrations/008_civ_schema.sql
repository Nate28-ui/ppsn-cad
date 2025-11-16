BEGIN;

-- 1) Core civilian characters
CREATE TABLE IF NOT EXISTS civ_characters (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id integer NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  first_name text NOT NULL,
  last_name text NOT NULL,
  middle_name text,
  dob date NOT NULL,
  sex text,
  height_cm integer,
  weight_kg integer,
  hair_color text,
  eye_color text,
  address text,
  phone text,

  is_active boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_civ_characters_tenant_user
  ON civ_characters (tenant_id, user_id);

CREATE INDEX IF NOT EXISTS idx_civ_characters_name
  ON civ_characters (tenant_id, last_name, first_name);

-- 2) Licenses for a character
CREATE TABLE IF NOT EXISTS civ_licenses (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id integer NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES civ_characters(id) ON DELETE CASCADE,

  type text NOT NULL,   -- e.g. DRIVER, MOTORCYCLE, CDL, CCW
  class text,           -- e.g. C, M, A
  status text NOT NULL, -- VALID, SUSPENDED, REVOKED, EXPIRED

  issue_date date,
  expiry_date date,
  notes text,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE civ_licenses
  ADD CONSTRAINT civ_licenses_status_check
  CHECK (status IN ('VALID', 'SUSPENDED', 'REVOKED', 'EXPIRED'));

CREATE INDEX IF NOT EXISTS idx_civ_licenses_character
  ON civ_licenses (tenant_id, character_id);

-- 3) Vehicles registered to a character
CREATE TABLE IF NOT EXISTS civ_vehicles (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id integer NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES civ_characters(id) ON DELETE CASCADE,

  plate text NOT NULL,
  make text NOT NULL,
  model text NOT NULL,
  year integer,
  color text,
  type text, -- sedan, suv, pickup, motorcycle, etc.

  registration_status text NOT NULL DEFAULT 'VALID',   -- VALID, EXPIRED, SUSPENDED
  insurance_status text NOT NULL DEFAULT 'INSURED',    -- INSURED, UNINSURED, UNKNOWN

  is_stolen boolean NOT NULL DEFAULT false,
  flags text,  -- e.g. "BOLO: prior hit & run"
  notes text,  -- general notes

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE civ_vehicles
  ADD CONSTRAINT civ_vehicles_registration_status_check
  CHECK (registration_status IN ('VALID', 'EXPIRED', 'SUSPENDED'));

ALTER TABLE civ_vehicles
  ADD CONSTRAINT civ_vehicles_insurance_status_check
  CHECK (insurance_status IN ('INSURED', 'UNINSURED', 'UNKNOWN'));

-- Each plate must be unique per tenant
CREATE UNIQUE INDEX IF NOT EXISTS idx_civ_vehicles_tenant_plate
  ON civ_vehicles (tenant_id, plate);

CREATE INDEX IF NOT EXISTS idx_civ_vehicles_character
  ON civ_vehicles (tenant_id, character_id);

-- 4) Officer notes on characters
CREATE TABLE IF NOT EXISTS civ_character_notes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id integer NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES civ_characters(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE SET NULL,

  title text NOT NULL,       -- short summary, e.g. "MVC, report #2025-073"
  body text NOT NULL,        -- full detail
  related_report_number text,
  related_call_id uuid,      -- optional, for future calls table
  is_officer_only boolean NOT NULL DEFAULT true,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_civ_character_notes_character
  ON civ_character_notes (tenant_id, character_id);

-- 5) Officer notes on vehicles
CREATE TABLE IF NOT EXISTS civ_vehicle_notes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id integer NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES civ_vehicles(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE SET NULL,

  title text NOT NULL,
  body text NOT NULL,
  related_report_number text,
  related_call_id uuid,
  is_officer_only boolean NOT NULL DEFAULT true,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_civ_vehicle_notes_vehicle
  ON civ_vehicle_notes (tenant_id, vehicle_id);

COMMIT;