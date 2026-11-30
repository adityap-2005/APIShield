import { Resend } from "resend";



class EmailService {
    async sendVerificationEmail(email, rawToken) {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${rawToken}`;

        try {
            const result = await resend.emails.send({
                from: process.env.EMAIL_FROM,
                to: email,
                subject: "Verify your APIShield email",
                html: `
                    <h2>Verify your email</h2>
                    <p>
                        Please verify your email address
                        to activate your APIShield account.
                    </p>
                    <a href="${verificationUrl}">
                        Verify Email
                    </a>
                    <p>
                        This link expires in 30 minutes.
                    </p>
                `
            });

            if (result.error) console.error("Verification email delivery failed.");

            return result;
        } catch (error) {
            console.error("Verification email request failed.");

            throw error;
        }
    }
}

const emailService = new EmailService();

export default emailService;