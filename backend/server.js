const app = require('./app');
const connectDB = require('./config/db');
const setupCronJobs = require('./utils/cronJobs');
require('dotenv').config();

// Connect to MongoDB
connectDB();
setupCronJobs();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
