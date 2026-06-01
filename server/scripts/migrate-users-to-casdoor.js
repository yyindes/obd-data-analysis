/**
 * 用户迁移脚本：将本地 users 表迁移到 Casdoor
 * 
 * 使用方式：
 * node scripts/migrate-users-to-casdoor.js
 * 
 * 注意：
 * - 用户密码无法迁移（本地是 bcrypt 哈希），用户需要重置密码
 * - 脚本会为每个用户设置临时密码，建议迁移后通知用户修改
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const { query } = require('../db');
const axios = require('axios');

// Casdoor 配置
const CASDOOR_ENDPOINT = process.env.CASDOOR_ENDPOINT || 'http://localhost:8000';
const CASDOOR_CLIENT_ID = process.env.CASDOOR_CLIENT_ID;
const CASDOOR_CLIENT_SECRET = process.env.CASDOOR_CLIENT_SECRET;
const CASDOOR_ORG_NAME = process.env.CASDOOR_ORG_NAME || 'built-in';

// 临时密码（用户需要登录后修改）
const TEMP_PASSWORD = 'Temp@2025';

// 认证头
const authHeader = {
    'Authorization': `Basic ${Buffer.from(`${CASDOOR_CLIENT_ID}:${CASDOOR_CLIENT_SECRET}`).toString('base64')}`,
    'Content-Type': 'application/json',
};

/**
 * 检查用户是否已存在于 Casdoor
 */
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

/**
 * 创建 Casdoor 用户
 */
async function createCasdoorUser(user) {
    const casdoorUser = {
        owner: CASDOOR_ORG_NAME,
        name: user.username,
        displayName: user.real_name || user.username,
        email: user.email || `${user.username}@local.oa`,
        phone: user.phone || '',
        password: TEMP_PASSWORD,
        type: 'normal-user',
        // 自定义属性
        properties: {
            localId: user.id,
            role: user.role,
            position: user.position || '',
        }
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

/**
 * 主迁移函数
 */
async function migrateUsers() {
    console.log('========================================');
    console.log('  用户迁移脚本：OA → Casdoor');
    console.log('========================================\n');

    // 检查配置
    if (!CASDOOR_CLIENT_ID || !CASDOOR_CLIENT_SECRET) {
        console.error('❌ 错误：未配置 CASDOOR_CLIENT_ID 或 CASDOOR_CLIENT_SECRET');
        process.exit(1);
    }

    console.log(`📍 Casdoor 端点: ${CASDOOR_ENDPOINT}`);
    console.log(`📍 组织名称: ${CASDOOR_ORG_NAME}`);
    console.log(`🔑 临时密码: ${TEMP_PASSWORD}\n`);

    // 获取本地用户
    console.log('📊 正在查询本地用户...');
    const users = await query(`
    SELECT id, username, email, real_name, phone, role, position
    FROM users
    WHERE password != 'casdoor-managed'
    ORDER BY created_at
  `);

    console.log(`   找到 ${users.length} 个需要迁移的用户\n`);

    if (users.length === 0) {
        console.log('✅ 没有需要迁移的用户');
        process.exit(0);
    }

    // 迁移统计
    let success = 0;
    let skipped = 0;
    let failed = 0;
    const failures = [];

    // 逐个迁移
    for (const user of users) {
        process.stdout.write(`   迁移 ${user.username}... `);

        // 检查是否已存在
        const exists = await userExistsInCasdoor(user.username);
        if (exists) {
            console.log('⏭️  已存在，跳过');
            skipped++;
            continue;
        }

        // 创建用户
        const result = await createCasdoorUser(user);
        if (result.success) {
            console.log('✅ 成功');
            success++;
        } else {
            console.log(`❌ 失败: ${result.error}`);
            failed++;
            failures.push({ username: user.username, error: result.error });
        }

        // 避免请求过快
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    // 输出统计
    console.log('\n========================================');
    console.log('  迁移完成');
    console.log('========================================');
    console.log(`✅ 成功: ${success}`);
    console.log(`⏭️  跳过: ${skipped}`);
    console.log(`❌ 失败: ${failed}`);

    if (failures.length > 0) {
        console.log('\n失败详情:');
        failures.forEach(f => console.log(`  - ${f.username}: ${f.error}`));
    }

    console.log(`\n⚠️  提醒：所有迁移用户的临时密码为 "${TEMP_PASSWORD}"，请通知用户登录后修改密码。`);
}

// 运行迁移
migrateUsers()
    .then(() => process.exit(0))
    .catch(error => {
        console.error('迁移出错:', error);
        process.exit(1);
    });
