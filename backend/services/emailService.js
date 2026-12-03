import nodemailer from "nodemailer";

let transporter;

function getTransporter() {
  if (!transporter) {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
      throw new Error("SMTP configuration is incomplete");
    }

    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  return transporter;
}

export async function sendPasswordResetEmail(to, resetUrl) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await getTransporter().sendMail({
    from: `Nahj <${from}>`,
    to,
    subject: "Reset your Nahj password",

    text: `We received a request to reset your Nahj password.

Use this link to choose a new password:
${resetUrl}

This link expires in 30 minutes. If you did not request a password reset, you can ignore this email.`,

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 32px; color: #17211d;">
        <h2>Reset your password</h2>
        <p>We received a request to reset your Nahj password.</p>
        <p>
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 20px; background: #3faf72; color: white; text-decoration: none; border-radius: 6px;">
            Reset password
          </a>
        </p>
        <p>This link expires in 30 minutes.</p>
        <p>If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}