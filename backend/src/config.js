import 'dotenv/config'

function list(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT ?? 4000),
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? '',
  corsOrigins: list(process.env.CORS_ORIGINS),
  defaultRestaurantId: process.env.DEFAULT_RESTAURANT_ID ?? '',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  whatsappToken: process.env.WHATSAPP_TOKEN ?? '',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? '',
  whatsappBillTemplate: process.env.WHATSAPP_BILL_TEMPLATE ?? '',
  whatsappApiVersion: process.env.WHATSAPP_API_VERSION ?? 'v20.0',
}

export const isSupabaseConfigured = () => Boolean(config.supabaseUrl && config.supabaseServiceRoleKey)
export const isRazorpayConfigured = () => Boolean(config.razorpayKeyId && config.razorpayKeySecret)
export const isWhatsAppConfigured = () => Boolean(config.whatsappToken && config.whatsappPhoneNumberId)
