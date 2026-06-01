const express = require('express');
const Imap = require('imap');
const nodemailer = require('nodemailer');
const { simpleParser } = require('mailparser');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken, isAdmin } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// ============ System Email Settings (Admin Only) ============

// Get system email settings
router.get('/settings', (req, res) => {
  try {
    const settings = queryOne(
      'SELECT id, imap_host, imap_port, imap_secure, smtp_host, smtp_port, smtp_secure, company_domain, is_configured, updated_at FROM email_settings WHERE id = $1',
      ['default']
    );
    res.json(settings || null);
  } catch (error) {
    console.error('Get email settings error:', error);
    res.status(500).json({ error: 'Failed to get system email settings' });
  }
});

// Save system email settings (admin only)
router.post('/settings', async (req, res) => {
  try {
    // Check admin permission
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: 'Only admin can configure system email settings' });
    }

    const {
      imap_host,
      imap_port = 993,
      imap_secure = true,
      smtp_host,
      smtp_port = 465,
      smtp_secure = true,
      company_domain
    } = req.body;

    if (!imap_host || !smtp_host) {
      return res.status(400).json({ error: 'Please fill in server address' });
    }

    // Check if settings exist
    const existing = queryOne('SELECT id FROM email_settings WHERE id = $1', ['default']);

    if (existing) {
      run(
        `UPDATE email_settings SET 
          imap_host = $1, imap_port = $2, imap_secure = $3,
          smtp_host = $4, smtp_port = $5, smtp_secure = $6,
          company_domain = $7, is_configured = 1, updated_by = $8, updated_at = CURRENT_TIMESTAMP
        WHERE id = $9`,
        [imap_host, imap_port, imap_secure ? 1 : 0,
          smtp_host, smtp_port, smtp_secure ? 1 : 0,
          company_domain, req.user.id, 'default']
      );
    } else {
      run(
        `INSERT INTO email_settings (id, imap_host, imap_port, imap_secure, smtp_host, smtp_port, smtp_secure, company_domain, is_configured, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9)`,
        ['default', imap_host, imap_port, imap_secure ? 1 : 0,
          smtp_host, smtp_port, smtp_secure ? 1 : 0, company_domain, req.user.id]
      );
    }

    res.json({ message: 'System email settings saved successfully' });
  } catch (error) {
    console.error('Save email settings error:', error);
    res.status(500).json({ error: 'Failed to save system email settings' });
  }
});

// ============ User Email Account Management ============

// Get current user email account (combined with system settings)
router.get('/account', (req, res) => {
  try {
    // Get system settings
    const settings = queryOne(
      'SELECT imap_host, imap_port, imap_secure, smtp_host, smtp_port, smtp_secure, company_domain, is_configured FROM email_settings WHERE id = $1',
      ['default']
    );

    // Get user account
    const account = queryOne(
      'SELECT id, email, password, display_name, is_active, last_sync_at FROM email_accounts WHERE user_id = $1',
      [req.user.id]
    );

    // Merge settings
    if (account && settings?.is_configured) {
      res.json({
        ...account,
        imap_host: settings.imap_host,
        imap_port: settings.imap_port,
        imap_secure: settings.imap_secure,
        smtp_host: settings.smtp_host,
        smtp_port: settings.smtp_port,
        smtp_secure: settings.smtp_secure,
        system_configured: true
      });
    } else {
      res.json(account ? { ...account, system_configured: !!settings?.is_configured } : null);
    }
  } catch (error) {
    console.error('Get email account error:', error);
    res.status(500).json({ error: 'Failed to get email account' });
  }
});

