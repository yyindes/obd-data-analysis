/**
 * 示例迁移: 添加 user_memories 表
 */

exports.up = function (knex) {
    return knex.schema.createTable('user_memories', (table) => {
        table.increments('id').primary();
        table.integer('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
        table.text('content').notNullable();
        table.string('category', 50).defaultTo('fact');
        table.specificType('embedding', 'vector(1024)');
        table.jsonb('metadata').defaultTo('{}');
        table.timestamp('created_at').defaultTo(knex.fn.now());

        table.index('user_id');
    });
};

exports.down = function (knex) {
    return knex.schema.dropTable('user_memories');
};
