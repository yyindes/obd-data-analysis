require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const db = require('./db');

async function check() {
    await db.initDatabase();
    console.log('--- Table: document_embeddings ---');
    const cols = await db.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'document_embeddings'");
    console.log(cols);

    console.log('--- Constraints ---');
    const constraints = await db.query(`
    SELECT conname, pg_get_constraintdef(c.oid) 
    FROM pg_constraint c 
    JOIN pg_namespace n ON n.oid = c.connamespace 
    WHERE contype IN ('p','u') AND n.nspname = 'public' AND conrelid::regclass::text = 'document_embeddings'
  `);
    console.log(constraints);
    process.exit(0);
}
check();
