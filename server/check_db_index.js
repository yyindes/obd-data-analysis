const { Pool } = require('pg');
require('dotenv').config({ path: '../.env' });

async function checkIndex() {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL
    });

    try {
        const res = await pool.query(`
      SELECT indexname, indexdef 
      FROM pg_indexes 
      WHERE tablename = 'document_embeddings';
    `);
        console.log('Current Indexes:', res.rows);

        // Check vector extension version/info if needed
        // const ext = await pool.query('SELECT * FROM pg_extension WHERE extname = \'vector\'');
        // console.log('Vector Extension:', ext.rows);
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
}

checkIndex();
