/**
 * ArchiveService - Handles automated archiving of final results into Knowledge Base
 * Supports mirrored hierarchy and private document security.
 */

const { query, queryOne, run } = require('../db');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const rag = require('./rag');

class ArchiveService {
    /**
     * Archive a file to the knowledge base
     * @param {Object} options 
     * @param {string} options.filePath - Original file path
     * @param {string} options.fileName - Original file name
     * @param {string} options.title - Document title for KB
     * @param {string} options.userId - Author ID
     * @param {string} options.modulePath - Hierarchy path (e.g., "任务协作/任务管理")
     * @param {string} options.sourceModule - Source module key (e.g., "tasks")
     * @param {string} options.sourceId - ID of the source entity
     * @param {boolean} options.isPrivate - Whether it should be a private document (default: true)
     */
    async archiveFile({ filePath, fileName, title, userId, modulePath, sourceModule, sourceId, isPrivate = true }) {
        try {
            console.log(`📦 [ArchiveService] Archiving file: ${fileName} from ${sourceModule}/${sourceId}`);

            // 1. Ensure hierarchical categories exist
            const categoryId = await this.ensureHierarchy(modulePath);

            // 2. Resolve source file path (handle absolute or relative from root)
            const absoluteSrcPath = path.isAbsolute(filePath)
                ? filePath
                : path.join(__dirname, '../', filePath.startsWith('/') ? filePath.slice(1) : filePath);

            // 3. Copy physical file to KB uploads directory
            const relativeUploadDir = 'uploads';
            const absoluteUploadDir = path.join(__dirname, '../uploads');
            if (!fs.existsSync(absoluteUploadDir)) {
                fs.mkdirSync(absoluteUploadDir, { recursive: true });
            }

            const docId = uuidv4();
            const fileExt = path.extname(fileName);
            const kbFileName = `${docId}${fileExt}`;
            const kbFilePath = path.join(absoluteUploadDir, kbFileName);
            const relativeKbPath = path.join(relativeUploadDir, kbFileName).replace(/\\/g, '/');

            // Physical copy
            if (fs.existsSync(absoluteSrcPath)) {
                fs.copyFileSync(absoluteSrcPath, kbFilePath);
                console.log(`✅ [ArchiveService] File copied to ${kbFilePath}`);
            } else {
                throw new Error(`Source file not found: ${absoluteSrcPath}`);
            }

            // 3. Create document record
            const stats = fs.statSync(kbFilePath);
            await run(`
                INSERT INTO documents (
                    id, title, content, original_content, summary, 
                    category_id, author_id, tags, file_path, file_name, 
                    file_type, file_size, is_published, is_private, 
                    source_module, source_id, source_path
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
            `, [
                docId,
                title,
                `来自模块 [${modulePath}] 的归档报告: ${title}`, // Default content
                '', // Original content will be populated by RAG parser
                `自动归档成果: ${fileName}`,
                categoryId,
                userId,
                sourceModule,
                relativeKbPath,
                fileName,
                fileExt.replace('.', ''),
                stats.size,
                1, // is_published
                isPrivate ? 1 : 0,
                sourceModule,
                sourceId,
                modulePath
            ]);

            console.log(`✅ [ArchiveService] Document record created: ${docId}`);

            // 4. Trigger RAG Indexing
            rag.indexSingleDocument(docId).catch(err => {
                console.error(`❌ [ArchiveService] RAG indexing failed for ${docId}:`, err);
            });

            return { success: true, docId };
        } catch (error) {
            console.error('❌ [ArchiveService] Archiving failed:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Ensure the category hierarchy exists (e.g., "任务协作/任务管理")
     * Returns the ID of the leaf category.
     */
    async ensureHierarchy(pathStr) {
        const parts = pathStr.split('/').map(p => p.trim());
        let parentId = null;
        let lastId = null;

        for (const part of parts) {
            // Check if exists
            let cat = await queryOne(
                'SELECT id FROM categories WHERE name = $1 AND (parent_id = $2 OR (parent_id IS NULL AND $2 IS NULL))',
                [part, parentId]
            );

            if (!cat) {
                const newId = `cat-${uuidv4().substring(0, 8)}`;
                await run(
                    'INSERT INTO categories (id, name, parent_id, description) VALUES ($1, $2, $3, $4)',
                    [newId, part, parentId, `自动创建的镜像目录: ${part}`]
                );
                lastId = newId;
            } else {
                lastId = cat.id;
            }
            parentId = lastId;
        }

        return lastId;
    }
}

module.exports = new ArchiveService();
