const { Pool } = require('pg');
require('dotenv').config({ path: '../.env' });

async function migrate() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });

    try {
        console.log('🔄 Dropping old IVFFlat index...');
        await pool.query('DROP INDEX IF EXISTS idx_embeddings_vector');

        console.log('🚀 Creating new HNSW index (m=24, ef=100)...');
        console.time('IndexCreation');
        await pool.query(`
      CREATE INDEX idx_embeddings_vector 
      ON document_embeddings 
      USING hnsw (embedding vector_cosine_ops) 
      WITH (m = 24, ef_construction = 100);
    `);
        console.timeEnd('IndexCreation');

        console.log('✅ Migration complete: HNSW Index Active');
    } catch (e) {
        console.error('❌ Migration failed:', e.message);
    } finally {
        pool.end();
    }
}

migrate();
