import pg from "pg";
import bcrypt from "bcryptjs";
 
const c = new pg.Client({
  connectionString: process.env.DATABASE_URL,
});
 
async function main() {
  await c.connect();
 
  try {
    // Check whether courses already exist
    const { rows: [{ n }] } = await c.query(
      "SELECT COUNT(*)::int AS n FROM courses"
    );
 
    // Seed courses only when the courses table is empty
    if (n === 0) {
      const seed = [
        [
          "Professional Makeup",
          "💄",
          7,
          14999,
          [
            "Skin prep & tools",
            "Base & contouring",
            "Eye makeup",
            "Bridal look",
            "HD & airbrush",
            "Final styling & assessment",
          ],
        ],
        [
          "Hair Styling",
          "💇‍♀️",
          2,
          3999,
          [
            "Hair types & prep",
            "Blow-dry & curls",
            "Party updos",
          ],
        ],
        [
          "Nail Art",
          "💅",
          1,
          1999,
          [
            "Nail shaping & care",
            "Gel art designs",
          ],
        ],
        [
          "Saree Pleating",
          "🥻",
          1,
          999,
          [
            "Draping basics",
            "Pleating & pinning",
          ],
        ],
      ];
 
      for (const [name, icon, days, price, lessons] of seed) {
        // Create course
        const { rows: [course] } = await c.query(
          `INSERT INTO courses
          (name, icon, duration_days, price, updated_at)
          VALUES ($1, $2, $3, $4, NOW())
          RETURNING id`,
          [name, icon, days, price]
        );
 
        // Create module
        const { rows: [module] } = await c.query(
          `INSERT INTO modules
          (title, sort_order, course_id, updated_at)
          VALUES ($1, $2, $3, NOW())
          RETURNING id`,
          ["Course Curriculum", 1, course.id]
        );
 
        // Create lessons/videos
        for (const [i, title] of lessons.entries()) {
          await c.query(
            `INSERT INTO videos
             (course_id, module_id, title, position, updated_at)
             VALUES ($1, $2, $3, $4, NOW())`,
            [course.id, module.id, title, i + 1]
          );
        }
      }
 
      console.log("Courses and lessons created successfully");
    } else {
      console.log("Courses already exist. Skipping course seeding.");
    }
 
    // Create or update the primary (Super Administrator) account.
    // Extra admins are added with `npm run admin:create` — no code or .env change needed.
    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
    const adminName = (process.env.ADMIN_NAME || "").trim();
 
    if (email && password) {
      const passwordHash = await bcrypt.hash(password, 10);
 
      const { rows: [existingAdmin] } = await c.query(
        `SELECT id FROM users
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1`,
        [email]
      );
 
      if (existingAdmin) {
        // ADMIN_NAME (optional) sets the display name; without it the stored name is left unchanged.
        await c.query(
          `UPDATE users
           SET password_hash = $1,
               role = 'admin',
               admin_role = 'super_admin',
               status = 'active',
               name = COALESCE(NULLIF($3, ''), name),
               updated_at = NOW()
           WHERE id = $2`,
          [passwordHash, existingAdmin.id, adminName]
        );
 
        console.log("Admin account updated successfully");
      } else {
        await c.query(
          `INSERT INTO users
          (name, email, password_hash, role, admin_role, status, activated_at, updated_at)
          VALUES ($1, $2, $3, 'admin', 'super_admin', 'active', NOW(), NOW())`,
          [adminName || "Admin", email, passwordHash]
        );
 
        console.log("Admin account created successfully");
      }
    } else {
      console.log("Admin credentials not configured. Skipping admin creation.");
    }
 
    console.log("Database setup completed successfully");
  } finally {
    await c.end();
  }
}
 
main().catch((error) => {
  console.error("Database setup failed:", error);
  process.exitCode = 1;
});
 
