import React from "react";

export default function PrivacyPolicyPage() {
  return (
    <div className="dealbay-container py-10">
      <div className="dealbay-card prose max-w-none space-y-4 p-8 text-sm text-slate-700">
        <h1 className="text-3xl font-extrabold text-[#123B63]">DealBay Privacy Policy</h1>
        <p>
          DealBay protects user privacy across all six marketplace modules. Personal contact information, uploaded KYC
          documents, resumes, and matrimonial contact details are never exposed through public APIs.
        </p>
        <h2 className="text-lg font-bold text-[#123B63]">1. Information Protection</h2>
        <p>
          Passwords are hashed using Django PBKDF2/Argon2 password hashers. Payment card details and CVVs are never stored
          by DealBay; payments are processed via Razorpay with backend cryptographic signature verification.
        </p>
        <h2 className="text-lg font-bold text-[#123B63]">2. Matrimony Privacy</h2>
        <p>
          Matrimonial members control photo visibility (Public, Members Only, Accepted Matches Only) and whether
          contact numbers are shared upon mutual acceptance. Users may block or report profiles at any time.
        </p>
        <h2 className="text-lg font-bold text-[#123B63]">3. Account Control</h2>
        <p>
          Users may update their profile, manage active sessions, or deactivate their account from Dashboard Settings.
        </p>
      </div>
    </div>
  );
}
