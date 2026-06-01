
const { initDatabase } = require('./db');
// WeComGateway might rely on environment variables being set (DB URL etc)
// process.env should be present in the container already.

const { wecomGateway } = require('./services/wecomGateway');
const { getDb } = require('./db'); // Might return the module or the pool depending on export

async function test() {
    console.log('Initializing DB...');
    try {
        await initDatabase();
        console.log('DB Initialized.');
    } catch (e) {
        console.error('DB Init failed:', e);
        process.exit(1);
    }

    console.log('Testing binding lookup for YinDeSheng...');
    try {
        const user = await wecomGateway.findUserByWeComId('YinDeSheng');
        console.log('Result:', user);

        if (user) {
            console.log('✅ User found:', user.real_name);
        } else {
            console.log('❌ User NOT found via findUserByWeComId');
        }

        // Double check raw query
        // getDb() returns the pool object in database-pg.js
        const pool = require('./db').getPool();
        const res = await pool.query("SELECT * FROM im_bindings WHERE platform_user_id = 'YinDeSheng'");
        console.log('Raw DB check:', res.rows.length > 0 ? 'Record Found' : 'Record Missing');

    } catch (e) {
        console.error('Error:', e);
    }
    process.exit(0);
}

test();
