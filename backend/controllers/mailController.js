const { sendMail } = require('../services/mailService');

const sendReportMail = async (req, res) => {
  try {
    const user = req.user;
    const { period, summary, aiInsights, siteUsage } = req.body || {};

    const planBadge = user.plan === 'premium' ? '<span style="color:#d97706;font-size:10px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;background:rgba(217,119,6,0.1);padding:2px 8px;border-radius:100px;">PREMIUM</span>' : '';

    let aiSection = '';
    if (aiInsights && Array.isArray(aiInsights) && aiInsights.length > 0) {
      aiSection = `
        <div style="margin-top:40px;">
          <h3 style="color:#111827;font-size:18px;font-weight:700;margin-bottom:15px;display:flex;items-center:center;gap:10px;">
            <span>🧠</span> Personal AI Coaching
          </h3>
          <div style="background:#eff6ff;border:1px solid #dbeafe;border-radius:12px;padding:20px;">
            ${aiInsights.map(ins => `
              <div style="margin-bottom:15px;padding-bottom:15px;border-bottom:1px solid rgba(59,130,246,0.1);">
                <div style="font-weight:700;color:#1e40af;font-size:14px;margin-bottom:4px;">${ins.title || 'Focus Strategy'}</div>
                <div style="color:#1e3a8a;font-size:13px;line-height:1.6;opacity:0.9;">${ins.description || ins.text || ''}</div>
              </div>
            `).join('')}
            <div style="font-size:11px;color:#3b82f6;font-style:italic;">Powered by Groq AI</div>
          </div>
        </div>
      `;
    }

    let sitesSection = '';
    if (siteUsage && Array.isArray(siteUsage) && siteUsage.length > 0) {
      sitesSection = `
        <div style="margin-top:40px;">
          <h3 style="color:#111827;font-size:18px;font-weight:700;margin-bottom:15px;">🌐 Top Websites & Apps</h3>
          <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <thead style="background:#f9fafb;">
                <tr>
                  <th style="text-align:left;padding:12px 16px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Website</th>
                  <th style="text-align:right;padding:12px 16px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Time Spent</th>
                  <th style="text-align:center;padding:12px 16px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb;">Category</th>
                </tr>
              </thead>
              <tbody>
                ${siteUsage.map(s => `
                  <tr>
                    <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;color:#111827;font-weight:500;">${s.domain}</td>
                    <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;text-align:right;color:#4b5563;font-family:monospace;">${s.timeSpent}</td>
                    <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;text-align:center;">
                      <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:100px;${s.classification === 'Productive' ? 'background:#dcfce7;color:#166534;' : 'background:#fee2e2;color:#991b1b;'}">
                        ${s.classification.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <div style="max-width:600px;margin:20px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.05);">
          <!-- Header -->
          <div style="background:linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);padding:40px 30px;text-align:center;">
            <div style="margin-bottom:15px;">
              <span style="background:rgba(255,255,255,0.2);color:#ffffff;padding:6px 16px;border-radius:100px;font-size:12px;font-weight:600;letter-spacing:1px;">FOCUSBUDDY REPORT</span>
            </div>
            <h1 style="color:#ffffff;margin:0;font-size:28px;font-weight:800;letter-spacing:-0.5px;">Your Weekly Performance</h1>
            <p style="color:rgba(255,255,255,0.8);margin:10px 0 0 0;font-size:15px;">Summary for ${period || 'This Week'}</p>
            <div style="margin-top:15px;">${planBadge}</div>
          </div>

          <div style="padding:30px;">
            <!-- Score Hero -->
            <div style="text-align:center;margin-bottom:35px;background:#f8fafc;border-radius:16px;padding:30px;border:1px solid #f1f5f9;">
              <div style="color:#64748b;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:2px;margin-bottom:10px;">Combined Focus Score</div>
              <div style="color:#2563eb;font-size:56px;font-weight:900;line-height:1;">${summary?.focusScore || '0%'}</div>
              <div style="margin-top:15px;color:#16a34a;font-weight:600;font-size:14px;">✦ You're in the top 15% of focusers!</div>
            </div>

            <!-- Stats Grid -->
            <table style="width:100%;border-collapse:collapse;margin-bottom:30px;">
              <tr>
                <td style="width:33.33%;padding-right:10px;">
                  <div style="background:#ffffff;border:1px solid #e2e8f0;padding:15px;border-radius:12px;text-align:center;">
                    <div style="color:#94a3b8;font-size:10px;font-weight:700;text-transform:uppercase;margin-bottom:5px;">Focused</div>
                    <div style="color:#16a34a;font-size:18px;font-weight:700;">${summary?.focusedTime || '0m'}</div>
                  </div>
                </td>
                <td style="width:33.33%;padding:0 5px;">
                  <div style="background:#ffffff;border:1px solid #e2e8f0;padding:15px;border-radius:12px;text-align:center;">
                    <div style="color:#94a3b8;font-size:10px;font-weight:700;text-transform:uppercase;margin-bottom:5px;">Distracted</div>
                    <div style="color:#ef4444;font-size:18px;font-weight:700;">${summary?.distractedTime || '0m'}</div>
                  </div>
                </td>
                <td style="width:33.33%;padding-left:10px;">
                  <div style="background:#ffffff;border:1px solid #e2e8f0;padding:15px;border-radius:12px;text-align:center;">
                    <div style="color:#94a3b8;font-size:10px;font-weight:700;text-transform:uppercase;margin-bottom:5px;">Total</div>
                    <div style="color:#0f172a;font-size:18px;font-weight:700;">${summary?.totalTime || '0m'}</div>
                  </div>
                </td>
              </tr>
            </table>

            ${sitesSection}
            
            ${aiSection}

            <!-- CTA -->
            <div style="margin-top:40px;text-align:center;">
              <a href="http://localhost:5173/dashboard" style="background:#2563eb;color:#ffffff;padding:14px 30px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px;display:inline-block;box-shadow:0 10px 15px -3px rgba(37,99,235,0.3);">View Full Analytics</a>
            </div>
          </div>

          <!-- Footer -->
          <div style="background:#f9fafb;padding:40px 30px;text-align:center;border-top:1px solid #e5e7eb;">
            <div style="margin-bottom:20px;">
              <span style="background:#2563eb;color:#ffffff;width:32px;height:32px;line-height:32px;display:inline-block;border-radius:8px;font-weight:900;font-size:18px;">F</span>
              <span style="font-weight:700;color:#111827;font-size:18px;margin-left:8px;">FocusBuddy</span>
            </div>
            <p style="color:#6b7280;font-size:13px;line-height:1.6;margin:0;">Building the digital sanctuary for deep work.<br/>You received this because you have email reports enabled.</p>
            <div style="margin-top:20px;padding-top:20px;border-top:1px solid #e5e7eb;color:#9ca3af;font-size:11px;">
              © ${new Date().getFullYear()} FocusBuddy Inc. · All rights reserved.
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    await sendMail({
      to: user.email,
      subject: `FocusBuddy Weekly Digest: ${summary?.focusScore || ''} Efficiency`,
      html: htmlContent
    });

    return res.json({ success: true, message: 'Report email sent.' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to send report email' });
  }
};

const sendContactMail = async (req, res) => {
  try {
    const { name, email, subject, message } = req.body || {};
    if (!name || !email || !subject || !message) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const supportEmail = process.env.SUPPORT_EMAIL || process.env.SMTP_USER;
    if (!supportEmail) {
      return res.status(500).json({ message: 'Support email is not configured' });
    }

    await sendMail({
      to: supportEmail,
      subject: `FocusBuddy Contact: ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`
    });

    return res.json({ success: true, message: 'Message sent successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to send message' });
  }
};

module.exports = {
  sendReportMail,
  sendContactMail
};
