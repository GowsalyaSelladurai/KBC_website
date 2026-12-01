// Creates an additional administrator account.
//
//   npm run admin:create -- --name "Priya" --email priya@kbc.local [--phone 9876543210] [--role admin|super_admin]
//
// The password is asked for (hidden) unless it is supplied through the ADMIN_NEW_PASSWORD environment variable.
// (Passing it as a --password argument is deliberately not supported: it would end up in shell history.)
// Role defaults to "admin" (regular Administrator). Requires DATABASE_URL (read from .env by the npm script).
import pg from "pg";
import bcrypt from "bcryptjs";
import readline from "node:readline";

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith("--")) args[a.slice(2)] = process.argv[i + 1]?.startsWith("--") || process.argv[i + 1] === undefined ? "" : process.argv[++i];
}

const fail = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1); };

function askHidden(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(prompt)) process.stdout.write(s); else if (s === "\r\n" || s === "\n") process.stdout.write(s); };
    rl.question(prompt, (v) => { rl.close(); resolve(v); });
  });
}

const name = (args.name || "").trim();
const email = (args.email || "").trim().toLowerCase();
const phoneDigits = (args.phone || "").replace(/\D/g, "");
const role = (args.role || "admin").trim().toLowerCase();

if (name.length < 2) fail('Missing or too short --name (example: --name "Priya")');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Missing or invalid --email");
if (args.phone && phoneDigits.length < 8) fail("--phone must have at least 8 digits");
if (!["admin", "super_admin"].includes(role)) fail('--role must be "admin" or "super_admin"');
if (!process.env.DATABASE_URL) fail("DATABASE_URL is not set (run through `npm run admin:create`, which loads .env)");

let password = process.env.ADMIN_NEW_PASSWORD;
if (!password) {
  if (!process.stdin.isTTY) fail("No terminal to ask for the password. Set ADMIN_NEW_PASSWORD for this command.");
  password = await askHidden("Password for the new admin (min 8 chars, letters + a number): ");
  const again = await askHidden("Repeat password: ");
  if (password !== again) fail("Passwords do not match");
}
if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  fail("Password must be 8–72 characters and include a letter and a number");
}

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
try {
  await c.query("BEGIN");
  await c.query("SELECT pg_advisory_xact_lock(hashtext('kbc-create-admin'))");
  const phone = phoneDigits ? (phoneDigits.length === 12 && phoneDigits.startsWith("91") ? phoneDigits.slice(2) : phoneDigits.length === 11 && phoneDigits.startsWith("0") ? phoneDigits.slice(1) : phoneDigits) : null;
  const { rows: dup } = await c.query(
    "SELECT 1 FROM users WHERE lower(email) = $1 OR ($2::text IS NOT NULL AND phone IS NOT NULL AND right(regexp_replace(phone, '\\D', '', 'g'), 10) = $2) LIMIT 1",
    [email, phone ? phone.slice(-10) : null],
  );
  if (dup.length) { await c.query("ROLLBACK"); fail("An account with this email or mobile number already exists."); }

  const hash = await bcrypt.hash(password, 12);
  const { rows: [a] } = await c.query(
    `INSERT INTO users (name, email, phone, password_hash, role, admin_role, status, activated_at, created_at, updated_at)
     VALUES ($1, $2, $3, $4, 'admin', $5::admin_role, 'active', NOW(), NOW(), NOW())
     RETURNING id, name, email, admin_role`,
    [name, email, phone, hash, role],
  );
  await c.query("COMMIT");
  console.log(`\n✔ Admin created: #${a.id} ${a.name} <${a.email}> — ${a.admin_role === "super_admin" ? "Super Administrator" : "Administrator"}`);
  console.log("  They can sign in at /admin with this email (or phone) and the password you entered.\n");
} catch (e) {
  await c.query("ROLLBACK").catch(() => {});
  console.error("Could not create the admin:", e.message);
  process.exitCode = 1;
} finally {
  await c.end();
}
