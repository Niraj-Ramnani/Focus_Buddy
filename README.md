# FocusBuddy

FocusBuddy is a comprehensive productivity suite designed to help you reclaim your time, master your focus, and minimize digital distractions. By combining a real-time Chrome Extension for tracking with an AI-powered Web Dashboard for actionable insights, FocusBuddy acts as your virtual coach to maintain a deep state of flow.

## 🚀 Features

### 🧩 Smart Chrome Extension
- **Real-Time Tracking:** Automatically tracks your active browser tabs and measures your focused vs. distracted time.
- **Live Classification:** Uses rule-based engines and AI to classify websites on the fly.
- **Screen Freeze feature:** Automatically blocks your browser with a dismissible (or strict) overlay if you spend too much time on distracting websites.
- **Seamless Syncing:** Syncs instantly with your backend account to keep your live dashboard updated.

### 📊 Comprehensive Web Dashboard
- **Digital Sanctuary UI:** A meticulously designed dark-mode dashboard providing a calm and focused user experience.
- **Live Session View:** Watch your live focus stats update in real-time.
- **Advanced Analytics:** Interactive charts and heatmaps that detail your weekly and monthly productivity trends.
- **AI Focus Coach:** Integrated with Groq AI to analyze your behavior patterns, give actionable tips, and let you chat with a personalized virtual productivity coach.
- **Customizable Settings:** Personalize your focus session parameters, strictness of the screen freezer, and daily targets.
- **Rich Reports:** Generate and download beautiful PDF reports of your progress, or get them delivered directly to your inbox.
- **Secure Authentication:** Standard email/password support as well as Google OAuth integration.
- **Premium Subscriptions:** Unlock advanced notifications, deeper AI insights, and email reports with Razorpay integrated checkout.

## 💻 Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Recharts, `html2pdf.js`, `@react-oauth/google`.
- **Backend:** Node.js, Express, MongoDB (Mongoose), JSON Web Tokens (JWT), Nodemailer.
- **External Services:** 
  - **Groq API** for ultra-fast AI insights and productivity inference.
  - **Cloudinary** for scalable user profile images.
  - **Razorpay** for subscription and payment handling.
- **Chrome Extension:** Manifest V3, pure JavaScript, interacting through secure API connections.

## ⚙️ Getting Started

### Prerequisites
- Node.js (v16+)
- MongoDB connection string
- Accounts for Groq, Cloudinary, and Razorpay (if you want to test premium features).

### 1. Clone the repository
```bash
git clone https://github.com/Niraj-Ramnani/Focus_Buddy.git
cd Focus_Buddy
```

### 2. Backend Setup
Navigate into the backend directory and install dependencies:
```bash
cd backend
npm install
```

Create a `.env` file in the `backend` folder and configure the following variables:
```env
PORT=5000
MONGODB_URI=your_mongo_connection_string
JWT_SECRET=your_jwt_secret
GROQ_API_KEY=your_groq_api_key
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
SMTP_USER=your_email_user
SMTP_PASS=your_email_pass
```

Start the backend development server:
```bash
npm run dev
```

### 3. Frontend Setup
Navigate into the frontend directory and install dependencies:
```bash
cd ../frontend
npm install
```

Create a `.env` file in the `frontend` folder and configure the following:
```env
VITE_GOOGLE_CLIENT_ID=your_google_client_id
VITE_RAZORPAY_KEY_ID=your_razorpay_key
VITE_CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
VITE_CLOUDINARY_UPLOAD_PRESET=your_cloudinary_upload_preset
```

Start the frontend development server:
```bash
npm run dev
```

### 4. Extension Setup
- Open Google Chrome and go to `chrome://extensions/`.
- Enable **"Developer mode"** in the top right.
- Click **"Load unpacked"**.
- Select the `extension/` folder from this repository.
- Pin the extension to your browser bar. Click it to log in and start a session!

## 📜 License
This project is licensed under the MIT License.
