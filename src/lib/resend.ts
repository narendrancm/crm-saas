import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY;

export const resend = resendApiKey ? new Resend(resendApiKey) : null;

export async function sendEmail(to: string, subject: string, htmlContent: string) {
  if (resend) {
    try {
      const response = await resend.emails.send({
        from: 'AuraCRM Alerts <onboarding@resend.dev>', // Resend sandbox default sender
        to,
        subject,
        html: htmlContent,
      });
      if (response.error) {
        throw new Error(response.error.message);
      }
      return { success: true, id: response.data?.id };
    } catch (error: any) {
      console.error('Resend email delivery error:', error);
      return { success: false, error: error.message };
    }
  }

  // Local Sandbox Mock Mode
  console.log(`
--- SANDBOX EMAIL SENDING MOCK ---
To: ${to}
Subject: ${subject}
Content:
${htmlContent}
----------------------------------
  `);
  
  return { success: true, id: `re_mock_${Math.random().toString(36).substring(7)}` };
}
