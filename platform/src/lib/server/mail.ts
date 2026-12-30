import "server-only";
import nodemailer from "nodemailer";

/** Email needs a mail account and the public address: links in emails never use the address a visitor sent. */
export const mailReady = () => !!(process.env.SMTP_URL && process.env.MAIL_FROM && process.env.APP_URL);
export async function sendMail(to: string, subject: string, text: string) {
  await nodemailer.createTransport(process.env.SMTP_URL!).sendMail({ from: process.env.MAIL_FROM, to, subject, text });
}