// Save/update user email account
router.post('/account', async (req, res) => {
  try {
    const { email, password, display_name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Please fill in email address and password' });
    }

    // Check if account exists
    const existing = queryOne('SELECT id FROM email_accounts WHERE user_id = $1', [req.user.id]);

    if (existing) {
      run(
        `UPDATE email_accounts SET 
          email = $1, password = $2, display_name = $3, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $4`,
        [email, password, display_name, req.user.id]
      );
    } else {
      const id = uuidv4();
      run(
        `INSERT INTO email_accounts (id, user_id, email, password, display_name)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, req.user.id, email, password, display_name]
      );
    }

    res.json({ message: 'Email account saved successfully' });
  } catch (error) {
    console.error('Save email account error:', error);
    res.status(500).json({ error: 'Failed to save email account' });
  }
});

// Test email connection
router.post('/test-connection', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Please fill in email and password' });
    }

    // Get system settings
    const settings = queryOne(
      'SELECT imap_host, imap_port, imap_secure FROM email_settings WHERE id = $1 AND is_configured = 1',
      ['default']
    );

    if (!settings) {
      return res.status(400).json({ error: 'System email server not configured, please contact admin' });
    }

    const imap = new Imap({
      user: email,
      password: password,
      host: settings.imap_host,
      port: settings.imap_port,
      tls: settings.imap_secure === 1,
      tlsOptions: { rejectUnauthorized: false }
    });

    await new Promise((resolve, reject) => {
      imap.once('ready', () => {
        imap.end();
        resolve();
      });
      imap.once('error', (err) => {
        reject(err);
      });
      imap.connect();
    });

    res.json({ success: true, message: 'Email connection test successful' });
  } catch (error) {
    console.error('Test connection error:', error);
    res.status(400).json({ error: 'Connection failed: ' + (error.message || 'Please check configuration') });
  }
});

// ============ Email Receiving ============

// Get email list
router.get('/inbox', async (req, res) => {
  try {
    const { page = 1, limit = 20, folder = 'INBOX' } = req.query;

    // Get user account and system settings
    const account = queryOne('SELECT * FROM email_accounts WHERE user_id = $1', [req.user.id]);
    if (!account) {
      return res.status(400).json({ error: 'Please configure email first' });
    }

    const settings = queryOne('SELECT * FROM email_settings WHERE id = $1 AND is_configured = 1', ['default']);
    if (!settings) {
      return res.status(400).json({ error: 'System email server not configured, please contact admin' });
    }

    // Merge settings
    const fullAccount = {
      ...account,
      imap_host: settings.imap_host,
      imap_port: settings.imap_port,
      imap_secure: settings.imap_secure,
      smtp_host: settings.smtp_host,
      smtp_port: settings.smtp_port,
      smtp_secure: settings.smtp_secure
    };

    const emails = await fetchEmails(fullAccount, folder, parseInt(limit), parseInt(page));

    // Update last sync time
    run('UPDATE email_accounts SET last_sync_at = CURRENT_TIMESTAMP WHERE id = $1', [account.id]);

    res.json({
      data: emails,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: emails.length
      }
    });
  } catch (error) {
    console.error('Fetch inbox error:', error);
    res.status(500).json({ error: 'Failed to get email list: ' + (error.message || '') });
  }
});

// Get single email details
router.get('/message/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const { folder = 'INBOX' } = req.query;

    const account = queryOne('SELECT * FROM email_accounts WHERE user_id = $1', [req.user.id]);
    if (!account) {
      return res.status(400).json({ error: 'Please configure email first' });
    }

    const settings = queryOne('SELECT * FROM email_settings WHERE id = $1 AND is_configured = 1', ['default']);
    if (!settings) {
      return res.status(400).json({ error: 'System email server not configured' });
    }

    const fullAccount = {
      ...account,
      imap_host: settings.imap_host,
      imap_port: settings.imap_port,
      imap_secure: settings.imap_secure
    };

    const email = await fetchEmailDetail(fullAccount, folder, parseInt(uid));
    res.json(email);
  } catch (error) {
    console.error('Fetch email detail error:', error);
    res.status(500).json({ error: 'Failed to get email details' });
  }
});

// Get folder list
router.get('/folders', async (req, res) => {
  try {
    const account = queryOne('SELECT * FROM email_accounts WHERE user_id = $1', [req.user.id]);
    if (!account) {
      return res.status(400).json({ error: 'Please configure email first' });
    }

    const settings = queryOne('SELECT * FROM email_settings WHERE id = $1 AND is_configured = 1', ['default']);
    if (!settings) {
      return res.status(400).json({ error: 'System email server not configured' });
    }

    const fullAccount = {
      ...account,
      imap_host: settings.imap_host,
      imap_port: settings.imap_port,
      imap_secure: settings.imap_secure
    };

    const folders = await fetchFolders(fullAccount);
    res.json(folders);
  } catch (error) {
    console.error('Fetch folders error:', error);
    res.status(500).json({ error: 'Failed to get folder list' });
  }
});

// ============ Email Sending ============

// Send email
router.post('/send', async (req, res) => {
  try {
    const { to, cc, bcc, subject, html, text, attachments } = req.body;

    if (!to || !subject) {
      return res.status(400).json({ error: 'Please fill in recipient and subject' });
    }

    const account = queryOne('SELECT * FROM email_accounts WHERE user_id = $1', [req.user.id]);
    if (!account) {
      return res.status(400).json({ error: 'Please configure email first' });
    }

    const settings = queryOne('SELECT * FROM email_settings WHERE id = $1 AND is_configured = 1', ['default']);
    if (!settings) {
      return res.status(400).json({ error: 'System email server not configured, please contact admin' });
    }

    const transporter = nodemailer.createTransport({
      host: settings.smtp_host,
      port: settings.smtp_port,
      secure: settings.smtp_secure === 1,
      auth: {
        user: account.email,
        pass: account.password
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    const mailOptions = {
      from: account.display_name
        ? `"${account.display_name}" <${account.email}>`
        : account.email,
      to,
      cc,
      bcc,
      subject,
      text: text || '',
      html: html || ''
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'Email sent successfully' });
  } catch (error) {
    console.error('Send email error:', error);
    res.status(500).json({ error: 'Failed to send email: ' + (error.message || '') });
  }
});

// ============ Drafts Management ============

// Get drafts list
router.get('/drafts', async (req, res) => {
  try {
    const drafts = await query(
      `SELECT id, subject, to_address, cc_address, content, attachments, created_at, updated_at 
       FROM email_drafts WHERE user_id = $1 ORDER BY updated_at DESC`,
      [req.user.id]
    );
    res.json({ data: drafts || [] });
  } catch (error) {
    console.error('Get drafts error:', error);
    res.status(500).json({ error: 'Failed to get drafts' });
  }
});

// Save draft
router.post('/drafts', async (req, res) => {
  try {
    const { id, subject, to_address, cc_address, content, attachments } = req.body;

    if (id) {
      // Update existing draft
      await run(
        `UPDATE email_drafts SET subject = $1, to_address = $2, cc_address = $3, content = $4, attachments = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $6 AND user_id = $7`,
        [subject || '', to_address || '', cc_address || '', content || '', JSON.stringify(attachments || []), id, req.user.id]
      );
      res.json({ id, message: 'Draft updated' });
    } else {
      // Create new draft
      const draftId = uuidv4();
      await run(
        `INSERT INTO email_drafts (id, user_id, subject, to_address, cc_address, content, attachments) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [draftId, req.user.id, subject || '', to_address || '', cc_address || '', content || '', JSON.stringify(attachments || [])]
      );
      res.json({ id: draftId, message: 'Draft saved' });
    }
  } catch (error) {
    console.error('Save draft error:', error);
    res.status(500).json({ error: 'Failed to save draft' });
  }
});

