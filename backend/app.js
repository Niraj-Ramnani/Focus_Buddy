const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const activityRoutes = require('./routes/activityRoutes');
const sessionRoutes = require('./routes/sessionRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const aiInsightsRoutes = require('./routes/aiInsights');
const settingsRoutes = require('./routes/settingsRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const mailRoutes = require('./routes/mailRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/track', activityRoutes);
app.use('/api/session', sessionRoutes);
app.use('/api/dashboard', analyticsRoutes);
app.use('/api/ai', aiInsightsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/user', settingsRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/mail', mailRoutes);

const { getSessions } = require('./controllers/analyticsController');
const { optionalProtect } = require('./middleware/auth');
app.get('/api/sessions', optionalProtect, getSessions);

app.get('/', (req, res) => {
  res.send('FocusBuddy API is running...');
});

module.exports = app;
