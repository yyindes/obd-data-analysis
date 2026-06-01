const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: 'http://localhost:8123',
    username: 'obd_user',
    password: 'obd_password_123',
    database: 'obd_data',
});

async function verifyELT() {
    console.log('🧪 Verifying ELT Pipeline...');
    const testVin = 'ELT_TEST_123456789';
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const testRow = {
        vin: testVin,
        collect_time: now,
        car_speed: 60,
        engine_speed: 1500,
        engine_torque: 60,
        scr_nox_output: 50,
        mileage: 12345.6
    };

    try {
        console.log('  > Inserting into obd_raw_buffer...');
        await client.insert({
            table: 'obd_data.obd_raw_buffer',
            values: [testRow],
            format: 'JSONEachRow'
        });

        // Wait a small bit for MV trigger
        await new Promise(r => setTimeout(r, 1000));

        console.log('  > Checking obd_raw_data (Bronze)...');
        const rawRes = await client.query({
            query: `SELECT count() as c FROM obd_data.obd_raw_data WHERE vin = '${testVin}'`,
            format: 'JSONEachRow'
        });
        const rawCount = (await rawRes.json())[0].c;
        console.log(`    - Found: ${rawCount}`);

        console.log('  > Checking obd_clean_data (Silver)...');
        const cleanRes = await client.query({
            query: `SELECT count() as c, avg(scr_nox_output) as nox FROM obd_data.obd_clean_data WHERE vin = '${testVin}' GROUP BY vin`,
            format: 'JSONEachRow'
        });
        const cleanRows = await cleanRes.json();
        const cleanCount = cleanRows.length > 0 ? cleanRows[0].c : 0;
        const cleanNox = cleanRows.length > 0 ? cleanRows[0].nox : 0;
        console.log(`    - Found: ${cleanCount}, Avg NOx: ${cleanNox}`);

        if (rawCount > 0 && cleanCount > 0) {
            console.log('✅ Success! ELT Pipeline is working.');
        } else {
            console.log('❌ Failure. Pipeline components missing.');
        }

        // Cleanup
        await client.command({ query: `ALTER TABLE obd_data.obd_raw_data DELETE WHERE vin = '${testVin}'` });
        await client.command({ query: `ALTER TABLE obd_data.obd_clean_data DELETE WHERE vin = '${testVin}'` });

        process.exit(0);
    } catch (e) {
        console.error('❌ Verification Error:', e);
        process.exit(1);
    }
}

verifyELT();
