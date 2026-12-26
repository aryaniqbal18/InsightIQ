import React, { useState } from "react";

const PAGES = {
  Privacy: [
    ["What is stored", "Your email address, a hashed (scrambled) form of your password, the CSV files you upload and a daily count of your AI questions."],
    ["Why", "To log you in, show your dashboards and limit AI use."],
    ["Who processes it", "Render hosts the app and Neon stores the database, both in Singapore. The hosts may log technical details such as IP addresses. Fonts load from Google Fonts."],
    ["AI questions", "Your question, totals and category names are sent to Google Gemini. On the free tier, Google may use them to improve its products. Individual rows are not sent."],
    ["Cookies", "One login cookie, which lasts up to 7 days. No advertising or tracking cookies are set by this app."],
    ["Your choices", "Delete any dataset in Data workspace, or your whole account in Settings. Copies may remain in provider backups for a limited time."],
  ],
  Terms: [
    ["Demo project", "InsightIQ is a student portfolio project, offered as it is, with no promise that it will stay available."],
    ["Your data", "Upload sample or made-up data only. Do not upload personal, confidential or sensitive information."],
    ["Results", "AI answers and forecasts can be wrong. Do not rely on them for business or financial decisions."],
  ],
  About: [
    ["The project", "InsightIQ turns sales data into dashboards, grounded AI answers and simple revenue forecasts."],
    ["The maker", "Built by Aryan Iqbal, a BBA (Business Analytics) student at Sister Nivedita University, Kolkata."],
  ],
};

export default function Legal() {
  const [open, setOpen] = useState(null);
  return (
    <section className="legal">
      <div className="actions">
        {Object.keys(PAGES).map((name) => (
          <button type="button" key={name} aria-expanded={open === name} onClick={() => setOpen(open === name ? null : name)}>
            {name}
          </button>
        ))}
      </div>
      {open && (
        <div className="panel">
          <h2>{open}</h2>
          {PAGES[open].map(([title, text]) => (
            <p key={title}><strong>{title}.</strong> {text}</p>
          ))}
          <p>Contact: <a href="mailto:aryanikbalgts@gmail.com">aryanikbalgts@gmail.com</a></p>
          <p className="note">Last updated 26 December 2026.</p>
        </div>
      )}
      <p className="note">© 2026 Aryan Iqbal</p>
    </section>
  );
}
