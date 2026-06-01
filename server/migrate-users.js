/**
 * 用户迁移脚本：将本地 users 表迁移到 Casdoor
 * 直接连接 Docker PostgreSQL
 */

const axios = require('axios');
const { Client } = require('pg');

// 配置
const CASDOOR_ENDPOINT = 'http://localhost:8000';
const CASDOOR_CLIENT_ID = '19521a2678a63b1c14c5';
const CASDOOR_CLIENT_SECRET = 'a54ba6f6919911de6ba6f0d454ee48e51dc7ff7a';
const CASDOOR_ORG_NAME = 'cdvept';
const TEMP_PASSWORD = 'cdvept@123';

// 数据库配置（连接本地暴露的端口）
const pgClient = new Client({
    host: 'localhost',
    port: 5432,
    user: 'oa_user',
    password: 'oa_password_2025',
    database: 'oa_db',
});

// 认证头
const authHeader = {
    'Authorization': `Basic ${Buffer.from(`${CASDOOR_CLIENT_ID}:${CASDOOR_CLIENT_SECRET}`).toString('base64')}`,
    'Content-Type': 'application/json',
};

async function userExistsInCasdoor(username) {
    try {
        const response = await axios.get(
            `${CASDOOR_ENDPOINT}/api/get-user?id=${CASDOOR_ORG_NAME}/${username}`,
            { headers: authHeader }
        );
        return response.data.status === 'ok' && response.data.data;
    } catch (error) {
        return false;
    }
}

async function createCasdoorUser(user) {
    const casdoorUser = {
        owner: CASDOOR_ORG_NAME,
        name: user.username,
        displayName: user.real_name || user.username,
        email: user.email || `${user.username}@local.oa`,
        phone: user.phone || '',
        password: TEMP_PASSWORD,
        type: 'normal-user',
    };

    try {
        const response = await axios.post(
            `${CASDOOR_ENDPOINT}/api/add-user`,
            casdoorUser,
            { headers: authHeader }
        );
        if (response.data.status === 'ok') {
            return { success: true };
        }
        return { success: false, error: response.data.msg };
    } catch (error) {
        return { success: false, error: error.response?.data?.msg || error.message };
    }
}

async function migrateUsers() {
    console.log('========================================');
    console.log('  用户迁移：OA → Casdoor');
    console.log('========================================\n');

    await pgClient.connect();
    console.log('✅ 数据库连接成功\n');

    const result = await pgClient.query(`
    SELECT username, email, real_name, phone, role
    FROM users
    WHERE password != 'casdoor-managed'
    ORDER BY created_at
  `);

    const users = result.rows;
    console.log(`📊 找到 ${users.length} 个需要迁移的用户\n`);

    let success = 0, skipped = 0, failed = 0;
    const failures = [];

    for (const user of users) {
        process.stdout.write(`   ${user.username}... `);

        const exists = await userExistsInCasdoor(user.username);
        if (exists) {
            console.log('⏭️ 已存在');
            skipped++;
            continue;
        }

        const res = await createCasdoorUser(user);
        if (res.success) {
            console.log('✅');
            success++;
        } else {
            console.log(`❌ ${res.error}`);
            failed++;
            failures.push({ username: user.username, error: res.error });
        }

        await new Promise(r => setTimeout(r, 50));
    }

    await pgClient.end();

    console.log('\n========================================');
    console.log(`✅ 成功: ${success} | ⏭️ 跳过: ${skipped} | ❌ 失败: ${failed}`);
    console.log('========================================');

    if (failures.length > 0) {
        console.log('\n失败列表:');
        failures.forEach(f => console.log(`  - ${f.username}: ${f.error}`));
    }

    console.log(`\n⚠️ 临时密码: ${TEMP_PASSWORD}`);
}

migrateUsers().catch(console.error);
