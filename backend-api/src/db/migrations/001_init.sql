-- Enable useful extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS citext;

-- Tenants
CREATE TABLE IF NOT EXISTS tenants (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(255) NOT NULL,
    config          JSONB        NOT NULL DEFAULT '{}'::jsonb,
    billing_plan    VARCHAR(64)  NOT NULL DEFAULT 'free',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Users
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email           CITEXT      NOT NULL,
    password_hash   TEXT        NOT NULL,
    display_name    VARCHAR(255) NOT NULL,
    role            VARCHAR(32)  NOT NULL,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_tenant_email_uidx
  ON users (tenant_id, email);

-- Units
CREATE TABLE IF NOT EXISTS units (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    badge           VARCHAR(64)   NOT NULL,
    callsign        VARCHAR(64)   NOT NULL,
    status          VARCHAR(32)   NOT NULL DEFAULT 'off_duty',
    location        GEOMETRY(POINT, 4326),
    last_seen_at    TIMESTAMPTZ,
    shift_started_at TIMESTAMPTZ,
    shift_ended_at   TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS units_tenant_callsign_uidx
  ON units (tenant_id, callsign);

CREATE INDEX IF NOT EXISTS units_location_gix
  ON units
  USING GIST (location);

-- Calls
CREATE TABLE IF NOT EXISTS calls (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    status          VARCHAR(32)   NOT NULL DEFAULT 'new',
    priority        VARCHAR(16)   NOT NULL DEFAULT 'normal',
    type            VARCHAR(32)   NOT NULL DEFAULT '911',
    created_by      UUID          REFERENCES users(id),
    location        GEOGRAPHY(POINT, 4326),
    postal_code     VARCHAR(16),
    description     TEXT          NOT NULL,
    caller_name     VARCHAR(255),
    caller_number   VARCHAR(32),
    assigned_units  JSONB         NOT NULL DEFAULT '[]'::jsonb,
    attachments     JSONB         NOT NULL DEFAULT '[]'::jsonb,
    metadata        JSONB         NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS calls_tenant_status_idx
  ON calls (tenant_id, status);

CREATE INDEX IF NOT EXISTS calls_location_gix
  ON calls
  USING GIST (location);
