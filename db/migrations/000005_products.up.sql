-- DB-T05 products
CREATE TABLE products (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, public_id UUID NOT NULL DEFAULT gen_random_uuid(), seller_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT, title VARCHAR(200) NOT NULL, description TEXT, status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','rejected','published','suspended','archived')), current_version_id BIGINT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), version INT NOT NULL DEFAULT 0);
CREATE INDEX idx_products_status_created ON products (status, created_at DESC);
CREATE INDEX idx_products_seller_status ON products (seller_id, status);
