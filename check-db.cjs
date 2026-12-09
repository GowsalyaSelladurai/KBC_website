require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL
  });

  try {
    await client.connect();

    const tables = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_name IN ($2, $3) ORDER BY table_name",
      ["public", "certificates", "LiveClassSeries"]
    );

    console.log("\nDATABASE TABLES:");
    console.table(tables.rows);

    const columns = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position",
      ["public", "LiveClassSeries"]
    );

    console.log("\nLiveClassSeries COLUMNS:");
    console.table(columns.rows);

  } catch (error) {
    console.error(error.message);
  } finally {
    await client.end();
  }
})();
