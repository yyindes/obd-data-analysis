const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken, optionalAuth, isAdmin } = require('../middleware/auth');

const router = express.Router();

// Build category tree structure
const buildCategoryTree = (categories, parentId = null) => {
  return categories
    .filter(cat => cat.parent_id === parentId)
    .map(cat => ({
      ...cat,
      children: buildCategoryTree(categories, cat.id)
    }));
};

// Get all categories
router.get('/', async (req, res) => {
  try {
    const { flat } = req.query;
    const categories = await query('SELECT * FROM categories ORDER BY sort_order ASC, created_at ASC');

    // Get document count for each category
    const categoriesWithCount = [];
    for (const cat of categories) {
      const countResult = await queryOne(
        'SELECT COUNT(*) as count FROM documents WHERE category_id = $1 AND is_published = 1',
        [cat.id]
      );
      categoriesWithCount.push({
        ...cat,
        document_count: countResult?.count || 0
      });
    }

    if (flat === 'true') {
      res.json(categoriesWithCount);
    } else {
      res.json({
        list: categoriesWithCount,
        tree: buildCategoryTree(categoriesWithCount)
      });
    }
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Failed to get categories' });
  }
});

// Get single category
router.get('/:id', async (req, res) => {
  try {
    const category = await queryOne('SELECT * FROM categories WHERE id = $1', [req.params.id]);

    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const countResult = await queryOne(
      'SELECT COUNT(*) as count FROM documents WHERE category_id = $1 AND is_published = 1',
      [category.id]
    );
    category.document_count = countResult?.count || 0;

    res.json(category);
  } catch (error) {
    console.error('Get category error:', error);
    res.status(500).json({ error: 'Failed to get categories' });
  }
});

// Create category (requires login)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, description, icon, color, parent_id } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Category name cannot be empty' });
    }

    // Check if category name already exists (under same parent)
    let existing;
    if (parent_id) {
      existing = await queryOne(
        'SELECT id FROM categories WHERE name = $1 AND parent_id = $2',
        [name, parent_id]
      );
    } else {
      existing = await queryOne(
        'SELECT id FROM categories WHERE name = $1 AND parent_id IS NULL',
        [name]
      );
    }
    if (existing) {
      return res.status(400).json({ error: 'Category name already exists at this level' });
    }

    // If parent_id specified, verify parent exists
    if (parent_id) {
      const parentCat = await queryOne('SELECT id FROM categories WHERE id = $1', [parent_id]);
      if (!parentCat) {
        return res.status(400).json({ error: 'Parent category not found' });
      }
    }

    const categoryId = uuidv4();
    let maxOrder;
    if (parent_id) {
      maxOrder = await queryOne('SELECT MAX(sort_order) as max FROM categories WHERE parent_id = $1', [parent_id]);
    } else {
      maxOrder = await queryOne('SELECT MAX(sort_order) as max FROM categories WHERE parent_id IS NULL');
    }
    const sortOrder = (maxOrder?.max || 0) + 1;

    await run(
      'INSERT INTO categories (id, name, description, icon, color, sort_order, parent_id) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [categoryId, name, description || '', icon || '', color || '#3B82F6', sortOrder, parent_id || null]
    );

    const category = await queryOne('SELECT * FROM categories WHERE id = $1', [categoryId]);
    res.status(201).json(category);
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update category (requires login)
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { name, description, icon, color, sort_order } = req.body;
    let parent_id = req.body.parent_id;
    if (parent_id === '') parent_id = null;

    const categoryId = req.params.id;

    const existing = await queryOne('SELECT * FROM categories WHERE id = $1', [categoryId]);
    if (!existing) {
      return res.status(404).json({ error: 'Category not found' });
    }

    // Cannot set category as its own child
    if (parent_id === categoryId) {
      return res.status(400).json({ error: 'Cannot set category as its own child' });
    }

    // Check for circular reference
    if (parent_id) {
      let checkId = parent_id;
      while (checkId) {
        const parent = await queryOne('SELECT parent_id FROM categories WHERE id = $1', [checkId]);
        if (!parent) break;
        if (parent.parent_id === categoryId) {
          return res.status(400).json({ error: 'Cannot create circular reference' });
        }
        checkId = parent.parent_id;
      }
    }

    // Check if new name conflicts with same level categories
    if (name) {
      const targetParentId = parent_id !== undefined ? parent_id : existing.parent_id;
      let nameConflict;
      if (targetParentId) {
        nameConflict = await queryOne(
          'SELECT id FROM categories WHERE name = $1 AND id != $2 AND parent_id = $3',
          [name, categoryId, targetParentId]
        );
      } else {
        nameConflict = await queryOne(
          'SELECT id FROM categories WHERE name = $1 AND id != $2 AND parent_id IS NULL',
          [name, categoryId]
        );
      }
      if (nameConflict) {
        return res.status(400).json({ error: 'Category name already exists at this level' });
      }
    }

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (icon) { updates.push(`icon = $${params.length + 1}`); params.push(icon); }
    if (color) { updates.push(`color = $${params.length + 1}`); params.push(color); }
    if (sort_order !== undefined) { updates.push(`sort_order = $${params.length + 1}`); params.push(sort_order); }
    if (parent_id !== undefined) { updates.push(`parent_id = $${params.length + 1}`); params.push(parent_id); }

    if (updates.length > 0) {
      params.push(categoryId);
      await run(`UPDATE categories SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const category = await queryOne('SELECT * FROM categories WHERE id = $1', [categoryId]);
    res.json(category);
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete category (requires admin permission)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: 'Admin permission required' });
    }

    const categoryId = req.params.id;

    // Check if there are documents using this category
    const docCount = await queryOne(
      'SELECT COUNT(*) as count FROM documents WHERE category_id = $1',
      [categoryId]
    );

    if (docCount?.count > 0) {
      return res.status(400).json({ error: 'Cannot delete: category has documents' });
    }

    // Check if there are sub-categories
    const childCount = await queryOne(
      'SELECT COUNT(*) as count FROM categories WHERE parent_id = $1',
      [categoryId]
    );

    if (childCount?.count > 0) {
      return res.status(400).json({ error: 'Cannot delete: category has sub-categories' });
    }

    await run('DELETE FROM categories WHERE id = $1', [categoryId]);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

module.exports = router;
