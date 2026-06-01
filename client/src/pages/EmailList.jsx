import { useState, useEffect } from 'react';
import { emailAPI } from '../services/api';
import RichTextEditor from '../components/RichTextEditor';
import { useAuth } from '../contexts/AuthContext';
import {
  Mail, Inbox, Send, Settings, RefreshCw, Plus, Trash2, Star,
  ChevronRight, Paperclip, Clock, User, X, Check, AlertCircle,
  Eye, ArrowLeft, Folder, Search
} from 'lucide-react';
import toast from 'react-hot-toast';

// 系统邮箱配置表单（管理员专用）
function SystemEmailSettings({ settings, onSave, onCancel }) {
  const [form, setForm] = useState({
    imap_host: settings?.imap_host || 'imap.exmail.qq.com',
    imap_port: settings?.imap_port || 993,
    imap_secure: settings?.imap_secure ?? true,
    smtp_host: settings?.smtp_host || 'smtp.exmail.qq.com',
    smtp_port: settings?.smtp_port || 465,
    smtp_secure: settings?.smtp_secure ?? true,
    company_domain: settings?.company_domain || ''
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.imap_host || !form.smtp_host) {
      toast.error('请填写服务器地址');
      return;
    }
    setSaving(true);
    try {
      await emailAPI.saveSettings(form);
      toast.success('系统邮箱配置保存成功');
      onSave();
    } catch (error) {
      toast.error(error.response?.data?.error || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl">
          <Settings size={24} className="text-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">系统邮箱配置</h2>
          <p className="text-sm text-gray-500">配置企业邮箱服务器（全员生效）</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
          <p className="text-sm text-purple-700">
            <AlertCircle size={16} className="inline mr-2" />
            管理员配置服务器信息后，员工只需填写自己的邮箱和密码即可使用
          </p>
        </div>

        {/* IMAP 设置 */}
        <div className="p-4 bg-gray-50 rounded-xl">
          <h3 className="font-medium text-gray-700 mb-3">收件服务器 (IMAP)</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="col-span-2 md:col-span-1">
              <label className="block text-xs text-gray-500 mb-1">服务器地址</label>
              <input
                type="text"
                value={form.imap_host}
                onChange={e => setForm({ ...form, imap_host: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">端口</label>
              <input
                type="number"
                value={form.imap_port}
                onChange={e => setForm({ ...form, imap_port: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.imap_secure}
                  onChange={e => setForm({ ...form, imap_secure: e.target.checked })}
                  className="w-4 h-4 rounded text-purple-500"
                />
                <span className="text-sm text-gray-600">SSL/TLS</span>
              </label>
            </div>
          </div>
        </div>

        {/* SMTP 设置 */}
        <div className="p-4 bg-gray-50 rounded-xl">
          <h3 className="font-medium text-gray-700 mb-3">发件服务器 (SMTP)</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="col-span-2 md:col-span-1">
              <label className="block text-xs text-gray-500 mb-1">服务器地址</label>
              <input
                type="text"
                value={form.smtp_host}
                onChange={e => setForm({ ...form, smtp_host: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">端口</label>
              <input
                type="number"
                value={form.smtp_port}
                onChange={e => setForm({ ...form, smtp_port: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.smtp_secure}
                  onChange={e => setForm({ ...form, smtp_secure: e.target.checked })}
                  className="w-4 h-4 rounded text-purple-500"
                />
                <span className="text-sm text-gray-600">SSL/TLS</span>
              </label>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">企业域名（可选）</label>
          <input
            type="text"
            value={form.company_domain}
            onChange={e => setForm({ ...form, company_domain: e.target.value })}
            className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-purple-500"
            placeholder="如: company.com"
          />
        </div>

        <div className="flex justify-end gap-3 pt-4">
          {onCancel && (
            <button onClick={onCancel} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
              取消
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:shadow-lg disabled:opacity-50"
          >
            {saving ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}

// 用户邮箱配置表单（普通员工）
function EmailConfigForm({ account, systemConfigured, onSave, onCancel }) {
  const [form, setForm] = useState({
    email: account?.email || '',
    password: '',
    display_name: account?.display_name || ''
  });
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleTest = async () => {
    if (!form.email || !form.password) {
      toast.error('请填写邮箱和密码');
      return;
    }
    setTesting(true);
    try {
      await emailAPI.testConnection({ email: form.email, password: form.password });
      toast.success('连接测试成功！');
    } catch (error) {
      toast.error(error.response?.data?.error || '连接测试失败');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!form.email || !form.password) {
      toast.error('请填写邮箱地址和密码');
      return;
    }
    setSaving(true);
    try {
      await emailAPI.saveAccount(form);
      toast.success('邮箱配置保存成功');
      onSave();
    } catch (error) {
      toast.error(error.response?.data?.error || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl">
          <Settings size={24} className="text-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">邮箱配置</h2>
          <p className="text-sm text-gray-500">配置您的企业邮箱账户</p>
        </div>
      </div>

      {!systemConfigured && (
        <div className="p-4 bg-yellow-50 rounded-xl border border-yellow-100 mb-4">
          <p className="text-sm text-yellow-700">
            <AlertCircle size={16} className="inline mr-2" />
            系统邮箱服务器尚未配置，请联系管理员先进行系统配置
          </p>
        </div>
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">邮箱地址 *</label>
            <input
              type="email"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="your@company.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">显示名称</label>
            <input
              type="text"
              value={form.display_name}
              onChange={e => setForm({ ...form, display_name: e.target.value })}
              className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="发件人显示名称"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">授权码/密码 *</label>
          <input
            type="password"
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            className="w-full px-4 py-2.5 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="邮箱授权码（非登录密码）"
          />
          <p className="text-xs text-gray-400 mt-1">企业微信邮箱需要在设置中生成授权码</p>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          {onCancel && (
            <button onClick={onCancel} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
              取消
            </button>
          )}
          <button
            onClick={handleTest}
            disabled={testing || !systemConfigured}
            className="flex items-center gap-2 px-4 py-2 border-2 border-blue-500 text-blue-500 rounded-lg hover:bg-blue-50 disabled:opacity-50"
          >
            {testing ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
            测试连接
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg hover:shadow-lg disabled:opacity-50"
          >
            {saving ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}

// 写邮件表单 (支持自动保存)
function ComposeEmail({ onClose, onSent }) {
  const [form, setForm] = useState({
    to: '',
    cc: '',
    subject: '',
    html: ''
  });
  const [sending, setSending] = useState(false);
  const [draftId, setDraftId] = useState(null);
  const [saveStatus, setSaveStatus] = useState(''); // 'saving', 'saved', ''
  const [lastSaved, setLastSaved] = useState(null);

  // 自动保存逻辑
  useEffect(() => {
    // 只有当有内容时才保存
    if (!form.to && !form.subject && !form.html) return;

    const timer = setTimeout(async () => {
      setSaveStatus('saving');
      try {
        const res = await emailAPI.saveDraft({ ...form, id: draftId });
        if (res.data?.id) {
          setDraftId(res.data.id);
          setSaveStatus('saved');
          setLastSaved(new Date());
        }
      } catch (error) {
        console.error('Draft save failed:', error);
        setSaveStatus('error');
      }
    }, 1500); // 1.5秒防抖

    return () => clearTimeout(timer);
  }, [form]); // 监听表单变化

  const handleSend = async () => {
    if (!form.to || !form.subject) {
      toast.error('请填写收件人和主题');
      return;
    }
    setSending(true);
    try {
      await emailAPI.send(form);
      toast.success('邮件发送成功');
      // 发送成功后删除草稿
      if (draftId) {
        try { await emailAPI.deleteDraft(draftId); } catch (e) { }
      }
      onSent?.();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || '发送失败');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl h-[85vh] flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Send size={20} /> 写邮件
            </h2>
            {/* 保存状态指示器 */}
            {saveStatus && (
              <span className="text-xs text-white/80 bg-white/20 px-2 py-1 rounded-full flex items-center gap-1">
                {saveStatus === 'saving' && <RefreshCw size={10} className="animate-spin" />}
                {saveStatus === 'saved' && <Check size={10} />}
                {saveStatus === 'saving' ? '正在保存草稿...' :
                  saveStatus === 'saved' ? `草稿已保存 ${lastSaved?.toLocaleTimeString()}` : '保存失败'}
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
            <X size={20} className="text-white" />
          </button>
        </div>

        <div className="p-6 space-y-4 flex-1 flex flex-col overflow-hidden">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">收件人 *</label>
              <input
                type="text"
                value={form.to}
                onChange={e => setForm({ ...form, to: e.target.value })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="多个收件人用逗号分隔"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">抄送</label>
              <input
                type="text"
                value={form.cc}
                onChange={e => setForm({ ...form, cc: e.target.value })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="抄送收件人"
              />
            </div>
          </div>
          <div>
            <input
              type="text"
              value={form.subject}
              onChange={e => setForm({ ...form, subject: e.target.value })}
              className="w-full px-4 py-2 text-lg font-medium border-b-2 border-gray-100 focus:border-blue-500 focus:outline-none placeholder-gray-400"
              placeholder="邮件主题"
            />
          </div>
          <div className="flex-1 border border-gray-200 rounded-xl overflow-hidden flex flex-col">
            <RichTextEditor
              content={form.html}
              onChange={(html) => setForm({ ...form, html })}
              className="flex-1 h-full"
            />
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-3 flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium">
            取消
          </button>
          <button
            onClick={handleSend}
            disabled={sending}
            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg hover:shadow-lg disabled:opacity-50 font-medium"
          >
            {sending ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />}
            发送
          </button>
        </div>
      </div>
    </div>
  );
}

// 邮件详情
function EmailDetail({ email, onBack }) {
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN');
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-6 py-4 border-b flex items-center gap-4">
        <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-lg">
          <ArrowLeft size={20} className="text-gray-600" />
        </button>
        <h2 className="text-lg font-semibold text-gray-900 flex-1">{email.subject}</h2>
      </div>

      <div className="px-6 py-4 border-b bg-gray-50">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center text-white font-bold">
            {email.from?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1">
            <p className="font-medium text-gray-900">{email.from}</p>
            <p className="text-sm text-gray-500">收件人: {email.to}</p>
            {email.cc && <p className="text-sm text-gray-500">抄送: {email.cc}</p>}
            <p className="text-sm text-gray-400 mt-1">{formatDate(email.date)}</p>
          </div>
        </div>
      </div>

      <div className="p-6">
        {email.html ? (
          <div className="prose max-w-none" dangerouslySetInnerHTML={{ __html: email.html }} />
        ) : (
          <pre className="whitespace-pre-wrap text-gray-700">{email.text}</pre>
        )}
      </div>

      {email.attachments?.length > 0 && (
        <div className="px-6 py-4 border-t bg-gray-50">
          <h3 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
            <Paperclip size={16} /> 附件 ({email.attachments.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {email.attachments.map((att, idx) => (
              <div key={idx} className="px-3 py-2 bg-white border rounded-lg text-sm text-gray-600">
                {att.filename}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// 主页面
export default function EmailList() {
  const { user } = useAuth();
  const [account, setAccount] = useState(null);
  const [settings, setSettings] = useState(null);
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [showSystemConfig, setShowSystemConfig] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [currentFolder, setCurrentFolder] = useState('INBOX');
  const [folders, setFolders] = useState([]);

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      // 并行加载系统配置和用户账户
      const [settingsRes, accountRes] = await Promise.all([
        emailAPI.getSettings().catch(() => ({ data: null })),
        emailAPI.getAccount().catch(() => ({ data: null }))
      ]);

      setSettings(settingsRes.data);
      setAccount(accountRes.data);

      if (accountRes.data && settingsRes.data?.is_configured) {
        loadEmails();
        loadFolders();
      }
    } catch (error) {
      console.error('Load data error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadEmails = async () => {
    try {
      setLoading(true);
      const res = await emailAPI.getInbox({ folder: currentFolder, limit: 50 });
      setEmails(res.data.data || []);
    } catch (error) {
      console.error('Load emails error:', error);
      toast.error('获取邮件列表失败');
    } finally {
      setLoading(false);
    }
  };

  const loadFolders = async () => {
    try {
      const res = await emailAPI.getFolders();
      setFolders(res.data || []);
    } catch (error) {
      console.error('Load folders error:', error);
    }
  };

  const handleSelectEmail = async (email) => {
    setLoadingDetail(true);
    try {
      const res = await emailAPI.getMessage(email.uid, currentFolder);
      setSelectedEmail(res.data);
    } catch (error) {
      toast.error('获取邮件详情失败');
    } finally {
      setLoadingDetail(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  };

  const parseFrom = (from) => {
    if (!from) return { name: '未知', email: '' };
    const match = from.match(/^"?(.+?)"?\s*<(.+)>$/);
    if (match) return { name: match[1], email: match[2] };
    return { name: from, email: from };
  };

  if (loading && !account) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  // 未配置邮箱或系统未配置
  if ((!account || !settings?.is_configured) && !showConfig && !showSystemConfig) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 rounded-2xl p-6 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 backdrop-blur rounded-xl">
              <Mail size={32} />
            </div>
            <div>
              <h1 className="text-2xl font-bold">企业邮箱</h1>
              <p className="text-white/80">集成企业微信邮件系统</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <div className="w-20 h-20 bg-blue-100 rounded-full mx-auto flex items-center justify-center mb-4">
            <Mail size={40} className="text-blue-500" />
          </div>

          {!settings?.is_configured ? (
            <>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">系统邮箱未配置</h3>
              {isAdmin ? (
                <>
                  <p className="text-gray-500 mb-6">请先配置企业邮箱服务器</p>
                  <button
                    onClick={() => setShowSystemConfig(true)}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:shadow-lg transition-all"
                  >
                    <Settings size={20} />
                    配置服务器
                  </button>
                </>
              ) : (
                <p className="text-gray-500">请联系管理员配置企业邮箱服务器</p>
              )}
            </>
          ) : (
            <>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">尚未配置您的邮箱</h3>
              <p className="text-gray-500 mb-6">请配置您的企业微信邮箱账户</p>
              <button
                onClick={() => setShowConfig(true)}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-xl hover:shadow-lg transition-all"
              >
                <Settings size={20} />
                配置邮箱
              </button>
            </>
          )}
        </div>

        {/* 管理员快捷入口 */}
        {isAdmin && settings?.is_configured && (
          <div className="text-center">
            <button
              onClick={() => setShowSystemConfig(true)}
              className="text-sm text-purple-600 hover:underline"
            >
              管理员：修改系统邮箱配置
            </button>
          </div>
        )}
      </div>
    );
  }

  // 系统配置页面（管理员）
  if (showSystemConfig) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-purple-500 via-pink-500 to-rose-500 rounded-2xl p-6 text-white">
          <h1 className="text-2xl font-bold">系统邮箱配置</h1>
          <p className="text-white/80">管理员配置服务器信息</p>
        </div>
        <SystemEmailSettings
          settings={settings}
          onSave={() => {
            setShowSystemConfig(false);
            loadData();
          }}
          onCancel={() => setShowSystemConfig(false)}
        />
      </div>
    );
  }

  // 用户配置页面
  if (showConfig) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 rounded-2xl p-6 text-white">
          <h1 className="text-2xl font-bold">邮箱设置</h1>
        </div>
        <EmailConfigForm
          account={account}
          systemConfigured={settings?.is_configured}
          onSave={() => {
            setShowConfig(false);
            loadData();
          }}
          onCancel={account ? () => setShowConfig(false) : null}
        />
      </div>
    );
  }

  // 邮件详情
  if (selectedEmail) {
    return (
      <div className="space-y-6">
        <EmailDetail email={selectedEmail} onBack={() => setSelectedEmail(null)} />
      </div>
    );
  }

  // 邮件列表
  return (
    <div className="space-y-6">
      {/* 紧凑型顶部栏 (带渐变) */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 rounded-xl shadow-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* 背景装饰 */}
        <div className="absolute inset-0 bg-grid-white/10 pointer-events-none" />
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />

        {/* 左侧：标题与统计 */}
        <div className="relative flex items-center gap-6 z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 backdrop-blur rounded-lg text-white">
              <Mail size={20} />
            </div>
            <h1 className="text-lg font-bold text-white">企业邮箱</h1>
          </div>

          <div className="hidden md:block w-px h-8 bg-white/20"></div>

          {/* 迷你统计信息 */}
          <div className="hidden md:flex items-center gap-5">
            {[
              { label: '收件箱', value: emails.length, icon: Inbox },
              { label: '未读', value: emails.filter(e => !e.flags?.includes('\\Seen')).length, icon: AlertCircle },
              { label: '当前账号', value: account?.email, icon: User, valueClass: 'text-xs opacity-90 font-normal' }
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-sm text-white/90">
                <item.icon size={14} className="text-white/80" />
                <span className="opacity-80">{item.label}</span>
                <span className={`font-bold text-white ml-0.5 ${item.valueClass || ''}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧：操作按钮 */}
        <div className="relative flex items-center gap-2 z-10">
          <button
            onClick={() => setShowCompose(true)}
            className="inline-flex items-center px-3 py-1.5 bg-white text-blue-600 rounded-lg hover:bg-white/90 transition-all shadow-sm text-sm font-medium border border-transparent"
          >
            <Plus size={16} className="mr-1.5" />
            写邮件
          </button>

          <div className="flex bg-white/20 backdrop-blur rounded-lg p-0.5 ml-2">
            <button
              onClick={loadEmails}
              className="p-1.5 text-white hover:bg-white/20 rounded-md transition-colors"
              title="刷新"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={() => setShowConfig(true)}
              className="p-1.5 text-white hover:bg-white/20 rounded-md transition-colors"
              title="个人邮箱设置"
            >
              <Settings size={16} />
            </button>
            {isAdmin && (
              <button
                onClick={() => setShowSystemConfig(true)}
                className="p-1.5 text-white hover:bg-white/20 rounded-md transition-colors"
                title="系统邮箱配置"
              >
                <User size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 邮件列表 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <Inbox size={20} className="text-blue-500" />
            收件箱
          </h2>
          <span className="text-sm text-gray-500">{emails.length} 封邮件</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
          </div>
        ) : emails.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Mail size={40} className="mx-auto mb-3 text-gray-300" />
            收件箱为空
          </div>
        ) : (
          <div className="divide-y">
            {emails.map((email) => {
              const from = parseFrom(email.from);
              const isUnread = !email.flags?.includes('\\Seen');
              return (
                <div
                  key={email.uid}
                  onClick={() => handleSelectEmail(email)}
                  className={`px-6 py-4 hover:bg-gray-50 cursor-pointer transition-colors ${isUnread ? 'bg-blue-50/50' : ''}`}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center text-white font-medium flex-shrink-0">
                      {from.name[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-medium ${isUnread ? 'text-gray-900' : 'text-gray-600'}`}>
                          {from.name}
                        </span>
                        <span className="text-xs text-gray-400">{formatDate(email.date)}</span>
                      </div>
                      <p className={`text-sm truncate ${isUnread ? 'text-gray-900 font-medium' : 'text-gray-600'}`}>
                        {email.subject}
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-gray-300 flex-shrink-0" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 写邮件弹窗 */}
      {showCompose && (
        <ComposeEmail
          onClose={() => setShowCompose(false)}
          onSent={loadEmails}
        />
      )}
    </div>
  );
}
