
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../routes/settings.js');

try {
    const data = fs.readFileSync(filePath, 'utf8');
    const lines = data.split('\n');

    // Check line 629 (index 628)
    if (!lines[628].includes('// Auto-sync Role based on Position')) {
        console.error('Line 629 matches: ' + lines[628]);
        // It might have shifted?
        // Let's print +/- 5 lines
        for (let i = 625; i < 635; i++) {
            console.log(i + 1 + ': ' + lines[i]);
        }
        process.exit(1);
    }

    console.log('Found start of block at line 629.');

    const newContent = [
        "    // Auto-sync Role based on Position",
        "    let roleToUpdate = role;",
        "",
        "    if (position) {",
        "      const positionToRole = {",
        "        '董事长': 'chairman',",
        "        '总经理': 'gm',",
        "        '副总经理': 'vgm',",
        "        '部长': 'minister',",
        "        '副部长': 'deputy_minister',",
        "        '工作人员': 'user',",
        "        '普通员工': 'user',",
        "        '部门经理': 'manager'",
        "      };",
        "      const suggestedRole = positionToRole[position];",
        "",
        "      if (suggestedRole) {",
        "        const currentOrNewRole = roleToUpdate !== undefined ? roleToUpdate : user.role;",
        "        // Don't override if user is/becoming admin/superadmin, or if it is a superadmin account",
        "        if (!['superadmin', 'admin'].includes(currentOrNewRole) && user.role !== 'superadmin') {",
        "          roleToUpdate = suggestedRole;",
        "        }",
        "      }",
        "    }",
        "",
        "    if (roleToUpdate !== undefined) {",
        "      // Permission Check:",
        "      if ((roleToUpdate === 'superadmin' || user.role === 'superadmin') && req.user.role !== 'superadmin') {",
        "         if (roleToUpdate !== user.role) {",
        "             return res.status(403).json({ error: '无权修改超级管理员角色' });",
        "         }",
        "      } else {",
        "         updates.push(`role = $${paramIndex++}`);",
        "         params.push(roleToUpdate);",
        "      }",
        "    }"
    ].join('\n');

    const startIdx = 628;
    const endIdx = 689;
    const deleteCount = endIdx - startIdx + 1;

    console.log('Replacing lines ' + (startIdx + 1) + ' to ' + (endIdx + 1));

    lines.splice(startIdx, deleteCount, newContent);

    fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
    console.log('Successfully patched settings.js');

} catch (err) {
    console.error('Error:', err);
}
