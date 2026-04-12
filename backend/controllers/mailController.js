const { sendMail } = require('../services/mailService');

const sendReportMail = async (req, res) => {
  try {
    const user = req.user;
    const { period, summary, aiInsights } = req.body || {};

    const planBadge = user.plan === 'premium' ? '<span style="color:#d97706;font-size:10px;font-weight:bold;letter-spacing:1px">PREMIUM USER</span>' : '';

    let aiSection = '';
    if (aiInsights && Array.isArray(aiInsights) && aiInsights.length > 0) {
      aiSection = `
        <h3 style="color:#111827;font-size:18px;margin-top:30px;border-bottom:1px solid #e5e7eb;padding-bottom:10px;">AI Coach Insights</h3>
        <ul style="padding-left:0;list-style:none;">
          ${aiInsights.map(ins => `
            <li style="background:#f9fafb;border-left:4px solid #3b82f6;padding:12px 16px;margin-bottom:12px;border-radius:4px;">
              <div style="font-weight:bold;color:#111827;margin-bottom:4px;font-size:14px;">${ins.title || 'Insight'}</div>
              <div style="color:#4b5563;font-size:13px;line-height:1.5;">${ins.description || ins.text || ''}</div>
            </li>
          `).join('')}
        </ul>
      `;
    }

    const htmlContent = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;padding:30px;border:1px solid #e5e7eb;border-radius:8px;">
        <div style="text-align:center;margin-bottom:30px;">
          <h1 style="color:#111827;margin:0;font-size:24px;">FocusBuddy Weekly Report</h1>
          <p style="color:#6b7280;margin:5px 0 0 0;font-size:14px;">Your productivity summary for <strong>${period || 'This Week'}</strong></p>
          <div style="margin-top:10px;">${planBadge}</div>
        </div>

        <div style="background:#f3f4f6;border-radius:8px;padding:20px;display:flex;justify-content:space-between;text-align:center;">
          <div style="flex:1;">
            <div style="color:#6b7280;font-size:11px;text-transform:uppercase;font-weight:bold;letter-spacing:1px;margin-bottom:5px;">Focused</div>
            <div style="color:#16a34a;font-size:20px;font-weight:bold;">${summary?.focusedTime || '0m'}</div>
          </div>
          <div style="flex:1;border-left:1px solid #e5e7eb;border-right:1px solid #e5e7eb;">
            <div style="color:#6b7280;font-size:11px;text-transform:uppercase;font-weight:bold;letter-spacing:1px;margin-bottom:5px;">Distracted</div>
            <div style="color:#dc2626;font-size:20px;font-weight:bold;">${summary?.distractedTime || '0m'}</div>
          </div>
          <div style="flex:1;">
            <div style="color:#6b7280;font-size:11px;text-transform:uppercase;font-weight:bold;letter-spacing:1px;margin-bottom:5px;">Score</div>
            <div style="color:#3b82f6;font-size:20px;font-weight:bold;">${summary?.focusScore || '0%'}</div>
          </div>
        </div>

        ${aiSection}

        <div style="margin-top:40px;padding-top:20px;border-top:1px solid #e5e7eb;text-align:center;color:#9ca3af;font-size:12px;">
          <p style="margin:0;">Keep building your focus habits. See you next week!</p>
          <p style="margin:5px 0 0 0;">© ${new Date().getFullYear()} FocusBuddy. All rights reserved.</p>
        </div>
      </div>
    `;

    await sendMail({
      to: user.email,
      subject: `FocusBuddy Report - ${period || 'This Week'}`,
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
