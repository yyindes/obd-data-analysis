/**
 * MentionInput - 支持@提及的输入框组件
 * 在任务评论中使用
 */

import { useState, useRef, useEffect } from 'react';
import { AtSign, Send, X } from 'lucide-react';
import api from '../services/api';

export default function MentionInput({
    taskId,
    placeholder = '输入评论...',
    onSubmit,
    onMention,
    disabled = false
}) {
    const [value, setValue] = useState('');
    const [showMentions, setShowMentions] = useState(false);
    const [mentionQuery, setMentionQuery] = useState('');
    const [mentionPos, setMentionPos] = useState(0);
    const [users, setUsers] = useState([]);
    const [selectedMentions, setSelectedMentions] = useState([]);
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);

    // Search users for @mention
    useEffect(() => {
        if (!mentionQuery || mentionQuery.length < 1) {
            setUsers([]);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                const res = await api.get(`/organization/users?search=${encodeURIComponent(mentionQuery)}&limit=8`);
                setUsers(res.data?.users || []);
            } catch (error) {
                console.error('Search users failed:', error);
            }
        }, 200);

        return () => clearTimeout(timer);
    }, [mentionQuery]);

    const handleChange = (e) => {
        const text = e.target.value;
        setValue(text);

        // Detect @mention trigger
        const cursorPos = e.target.selectionStart;
        const textBeforeCursor = text.slice(0, cursorPos);
        const atMatch = textBeforeCursor.match(/@(\w*)$/);

        if (atMatch) {
            setShowMentions(true);
            setMentionPos(cursorPos - atMatch[0].length);
            setMentionQuery(atMatch[1]);
        } else {
            setShowMentions(false);
            setMentionQuery('');
        }
    };

    const handleSelectUser = (user) => {
        // Replace @query with @[name](id)
        const before = value.slice(0, mentionPos);
        const after = value.slice(inputRef.current?.selectionStart || mentionPos);
        const mentionText = `@${user.real_name} `;

        setValue(before + mentionText + after);
        setSelectedMentions([...selectedMentions, { id: user.id, name: user.real_name }]);
        setShowMentions(false);
        setMentionQuery('');

        // Focus back
        setTimeout(() => {
            inputRef.current?.focus();
            const newPos = before.length + mentionText.length;
            inputRef.current?.setSelectionRange(newPos, newPos);
        }, 0);
    };

    const handleSubmit = async () => {
        if (!value.trim()) return;

        setLoading(true);
        try {
            // Submit comment
            await onSubmit?.(value);

            // Create mentions if any
            if (selectedMentions.length > 0 && taskId) {
                try {
                    await api.post(`/tasks/${taskId}/mentions`, {
                        mentioned_user_ids: selectedMentions.map(m => m.id)
                    });
                } catch (e) {
                    console.error('Create mentions failed:', e);
                }
            }

            setValue('');
            setSelectedMentions([]);
        } catch (error) {
            console.error('Submit failed:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
        if (e.key === 'Escape') {
            setShowMentions(false);
        }
    };

    return (
        <div className="relative">
            {/* Selected Mentions */}
            {selectedMentions.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                    {selectedMentions.map((m, i) => (
                        <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs"
                        >
                            @{m.name}
                            <button
                                onClick={() => setSelectedMentions(selectedMentions.filter((_, j) => j !== i))}
                                className="hover:text-blue-900"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Input Area */}
            <div className="flex items-end gap-2">
                <div className="flex-1 relative">
                    <textarea
                        ref={inputRef}
                        value={value}
                        onChange={handleChange}
                        onKeyDown={handleKeyDown}
                        placeholder={placeholder}
                        disabled={disabled}
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none disabled:bg-gray-50"
                    />

                    <button
                        onClick={() => {
                            const pos = inputRef.current?.selectionStart || value.length;
                            setValue(value.slice(0, pos) + '@' + value.slice(pos));
                            setMentionPos(pos);
                            setShowMentions(true);
                            inputRef.current?.focus();
                        }}
                        className="absolute right-2 bottom-2 text-gray-400 hover:text-blue-500"
                        title="@提及"
                    >
                        <AtSign className="w-4 h-4" />
                    </button>
                </div>

                <button
                    onClick={handleSubmit}
                    disabled={!value.trim() || loading}
                    className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Send className="w-5 h-5" />
                </button>
            </div>

            {/* Mention Dropdown */}
            {showMentions && users.length > 0 && (
                <div className="absolute left-0 bottom-full mb-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 max-h-48 overflow-auto min-w-[200px] z-20">
                    {users.map(user => (
                        <button
                            key={user.id}
                            onClick={() => handleSelectUser(user)}
                            className="w-full px-3 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
                        >
                            {user.avatar ? (
                                <img src={user.avatar} className="w-6 h-6 rounded-full" alt="" />
                            ) : (
                                <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                                    {user.real_name?.[0]}
                                </div>
                            )}
                            <span className="text-sm">{user.real_name}</span>
                            <span className="text-xs text-gray-400">{user.department_name}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
