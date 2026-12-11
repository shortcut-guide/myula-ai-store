-- DB-T16 検索インデックス・肥大化対策
CREATE INDEX idx_products_title_lower ON products (lower(title));
CREATE INDEX idx_products_catalog ON products (status, created_at DESC);
CREATE INDEX idx_audit_created ON audit_logs (created_at);
CREATE INDEX idx_outbox_unpublished ON outbox_events (created_at) WHERE published_at IS NULL;
CREATE INDEX idx_tokens_expires ON download_tokens (expires_at);
CREATE INDEX idx_idem_expires ON idempotency_keys (expires_at);
-- 期限切れ削除ジョブは冪等: DELETE FROM download_tokens WHERE expires_at < now(); DELETE FROM idempotency_keys WHERE expires_at < now();
