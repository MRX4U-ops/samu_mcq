const axios = require('axios');
const env = require('../config/env');
const { supabaseAdmin } = require('../config/supabase');

const APP_HOME_URL = 'https://mrx4u-ops.github.io/samu_mcq/#/home';
const APP_PROFILE_URL = 'https://mrx4u-ops.github.io/samu_mcq/#/profile';
const TELEGRAM_COMMUNITY_URL = 'https://t.me/mrx4u';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveDisplayName(user, profileRow) {
  const raw =
    profileRow?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    '';
  const trimmed = String(raw).trim();
  if (!trimmed) return 'Future Doctor';
  return trimmed.replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatRegistrationDate(iso) {
  try {
    const d = iso ? new Date(iso) : new Date();
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return new Date().toLocaleDateString('en-IN');
  }
}

function buildWelcomeEmail({ displayName, email, registeredDate }) {
  const safeName = escapeHtml(displayName);
  const safeEmail = escapeHtml(email);
  const safeDate = escapeHtml(registeredDate);
  const greetingName = displayName === 'Future Doctor' ? 'Future Doctor' : `Dr. ${displayName}`;
  const safeGreeting = escapeHtml(greetingName);

  const subject = `🎉 Welcome to SAMU MCQs, ${greetingName}! Your Medical Learning Hub is Ready`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F7FA;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 12px 30px rgba(10,49,84,0.08);">
          <!-- Header Banner -->
          <tr>
            <td style="background:linear-gradient(135deg,#0A3154 0%,#0D3B66 52%,#0D9488 100%);padding:30px 28px;text-align:center;">
              <div style="display:inline-block;padding:5px 14px;border-radius:999px;background-color:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);color:#CCFBF1;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:12px;">
                ✓ Registration Successful
              </div>
              <h1 style="margin:0;color:#FFFFFF;font-size:26px;font-weight:800;letter-spacing:-0.02em;">
                SAMU MCQs
              </h1>
              <p style="margin:6px 0 0;color:#BAE6FD;font-size:13.5px;font-weight:500;">
                Your Complete Medical Learning &amp; Exam Preparation Hub
              </p>
            </td>
          </tr>

          <!-- Personalized Greeting -->
          <tr>
            <td style="padding:28px 28px 16px;">
              <h2 style="margin:0 0 10px;color:#0A3154;font-size:20px;font-weight:800;">
                Congratulations, ${safeGreeting}!
              </h2>
              <p style="margin:0;color:#334155;font-size:14.5px;line-height:1.6;">
                Welcome to the <strong>SAMU MCQs</strong> medical community. Your account is officially active, and your high-yield MBBS &amp; clinical preparation workspace is ready.
              </p>
            </td>
          </tr>

          <!-- Account Summary Card -->
          <tr>
            <td style="padding:4px 28px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px;">
                <tr>
                  <td style="padding:4px 0;font-size:12.5px;color:#64748B;width:40%;">Registered Name</td>
                  <td style="padding:4px 0;font-size:13px;font-weight:700;color:#0F172A;">${safeName}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:12.5px;color:#64748B;">Registered Email</td>
                  <td style="padding:4px 0;font-size:13px;font-weight:700;color:#0F172A;">${safeEmail}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:12.5px;color:#64748B;">Registration Date</td>
                  <td style="padding:4px 0;font-size:13px;font-weight:700;color:#0F172A;">${safeDate}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:12.5px;color:#64748B;">Account Status</td>
                  <td style="padding:4px 0;font-size:13px;font-weight:700;color:#0D9488;">Active · Ready to Learn</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Platform Highlights -->
          <tr>
            <td style="padding:0 28px 22px;">
              <h3 style="margin:0 0 12px;color:#0A3154;font-size:15px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;">
                What You Can Access Now
              </h3>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #F1F5F9;">
                    <strong style="color:#0D3B66;font-size:14px;">📚 Medical Learning Library</strong><br />
                    <span style="color:#475569;font-size:13px;">Topic-wise video lectures, notes &amp; revision PDFs (PrepLadder, Cerebellum, Marrow, BTR &amp; more).</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #F1F5F9;">
                    <strong style="color:#0D3B66;font-size:14px;">🩺 Practice MCQs &amp; Clinical Cases</strong><br />
                    <span style="color:#475569;font-size:13px;">High-yield university &amp; exam question banks with detailed explanations.</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #F1F5F9;">
                    <strong style="color:#0D3B66;font-size:14px;">✨ AI Tutor &amp; Study Planner</strong><br />
                    <span style="color:#475569;font-size:13px;">Personalized AI doubt-solving, CV builder, and smart exam schedules.</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:8px 0;">
                    <strong style="color:#0D3B66;font-size:14px;">⚡ 1v1 Quiz Battles &amp; Drug Database</strong><br />
                    <span style="color:#475569;font-size:13px;">Live peer MCQ challenges and quick clinical pharmacology references.</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Primary CTA -->
          <tr>
            <td align="center" style="padding:4px 28px 28px;">
              <a href="${APP_HOME_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#0E6BA8,#0D9488);color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:800;padding:14px 30px;border-radius:12px;">
                Start Learning Now →
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 28px;text-align:center;">
              <p style="margin:0 0 8px;font-size:13px;color:#334155;">
                Join our Telegram Study Community:
                <a href="${TELEGRAM_COMMUNITY_URL}" style="color:#0D9488;font-weight:700;text-decoration:none;">@mrx4u / MBBS Study Material Hub</a>
              </p>
              <p style="margin:0 0 8px;font-size:11.5px;color:#64748B;">
                Tip: If you don't see future updates in your primary inbox, please check Spam or Promotions and mark SAMU MCQs as safe.
              </p>
              <p style="margin:0;font-size:11.5px;color:#94A3B8;">
                <a href="${APP_PROFILE_URL}" style="color:#64748B;text-decoration:underline;">Notification Preferences</a> · SAMU MCQs Medical Platform
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Congratulations, ${greetingName}!`,
    '',
    'Welcome to SAMU MCQs — Your Complete Medical Learning Hub.',
    '',
    `Registered Name: ${displayName}`,
    `Registered Email: ${email}`,
    `Registration Date: ${registeredDate}`,
    'Account Status: Active',
    '',
    'What You Can Access Now:',
    '- Medical Learning Library: Topic-wise video lectures, notes & PDFs (PrepLadder, Cerebellum, Marrow, BTR & more)',
    '- Practice MCQs & Clinical Cases: High-yield question banks with explanations',
    '- AI Tutor & Study Planner: Personalized AI doubt-solving and exam schedules',
    '- 1v1 Quiz Battles & Drug Database: Live peer challenges and quick clinical drug references',
    '',
    `Start Learning Now: ${APP_HOME_URL}`,
    `Telegram Community: ${TELEGRAM_COMMUNITY_URL}`,
    `Notification Preferences: ${APP_PROFILE_URL}`,
  ].join('\n');

  return { subject, html, text };
}

async function sendViaResend({ to, subject, html, text }) {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, skipped: true, reason: 'RESEND_API_KEY_NOT_CONFIGURED' };
  }

  const from = env.WELCOME_EMAIL_FROM || 'SAMU MCQs <onboarding@resend.dev>';
  let lastError = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await axios.post(
        'https://api.resend.com/emails',
        { from, to: [to], subject, html, text },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 8000,
        }
      );
      return { ok: true, id: res.data?.id || null };
    } catch (err) {
      lastError = err?.response?.data?.message || err.message;
      const status = err?.response?.status || 0;
      if (status >= 400 && status < 500 && status !== 429) break;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }

  return { ok: false, reason: lastError || 'RESEND_SEND_FAILED' };
}

/**
 * Idempotently send the welcome email once per user (Email/Password or Google OAuth first login).
 * Never throws so login/registration is never blocked by transient email errors.
 */
async function sendWelcomeEmailIfNeeded(user) {
  try {
    if (!user?.id || !user?.email) {
      return { sent: false, reason: 'invalid_user' };
    }

    // 1. Fast check in Auth user_metadata
    if (user.user_metadata?.welcome_email_sent === true) {
      return { sent: false, reason: 'already_sent' };
    }

    // 2. Check profiles table (authoritative flag if migration applied)
    const { data: profileRow } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, welcome_email_sent')
      .eq('id', user.id)
      .maybeSingle();

    if (profileRow?.welcome_email_sent === true) {
      return { sent: false, reason: 'already_sent' };
    }

    // 3. Mark welcome_email_sent = true BEFORE sending to prevent duplicate sends across concurrent tabs
    const nowIso = new Date().toISOString();
    try {
      await supabaseAdmin.auth.admin.updateUserById(user.id, {
        user_metadata: {
          ...(user.user_metadata || {}),
          welcome_email_sent: true,
          welcome_email_sent_at: nowIso,
        },
      });
    } catch (metaErr) {
      console.warn('[welcomeEmail] user_metadata update warning:', metaErr.message);
    }

    try {
      await supabaseAdmin
        .from('profiles')
        .update({ welcome_email_sent: true, welcome_email_sent_at: nowIso })
        .eq('id', user.id);
    } catch {
      // Column may not exist yet if SQL migration hasn't been run; user_metadata flag still prevents duplicates
    }

    // 4. Build & send HTML + plain-text email
    const displayName = resolveDisplayName(user, profileRow);
    const registeredDate = formatRegistrationDate(user.created_at);
    const payload = buildWelcomeEmail({
      displayName,
      email: user.email,
      registeredDate,
    });

    const delivery = await sendViaResend({
      to: user.email,
      ...payload,
    });

    if (!delivery.ok && !delivery.skipped) {
      console.warn('[welcomeEmail] delivery failed:', delivery.reason);
    }

    return {
      sent: Boolean(delivery.ok),
      firstTime: true,
      displayName,
      emailId: delivery.id || null,
      reason: delivery.reason || (delivery.ok ? 'sent' : 'skipped'),
    };
  } catch (err) {
    console.warn('[welcomeEmail] unexpected error:', err.message);
    return { sent: false, reason: err.message };
  }
}

module.exports = {
  sendWelcomeEmailIfNeeded,
  buildWelcomeEmail,
};
