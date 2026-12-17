import { env } from '../config/env.js';

const parseFrom = (s) => {
  const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1] || 'SharePlate', email: m[2] } : { name: 'SharePlate', email: s.trim() };
};

const providers = {
  brevo: {
    key: () => env.BREVO_API_KEY,
    request: ({ to, subject, html, text }) => ['https://api.brevo.com/v3/smtp/email', {
      headers: { 'api-key': env.BREVO_API_KEY },
      body: { sender: parseFrom(env.EMAIL_FROM), to: [{ email: to }], subject, htmlContent: html, textContent: text },
    }],
  },
  resend: {
    key: () => env.RESEND_API_KEY,
    request: ({ to, subject, html, text }) => ['https://api.resend.com/emails', {
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
      body: { from: env.EMAIL_FROM, to: [to], subject, html, text },
    }],
  },
};

/** Returns true when the provider accepted the message. Never throws. */
export async function sendEmail(message) {
  const provider = providers[env.EMAIL_PROVIDER];
  if (!provider.key()) {
    if (!env.isProd && !env.isTest) console.log(`\n[email:dev] To: ${message.to}\n[email:dev] ${message.text}\n`);
    return !env.isProd;
  }
  const [url, { headers, body }] = provider.request(message);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) return true;
    console.error(`[email] ${env.EMAIL_PROVIDER} rejected the message: HTTP ${res.status} ${await res.text()}`);
  } catch (err) {
    console.error(`[email] ${env.EMAIL_PROVIDER} could not be reached: ${err.message}`);
  }
  return false;
}

const COPY = {
  verify_email: {
    en: ['Your SharePlate code', 'Use this code to verify your email.'],
    hi: ['आपका SharePlate कोड', 'अपना ईमेल सत्यापित करने के लिए यह कोड डालें।'],
  },
  reset_password: {
    en: ['Reset your SharePlate password', 'Use this code to choose a new password.'],
    hi: ['SharePlate पासवर्ड बदलें', 'नया पासवर्ड चुनने के लिए यह कोड डालें।'],
  },
};
const FOOT = {
  en: 'It expires in 10 minutes. If you did not ask for it, you can ignore this email.',
  hi: 'यह 10 मिनट में समाप्त हो जाएगा। अगर आपने इसे नहीं माँगा, तो इस ईमेल को अनदेखा करें।',
};

export function otpEmail({ to, code, purpose, language = 'en' }) {
  const [subject, line] = COPY[purpose][language];
  return {
    to,
    subject,
    text: `${line}\n\n${code}\n\n${FOOT[language]}`,
    html: `<div style="background:#fafaf5;padding:32px 16px;font-family:Arial,sans-serif;color:#14211a"><div style="max-width:440px;margin:auto;background:#fff;border:1px solid #dfe5da;border-radius:16px;padding:32px"><p style="margin:0 0 20px;font-weight:bold;color:#12703f;font-size:18px">SharePlate</p><p style="margin:0 0 16px;font-size:16px">${line}</p><p style="margin:0 0 16px;font-size:34px;font-weight:bold;letter-spacing:8px">${code}</p><p style="margin:0;color:#55645b;font-size:14px">${FOOT[language]}</p></div></div>`,
  };
}
