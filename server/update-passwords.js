/**
 * 批量修改 Casdoor 用户密码 - 使用 set-password API
 */

const axios = require('axios');
const { Client } = require('pg');

const CASDOOR_ENDPOINT = 'http://localhost:8000';
const CASDOOR_CLIENT_ID = '3b53bbfc11d866b865f3';
const CASDOOR_CLIENT_SECRET = 'dbfd17f1445968b9ef81fe586f8314167f000646';
const CASDOOR_ORG_NAME = 'built-in';
const NEW_PASSWORD = 'cdvept@123';

const authHeader = {
    'Authorization': `Basic ${Buffer.from(`${CASDOOR_CLIENT_ID}:${CASDOOR_CLIENT_SECRET}`).toString('base64')}`,
    'Content-Type': 'application/json',
};

const pgClient = new Client({
    host: 'localhost',
    port: 5432,
    user: 'oa_user',
    password: 'oa_password_2025',
    database: 'oa_db',
});

async function setPassword(username) {
    try {
        const resp = await axios.post(
            `${CASDOOR_ENDPOINT}/api/set-password`,
            {
                userOwner: CASDOOR_ORG_NAME,
                userName: username,
                newPassword: NEW_PASSWORD,
            },
            { headers: authHeader }
        );

        if (resp.data.status === 'ok') {
            return { success: true };
        }
        return { success: false, error: resp.data.msg };
    } catch (error) {
        return { success: false, error: error.response?.data?.msg || error.message };
    }
}

async function main() {
    console.log('========================================');
    console.log('  批量更新密码为:', NEW_PASSWORD);
    console.log('========================================\n');

    await pgClient.connect();

    // 查询已迁移到 Casdoor 的用户
    const result = await pgClient.query(`
    SELECT username FROM users ORDER BY created_at
  `);

    const users = result.rows;
    console.log(`📊 找到 ${users.length} 个用户\n`);

    let success = 0, failed = 0;

    for (const user of users) {
        process.stdout.write(`   ${user.username}... `);
        const res = await setPassword(user.username);
        if (res.success) {
            console.log('✅');
            success++;
        } else {
            console.log(`❌ ${res.error}`);
            failed++;
        }
        await new Promise(r => setTimeout(r, 30));
    }

    await pgClient.end();

    console.log(`\n✅ 成功: ${success} | ❌ 失败: ${failed}`);
    console.log(`\n新密码: ${NEW_PASSWORD}`);
}

main().catch(console.error);
