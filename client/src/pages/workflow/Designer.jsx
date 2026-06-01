import React, { useState, useCallback, useRef, useEffect } from 'react';
import ReactFlow, {
    ReactFlowProvider,
    addEdge,
    useNodesState,
    useEdgesState,
    Controls,
    Background,
    MiniMap
} from 'reactflow';
import 'reactflow/dist/style.css';
import Sidebar from './designer/Sidebar';
import PropertyPanel from './designer/PropertyPanel';
import FormDesigner from '../../components/workflow/FormDesigner';
import { workflowAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { GitBranch, FileText, Save, ArrowLeft } from 'lucide-react';

import { useParams, useNavigate } from 'react-router-dom';

const initialNodes = [
    {
        id: 'start',
        type: 'input',
        data: { label: 'Start Flow' },
        position: { x: 250, y: 5 },
    },
];

let id = 0;
const getId = () => `node_${id++}`;

export default function WorkflowDesigner() {
    const { id: templateId } = useParams();
    const navigate = useNavigate();
    const reactFlowWrapper = useRef(null);
    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [reactFlowInstance, setReactFlowInstance] = useState(null);
    const [selectedNode, setSelectedNode] = useState(null);
    const [template, setTemplate] = useState(null);
    const [activeTab, setActiveTab] = useState('flow'); // 'flow' | 'form'
    const [formFields, setFormFields] = useState([]);

    useEffect(() => {
        if (templateId) {
            loadTemplate();
        }
    }, [templateId]);

    const loadTemplate = async () => {
        try {
            const res = await workflowAPI.getTemplate(templateId);
            setTemplate(res.data || res);
            const data = res.data || res;
            if (data.flow_chart) {
                const flow = typeof data.flow_chart === 'string' ? JSON.parse(data.flow_chart) : data.flow_chart;
                setNodes(flow.nodes || initialNodes);
                setEdges(flow.edges || []);
            }
            if (data.form_fields) {
                const fields = typeof data.form_fields === 'string' ? JSON.parse(data.form_fields) : data.form_fields;
                setFormFields(fields || []);
            }
        } catch (error) {
            console.error('Failed to load template', error);
            toast.error('加载模版失败');
        }
    };

    const handleSave = async () => {
        if (reactFlowInstance && template) {
            const flow = reactFlowInstance.toObject();
            try {
                await workflowAPI.updateTemplate(templateId, {
                    ...template,
                    flow_chart: JSON.stringify(flow),
                    form_fields: JSON.stringify(formFields)
                });
                toast.success('流程设计已保存');
            } catch (error) {
                console.error('Save error', error);
                toast.error('保存失败');
            }
        }
    };

    const onConnect = useCallback((params) => setEdges((eds) => addEdge(params, eds)), []);

    const onDragOver = useCallback((event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }, []);

    const onDrop = useCallback(
        (event) => {
            event.preventDefault();

            const type = event.dataTransfer.getData('application/reactflow');
            if (typeof type === 'undefined' || !type) {
                return;
            }

            const position = reactFlowInstance.screenToFlowPosition({
                x: event.clientX,
                y: event.clientY,
            });
            const newNode = {
                id: getId(),
                type,
                position,
                data: { label: `${type} node` },
            };

            setNodes((nds) => nds.concat(newNode));
        },
        [reactFlowInstance]
    );

    const onNodeClick = (event, node) => {
        setSelectedNode(node);
    };

    const tabs = [
        { key: 'flow', label: '流程设计', icon: GitBranch },
        { key: 'form', label: '表单设计', icon: FileText },
    ];

    return (
        <div className="flex flex-col h-[calc(100vh-64px)] w-full">
            {/* Header */}
            <div className="bg-white border-b px-4 py-3 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/workflow/new')} className="text-gray-500 hover:text-gray-700">
                        <ArrowLeft size={20} />
                    </button>
                    <h1 className="text-lg font-bold text-gray-800">{template?.name || '流程设计器'}</h1>
                    {/* Tabs */}
                    <div className="flex bg-gray-100 rounded-lg p-1 ml-4">
                        {tabs.map(tab => {
                            const Icon = tab.icon;
                            return (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`flex items-center gap-2 px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === tab.key ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <Icon size={16} />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
                <button
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow hover:bg-blue-700 flex items-center gap-2 font-medium"
                    onClick={handleSave}
                >
                    <Save size={16} />
                    保存设计
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden">
                {activeTab === 'flow' ? (
                    <div className="flex h-full w-full">
                        <ReactFlowProvider>
                            <div className="w-64 border-r bg-white">
                                <Sidebar />
                            </div>

                            <div className="flex-1 h-full relative" ref={reactFlowWrapper}>
                                <ReactFlow
                                    nodes={nodes}
                                    edges={edges}
                                    onNodesChange={onNodesChange}
                                    onEdgesChange={onEdgesChange}
                                    onConnect={onConnect}
                                    onInit={setReactFlowInstance}
                                    onDrop={onDrop}
                                    onDragOver={onDragOver}
                                    onNodeClick={onNodeClick}
                                    fitView
                                >
                                    <Controls />
                                    <Background color="#aaa" gap={16} />
                                    <MiniMap />
                                </ReactFlow>
                            </div>

                            <div className="w-80 border-l bg-white">
                                {selectedNode ? (
                                    <PropertyPanel
                                        node={selectedNode}
                                        setNodes={setNodes}
                                    />
                                ) : (
                                    <div className="p-4 text-gray-500 text-center mt-10">
                                        请选择节点以编辑属性
                                    </div>
                                )}
                            </div>
                        </ReactFlowProvider>
                    </div>
                ) : (
                    <div className="h-full p-4 bg-gray-50">
                        <FormDesigner
                            formFields={formFields}
                            onChange={(fields) => setFormFields(fields)}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}

