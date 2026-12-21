import { createApp } from './app.js'
import { config, isRazorpayConfigured, isSupabaseConfigured, isWhatsAppConfigured } from './config.js'

const app = createApp()

const server = app.listen(config.port, () => {
  console.log(`[jkrestaurant-backend] listening on http://localhost:${config.port}`)
  if (!isSupabaseConfigured()) {
    console.warn('[jkrestaurant-backend] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set — database routes will return 503')
  }
  if (!isRazorpayConfigured()) console.warn('[jkrestaurant-backend] Razorpay keys are not set — online payments are disabled')
  if (!isWhatsAppConfigured()) console.warn('[jkrestaurant-backend] WhatsApp Cloud API is not configured — bill sending is disabled')
})

function shutdown() {
  server.close(() => process.exit(0))
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
