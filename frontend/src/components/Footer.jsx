import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const [modalContent, setModalContent] = useState(null);

  return (
    <>
      <footer className="app-footer pt-12 pb-10 border-t border-outline-variant/10 flex flex-col md:flex-row justify-between items-center px-6 md:px-8 font-body text-xs text-on-secondary-container mt-auto">
        <div className="flex flex-col items-center md:items-start gap-2">
          <span className="text-lg font-bold text-on-surface font-headline tracking-tight">FocusBuddy</span>
          <p>© {new Date().getFullYear()} FocusBuddy Inc.</p>
        </div>
        <div className="flex gap-8 mt-6 md:mt-0">
          <button 
            type="button" 
            onClick={() => setModalContent('privacy')} 
            className="text-on-secondary-container hover:text-primary transition-colors opacity-80 hover:opacity-100 font-medium"
          >
            Privacy
          </button>
          <button 
            type="button" 
            onClick={() => setModalContent('terms')} 
            className="text-on-secondary-container hover:text-primary transition-colors opacity-80 hover:opacity-100 font-medium"
          >
            Terms
          </button>
          <Link 
            to="/contact" 
            className="text-on-secondary-container hover:text-primary transition-colors opacity-80 hover:opacity-100 font-medium"
          >
            Contact us
          </Link>
        </div>
      </footer>

      {/* Terms/Privacy Modal */}
      {modalContent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0f172a] border border-[#1e293b] rounded-2xl w-full max-w-lg p-6 shadow-2xl relative animate-in zoom-in-95 duration-200 text-left font-body">
            <button onClick={() => setModalContent(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
            <h2 className="text-2xl font-bold mb-4 text-white font-headline">
              {modalContent === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
            </h2>
            <div className="text-slate-300 text-sm space-y-4 max-h-[60vh] overflow-y-auto pr-4 custom-scrollbar">
              {modalContent === 'terms' ? (
                <>
                  <p>Welcome to FocusBuddy! By creating an account and using our services, you agree to the following terms.</p>
                  <h3 className="text-white font-semibold text-base mt-2">1. Use of Service</h3>
                  <p>You agree to use FocusBuddy for its intended purpose of productivity tracking and focus enhancement. You must not use the service for any illegal or unauthorized purpose.</p>
                  <h3 className="text-white font-semibold text-base mt-2">2. Account Responsibility</h3>
                  <p>You are responsible for maintaining the security of your account and password. FocusBuddy cannot and will not be liable for any loss or damage from your failure to comply with this security obligation.</p>
                  <h3 className="text-white font-semibold text-base mt-2">3. Subscription and Billing</h3>
                  <p>Our Free Tier gives you access to basic focus tracking. Premium features, when available, will require a paid subscription. You will be billed according to the plan you choose.</p>
                  <h3 className="text-white font-semibold text-base mt-2">4. Termination</h3>
                  <p>We may suspend or terminate your account if you violate any of these terms.</p>
                </>
              ) : (
                <>
                  <p>Your privacy is important to us. This Privacy Policy explains how we collect, use, and protect your data.</p>
                  <h3 className="text-white font-semibold text-base mt-2">1. Information We Collect</h3>
                  <p>We collect information you provide directly, such as your name, email, and profile details. We also securely collect session data to provide you with productivity insights.</p>
                  <h3 className="text-white font-semibold text-base mt-2">2. How We Use Information</h3>
                  <p>Your data is used specifically to provide, maintain, and improve FocusBuddy. We use AI insights to give you actionable productivity feedback.</p>
                  <h3 className="text-white font-semibold text-base mt-2">3. Data Security</h3>
                  <p>Your data is encrypted in transit and at rest. We do not sell your personal data to third parties.</p>
                  <h3 className="text-white font-semibold text-base mt-2">4. Your Rights</h3>
                  <p>You have the right to access, update, or delete your personal information at any time from your account settings.</p>
                </>
              )}
            </div>
            <div className="mt-6 pt-4 border-t border-[#1e293b] flex justify-end">
              <button onClick={() => setModalContent(null)} className="px-5 py-2 rounded-xl bg-[#2563EB] text-white font-semibold hover:bg-[#1d4ed8] transition-colors">
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Ensure custom scrollbar exists centrally if it's not in index.css */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #334155; border-radius: 20px; }
      `}</style>
    </>
  );
}