// Delete draft
router.delete('/drafts/:id', async (req, res) => {
  try {
    await run('DELETE FROM email_drafts WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ message: 'Draft deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete draft' });
  }
});

// ============ Email Search ============

// Search emails (local cache or subject filter)
router.get('/search', async (req, res) => {
  try {
    const { q, folder = 'INBOX' } = req.query;

    if (!q || q.length < 2) {
      return res.status(400).json({ error: 'Search query too short' });
    }

    const account = await queryOne('SELECT * FROM email_accounts WHERE user_id = $1', [req.user.id]);
    if (!account) {
      return res.status(400).json({ error: 'Please configure email first' });
    }

    const settings = await queryOne('SELECT * FROM email_settings WHERE id = $1 AND is_configured = 1', ['default']);
    if (!settings) {
      return res.status(400).json({ error: 'System email server not configured' });
    }

    const fullAccount = {
      ...account,
      imap_host: settings.imap_host,
      imap_port: settings.imap_port,
      imap_secure: settings.imap_secure
    };

    // Fetch recent emails and filter by subject/from (simple search)
    const allEmails = await fetchEmails(fullAccount, folder, 100, 1);
    const searchLower = q.toLowerCase();
    const filtered = allEmails.filter(e =>
      (e.subject && e.subject.toLowerCase().includes(searchLower)) ||
      (e.from && e.from.toLowerCase().includes(searchLower))
    );

    res.json({ data: filtered });
  } catch (error) {
    console.error('Search email error:', error);
    res.status(500).json({ error: 'Failed to search emails' });
  }
});

// ============ Helper Functions ============

// Fetch email list
function fetchEmails(account, folder, limit, page) {
  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: account.email,
      password: account.password,
      host: account.imap_host,
      port: account.imap_port,
      tls: account.imap_secure === 1,
      tlsOptions: { rejectUnauthorized: false }
    });

    const emails = [];

    imap.once('ready', () => {
      imap.openBox(folder, true, (err, box) => {
        if (err) {
          imap.end();
          return reject(err);
        }

        const total = box.messages.total;
        if (total === 0) {
          imap.end();
          return resolve([]);
        }

        // Calculate email range to fetch (from newest)
        const start = Math.max(1, total - (page * limit) + 1);
        const end = Math.max(1, total - ((page - 1) * limit));

        if (start > end) {
          imap.end();
          return resolve([]);
        }

        const fetchRange = `${start}:${end}`;
        const fetch = imap.seq.fetch(fetchRange, {
          bodies: ['HEADER.FIELDS (FROM TO SUBJECT DATE)'],
          struct: true
        });

        fetch.on('message', (msg, seqno) => {
          const email = { seqno };

          msg.on('body', (stream, info) => {
            let buffer = '';
            stream.on('data', (chunk) => {
              buffer += chunk.toString('utf8');
            });
            stream.once('end', () => {
              const parsed = Imap.parseHeader(buffer);
              email.from = parsed.from?.[0] || '';
              email.to = parsed.to?.[0] || '';
              email.subject = parsed.subject?.[0] || '(No Subject)';
              email.date = parsed.date?.[0] || '';
            });
          });

          msg.once('attributes', (attrs) => {
            email.uid = attrs.uid;
            email.flags = attrs.flags;
          });

          msg.once('end', () => {
            emails.push(email);
          });
        });

        fetch.once('error', (err) => {
          imap.end();
          reject(err);
        });

        fetch.once('end', () => {
          imap.end();
          // Sort by date descending
          emails.sort((a, b) => new Date(b.date) - new Date(a.date));
          resolve(emails);
        });
      });
    });

    imap.once('error', reject);
    imap.connect();
  });
}

