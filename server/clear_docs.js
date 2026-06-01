const db = require('./db');
const fs = require('fs');
const path = require('path');

async function clearDocuments() {
  await db.initDatabase();
  
  console.log('=== 开始清空知识库 ===\n');
  
  // 1. 获取所有文档的文件路径
  const docs = await db.query('SELECT id, file_path FROM documents');
  console.log(`待删除文档: ${docs.length} 篇`);
  
  // 2. 删除物理文件
  let deletedFiles = 0;
  for (const doc of docs) {
    if (doc.file_path) {
      const fullPath = path.join(__dirname, doc.file_path);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        deletedFiles++;
      }
    }
  }
  console.log(`已删除物理文件: ${deletedFiles} 个`);
  
  // 3. 清空相关表
  try {
    await db.run('DELETE FROM document_favorites');
    console.log('已清空: document_favorites');
  } catch (e) {
    console.log('表 document_favorites 不存在，跳过');
  }
  
  try {
    await db.run('DELETE FROM document_chunks');
    console.log('已清空: document_chunks');
  } catch (e) {
    console.log('表 document_chunks 不存在，跳过');
  }
  
  await db.run('DELETE FROM documents');
  console.log('已清空: documents');
  
  // 4. 验证
  const remaining = await db.query('SELECT COUNT(*) as count FROM documents');
  console.log(`\n=== 清空完成 ===`);
  console.log(`剩余文档: ${remaining[0].count} 篇`);
  
  process.exit(0);
}

clearDocuments().catch(console.error);
