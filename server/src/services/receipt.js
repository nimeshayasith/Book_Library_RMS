import nodemailer from 'nodemailer'
import { dateLabels } from './rental.js'

// Create one transport at startup. Tests can supply a capturing function in its place.
export function smtpSender() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env
  const port = Number(SMTP_PORT)
  if (!SMTP_HOST || !MAIL_FROM) return null
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null
  if (Boolean(SMTP_USER) !== Boolean(SMTP_PASS)) return null

  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  })
  return message => transport.sendMail({ from: MAIL_FROM, ...message })
}

function receiptText(order) {
  const dates = dateLabels(order)
  return [
    'Leaf Library rental receipt',
    'Order ID: ' + order._id,
    ...order.items.map(item => item.title + ' (' + item.format + ') x ' + item.quantity),
    'Total rental fee: LKR ' + order.totalFee,
    'Rental date: ' + dates.rented,
    'Due date: ' + dates.due,
  ].join('\n')
}

export async function sendReceipt(order, email, sendMail) {
  if (!sendMail) return 'failed'
  try {
    const result = await sendMail({
      to: email,
      subject: 'Leaf Library rental ' + order._id,
      text: receiptText(order),
    })
    // SMTP acceptance means the mail server took the message. Inbox delivery is still unknown.
    return result.accepted?.length ? 'accepted' : 'failed'
  } catch {
    return 'failed'
  }
}
