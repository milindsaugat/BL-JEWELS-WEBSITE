import nodemailer from 'nodemailer';

/**
 * Official hosted BL Jewels logo URL on high-speed CDN.
 * Hosting externally ensures email clients (Gmail, Apple Mail, Outlook) render the brand emblem
 * inline with zero paperclip attachments or downloadable file previews.
 */
const BRAND_LOGO_URL = 'https://res.cloudinary.com/uuhuaten/image/upload/v1794913445/bl-jewels/branding/bl-jewels-official-logo-mwkl4c0d-fzya.png';

/**
 * Standard deliverability headers to prevent emails from being flagged as Spam/Phishing.
 * - Explicit Reply-To
 * - Auto-Submitted: auto-generated (indicates transactional OTP / system message)
 * - X-Auto-Response-Suppress: All (standard Microsoft / Google suppression header)
 */
const getDeliverabilityHeaders = (user) => ({
  'Reply-To': user,
  'X-Mailer': 'BL Jewels Atelier Notification Service',
  'X-Priority': '1',
  'Importance': 'high',
  'Auto-Submitted': 'auto-generated',
  'X-Auto-Response-Suppress': 'All',
});

/**
 * Common clean HTML head markup with robust inline fallbacks.
 * We avoid external @import font stylesheets inside email headers to prevent
 * aggressive spam filters from penalizing the message for third-party CSS requests.
 */
const EMAIL_HEAD_FONTS = `
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>BL Jewels</title>
    <style type="text/css">
      body, table, td, p, span, div, strong, h1, h2, h3, a, b {
        font-family: 'Inter', 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
      }
      @media only screen and (max-width: 600px) {
        .email-container {
          width: 100% !important;
          max-width: 100% !important;
          border-radius: 18px !important;
        }
        .content-padding {
          padding: 24px 20px !important;
        }
        .otp-display {
          font-size: 34px !important;
          letter-spacing: 8px !important;
        }
      }
    </style>
  </head>
`;

/**
 * Retrieves and cleans Google SMTP credentials from environment variables.
 * Automatically strips internal spaces from 16-character Google App Passwords.
 */
export const getSmtpCredentials = () => {
  const user = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
  const rawPass = (process.env.EMAIL_APP_PASSWORD || process.env.SMTP_PASS || '').trim();
  const pass = rawPass.replace(/\s+/g, '');
  return { user, pass };
};

/**
 * Checks whether Google SMTP credentials are provided in environment variables.
 * We support:
 * - EMAIL_USER / EMAIL_APP_PASSWORD
 * - SMTP_USER / SMTP_PASS
 */
export const isEmailConfigured = () => {
  const { user, pass } = getSmtpCredentials();
  return Boolean(user && pass);
};

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Sends a secure password reset OTP via Google SMTP.
 * If SMTP credentials are not configured, it strictly throws an error without any mock/fallback.
 */
