const nodemailer = require('nodemailer');

const getTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error('SMTP is not configured. Add SMTP_HOST, SMTP_USER and SMTP_PASS.');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
};

const sendMail = async ({ to, subject, text, html }) => {
  const transporter = getTransporter();
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  return transporter.sendMail({
    from,
    to,
    subject,
    text,
    html
  });
};

const sendWelcomeEmail = async (email, name) => {
  const subject = 'Welcome to FocusBuddy! 🎉';
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
      <h2>Welcome to FocusBuddy, ${name ? name : 'Focus Achiever'}!</h2>
      <p>Thank you for joining us! We're thrilled to have you on board.</p>
      <p>FocusBuddy is designed to help you stay productive, minimize distractions, and achieve your goals with ease.</p>
      
      <h3>🚀 Our Core Features:</h3>
      <ul>
        <li><strong>AI-Powered Insights:</strong> Understand your work patterns and get personalized productivity tips.</li>
        <li><strong>Smart Session Tracking:</strong> Keep track of your focused time and manage breaks effectively.</li>
        <li><strong>Goal Management:</strong> Set daily targets and align your focus sessions with your larger objectives.</li>
      </ul>

      <h3>📋 Your Plan:</h3>
      <p>You currently have access to our <strong>Free Tier</strong> plan. You are fully equipped to start taking control of your time. Future premium features will be available to help you level up even further.</p>
      
      <p>Ready to get started? Log in to your dashboard and begin your first focus session!</p>

      <p>Happy focusing,<br/><strong>The FocusBuddy Team</strong></p>
    </div>
  `;
  const text = `Welcome to FocusBuddy, ${name ? name : 'Focus Achiever'}!\n\nThank you for joining us! FocusBuddy helps you minimize distractions and achieve your goals.\n\nOur Core Features:\n- AI-Powered Insights\n- Smart Session Tracking\n- Goal Management\n\nYour Plan: Free Tier\n\nHappy focusing,\nThe FocusBuddy Team`;

  return sendMail({ to: email, subject, text, html });
};

module.exports = { sendMail, sendWelcomeEmail };
