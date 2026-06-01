/**
 * 执行企业级官网管理数据库迁移
 * Usage: node scripts/migrate_website_enterprise.js
 */

const db = require('../db');
const fs = require('fs');
const path = require('path');

async function migrate() {
    console.log('开始执行企业级官网管理数据库迁移...\n');

    try {
        // 读取SQL文件
        const sqlPath = path.join(__dirname, '../db/migrate_website_enterprise.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        // 分割成单独的语句执行
        const statements = sql
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'));

        console.log(`共 ${statements.length} 条SQL语句\n`);

        for (let i = 0; i < statements.length; i++) {
            const stmt = statements[i];
            if (!stmt) continue;

            // 跳过注释
            if (stmt.startsWith('--')) continue;

            try {
                // 对于DO $$块特殊处理
                if (stmt.includes('DO $$')) {
                    // 找到完整的DO$$ ... $$块
                    const doBlockStart = sql.indexOf('DO $$');
                    const doBlockEnd = sql.indexOf('END $$', doBlockStart);
                    if (doBlockStart !== -1 && doBlockEnd !== -1) {
                        const doBlock = sql.substring(doBlockStart, doBlockEnd + 6);
                        await db.query(doBlock);
                        console.log(`✓ 执行DO块 (字段增强)`);
                        continue;
                    }
                }

                await db.query(stmt);

                // 打印进度
                if (stmt.includes('CREATE TABLE')) {
                    const tableName = stmt.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
                    console.log(`✓ 创建表: ${tableName}`);
                } else if (stmt.includes('CREATE INDEX')) {
                    const indexName = stmt.match(/CREATE INDEX IF NOT EXISTS (\w+)/)?.[1];
                    console.log(`✓ 创建索引: ${indexName}`);
                } else if (stmt.includes('ALTER TABLE')) {
                    console.log(`✓ 表结构更新`);
                }
            } catch (err) {
                // 忽略"已存在"类型的错误
                if (err.code === '42P07' || err.code === '42701') {
                    console.log(`⊘ 跳过（已存在）`);
                } else {
                    console.error(`✗ 错误: ${err.message}`);
                }
            }
        }

        console.log('\n✅ 迁移完成！');

    } catch (error) {
        console.error('迁移失败:', error);
        process.exit(1);
    }

    process.exit(0);
}

migrate();
