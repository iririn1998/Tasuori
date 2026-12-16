import nodemailer from "nodemailer";
import type { MailTransportConfig } from "../config.ts";

// メール送信は Resend または SMTP を使う（仕様書 08 構成と役割）。ローカルでは Mailpit の SMTP に送る。

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
};

export type Mailer = {
  send: (message: MailMessage) => Promise<void>;
};

const createSmtpMailer = (
  from: string,
  config: Extract<MailTransportConfig, { type: "smtp" }>,
): Mailer => {
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user ? { user: config.user, pass: config.password ?? "" } : undefined,
  });
  return {
    send: async (message) => {
      await transport.sendMail({
        from,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
    },
  };
};

const createResendMailer = (
  from: string,
  config: Extract<MailTransportConfig, { type: "resend" }>,
): Mailer => ({
  send: async (message) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!response.ok) {
      throw new Error(`Resend responded with ${response.status}: ${await response.text()}`);
    }
  },
});

export const createMailer = (from: string, transport: MailTransportConfig): Mailer =>
  transport.type === "resend"
    ? createResendMailer(from, transport)
    : createSmtpMailer(from, transport);
