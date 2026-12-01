# Multi-admin, dynamic names and complete student removal

## Apply
```bash
npm install
# .env: set ADMIN_NAME (display name of the primary Super Administrator)
npx prisma generate
npm run db:setup            # prisma migrate deploy + scripts/setup.mjs
npm run admin:create -- --name "Priya Sharma" --email priya@kbc.local     # repeat for more admins
npm run dev
```
`admin:create` asks for the password (hidden). Options: `--phone`, `--role admin|super_admin`.
Super Administrators can also use `GET/POST /api/admin/admins`.

## Behaviour
* Admin name/role in the Admin Portal sidebar and welcome banner come from the signed-in admin's `users` row (`name`, `admin_role`).
* Student left menu shows `users.name` of the signed-in student.
* Admin > Students > Remove: confirmation, then one transaction deletes the account, credentials, enrolments, video progress and OTP codes.
  Payment rows are kept (user_id becomes NULL). `removed_credentials` stores only keyed hashes of the removed email/mobile so
  login answers "Student credentials removed." (server-side). Re-enrolling the same person creates a new account.
