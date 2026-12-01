// Cria (ou redefine a senha de) um usuário administrativo.
// Uso: npm run create-admin -- --name "Nome" --email email@exemplo.com.br --password "SenhaForte123" [--role admin|operador|leitura]
import { initDb, q, closeDb } from '../src/db.js';
import { createUser, hashPassword, validatePasswordStrength } from '../src/lib/auth.js';
import { audit } from '../src/lib/audit.js';

const args = {};
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args[process.argv[i].slice(2)] = process.argv[i + 1] ?? '';
const { name, email, password, role = 'admin' } = args;
if (!name || !email || !password) { console.error('Uso: npm run create-admin -- --name "Nome" --email email --password senha [--role admin|operador|leitura]'); process.exit(1); }
const err = validatePasswordStrength(password);
if (err) { console.error(err); process.exit(1); }

await initDb();
const existing = await q.get('SELECT * FROM admin_users WHERE email = ?', email.trim());
if (existing) {
  await q.run('UPDATE admin_users SET password_hash = ?, active = 1, role = ? WHERE id = ?', hashPassword(password), role, existing.id);
  await audit({ actorType: 'sistema', action: 'usuario.senha_redefinida_cli', entity: 'user', entityId: existing.id });
  console.log(`Senha redefinida e usuário reativado: ${email} (${role})`);
} else {
  const id = await createUser({ name, email, password, role });
  await audit({ actorType: 'sistema', action: 'usuario.criado_cli', entity: 'user', entityId: id, details: { email, role } });
  console.log(`Usuário criado: ${email} (${role})`);
}
await closeDb();
