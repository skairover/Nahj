
export async function sendPasswordResetEmail(to, resetUrl) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    throw new Error("Brevo API credentials are not configured.");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: "Nahj",
        email: senderEmail,
      },
      to: [{ email: to }],
      subject: "Reset your Nahj password",
      htmlContent: `
        <div>
          <h2>Reset your Nahj password</h2>
          <p>We received a request to reset your password.</p>
          <p>
            <a href="${resetUrl}">Reset your password</a>
          </p>
          <p>This link expires in 30 minutes.</p>
          <p>If you didn't request this, you can ignore this email.</p>
        </div>
      `,
      textContent: `Reset your Nahj password using this link: ${resetUrl}

This link expires in 30 minutes. If you didn't request this, ignore this email.`,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Brevo API error:", response.status, result);
    throw new Error(`Brevo API request failed (${response.status}).`);
  }

  return result;
}
