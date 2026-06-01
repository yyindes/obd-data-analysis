import React from 'react';

export default function Sidebar() {
    const onDragStart = (event, nodeType) => {
        event.dataTransfer.setData('application/reactflow', nodeType);
        event.dataTransfer.effectAllowed = 'move';
    };

    return (
        <div className="p-4">
            <h3 className="text-lg font-bold mb-4">工具箱</h3>
            <div className="space-y-2">
                <div
                    className="p-3 border border-blue-500 rounded cursor-move bg-blue-50 hover:bg-blue-100 transition-colors"
                    onDragStart={(event) => onDragStart(event, 'input')}
                    draggable
                >
                    开始节点
                </div>
                <div
                    className="p-3 border border-gray-500 rounded cursor-move bg-white hover:bg-gray-50 transition-colors"
                    onDragStart={(event) => onDragStart(event, 'default')}
                    draggable
                >
                    审批节点
                </div>
                <div
                    className="p-3 border border-orange-500 rounded cursor-move bg-orange-50 hover:bg-orange-100 transition-colors"
                    onDragStart={(event) => onDragStart(event, 'output')}
                    draggable
                >
                    结束节点
                </div>
            </div>

            <div className="mt-8">
                <p className="text-xs text-gray-400">拖拽节点到画布</p>
            </div>
        </div>
    );
}
