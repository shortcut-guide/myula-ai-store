-- DB-T04 genres
CREATE TABLE genres (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, public_id UUID NOT NULL DEFAULT gen_random_uuid(), name VARCHAR(120) NOT NULL, slug VARCHAR(80) NOT NULL UNIQUE, description TEXT, status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','hidden')), created_by BIGINT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), version INT NOT NULL DEFAULT 0);
CREATE INDEX idx_genres_status_name ON genres (status, name);
