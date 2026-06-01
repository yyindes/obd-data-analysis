/**
 * 数据库迁移脚本 - IM 绑定表
 * 
 * 用于存储用户与企业微信/Telegram 等 IM 平台的绑定关系
 * 
 * 运行方式: node server/db/migrations/add_im_bindings.js
 */

const { run, query } = require('../index');

async function migrate() {
    console.log('🚀 开始执行 IM 绑定表迁移...');

    try {
        // 1. 创建 IM 绑定表
        await run(`
            CREATE TABLE IF NOT EXISTS im_bindings (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL,
                platform VARCHAR(20) NOT NULL,
                platform_user_id VARCHAR(100) NOT NULL,
                is_active BOOLEAN DEFAULT true,
                metadata JSONB DEFAULT '{}',
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW(),
                
                -- 外键约束
                CONSTRAINT fk_im_bindings_user 
                    FOREIGN KEY (user_id) 
                    REFERENCES users(id) 
                    ON DELETE CASCADE,
                
                -- 每个用户每个平台只能绑定一个账号
                CONSTRAINT uq_im_bindings_user_platform 
                    UNIQUE (user_id, platform),
                
                -- 每个平台账号只能绑定一个用户
                CONSTRAINT uq_im_bindings_platform_user 
                    UNIQUE (platform, platform_user_id)
            )
        `);
        console.log('✅ 创建 im_bindings 表成功');

        // 2. 创建索引
        await run(`
            CREATE INDEX IF NOT EXISTS idx_im_bindings_user_id 
            ON im_bindings (user_id)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_im_bindings_platform 
            ON im_bindings (platform, platform_user_id)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_im_bindings_active 
            ON im_bindings (is_active) WHERE is_active = true
        `);
        console.log('✅ 创建索引成功');

        // 3. 添加注释
        await run(`
            COMMENT ON TABLE im_bindings IS 'IM平台用户绑定关系表'
        `);

        await run(`
            COMMENT ON COLUMN im_bindings.platform IS '平台类型: wecom, telegram, slack, etc.'
        `);

        await run(`
            COMMENT ON COLUMN im_bindings.platform_user_id IS '平台用户唯一标识'
        `);

        await run(`
            COMMENT ON COLUMN im_bindings.metadata IS '扩展信息: 昵称、头像等'
        `);
        console.log('✅ 添加注释成功');

        // 4. 创建消息日志表 (可选，用于审计)
        await run(`
            CREATE TABLE IF NOT EXISTS im_message_logs (
                id SERIAL PRIMARY KEY,
                user_id INTEGER,
                platform VARCHAR(20) NOT NULL,
                platform_user_id VARCHAR(100),
                direction VARCHAR(10) NOT NULL,
                message_type VARCHAR(20) DEFAULT 'text',
                content TEXT,
                ai_response TEXT,
                processing_time_ms INTEGER,
                status VARCHAR(20) DEFAULT 'success',
                error_message TEXT,
                created_at TIMESTAMP DEFAULT NOW(),
                
                CONSTRAINT fk_im_logs_user 
                    FOREIGN KEY (user_id) 
                    REFERENCES users(id) 
                    ON DELETE SET NULL
            )
        `);
        console.log('✅ 创建 im_message_logs 表成功');

        // 5. 创建消息日志索引
        await run(`
            CREATE INDEX IF NOT EXISTS idx_im_logs_user_time 
            ON im_message_logs (user_id, created_at DESC)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_im_logs_platform 
            ON im_message_logs (platform, created_at DESC)
        `);
        console.log('✅ 创建消息日志索引成功');

        // 6. 验证表创建
        const tables = await query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name IN ('im_bindings', 'im_message_logs')
        `);

        console.log('\n📊 迁移结果验证:');
        tables.forEach(t => {
            console.log(`   ✓ 表 ${t.table_name} 已创建`);
        });

        console.log('\n✅ IM 绑定表迁移完成!');

    } catch (error) {
        console.error('❌ 迁移失败:', error.message);
        throw error;
    }
}

// 回滚函数 (如需回滚)
async function rollback() {
    console.log('⚠️ 开始回滚 IM 绑定表...');

    try {
        await run('DROP TABLE IF EXISTS im_message_logs CASCADE');
        await run('DROP TABLE IF EXISTS im_bindings CASCADE');
        console.log('✅ 回滚完成');
    } catch (error) {
        console.error('❌ 回滚失败:', error.message);
    }
}

// 主函数
async function main() {
    const args = process.argv.slice(2);

    if (args.includes('--rollback')) {
        await rollback();
    } else {
        await migrate();
    }

    process.exit(0);
}

// 导出供其他脚本使用
module.exports = { migrate, rollback };

// 直接运行时执行
if (require.main === module) {
    main().catch(err => {
        console.error(err);
        process.exit(1);
    });
}
