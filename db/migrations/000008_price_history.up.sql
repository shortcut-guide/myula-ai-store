-- DB-T08 price_history
CREATE TABLE price_history (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE, amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0), currency CHAR(3) NOT NULL DEFAULT 'JPY', effective_from TIMESTAMPTZ NOT NULL, effective_to TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX uq_current_price ON price_history (product_id) WHERE effective_to IS NULL;
