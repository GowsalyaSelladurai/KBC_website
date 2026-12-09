require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();

    const result = await client.query(
      "SELECT migration_name, checksum, logs FROM _prisma_migrations WHERE migration_name = $1",
      ["20261202061547_init"]
    );

    console.table(result.rows);
  } catch (error) {
    console.error(error.message);
  } finally {
    await client.end();
  }
})();
