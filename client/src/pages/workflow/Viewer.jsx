import React, { useEffect, useMemo } from 'react';
import ReactFlow, {
    ReactFlowProvider,
    Controls,
    Background,
    useNodesState,
    useEdgesState,
    MarkerType
} from 'reactflow';
import 'reactflow/dist/style.css';

const nodeTypes = {};

/**
 * WorkflowViewer - Read-only flow visualization with path highlighting
 * @param {Object} flowChart - { nodes, edges }
 * @param {string} currentStep - Current active node ID
 * @param {string} status - Request status (pending/approved/rejected)
 * @param {Array<string>} approvedNodes - List of node IDs that have been approved (for path highlighting)
 */
export default function WorkflowViewer({ flowChart, currentStep, status, approvedNodes = [] }) {
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);

    // Create a set for O(1) lookup
    const approvedNodeSet = useMemo(() => new Set(approvedNodes), [approvedNodes]);

    useEffect(() => {
        if (flowChart) {
            const styledNodes = (flowChart.nodes || []).map(node => {
                let style = { ...node.style };
                let className = node.className || '';

                // Priority 1: Current active step (blue pulse)
                if (node.id === currentStep && status === 'pending') {
                    style = {
                        ...style,
                        borderColor: '#3b82f6',
                        borderWidth: 3,
                        boxShadow: '0 0 0 4px rgba(59, 130, 246, 0.3)',
                        background: '#eff6ff'
                    };
                    className += ' animate-pulse';
                }
                // Priority 2: Approved nodes (green)
                else if (approvedNodeSet.has(node.id)) {
                    style = {
                        ...style,
                        borderColor: '#22c55e',
                        borderWidth: 2,
                        background: '#f0fdf4'
                    };
                }
                // Priority 3: End state styling
                else if (status === 'approved' && (node.type === 'output' || node.data?.label?.includes('结束'))) {
                    style = {
                        ...style,
                        borderColor: '#22c55e',
                        borderWidth: 2,
                        background: '#dcfce7'
                    };
                }
                else if (status === 'rejected' && (node.type === 'output' || node.data?.label?.includes('结束'))) {
                    style = {
                        ...style,
                        borderColor: '#ef4444',
                        borderWidth: 2,
                        background: '#fef2f2'
                    };
                }

                return {
                    ...node,
                    type: node.type || 'default',
                    style,
                    className,
                    data: { ...node.data, label: node.data?.label || 'Node' },
                    draggable: false,
                    connectable: false,
                    selectable: false
                };
            });

            // Style edges based on approved path
            const styledEdges = (flowChart.edges || []).map(edge => {
                const isApprovedPath = approvedNodeSet.has(edge.source) &&
                    (approvedNodeSet.has(edge.target) || edge.target === currentStep);

                return {
                    ...edge,
                    animated: edge.target === currentStep && status === 'pending',
                    style: {
                        stroke: isApprovedPath ? '#22c55e' : '#b1b1b7',
                        strokeWidth: isApprovedPath ? 2.5 : 1.5
                    },
                    markerEnd: {
                        type: MarkerType.ArrowClosed,
                        color: isApprovedPath ? '#22c55e' : '#b1b1b7',
                    },
                };
            });

            setNodes(styledNodes);
            setEdges(styledEdges);
        }
    }, [flowChart, currentStep, status, approvedNodeSet]);

    if (!flowChart) return <div className="p-4 text-center text-gray-400">暂无流程图数据</div>;

    return (
        <div style={{ width: '100%', height: '100%' }} className="bg-gray-50 rounded-lg border border-gray-100">
            <ReactFlowProvider>
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    fitView
                    nodesDraggable={false}
                    nodesConnectable={false}
                    elementsSelectable={false}
                    zoomOnScroll={false}
                    zoomOnPinch={false}
                    panOnScroll={false}
                >
                    <Background color="#efecf0" gap={16} />
                    <Controls showInteractive={false} />
                </ReactFlow>
            </ReactFlowProvider>
        </div>
    );
}
