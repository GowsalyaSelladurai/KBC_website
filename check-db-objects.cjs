require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();

    const result = await client.query(`
      SELECT
        EXISTS (
          SELECT 1 FROM pg_type WHERE typname = 'admin_role'
        ) AS admin_role_exists,
        to_regclass('public.removed_credentials') IS NOT NULL AS removed_credentials_exists,
        to_regclass('public.certificates') IS NOT NULL AS certificates_exists
    `);

    console.table(result.rows);
  } catch (error) {
    console.error(error.message);
  } finally {
    await client.end();
  }
})();
