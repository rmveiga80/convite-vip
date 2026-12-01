// Empresas (multiempresa): cada empresa tem a própria marca, campanhas e usuários.
// Administradores são globais e escolhem a empresa ativa; operadores e leitura
// pertencem a uma empresa fixa.
import { q } from '../db.js';
import { slugify, cleanStr } from './util.js';
import { invalidateBrandCache } from './brand.js';

export function listCompanies({ activeOnly = false } = {}) {
  return q.all(`SELECT * FROM companies ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY is_default DESC, name`);
}

export function getCompany(id) {
  return q.get('SELECT * FROM companies WHERE id = ?', Number(id));
}

export function defaultCompany() {
  return q.get('SELECT * FROM companies WHERE is_default = 1 AND active = 1 ORDER BY id LIMIT 1')
    .then((c) => c || q.get('SELECT * FROM companies WHERE active = 1 ORDER BY id LIMIT 1'));
}

/** Cria uma empresa com slug único. Devolve o id. */
export async function createCompany({ name, slug }) {
  name = cleanStr(name, 120);
  if (name.length < 2) throw new Error('Informe o nome da empresa.');
  let base = slugify(slug || name);
  let candidate = base;
  for (let i = 2; await q.get('SELECT 1 AS x FROM companies WHERE slug = ?', candidate); i++) candidate = `${base}-${i}`;
  const isFirst = !(await q.get('SELECT 1 AS x FROM companies'));
  const r = await q.run('INSERT INTO companies (slug, name, is_default) VALUES (?,?,?)', candidate, name, isFirst ? 1 : 0);
  const id = Number(r.lastInsertRowid);
  // A marca nasce com o nome da empresa.
  await q.run('INSERT INTO company_settings (company_id, key, value) VALUES (?,?,?)', id, 'name', name);
  await q.run('INSERT INTO company_settings (company_id, key, value) VALUES (?,?,?)', id, 'legal_name', name);
  invalidateBrandCache(id);
  return id;
}

export async function updateCompany(id, { name, active }) {
  const c = await getCompany(id);
  if (!c) throw new Error('Empresa não encontrada.');
  const newName = cleanStr(name, 120) || c.name;
  await q.run('UPDATE companies SET name = ?, active = ? WHERE id = ?', newName, active == null ? c.active : (active ? 1 : 0), c.id);
}

export async function setDefaultCompany(id) {
  await q.run('UPDATE companies SET is_default = CASE WHEN id = ? THEN 1 ELSE 0 END', Number(id));
}
