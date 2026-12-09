require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL
  });

  try {
    await client.connect();

    const db = await client.query(
      "SELECT current_database() AS database, current_schema() AS schema"
    );
    console.log("Connected database:");
    console.table(db.rows);

    const relations = await client.query(`
      SELECT n.nspname AS schema_name,
             c.relname AS relation_name,
             c.relkind AS relation_type
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relname = 'certificates'
      ORDER BY n.nspname
    `);
    console.log("Certificates relation:");
    console.table(relations.rows);

    const columns = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'certificates'
      ORDER BY ordinal_position
    `);
    console.log("Certificates columns:");
    console.table(columns.rows);

    const live = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'LiveClassSeries'
        AND column_name = 'publicId'
    `);
    console.log("LiveClassSeries publicId:");
    console.table(live.rows);

  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
})();
