import { config, isWhatsAppConfigured } from '../config.js'
import { AppError, serviceUnavailable } from './errors.js'
import { formatMoney } from './format.js'

export function buildBillMessage({ restaurant, order, items, invoiceNumber }) {
  const lines = items.map((item) => `• ${item.name} × ${item.quantity} — ${formatMoney(item.lineTotal)}`)
  return [
    `*${restaurant.name}* — Bill`,
    `Invoice: ${invoiceNumber}`,
    `Order #${order.orderNumber} • Table ${order.tableNumber}`,
    `Customer: ${order.customerName}`,
    '',
    ...lines,
    '',
    `Subtotal: ${formatMoney(order.subtotal)}`,
    order.tax > 0 ? `GST: ${formatMoney(order.tax)}` : null,
    `*Total: ${formatMoney(order.total)}*`,
    `Payment: ${order.paymentMethod === 'cash' ? 'Cash' : 'Online (Razorpay)'} — PAID`,
    '',
    'Thank you for dining with us. Good Food • Good Mood',
  ]
    .filter((line) => line !== null)
    .join('\n')
}

export function buildBillTemplateParams({ restaurant, order, invoiceNumber }) {
  return [
    restaurant.name,
    String(order.orderNumber),
    String(order.tableNumber),
    invoiceNumber,
    formatMoney(order.total),
    order.paymentMethod === 'cash' ? 'Cash' : 'Online',
  ]
}

export async function sendWhatsAppMessage({ to, body, templateName, templateParams }) {
  if (!isWhatsAppConfigured()) throw serviceUnavailable('WhatsApp Cloud API is not configured on the server')
  const url = `https://graph.facebook.com/${config.whatsappApiVersion}/${config.whatsappPhoneNumberId}/messages`
  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: (templateParams ?? []).map((text) => ({ type: 'text', text: String(text) })),
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { preview_url: false, body },
      }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.whatsappToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new AppError(502, data?.error?.message ?? 'WhatsApp could not send the message')
  }
  return { messageId: data?.messages?.[0]?.id ?? null }
}
