-- DB-T07 product_genres
CREATE TABLE product_genres (product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE, genre_id BIGINT NOT NULL REFERENCES genres(id) ON DELETE CASCADE, is_primary BOOLEAN NOT NULL DEFAULT false, PRIMARY KEY (product_id, genre_id));
CREATE UNIQUE INDEX uq_primary_genre ON product_genres (product_id) WHERE is_primary;
CREATE INDEX idx_pg_genre ON product_genres (genre_id, product_id);
