/**
 * 更新 PostgreSQL 数据库中的用户角色
 * 使用方法: node scripts/update-pg-role.js [username] [new_role]
 */
require('dotenv').config({ path: '../.env' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db'
});

async function main() {
  const args = process.argv.slice(2);
  const targetUsername = args[0];
  const newRole = args[1];

  try {
    // 如果提供了用户名和角色，更新角色
    if (targetUsername && newRole) {
      if (!['admin', 'superadmin', 'user'].includes(newRole)) {
        console.log('❌ 无效角色，可选值: admin, superadmin, user');
        process.exit(1);
      }
      
      await pool.query('UPDATE users SET role = $1 WHERE username = $2', [newRole, targetUsername]);
      console.log(`\n✅ 已将用户 "${targetUsername}" 的角色更新为 "${newRole}"`);
      console.log('⚠️  请通知用户重新登录以刷新权限！');
    }

    // 查询所有用户
    console.log('\n📋 当前用户列表:');
    console.log('='.repeat(70));
    console.log('  用户名'.padEnd(18) + '| 真实姓名'.padEnd(14) + '| 角色');
    console.log('-'.repeat(70));
    
    const result = await pool.query('SELECT username, real_name, role FROM users ORDER BY role DESC, username');
    
    if (result.rows.length === 0) {
      console.log('  暂无用户');
    } else {
      result.rows.forEach(row => {
        const roleDisplay = {
          'superadmin': '🔑 超级管理员',
          'admin': '⭐ 管理员',
          'user': '👤 普通员工'
        }[row.role] || row.role;
        console.log(`  ${(row.username || '').padEnd(16)}| ${(row.real_name || '').padEnd(12)}| ${roleDisplay}`);
      });
    }
    
    console.log('='.repeat(70));
    console.log('\n💡 使用方法: node scripts/update-pg-role.js [用户名] [新角色]');
    console.log('   可选角色: superadmin(超级管理员), admin(管理员), user(普通员工)');
    
  } catch (err) {
    console.error('❌ 数据库错误:', err.message);
  } finally {
    await pool.end();
  }
}

main();
