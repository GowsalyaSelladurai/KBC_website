/* eslint-disable */
require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();

    const count = await client.query('SELECT COUNT(*)::int AS total FROM "LiveClassSeries"');
    const columns = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'LiveClassSeries'
      ORDER BY ordinal_position
    `);

    console.log("LiveClassSeries record count:");
    console.table(count.rows);

    console.log("LiveClassSeries columns:");
    console.table(columns.rows);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
})();
