-- DB-T03 user_identities（秘密は置かない）
CREATE TABLE user_identities (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, public_id UUID NOT NULL DEFAULT gen_random_uuid(), user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT, provider VARCHAR(32) NOT NULL, provider_subject VARCHAR(191) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), version INT NOT NULL DEFAULT 0, UNIQUE (provider, provider_subject));
CREATE INDEX idx_identities_user ON user_identities (user_id);
