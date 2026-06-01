
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const { initDatabase, query, closeDatabase } = require('../db');

async function checkColumns() {
    try {
        await initDatabase();

        console.log('--- Users Columns ---');
        const userCols = await query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'");
        console.log(userCols.map(c => c.column_name).join(', '));

        console.log('--- Departments Columns ---');
        const deptCols = await query("SELECT column_name FROM information_schema.columns WHERE table_name = 'departments'");
        console.log(deptCols.map(c => c.column_name).join(', '));

    } catch (error) {
        console.error(error);
    } finally {
        await closeDatabase();
    }
}

checkColumns();
