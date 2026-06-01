/**
 * 邮件管理工具
 * 包含邮件草稿生成、收件箱查询等功能
 */

const { queryOne } = require('../../../db');

const emailTools = {
    // 邮件草稿生成
    draft_email: {
        description: '根据场景生成邮件草稿（会议邀请、工作汇报、请假申请等）',
        parameters: ['email_type', 'recipient', 'subject', 'key_points'],
        execute: async (params, userId) => {
            try {
                const { email_type, recipient, subject, key_points } = params;

                const user = await queryOne('SELECT real_name, position, email FROM users WHERE id = $1', [userId]);
                const senderName = user?.real_name || '用户';

                const templates = {
                    meeting_invite: {
                        subject_prefix: '会议邀请：',
                        greeting: `尊敬的${recipient || '收件人'}：`,
                        body: `诚邀您参加以下会议：\n\n会议主题：${subject || '待定'}\n会议时间：[请填写]\n会议地点：[请填写]\n\n${key_points || '请准时参加。'}`,
                        closing: `期待您的参与！\n\n${senderName}`
                    },
                    work_report: {
                        subject_prefix: '工作汇报：',
                        greeting: `${recipient || '领导'}您好：`,
                        body: `现将工作进展汇报如下：\n\n${key_points || '一、完成工作\n\n二、进行中工作\n\n三、遇到的问题'}`,
                        closing: `请审阅，如有问题请随时沟通。\n\n${senderName}`
                    },
                    leave_request: {
                        subject_prefix: '请假申请：',
                        greeting: `${recipient || '领导'}您好：`,
                        body: `因${key_points || '[请填写请假原因]'}，特申请请假。\n\n请假时间：[开始日期] 至 [结束日期]\n工作交接：[已安排/待安排]`,
                        closing: `望批准！\n\n${senderName}`
                    },
                    general: {
                        subject_prefix: '',
                        greeting: `${recipient || '您'}好：`,
                        body: key_points || '[请填写邮件内容]',
                        closing: `此致\n敬礼！\n\n${senderName}`
                    }
                };

                const template = templates[email_type] || templates.general;

                const draft = {
                    subject: template.subject_prefix + (subject || ''),
                    to: recipient || '',
                    body: `${template.greeting}\n\n${template.body}\n\n${template.closing}`,
                    from: user?.email || ''
                };

                return {
                    success: true,
                    data: draft,
                    message: `已生成${email_type || '通用'}邮件草稿`
                };
            } catch (error) {
                return { success: false, message: '生成邮件草稿失败: ' + error.message };
            }
        }
    },

    // 获取收件箱
    get_inbox_emails: {
        description: '获取收件箱邮件列表',
        parameters: ['limit', 'folder'],
        execute: async (params, userId) => {
            try {
                const account = await queryOne('SELECT email FROM email_accounts WHERE user_id = $1', [userId]);
                if (!account) {
                    return { success: false, message: '您尚未配置邮箱账户，请先在设置中配置' };
                }

                return {
                    success: true,
                    data: { email: account.email, message: '邮件功能需要配置 IMAP 访问' },
                    message: '邮件查询功能开发中'
                };
            } catch (error) {
                return { success: false, message: '获取收件箱失败: ' + error.message };
            }
        }
    }
};

module.exports = emailTools;
