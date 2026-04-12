const cron = require('node-cron');

const setupCronJobs = () => {
  // Run every Sunday at midnight
  cron.schedule('0 0 * * 0', () => {
    console.log('Running weekly email report job (placeholder)');
    // Fetch users, generate weekly stats, and send emails via nodemailer
  });
};

module.exports = setupCronJobs;
