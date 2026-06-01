import React, { useState, useEffect } from 'react';

export default function PropertyPanel({ node, setNodes }) {
    const [label, setLabel] = useState(node.data.label);
    const [approverType, setApproverType] = useState(node.data.approverType || 'user');

    useEffect(() => {
        setLabel(node.data.label);
        setApproverType(node.data.approverType || 'user');
    }, [node]);

    const handleChange = (newLabel) => {
        setLabel(newLabel);
        setNodes((nds) =>
            nds.map((n) => {
                if (n.id === node.id) {
                    n.data = { ...n.data, label: newLabel };
                }
                return n;
            })
        );
    };

    const handleTypeChange = (newType) => {
        setApproverType(newType);
        setNodes((nds) =>
            nds.map((n) => {
                if (n.id === node.id) {
                    n.data = { ...n.data, approverType: newType };
                }
                return n;
            })
        );
    };

    return (
        <div className="p-4">
            <h3 className="text-lg font-bold mb-4 border-b pb-2">属性设置: {node.type}</h3>

            <div className="mb-4">
                <label className="block text-sm font-medium mb-1">节点名称</label>
                <input
                    type="text"
                    value={label}
                    onChange={(e) => handleChange(e.target.value)}
                    className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                />
            </div>

            {node.type === 'default' && (
                <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">审批人类型</label>
                    <select
                        value={approverType}
                        onChange={(e) => handleTypeChange(e.target.value)}
                        className="w-full border p-2 rounded"
                    >
                        <option value="user">指定用户</option>
                        <option value="role">角色</option>
                        <option value="manager">部门主管</option>
                        <option value="self_select">申请人自选</option>
                    </select>
                </div>
            )}

            <div className="text-xs text-gray-400 mt-4">
                节点ID: {node.id}
            </div>
        </div>
    );
}