export const sendPasswordResetOtpEmail = async ({ to, otp, userName = 'Valued Customer' }) => {
  const { user, pass } = getSmtpCredentials();

  if (!user || !pass) {
    const error = new Error('Google SMTP email service is not configured. Please set EMAIL_USER and EMAIL_APP_PASSWORD in server/.env to enable live email delivery.');
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const safeName = escapeHtml(userName);
  const safeOtp = escapeHtml(otp);

  const subject = `Your BL Jewels password reset code is ${safeOtp}`;
  const plainText = `Namaste ${safeName},

A request was received to reset your BL Jewels account password.
Your one-time verification code is: ${safeOtp}

This code is valid for 10 minutes. Please enter it to choose a new password.
If you did not initiate this request, your account remains protected and you can safely disregard this email. Never share this code with anyone.

---
BL Jewels Fine Jewellery Atelier
Agra Flagship: Suresh Mall, Civil Lines, Agra, Uttar Pradesh 282002
100% Certified BIS 916 Hallmark Purity Guarantee
© ${new Date().getFullYear()} BL Jewels. All rights reserved.`;

  const mailOptions = {
    from: `"BL Jewels" <${user}>`,
    to,
    replyTo: user,
    subject,
    text: plainText,
    headers: getDeliverabilityHeaders(user),
    html: `
      <!DOCTYPE html>
      <html>
      ${EMAIL_HEAD_FONTS}
      <body style="margin: 0; padding: 0; background-color: #FAF7F2; color: #292321; -webkit-font-smoothing: antialiased;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding: 36px 16px; background-color: #FAF7F2;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width: 520px; background-color: #FFFFFF; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 36px rgba(28, 20, 16, 0.06);">
                
                <!-- Brand Header with Hosted Logo (No Top Border) -->
                <tr>
                  <td align="center" style="padding: 38px 32px 22px 32px; text-align: center; border-bottom: 1px solid #F3EDE5;">
                    <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="52" style="height: 52px; max-height: 52px; width: auto; display: block; margin: 0 auto; border: 0;" />
                    <p style="margin: 10px 0 0; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #9C7D46;">
                      Account Security &bull; Password Recovery
                    </p>
                  </td>
                </tr>

                <!-- Greeting & Body -->
                <tr>
                  <td class="content-padding" style="padding: 32px 36px 28px 36px;">
                    <h2 style="margin: 0 0 12px; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 22px; font-weight: 700; color: #1C1410; letter-spacing: -0.02em;">
                      Reset Your Account Password
                    </h2>
                    <p style="margin: 0 0 12px; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 14.5px; color: #292321; line-height: 1.6;">
                      Namaste <strong>${safeName}</strong>,
                    </p>
                    <p style="margin: 0 0 24px; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 14px; color: #57534E; line-height: 1.65;">
                      A request was received to reset the login password for your BL Jewels customer account. Please enter the secure 6-digit verification code below to proceed:
                    </p>

                    <!-- Luxury Seamless Verification Code Block -->
                    <div style="background-color: #FAF7F2; border-radius: 20px; padding: 26px 20px; text-align: center; margin: 0 0 24px 0;">
                      <div style="display: inline-block; padding: 5px 14px; background-color: #FFFFFF; border-radius: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); margin-bottom: 14px;">
                        <span style="font-family: 'Inter', 'DM Sans', sans-serif; font-size: 10.5px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; color: #9C7D46;">
                          ONE-TIME VERIFICATION CODE
                        </span>
                      </div>
                      <div style="margin: 2px 0 12px 0;">
                        <span class="otp-display" style="font-family: 'Inter', 'DM Sans', -apple-system, monospace; font-size: 42px; font-weight: 800; letter-spacing: 12px; color: #930303; display: inline-block; padding-left: 12px; line-height: 1;">
                          ${safeOtp}
                        </span>
                      </div>
                      <p style="margin: 0; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 11.5px; color: #8C827A; font-weight: 500;">
                        Valid for 10 minutes only &bull; Single-use code
                      </p>
                    </div>

                    <p style="margin: 0; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 12.5px; line-height: 1.6; color: #78716C;">
                      If you did not initiate this request, please disregard this email. Your BL Jewels account remains completely secure. Never share this code with anyone.
                    </p>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="padding: 24px 32px 28px 32px; background-color: #FAF7F2; border-top: 1px solid #F3EDE5; text-align: center;">
                    <p style="margin: 0 0 5px; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 11px; font-weight: 700; color: #9C7D46; letter-spacing: 0.5px;">
                      100% Certified BIS 916 Hallmark Purity Guarantee
                    </p>
                    <p style="margin: 0 0 4px; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 11px; color: #78716C;">
                      BL Jewels Atelier &bull; Suresh Mall, Civil Lines, Agra, Uttar Pradesh 282002
                    </p>
                    <p style="margin: 0; font-family: 'Inter', 'DM Sans', sans-serif; font-size: 10.5px; color: #A8A29E;">
                      &copy; ${new Date().getFullYear()} BL Jewels Fine Jewellery Atelier. All rights reserved.
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `,
  };

  await transporter.sendMail(mailOptions);
  return true;
};

/**
 * Sends a support ticket creation confirmation notification to the customer's registered email address.
 * Returns { sent: boolean, reason?: string }.
 */
export const sendTicketCreatedEmail = async ({
  to,
  ticketNumber,
  customerName = 'Valued Customer',
  subject,
  category = 'General Support',
  orderNumber = '',
  message = '',
  priority = 'normal',
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  const { user, pass } = getSmtpCredentials();

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const safeName = escapeHtml(customerName);
  const safeTicket = escapeHtml(ticketNumber);
  const safeSubject = escapeHtml(subject);
  const safeCategory = escapeHtml(category);
  const safeOrder = escapeHtml(orderNumber);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');

  const emailSubject = `We received your inquiry [#${safeTicket}]: ${safeSubject}`;
  const plainText = `Namaste ${safeName},

Thank you for contacting BL Jewels Concierge. We have received your inquiry and our atelier specialists have begun reviewing your case.

Ticket Number: ${safeTicket}
Subject: ${safeSubject}
Category: ${safeCategory}
${safeOrder ? `Order Reference: #${safeOrder}\n` : ''}Priority: ${priority}

Your Message:
${message}

You can monitor replies and track progress anytime directly inside your BL Jewels Account -> Support Tickets tab.

---
BL Jewels Fine Jewellery Atelier
Agra Flagship: Suresh Mall, Civil Lines, Agra, Uttar Pradesh 282002
100% Certified BIS 916 Hallmark Purity Guarantee
© ${new Date().getFullYear()} BL Jewels. All rights reserved.`;

  await transporter.sendMail({
    from: `"BL Jewels" <${user}>`,
    to,
    replyTo: user,
    subject: emailSubject,
    text: plainText,
    headers: getDeliverabilityHeaders(user),
    html: `
      <!DOCTYPE html>
      <html>
      ${EMAIL_HEAD_FONTS}
      <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321; -webkit-font-smoothing: antialiased;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:540px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                <tr>
                  <td align="center" style="padding:38px 32px 22px 32px;text-align:center;border-bottom:1px solid #F3EDE5;">
                    <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="52" style="height:52px;max-height:52px;width:auto;display:block;margin:0 auto;border:0;" />
                    <p style="margin:10px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#9C7D46;">Customer Concierge Support &bull; Ticket Confirmation</p>
                  </td>
                </tr>
                <tr>
                  <td class="content-padding" style="padding:32px 36px 28px 36px;">
                    <p style="margin:0 0 12px;font-family:'Inter','DM Sans',sans-serif;font-size:15px;color:#292321;">Namaste <strong>${safeName}</strong>,</p>
                    <p style="margin:0 0 20px;font-family:'Inter','DM Sans',sans-serif;font-size:14px;color:#57534E;line-height:1.65;">
                      Thank you for contacting BL Jewels Concierge. We have received your inquiry and our atelier specialists have begun reviewing your case.
                    </p>

                    <div style="background-color:#FAF7F2;border-radius:18px;padding:22px;margin:18px 0;">
                      <table width="100%" cellpadding="6" cellspacing="0" style="font-family:'Inter','DM Sans',sans-serif;font-size:13px;">
                        <tr>
                          <td width="35%" style="color:#8C7B70;font-weight:600;">Ticket Number:</td>
                          <td style="color:#930303;font-weight:700;font-family:monospace;letter-spacing:1px;">${safeTicket}</td>
                        </tr>
                        <tr>
                          <td style="color:#8C7B70;font-weight:600;">Subject:</td>
                          <td style="color:#1C1917;font-weight:600;">${safeSubject}</td>
                        </tr>
                        <tr>
                          <td style="color:#8C7B70;font-weight:600;">Category:</td>
                          <td style="color:#1C1917;">${safeCategory}</td>
                        </tr>
                        ${safeOrder ? `
                        <tr>
                          <td style="color:#8C7B70;font-weight:600;">Order Reference:</td>
                          <td style="color:#1C1917;font-weight:600;">#${safeOrder}</td>
                        </tr>` : ''}
                        <tr>
                          <td style="color:#8C7B70;font-weight:600;">Priority:</td>
                          <td style="color:#1C1917;text-transform:capitalize;">${escapeHtml(priority)}</td>
                        </tr>
                      </table>
                    </div>

                    <p style="margin:0 0 8px;font-family:'Inter','DM Sans',sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#9C7D46;">Your Message:</p>
                    <div style="background-color:#FAF7F2;border-radius:14px;padding:16px;font-family:'Inter','DM Sans',sans-serif;font-size:13.5px;line-height:1.65;color:#292321;">
                      ${safeMessage}
                    </div>

                    <p style="margin:20px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:12.5px;color:#78716C;line-height:1.6;">
                      You can monitor replies and track progress anytime directly inside your <strong>BL Jewels Account &rarr; Support Tickets</strong> tab.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:22px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;font-family:'Inter','DM Sans',sans-serif;font-size:11px;color:#8C7B70;text-align:center;">
                    &copy; ${new Date().getFullYear()} BL Jewels Fine Jewellery Atelier &bull; 100% Certified BIS 916 Hallmark Purity Guarantee
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `,
  });

  return { sent: true };
};

/**
 * Sends a support ticket / contact inquiry reply email to the customer if SMTP is configured.
 * Returns { sent: boolean, reason?: string }.
 */
export const sendTicketReplyEmail = async ({
  to,
  ticketNumber,
  customerName = 'Valued Customer',
  subject,
  replyText,
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  const { user, pass } = getSmtpCredentials();

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const safeName = escapeHtml(customerName);
  const safeTicket = escapeHtml(ticketNumber);
  const safeSubject = escapeHtml(subject);
  const safeReply = escapeHtml(replyText).replace(/\n/g, '<br/>');

  const replySubject = `Reply to your support inquiry [#${safeTicket}]: ${safeSubject}`;
  const plainText = `Namaste ${safeName},

Our atelier support team has responded to your ticket regarding "${safeSubject}":

${replyText}

You can continue the conversation anytime inside your BL Jewels Account -> Support Tickets.

---
BL Jewels Fine Jewellery Atelier
Agra Flagship: Suresh Mall, Civil Lines, Agra, Uttar Pradesh 282002
100% Certified BIS 916 Hallmark Purity Guarantee
© ${new Date().getFullYear()} BL Jewels. All rights reserved.`;

  await transporter.sendMail({
    from: `"BL Jewels" <${user}>`,
    to,
    replyTo: user,
    subject: replySubject,
    text: plainText,
    headers: getDeliverabilityHeaders(user),
    html: `
      <!DOCTYPE html>
      <html>
      ${EMAIL_HEAD_FONTS}
      <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321; -webkit-font-smoothing: antialiased;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:540px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                <tr>
                  <td align="center" style="padding:38px 32px 22px 32px;text-align:center;border-bottom:1px solid #F3EDE5;">
                    <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="52" style="height:52px;max-height:52px;width:auto;display:block;margin:0 auto;border:0;" />
                    <p style="margin:10px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#9C7D46;">Customer Concierge Support &bull; ${safeTicket}</p>
                  </td>
                </tr>
                <tr>
                  <td class="content-padding" style="padding:32px 36px 28px 36px;">
                    <p style="margin:0 0 12px;font-family:'Inter','DM Sans',sans-serif;font-size:15px;color:#292321;">Namaste <strong>${safeName}</strong>,</p>
                    <p style="margin:0 0 18px;font-family:'Inter','DM Sans',sans-serif;font-size:14px;color:#57534E;line-height:1.65;">Our atelier support team has responded to your ticket regarding <strong>${safeSubject}</strong>:</p>
                    <div style="background-color:#FAF7F2;padding:20px;border-radius:16px;font-family:'Inter','DM Sans',sans-serif;font-size:14px;line-height:1.65;color:#292321;">
                      ${safeReply}
                    </div>
                    <p style="margin:20px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:12.5px;color:#78716C;line-height:1.6;">You can continue the conversation anytime inside your BL Jewels Account &rarr; Support Tickets.</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:22px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;font-family:'Inter','DM Sans',sans-serif;font-size:11px;color:#8C7B70;text-align:center;">
                    &copy; ${new Date().getFullYear()} BL Jewels Fine Jewellery Atelier &bull; 100% Certified BIS 916 Hallmark
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `,
  });

  return { sent: true };
};

/**
 * Sends a security authorization OTP to the administrator's email for credential updates
 */
export const sendAdminSecurityOtpEmail = async ({ to, otp, adminName = 'Administrator', action = 'credentials' }) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  const { user, pass } = getSmtpCredentials();

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const safeName = escapeHtml(adminName);

  const actionTitle = action === 'password'
    ? 'Password Change Authorization'
    : action === 'email_username'
    ? 'Email & Username Update'
    : 'Credential Authorization';

  const actionDescription = action === 'password'
    ? 'update your administrator login password'
    : action === 'email_username'
    ? 'update your registered administrator email address or username'
    : 'update your administrator login credentials (username, email, or password)';

  const subject = `Security code: ${otp} — BL Jewels Admin`;
  const plainText = `Namaste ${safeName},

A request was initiated in your Executive Admin Atelier to ${actionDescription}.
Your one-time authorization code is: ${otp}

This code expires in 10 minutes.
If you did not initiate this change, please immediately secure your account. Never share this code with anyone.

---
BL Jewels Executive Security
Agra Flagship: Suresh Mall, Civil Lines, Agra, Uttar Pradesh 282002
© ${new Date().getFullYear()} BL Jewels Atelier Pvt. Ltd. All rights reserved.`;

  await transporter.sendMail({
    from: `"BL Jewels" <${user}>`,
    to,
    replyTo: user,
    subject,
    text: plainText,
    headers: getDeliverabilityHeaders(user),
    html: `
      <!DOCTYPE html>
      <html>
      ${EMAIL_HEAD_FONTS}
      <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321; -webkit-font-smoothing: antialiased;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:520px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                <tr>
                  <td align="center" style="padding:38px 32px 22px 32px;text-align:center;border-bottom:1px solid #F3EDE5;">
                    <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="52" style="height:52px;max-height:52px;width:auto;display:block;margin:0 auto;border:0;" />
                    <p style="margin:10px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#9C7D46;">Executive Security &bull; Access Control</p>
                  </td>
                </tr>
                <tr>
                  <td class="content-padding" style="padding:32px 36px 28px 36px;text-align:center;">
                    <p style="margin:0 0 12px;font-family:'Inter','DM Sans',sans-serif;font-size:15px;color:#292321;">Namaste <strong>${safeName}</strong>,</p>
                    <p style="margin:0 0 24px;font-family:'Inter','DM Sans',sans-serif;font-size:14px;color:#57534E;line-height:1.65;">
                      A request was initiated in your <strong>Executive Admin Atelier</strong> to ${actionDescription}.
                    </p>

                    <div style="background-color:#FAF7F2;border-radius:20px;padding:26px 20px;margin:20px auto;max-width:340px;">
                      <div style="display:inline-block;padding:5px 14px;background-color:#FFFFFF;border-radius:24px;box-shadow:0 1px 3px rgba(0,0,0,0.04);margin-bottom:14px;">
                        <span style="font-family:'Inter','DM Sans',sans-serif;font-size:10.5px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#9C7D46;">
                          SECURITY AUTHORIZATION CODE
                        </span>
                      </div>
                      <div style="margin:2px 0 12px 0;">
                        <span class="otp-display" style="font-family:'Inter','DM Sans',-apple-system,monospace;font-size:42px;font-weight:800;letter-spacing:12px;color:#930303;display:inline-block;padding-left:12px;line-height:1;">
                          ${otp}
                        </span>
                      </div>
                      <p style="margin:0;font-family:'Inter','DM Sans',sans-serif;font-size:11.5px;color:#8C827A;font-weight:500;">
                        Expires in 10 minutes &bull; One-time use
                      </p>
                    </div>

                    <p style="margin:20px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:12.5px;color:#78716C;line-height:1.6;">
                      If you did not initiate this change, immediately secure your account. Never share this code with anyone.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:22px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;font-family:'Inter','DM Sans',sans-serif;font-size:11px;color:#8C7B70;">
                    &copy; ${new Date().getFullYear()} BL Jewels Atelier Pvt. Ltd. &bull; Agra Flagship
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `,
  });

  return { sent: true };
};

/**
 * Sends a royal branded 6-digit OTP email for Account Registration or Login Verification
 * @param {Object} params
 * @param {string} params.to - Recipient email
 * @param {string} params.otp - 6-digit numeric OTP
 * @param {string} params.userName - Recipient name
 * @param {'register'|'login'} params.type - OTP purpose
 */
export const sendAuthOtpEmail = async ({ to, otp, userName = 'Valued Customer', type = 'register' }) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  const { user, pass } = getSmtpCredentials();

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const safeName = escapeHtml(userName || 'Customer');
  const safeOtp = escapeHtml(otp);

  const isGullak = type === 'gullak_enroll';
  const isRegister = type === 'register' || isGullak;
  const subject = isGullak
    ? `Shagun Gullak Email OTP: ${safeOtp} — Verify Your Email`
    : isRegister
    ? `Your BL Jewels verification code is ${safeOtp}`
    : `${safeOtp} is your BL Jewels verification code`;

  const heading = isGullak
    ? 'Shagun Gullak Email Verification'
    : isRegister
    ? 'Verify Your Email Address'
    : 'Account Sign-In Verification';

  const introText = isGullak
    ? `Namaste <strong>${safeName}</strong>, thank you for starting your <strong>BL Jewels Shagun Gullak (10+1)</strong> application. Please enter the 6-digit email verification code below to verify your email:`
    : isRegister
    ? `Namaste <strong>${safeName}</strong>, thank you for joining BL Jewels Fine Jewellery Atelier. To complete your account registration, please enter the 6-digit verification code below:`
    : `Namaste <strong>${safeName}</strong>, we received a request to sign in to your BL Jewels account. To confirm your identity and access your account, please enter the 6-digit verification code below:`;

  const footerNote = isGullak
    ? 'This code is valid for 10 minutes. No mobile OTP is required — only your email is verified for Shagun Gullak updates.'
    : isRegister
    ? 'This code is valid for 10 minutes. If you did not create an account on BL Jewels, please ignore this email.'
    : 'This code is valid for 10 minutes. If you did not initiate this login request, please ensure your account credentials are secure or contact our atelier concierge immediately.';

  const plainText = `Namaste ${safeName},

${isRegister ? 'Thank you for joining BL Jewels Fine Jewellery Atelier.' : 'We received a request to sign in to your BL Jewels account.'}

Your 6-digit verification code is: ${safeOtp}

This code is valid for 10 minutes.
${isRegister ? 'If you did not create an account on BL Jewels, please ignore this email.' : 'If you did not initiate this login request, please ensure your account credentials are secure.'}
Never share this code with anyone.

---
BL Jewels Fine Jewellery Atelier
Agra Flagship: Suresh Mall, Civil Lines, Agra, Uttar Pradesh 282002
100% Certified BIS 916 Hallmark Purity Guarantee
© ${new Date().getFullYear()} BL Jewels. All rights reserved.`;

  await transporter.sendMail({
    from: `"BL Jewels" <${user}>`,
    to,
    replyTo: user,
    subject,
    text: plainText,
    headers: getDeliverabilityHeaders(user),
    html: `
      <!DOCTYPE html>
      <html>
      ${EMAIL_HEAD_FONTS}
      <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321; -webkit-font-smoothing: antialiased;">
        <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:520px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                
                <!-- Brand Header with Hosted Logo (No Top Border) -->
                <tr>
                  <td align="center" style="padding:38px 32px 22px 32px;text-align:center;border-bottom:1px solid #F3EDE5;">
                    <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="52" style="height:52px;max-height:52px;width:auto;display:block;margin:0 auto;border:0;" />
                    <p style="margin:10px 0 0;font-family:'Inter','DM Sans',sans-serif;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#9C7D46;">Fine Jewellery Atelier &bull; Purity with Auspiciousness</p>
                  </td>
                </tr>

                <!-- Body Content -->
                <tr>
                  <td class="content-padding" style="padding:32px 36px 28px 36px;">
                    <h2 style="margin:0 0 12px;font-family:'Inter','DM Sans',sans-serif;font-size:22px;font-weight:700;color:#1C1410;letter-spacing:-0.02em;">${heading}</h2>
                    <p style="margin:0 0 24px;font-family:'Inter','DM Sans',sans-serif;font-size:14px;line-height:1.65;color:#57534E;">${introText}</p>

                    <!-- Luxury Seamless Verification Code Block -->
                    <div style="background-color:#FAF7F2;border-radius:20px;padding:26px 20px;text-align:center;margin:0 0 24px 0;">
                      <div style="display:inline-block;padding:5px 14px;background-color:#FFFFFF;border-radius:24px;box-shadow:0 1px 3px rgba(0,0,0,0.04);margin-bottom:14px;">
                        <span style="font-family:'Inter','DM Sans',sans-serif;font-size:10.5px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#9C7D46;">
                          ONE-TIME VERIFICATION CODE
                        </span>
                      </div>
                      <div style="margin:2px 0 12px 0;">
                        <span class="otp-display" style="font-family:'Inter','DM Sans',-apple-system,monospace;font-size:42px;font-weight:800;letter-spacing:12px;color:#930303;display:inline-block;padding-left:12px;line-height:1;">
                          ${safeOtp}
                        </span>
                      </div>
                      <p style="margin:0;font-family:'Inter','DM Sans',sans-serif;font-size:11.5px;color:#8C827A;font-weight:500;">
                        Valid for 10 minutes only &bull; Single-use only
                      </p>
                    </div>

                    <p style="margin:0;font-family:'Inter','DM Sans',sans-serif;font-size:12.5px;line-height:1.6;color:#78716C;">${footerNote}</p>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="padding:24px 32px 28px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;text-align:center;">
                    <p style="margin:0 0 5px;font-family:'Inter','DM Sans',sans-serif;font-size:11px;font-weight:700;color:#9C7D46;letter-spacing:0.5px;">100% Certified BIS 916 Hallmark Purity Guarantee</p>
                    <p style="margin:0 0 4px;font-family:'Inter','DM Sans',sans-serif;font-size:11px;color:#78716C;">BL Jewels Atelier &bull; Suresh Mall, Civil Lines, Agra, UP 282002</p>
                    <p style="margin:0;font-family:'Inter','DM Sans',sans-serif;font-size:10.5px;color:#A8A29E;">&copy; ${new Date().getFullYear()} BL Jewels. All rights reserved.</p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `,
  });

  return { sent: true };
};


/**
 * Shagun Gullak — Installment Payment Receipt Email
 */
export const sendGullakPaymentReceiptEmail = async ({
  to,
  subscriberName,
  gullakId,
  monthNumber,
  tenureMonths = 10,
  amountPaid,
  totalPrincipalPaid,
  receiptNumber,
  paymentMethod = 'razorpay',
  transactionId = '',
  paidAt = new Date(),
  nextDueDate = null,
  paidBy = 'self',
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const safeId = escapeHtml(gullakId || '');
    const safeReceipt = escapeHtml(receiptNumber || '');
    const safeTxn = escapeHtml(transactionId || 'Verified');
    const formattedAmt = `₹${Number(amountPaid || 0).toLocaleString('en-IN')}`;
    const formattedTotal = `₹${Number(totalPrincipalPaid || 0).toLocaleString('en-IN')}`;
    const formattedPaidAt = new Date(paidAt).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const formattedNextDue = nextDueDate
      ? new Date(nextDueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'All 10 installments completed — awaiting 11th month maturity!';

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: `Shagun Gullak Receipt (${safeId}) — Installment ${monthNumber} of ${tenureMonths}`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Installment #${monthNumber}/${tenureMonths} of ${formattedAmt} for ${safeId} is confirmed. Receipt: ${safeReceipt}. Total Principal Paid: ${formattedTotal}. Next Due: ${formattedNextDue}.`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                  <tr>
                    <td align="center" style="padding:32px;border-bottom:1px solid #F3EDE5;">
                      <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="48" style="height:48px;display:block;margin:0 auto;border:0;" />
                      <p style="margin:10px 0 0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#9C7D46;">Shagun Gullak 10+1 &bull; Payment Receipt</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:30px 34px;">
                      <h2 style="margin:0 0 8px;font-size:20px;color:#1C1410;">Installment #${monthNumber} of ${tenureMonths} Confirmed</h2>
                      <p style="margin:0 0 20px;font-size:13.5px;line-height:1.6;color:#57534E;">
                        Namaste <strong>${safeName}</strong>, thank you for your Shagun Gullak installment payment${paidBy === 'guest' ? ' (completed via Click to Pay)' : ''}.
                      </p>
                      <div style="background:#FAF7F2;border:1px solid #E9DEC9;border-radius:16px;padding:18px 20px;margin-bottom:20px;">
                        <table width="100%" cellpadding="4" cellspacing="0" style="font-size:13px;color:#292321;">
                          <tr><td style="color:#78716C;">Gullak ID</td><td align="right" style="font-weight:700;color:#930303;font-family:monospace;">${safeId}</td></tr>
                          <tr><td style="color:#78716C;">Receipt No.</td><td align="right" style="font-weight:600;">${safeReceipt}</td></tr>
                          <tr><td style="color:#78716C;">Installment Amount</td><td align="right" style="font-weight:800;font-size:16px;color:#930303;">${formattedAmt}</td></tr>
                          <tr><td style="color:#78716C;">Payment Mode</td><td align="right" style="text-transform:uppercase;">${escapeHtml(paymentMethod)}</td></tr>
                          <tr><td style="color:#78716C;">Transaction Ref</td><td align="right" style="font-family:monospace;">${safeTxn}</td></tr>
                          <tr><td style="color:#78716C;">Paid On</td><td align="right">${formattedPaidAt}</td></tr>
                          <tr><td style="color:#78716C;border-top:1px solid #E9DEC9;padding-top:8px;">Total Principal Deposited</td><td align="right" style="font-weight:700;border-top:1px solid #E9DEC9;padding-top:8px;">${formattedTotal}</td></tr>
                        </table>
                      </div>
                      <p style="margin:0;font-size:12.5px;color:#57534E;"><strong>Next Installment Due:</strong> ${formattedNextDue}</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;text-align:center;">
                      <p style="margin:0;font-size:11px;font-weight:700;color:#9C7D46;">100% Certified BIS 916 Hallmark Purity Guarantee</p>
                      <p style="margin:4px 0 0;font-size:10.5px;color:#A8A29E;">BL Jewels &bull; Shagun Gullak Concierge</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakPaymentReceiptEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Shagun Gullak — 5-Day Pre-Due / Overdue Payment Reminder Email (sent up to 3x daily)
 */
export const sendGullakReminderEmail = async ({
  to,
  subscriberName,
  gullakId,
  monthNumber,
  tenureMonths = 10,
  amountDue,
  dueDate,
  daysRemaining,
  slotLabel = 'Reminder',
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const safeId = escapeHtml(gullakId || '');
    const formattedAmt = `₹${Number(amountDue || 0).toLocaleString('en-IN')}`;
    const formattedDue = new Date(dueDate).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const urgencyText =
      daysRemaining < 0
        ? `Overdue by ${Math.abs(daysRemaining)} day(s) — Pay now to protect your 10+1 discount`
        : daysRemaining === 0
        ? 'Due Today — Pay before midnight to avoid a late payment mark'
        : `Due in ${daysRemaining} day(s) (${formattedDue})`;

    const payUrl = `${process.env.CLIENT_URL || 'https://client-six-eta-24.vercel.app'}/shagun-gullak?pay=${encodeURIComponent(gullakId)}`;

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: `Reminder (${slotLabel}): Shagun Gullak Installment #${monthNumber} Due — ${safeId}`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Your Shagun Gullak (${safeId}) Installment #${monthNumber} of ${formattedAmt} is ${urgencyText}. Pay at ${payUrl}`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:540px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                  <tr>
                    <td align="center" style="padding:30px;border-bottom:1px solid #F3EDE5;">
                      <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="46" style="height:46px;display:block;margin:0 auto;border:0;" />
                      <p style="margin:8px 0 0;font-size:10.5px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#930303;">Shagun Gullak &bull; ${escapeHtml(slotLabel)}</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:30px 32px;">
                      <h2 style="margin:0 0 10px;font-size:20px;color:#1C1410;">Installment #${monthNumber} of ${tenureMonths} Reminder</h2>
                      <p style="margin:0 0 18px;font-size:13.5px;line-height:1.6;color:#57534E;">
                        Namaste <strong>${safeName}</strong>, this is a friendly reminder to keep your 100% 11th-month discount intact by paying on time (remember: more than 2 late payments forfeits bonus discounts).
                      </p>
                      <div style="background:#FFF8F6;border:1px solid #F3D1CD;border-radius:16px;padding:18px;margin-bottom:22px;">
                        <p style="margin:0 0 6px;font-size:12px;color:#930303;font-weight:700;">${urgencyText}</p>
                        <p style="margin:0 0 4px;font-size:13px;"><strong>Gullak ID:</strong> <span style="font-family:monospace;">${safeId}</span></p>
                        <p style="margin:0;font-size:15px;"><strong>Installment Amount:</strong> <span style="color:#930303;font-weight:800;">${formattedAmt}</span></p>
                      </div>
                      <div style="text-align:center;">
                        <a href="${payUrl}" style="display:inline-block;padding:13px 28px;background:#930303;color:#FFFFFF;text-decoration:none;border-radius:12px;font-weight:700;font-size:13px;">Click to Pay Installment</a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:18px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;text-align:center;font-size:11px;color:#78716C;">
                      BL Jewels Shagun Gullak 10+1 Plan &bull; Auto-Reminder Service
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakReminderEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Shagun Gullak — Maturity / Voucher Issued Email
 */
export const sendGullakMaturityVoucherEmail = async ({
  to,
  subscriberName,
  gullakId,
  voucherCode,
  voucherValue,
  principalAmount,
  bonusAmount,
  validUntil,
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const formattedTotal = `₹${Number(voucherValue || 0).toLocaleString('en-IN')}`;
    const formattedBonus = `₹${Number(bonusAmount || 0).toLocaleString('en-IN')}`;
    const formattedValid = new Date(validUntil).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: `Congratulations! Your Shagun Gullak Voucher ${voucherCode} (${formattedTotal}) is Ready`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Your Shagun Gullak (${gullakId}) voucher ${voucherCode} worth ${formattedTotal} (including ${formattedBonus} bonus) is ready and valid until ${formattedValid}.`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:540px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.06);">
                  <tr>
                    <td align="center" style="padding:32px;border-bottom:1px solid #F3EDE5;">
                      <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="48" style="height:48px;display:block;margin:0 auto;border:0;" />
                      <p style="margin:8px 0 0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#9C7D46;">Shagun Gullak &bull; Voucher Issued</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:30px 32px;text-align:center;">
                      <h2 style="margin:0 0 10px;font-size:21px;color:#1C1410;">Your Jewellery Voucher is Unlocked!</h2>
                      <p style="margin:0 0 20px;font-size:13.5px;color:#57534E;">Namaste <strong>${safeName}</strong>, your Shagun Gullak plan (<strong>${escapeHtml(gullakId)}</strong>) has issued your exclusive shopping voucher.</p>
                      <div style="background:#FAF7F2;border:1px dashed #C9A44A;border-radius:18px;padding:20px;margin-bottom:20px;">
                        <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1.5px;color:#9C7D46;">VOUCHER CODE</p>
                        <p style="margin:0 0 10px;font-size:26px;font-weight:800;font-family:monospace;color:#930303;letter-spacing:3px;">${escapeHtml(voucherCode)}</p>
                        <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#1C1410;">Total Value: ${formattedTotal}</p>
                        <p style="margin:0;font-size:12px;color:#57534E;">Principal: ₹${Number(principalAmount || 0).toLocaleString('en-IN')} + Special Bonus: ${formattedBonus}</p>
                      </div>
                      <p style="margin:0;font-size:12px;color:#78716C;">Valid until <strong>${formattedValid}</strong> (7 months) for Diamond studded, Gemstone studded, Plain Gold & Preset Solitaire jewellery. Cannot be clubbed with other accounts.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakMaturityVoucherEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Shagun Gullak — KYC Application Submitted (24–48 Hours Verification Window)
 */
export const sendGullakKycSubmittedEmail = async ({
  to,
  subscriberName,
  gullakId,
  monthlyAmount,
  tenureMonths = 10,
  nomineeName = '',
  nomineeRelationship = '',
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const baseUrl = (process.env.CLIENT_URL || 'https://client-six-eta-24.vercel.app').replace(/\/$/, '');
    const trackUrl = `${baseUrl}/account?tab=gullak`;
    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const safeId = escapeHtml(gullakId || '');
    const formattedAmt = `₹${Number(monthlyAmount || 0).toLocaleString('en-IN')}`;
    const formattedBonus = `₹${Number(monthlyAmount || 0).toLocaleString('en-IN')}`;
    const safeNominee = escapeHtml(nomineeName || 'Registered Nominee');
    const safeRel = escapeHtml(nomineeRelationship || '');

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: `KYC Received (${safeId}) — Shagun Gullak Verification in 24–48 Hours`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Your Shagun Gullak (${safeId}) KYC & Nominee documents have been received for ${formattedAmt}/month. Verification takes 24-48 hours. Once approved, we will email you a payment link for your 1st installment. Track status: ${trackUrl}`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 12px 40px rgba(28,20,16,0.08);border:1px solid #EDE3D4;">
                  <tr>
                    <td align="center" style="padding:32px 28px 24px;background:linear-gradient(135deg,#FAF7F2 0%,#FBF1EA 100%);border-bottom:1px solid #EADECF;">
                      <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="48" style="height:48px;display:block;margin:0 auto;border:0;" />
                      <p style="margin:12px 0 0;font-size:11px;font-weight:700;letter-spacing:2.2px;text-transform:uppercase;color:#9C7D46;">Shagun Gullak 10+1 &bull; KYC Under Review</p>
                    </td>
                  </tr>
                  <tr>
                    <td class="content-padding" style="padding:30px 34px;">
                      <div style="text-align:center;margin-bottom:20px;">
                        <span style="display:inline-block;padding:6px 14px;border-radius:999px;background:#FFF7ED;border:1px solid #FDBA74;color:#9A3412;font-size:11px;font-weight:700;letter-spacing:0.6px;">
                          ⏳ VERIFICATION TIME: 24–48 HOURS
                        </span>
                      </div>
                      <h2 style="margin:0 0 10px;font-size:21px;color:#1C1410;text-align:center;">Thank You, ${safeName}!</h2>
                      <p style="margin:0 0 20px;font-size:13.5px;line-height:1.65;color:#57534E;text-align:center;">
                        Your Shagun Gullak application along with your <strong>Aadhaar, PAN &amp; Nominee KYC documents</strong> has been safely received by our compliance desk.
                      </p>

                      <div style="background:#FAF7F2;border:1px solid #E9DEC9;border-radius:18px;padding:18px 20px;margin-bottom:20px;">
                        <table width="100%" cellpadding="5" cellspacing="0" style="font-size:13px;color:#292321;">
                          <tr><td style="color:#78716C;">Application Gullak ID</td><td align="right" style="font-weight:800;color:#930303;font-family:monospace;">${safeId}</td></tr>
                          <tr><td style="color:#78716C;">Monthly Plan</td><td align="right" style="font-weight:700;">${formattedAmt} &times; ${tenureMonths} months</td></tr>
                          <tr><td style="color:#78716C;">11th Month Special Bonus</td><td align="right" style="font-weight:700;color:#15803D;">+${formattedBonus} (100% Off)</td></tr>
                          <tr><td style="color:#78716C;">Nominee Protection</td><td align="right" style="font-weight:600;">${safeNominee}${safeRel ? ` (${safeRel})` : ''}</td></tr>
                          <tr><td style="color:#78716C;">KYC Status</td><td align="right" style="font-weight:700;color:#B45309;">Submitted &bull; Under Review</td></tr>
                        </table>
                      </div>

                      <div style="background:#FFFBF5;border-left:4px solid #C9A44A;border-radius:10px;padding:14px 16px;margin-bottom:24px;font-size:12.5px;line-height:1.6;color:#44403C;">
                        <strong>What Happens Next?</strong><br/>
                        Our verification team will review your Aadhaar &amp; PAN documents within <strong>24–48 hours</strong>. As soon as your KYC is approved, you will receive a celebratory confirmation email with a direct link to pay your <strong>1st installment (${formattedAmt})</strong>.
                      </div>

                      <div style="text-align:center;">
                        <a href="${trackUrl}" style="display:inline-block;padding:13px 28px;background:#930303;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:13px;font-weight:700;letter-spacing:0.4px;">
                          View Application in My Account &rarr;
                        </a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 32px;background-color:#FAF7F2;border-top:1px solid #F3EDE5;text-align:center;">
                      <p style="margin:0;font-size:11px;font-weight:700;color:#9C7D46;">100% Certified BIS 916 Hallmark Purity Guarantee</p>
                      <p style="margin:4px 0 0;font-size:10.5px;color:#A8A29E;">BL Jewels &bull; Shagun Gullak KYC Concierge</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakKycSubmittedEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Shagun Gullak — KYC Verified Celebration Email with Direct 1st Installment Payment Link
 */
export const sendGullakKycApprovedEmail = async ({
  to,
  subscriberName,
  gullakId,
  monthlyAmount,
  tenureMonths = 10,
  nomineeName = '',
  nomineeRelationship = '',
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const baseUrl = (process.env.CLIENT_URL || 'https://client-six-eta-24.vercel.app').replace(/\/$/, '');
    const payUrl = `${baseUrl}/shagun-gullak?pay=${encodeURIComponent(gullakId)}`;
    const accountUrl = `${baseUrl}/account?tab=gullak`;

    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const safeId = escapeHtml(gullakId || '');
    const formattedAmt = `₹${Number(monthlyAmount || 0).toLocaleString('en-IN')}`;
    const totalWorth = `₹${Number((monthlyAmount || 0) * (tenureMonths + 1)).toLocaleString('en-IN')}`;
    const safeNominee = escapeHtml(nomineeName || 'Registered Nominee');
    const safeRel = escapeHtml(nomineeRelationship || '');

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: `Badhai Ho! Your Shagun Gullak KYC is Verified (${safeId}) — Pay 1st Installment`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Congratulations! Your BL Jewels Shagun Gullak (${safeId}) KYC & Nominee verification is APPROVED. You can now pay your 1st installment of ${formattedAmt} to activate your 10+1 Jewellery Plan (${totalWorth} value on maturity). Pay directly here: ${payUrl}`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:580px;background:#FFFFFF;border-radius:26px;overflow:hidden;box-shadow:0 16px 48px rgba(147,3,3,0.10);border:1px solid #E9DEC9;">
                  <!-- Royal Crimson & Gold Banner -->
                  <tr>
                    <td align="center" style="padding:34px 28px 28px;background:linear-gradient(135deg,#7A0303 0%,#930303 60%,#5C0202 100%);text-align:center;">
                      <div style="display:inline-block;background:#FFFFFF;padding:10px 18px;border-radius:14px;box-shadow:0 4px 14px rgba(0,0,0,0.18);">
                        <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="40" style="height:40px;display:block;border:0;" />
                      </div>
                      <p style="margin:16px 0 6px;font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:#F3D999;">
                        BL Jewels Royal Concierge &bull; Shagun Gullak 10+1
                      </p>
                      <h1 style="margin:0;font-size:24px;font-weight:800;color:#FFFFFF;letter-spacing:-0.3px;">
                        &#10024; KYC Verified &amp; Approved!
                      </h1>
                    </td>
                  </tr>

                  <!-- Greeting & Celebration -->
                  <tr>
                    <td class="content-padding" style="padding:32px 34px 28px;">
                      <div style="text-align:center;margin-bottom:20px;">
                        <span style="display:inline-block;padding:6px 16px;border-radius:999px;background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;font-size:11.5px;font-weight:800;letter-spacing:0.6px;">
                          &#10004; IDENTITY &amp; NOMINEE RECORDS VERIFIED
                        </span>
                      </div>

                      <p style="margin:0 0 12px;font-size:15px;color:#1C1410;">
                        Namaste <strong>${safeName}</strong>,
                      </p>
                      <p style="margin:0 0 22px;font-size:13.5px;line-height:1.7;color:#57534E;">
                        Warmest congratulations from the <strong>BL Jewels Family</strong>! Your Aadhaar, PAN &amp; Nominee KYC verification for <strong>Shagun Gullak (10+1 Jewellery Plan)</strong> is now <strong>100% verified</strong>. Your golden savings journey is ready to begin!
                      </p>

                      <!-- Summary Card -->
                      <div style="background:linear-gradient(135deg,#FAF7F2 0%,#FFFDF9 100%);border:1.5px solid #DFC99B;border-radius:20px;padding:20px 22px;margin-bottom:24px;">
                        <p style="margin:0 0 12px;font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#9C7D46;border-bottom:1px solid #EDE3D4;padding-bottom:8px;">
                          Your Verified Shagun Gullak Folio
                        </p>
                        <table width="100%" cellpadding="6" cellspacing="0" style="font-size:13px;color:#292321;">
                          <tr>
                            <td style="color:#78716C;">Shagun Gullak ID</td>
                            <td align="right" style="font-weight:900;color:#930303;font-family:monospace;font-size:14px;">${safeId}</td>
                          </tr>
                          <tr>
                            <td style="color:#78716C;">1st Installment Payable</td>
                            <td align="right" style="font-weight:800;font-size:16px;color:#1C1410;">${formattedAmt}</td>
                          </tr>
                          <tr>
                            <td style="color:#78716C;">11th Month Gift (100% Off)</td>
                            <td align="right" style="font-weight:700;color:#15803D;">+${formattedAmt} Bonus</td>
                          </tr>
                          <tr>
                            <td style="color:#78716C;">Maturity Jewellery Worth</td>
                            <td align="right" style="font-weight:800;color:#930303;">${totalWorth}</td>
                          </tr>
                          <tr>
                            <td style="color:#78716C;">Verified Nominee</td>
                            <td align="right" style="font-weight:600;">${safeNominee}${safeRel ? ` (${safeRel})` : ''}</td>
                          </tr>
                        </table>
                      </div>

                      <!-- Primary Payment CTA -->
                      <div style="text-align:center;margin-bottom:20px;">
                        <a href="${payUrl}" style="display:inline-block;padding:15px 34px;background:linear-gradient(135deg,#930303 0%,#7A0303 100%);color:#FFFFFF;text-decoration:none;border-radius:14px;font-size:14px;font-weight:800;letter-spacing:0.5px;box-shadow:0 8px 22px rgba(147,3,3,0.28);">
                          Pay 1st Installment (${formattedAmt}) Now &rarr;
                        </a>
                        <p style="margin:12px 0 0;font-size:11.5px;color:#78716C;">
                          Or open your <a href="${accountUrl}" style="color:#930303;font-weight:700;text-decoration:underline;">My Account &rarr; Shagun Gullak</a> dashboard anytime to complete payment.
                        </p>
                      </div>

                      <div style="background:#FAF7F2;border-radius:12px;padding:12px 16px;text-align:center;font-size:11.5px;color:#57534E;">
                        &#128274; Your Gullak ID <strong>${safeId}</strong> is locked with your verified Aadhaar &amp; PAN details for complete security.
                      </div>
                    </td>
                  </tr>

                  <!-- Luxury Footer -->
                  <tr>
                    <td style="padding:22px 32px;background-color:#FAF7F2;border-top:1px solid #EADECF;text-align:center;">
                      <p style="margin:0;font-size:11px;font-weight:700;color:#9C7D46;letter-spacing:0.6px;">
                        100% Certified BIS 916 Hallmark Gold &amp; IGI Certified Diamonds
                      </p>
                      <p style="margin:5px 0 0;font-size:10.5px;color:#A8A29E;">
                        BL Jewels &bull; Heritage Fine Jewellery &bull; Need help? Reply to this email.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakKycApprovedEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Shagun Gullak — KYC Rejected / Re-upload Required Email
 */
export const sendGullakKycRejectedEmail = async ({
  to,
  subscriberName,
  gullakId,
  rejectionReason = 'Document image unclear or details mismatch',
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const baseUrl = (process.env.CLIENT_URL || 'https://client-six-eta-24.vercel.app').replace(/\/$/, '');
    const reuploadUrl = `${baseUrl}/account?tab=gullak`;
    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const safeId = escapeHtml(gullakId || '');
    const safeReason = escapeHtml(rejectionReason);

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: `Action Required: Re-upload KYC Documents for Shagun Gullak (${safeId})`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Your Shagun Gullak (${safeId}) KYC submission needs attention: ${safeReason}. Please upload clear documents at ${reuploadUrl} so we can verify within 24-48 hours.`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.07);border:1px solid #EADECF;">
                  <tr>
                    <td align="center" style="padding:28px;border-bottom:1px solid #F3EDE5;">
                      <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="46" style="height:46px;display:block;margin:0 auto;border:0;" />
                      <p style="margin:10px 0 0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#930303;">Shagun Gullak &bull; KYC Re-Submission</p>
                    </td>
                  </tr>
                  <tr>
                    <td class="content-padding" style="padding:30px 34px;">
                      <h2 style="margin:0 0 10px;font-size:20px;color:#1C1410;">Document Re-Upload Needed</h2>
                      <p style="margin:0 0 16px;font-size:13.5px;line-height:1.65;color:#57534E;">
                        Namaste <strong>${safeName}</strong>, while reviewing your KYC application for Shagun Gullak <strong>${safeId}</strong>, our team noticed an issue:
                      </p>
                      <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:14px;padding:14px 18px;margin-bottom:22px;font-size:13px;color:#991B1B;">
                        <strong>Review Note:</strong> ${safeReason}
                      </div>
                      <p style="margin:0 0 22px;font-size:13px;line-height:1.6;color:#57534E;">
                        Please upload clear photos/PDFs of your Aadhaar (Front &amp; Back) and PAN Card in your dashboard. We will verify it promptly within 24–48 hours.
                      </p>
                      <div style="text-align:center;">
                        <a href="${reuploadUrl}" style="display:inline-block;padding:13px 28px;background:#930303;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:13px;font-weight:700;">
                          Re-Upload KYC Documents &rarr;
                        </a>
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakKycRejectedEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};

/**
 * Shagun Gullak — Plan Removed / Archived Notification Email (with Admin Reason)
 */
export const sendGullakPlanDeletedEmail = async ({
  to,
  subscriberName,
  gullakId,
  reason = 'Removed by administrator',
  monthlyAmount = 0,
  totalPrincipalPaid = 0,
  purgeDate = null,
  voucherCode = '',
  voucherValue = 0,
  voucherValidUntil = null,
}) => {
  if (!to || !isEmailConfigured()) {
    return { sent: false, reason: !to ? 'no_recipient' : 'smtp_not_configured' };
  }

  try {
    const { user, pass } = getSmtpCredentials();
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });

    const baseUrl = (process.env.CLIENT_URL || 'https://client-six-eta-24.vercel.app').replace(/\/$/, '');
    const dashboardUrl = `${baseUrl}/account?tab=gullak`;
    const contactUrl = `${baseUrl}/contact`;
    const safeName = escapeHtml(subscriberName || 'Valued Patron');
    const safeId = escapeHtml(gullakId || '');
    const safeReason = escapeHtml(reason || 'Removed by administrator');
    const safeVoucher = escapeHtml(voucherCode || '');
    const formattedMonthly = `₹${Number(monthlyAmount || 0).toLocaleString('en-IN')}`;
    const formattedPrincipal = `₹${Number(totalPrincipalPaid || 0).toLocaleString('en-IN')}`;
    const formattedVoucherVal = `₹${Number(voucherValue || 0).toLocaleString('en-IN')}`;
    const formattedPurge = purgeDate
      ? new Date(purgeDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : '60 days';
    const formattedValid = voucherValidUntil
      ? new Date(voucherValidUntil).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : '7 months';

    await transporter.sendMail({
      from: `"BL Jewels — Shagun Gullak" <${user}>`,
      to,
      replyTo: user,
      subject: voucherCode
        ? `Important Notice: Shagun Gullak (${safeId}) Closed — Your ${formattedVoucherVal} Voucher Ready`
        : `Important Notice: Shagun Gullak (${safeId}) Removed by Administration`,
      headers: getDeliverabilityHeaders(user),
      text: `Namaste ${safeName}, Your Shagun Gullak record (${safeId}, ${formattedMonthly}/mo, Total Paid ${formattedPrincipal}) has been closed by BL Jewels Administration. Reason: ${safeReason}.${voucherCode ? ` Your paid EMI amount has been converted into Shopping Voucher ${voucherCode} worth ${formattedVoucherVal} (valid till ${formattedValid}) for BL Jewels Store & Online Checkout.` : ''} Record stays visible in your dashboard for 60 days (till ${formattedPurge}). View at ${dashboardUrl}`,
      html: `
        <!DOCTYPE html>
        <html>
        ${EMAIL_HEAD_FONTS}
        <body style="margin:0;padding:0;background-color:#FAF7F2;color:#292321;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;background-color:#FAF7F2;">
            <tr>
              <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" class="email-container" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(28,20,16,0.07);border:1px solid #EADECF;">
                  <tr>
                    <td align="center" style="padding:28px;border-bottom:1px solid #F3EDE5;">
                      <img src="${BRAND_LOGO_URL}" alt="BL Jewels" height="46" style="height:46px;display:block;margin:0 auto;border:0;" />
                      <p style="margin:10px 0 0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#930303;">Shagun Gullak &bull; Record Update Notice</p>
                    </td>
                  </tr>
                  <tr>
                    <td class="content-padding" style="padding:30px 34px;">
                      <h2 style="margin:0 0 10px;font-size:20px;color:#1C1410;">Shagun Gullak Plan Removed</h2>
                      <p style="margin:0 0 18px;font-size:13.5px;line-height:1.65;color:#57534E;">
                        Namaste <strong>${safeName}</strong>, this is to inform you that your Shagun Gullak record (<strong>${safeId}</strong>) has been closed and moved to our 60-day audit archive by BL Jewels Administration.
                      </p>

                      <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:16px;padding:16px 20px;margin-bottom:20px;">
                        <p style="margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#991B1B;">Reason Shared by Administration</p>
                        <p style="margin:0;font-size:13.5px;color:#7F1D1D;line-height:1.55;">${safeReason}</p>
                      </div>

                      <div style="background:#FAF7F2;border:1px solid #E9DEC9;border-radius:16px;padding:16px 18px;margin-bottom:20px;">
                        <table width="100%" cellpadding="4" cellspacing="0" style="font-size:12.5px;color:#292321;">
                          <tr><td style="color:#78716C;">Gullak ID</td><td align="right" style="font-weight:700;color:#930303;">${safeId}</td></tr>
                          <tr><td style="color:#78716C;">Monthly Plan</td><td align="right" style="font-weight:600;">${formattedMonthly}/mo</td></tr>
                          <tr><td style="color:#78716C;">Paid EMI Principal</td><td align="right" style="font-weight:700;">${formattedPrincipal}</td></tr>
                          <tr><td style="color:#78716C;">Dashboard History Retention</td><td align="right" style="font-weight:600;">60 Days (Till ${formattedPurge})</td></tr>
                        </table>
                      </div>

                      ${
                        voucherCode
                          ? `
                      <div style="background:linear-gradient(135deg,#ECFDF5 0%,#FAF7F2 100%);border:1.5px dashed #10B981;border-radius:18px;padding:18px 20px;margin-bottom:20px;text-align:center;">
                        <p style="margin:0 0 4px;font-size:10.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#047857;">
                          Your Paid EMIs Are 100% Protected &bull; Shopping Voucher Issued
                        </p>
                        <p style="margin:6px 0 4px;font-size:24px;font-weight:800;color:#930303;letter-spacing:2px;">${safeVoucher}</p>
                        <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#1C1410;">Voucher Value: ${formattedVoucherVal} (Valid till ${formattedValid})</p>
                        <p style="margin:0;font-size:11.5px;color:#065F46;line-height:1.5;">
                          Saved in your User Dashboard — redeem at any <strong>BL Jewels Showroom</strong> or apply at <strong>Online Checkout</strong> on your next jewellery purchase.
                        </p>
                      </div>
                      `
                          : ''
                      }

                      <p style="margin:0 0 22px;font-size:12.5px;line-height:1.6;color:#57534E;">
                        This plan record will remain visible in your User Dashboard for <strong>60 days</strong> (until ${formattedPurge}). For any queries, call <strong>074549 86610</strong>.
                      </p>

                      <div style="text-align:center;">
                        <a href="${voucherCode ? dashboardUrl : contactUrl}" style="display:inline-block;padding:12px 26px;background:#930303;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:12.5px;font-weight:700;">
                          ${voucherCode ? 'View Voucher & Record in Dashboard' : 'Contact BL Jewels Support'} &rarr;
                        </a>
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.warn('sendGullakPlanDeletedEmail error:', err.message);
    return { sent: false, reason: err.message };
  }
};