// Fetch email details
function fetchEmailDetail(account, folder, uid) {
  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: account.email,
      password: account.password,
      host: account.imap_host,
      port: account.imap_port,
      tls: account.imap_secure === 1,
      tlsOptions: { rejectUnauthorized: false }
    });

    imap.once('ready', () => {
      imap.openBox(folder, true, (err) => {
        if (err) {
          imap.end();
          return reject(err);
        }

        const fetch = imap.fetch(uid, { bodies: '' });

        fetch.on('message', (msg) => {
          msg.on('body', (stream) => {
            simpleParser(stream, (err, parsed) => {
              if (err) {
                imap.end();
                return reject(err);
              }

              imap.end();
              resolve({
                uid,
                from: parsed.from?.text || '',
                to: parsed.to?.text || '',
                cc: parsed.cc?.text || '',
                subject: parsed.subject || '(No Subject)',
                date: parsed.date,
                html: parsed.html || '',
                text: parsed.text || '',
                attachments: (parsed.attachments || []).map(att => ({
                  filename: att.filename,
                  contentType: att.contentType,
                  size: att.size
                }))
              });
            });
          });
        });

        fetch.once('error', (err) => {
          imap.end();
          reject(err);
        });
      });
    });

    imap.once('error', reject);
    imap.connect();
  });
}

// Fetch folder list
function fetchFolders(account) {
  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: account.email,
      password: account.password,
      host: account.imap_host,
      port: account.imap_port,
      tls: account.imap_secure === 1,
      tlsOptions: { rejectUnauthorized: false }
    });

    imap.once('ready', () => {
      imap.getBoxes((err, boxes) => {
        imap.end();
        if (err) return reject(err);

        const folders = [];
        const parseBoxes = (boxes, prefix = '') => {
          for (const name in boxes) {
            const fullName = prefix ? `${prefix}${boxes[name].delimiter}${name}` : name;
            folders.push({
              name: name,
              path: fullName,
              hasChildren: Object.keys(boxes[name].children || {}).length > 0
            });
            if (boxes[name].children) {
              parseBoxes(boxes[name].children, fullName);
            }
          }
        };
        parseBoxes(boxes);
        resolve(folders);
      });
    });

    imap.once('error', reject);
    imap.connect();
  });
}

module.exports = router;
