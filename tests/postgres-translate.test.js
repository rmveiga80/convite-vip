// Verifica a tradução de SQL para PostgreSQL sem precisar de um servidor Postgres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_TEST = '1'; process.env.NODE_ENV = 'test'; process.env.DB_DRIVER = 'postgres'; process.env.DATABASE_URL = 'postgres://u:p@localhost:5432/x';
process.env.SESSION_SECRET = 'a'.repeat(64); process.env.CODE_SECRET = 'b'.repeat(64); process.env.CODE_ENC_KEY = 'c'.repeat(64);
const { translate, dialect, driver, withReturning } = await import('../src/db.js');
test('driver postgres: placeholders, datetime e LIKE', () => {
  assert.equal(driver, 'postgres');
  assert.equal(translate("UPDATE codes SET status='x', updated_at=datetime('now') WHERE id=? AND status IN ('a','b')"),
    "UPDATE codes SET status='x', updated_at=(now() at time zone 'utc') WHERE id=$1 AND status IN ('a','b')");
  assert.equal(translate('SELECT * FROM codes c WHERE c.company LIKE ? AND c.sales_rep LIKE ? LIMIT ? OFFSET ?'),
    'SELECT * FROM codes c WHERE c.company ILIKE $1 AND c.sales_rep ILIKE $2 LIMIT $3 OFFSET $4');
  assert.equal(dialect.groupConcat('full_name', ', '), "STRING_AGG(full_name, ', ')");
  assert.equal(dialect.dateOnly('c.redeemed_at'), 'substr(c.redeemed_at::text,1,10)');
});
test('driver postgres: RETURNING id só em tabelas com coluna id', () => {
  assert.equal(withReturning('INSERT INTO codes (campaign_id) VALUES ($1)'), 'INSERT INTO codes (campaign_id) VALUES ($1) RETURNING id');
  assert.equal(withReturning('INSERT INTO companies (slug, name) VALUES ($1,$2)'), 'INSERT INTO companies (slug, name) VALUES ($1,$2) RETURNING id');
  assert.equal(withReturning('INSERT INTO company_settings (company_id, key, value) VALUES ($1,$2,$3)'), 'INSERT INTO company_settings (company_id, key, value) VALUES ($1,$2,$3)');
  assert.equal(withReturning('INSERT INTO sessions (id, user_id) VALUES ($1,$2)'), 'INSERT INTO sessions (id, user_id) VALUES ($1,$2)');
  assert.equal(withReturning('UPDATE codes SET status = $1'), 'UPDATE codes SET status = $1');
});
