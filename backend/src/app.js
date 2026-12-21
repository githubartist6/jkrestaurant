import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config, isRazorpayConfigured, isSupabaseConfigured, isWhatsAppConfigured } from './config.js'
import { errorHandler } from './lib/errors.js'
import { generalLimiter } from './middleware/rateLimit.js'
import authRoutes from './routes/auth.js'
import billingRoutes from './routes/billing.js'
import customerRoutes from './routes/customer.js'
import menuRoutes from './routes/menu.js'
import orderRoutes from './routes/orders.js'
import paymentRoutes from './routes/payments.js'
import reportRoutes from './routes/reports.js'
import restaurantRoutes from './routes/restaurant.js'
import settingsRoutes from './routes/settings.js'
import staffRoutes from './routes/staff.js'
import tableRoutes from './routes/tables.js'
import webhookRoutes from './routes/webhooks.js'
import whatsappRoutes from './routes/whatsapp.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use(helmet())
  app.use(
    cors({
      origin: config.corsOrigins.length > 0 ? config.corsOrigins : true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature', 'X-Razorpay-Event-Id'],
    }),
  )
  app.use(
    express.json({
      limit: '100kb',
      verify: (req, res, buf) => {
        req.rawBody = buf
      },
    }),
  )
  app.use(generalLimiter)

  app.get('/', (req, res) => {
    res.json({
      service: 'jkrestaurant-backend',
      version: '1.0.0',
      api: '/api/v1',
      health: '/health',
    })
  })

  app.get('/health', (req, res) => {
    res.json({
      ok: true,
      service: 'jkrestaurant-backend',
      supabase: isSupabaseConfigured(),
      razorpay: isRazorpayConfigured(),
      whatsapp: isWhatsAppConfigured(),
    })
  })

  const v1 = express.Router()
  v1.use('/auth', authRoutes)
  v1.use('/restaurant', restaurantRoutes)
  v1.use('/orders', orderRoutes)
  v1.use('/payments', paymentRoutes)
  v1.use('/reports', reportRoutes)
  v1.use('/staff', staffRoutes)
  v1.use('/settings', settingsRoutes)
  v1.use('/whatsapp', whatsappRoutes)
  v1.use('/customer', customerRoutes)
  v1.use('/billing', billingRoutes)
  v1.use('/webhooks', webhookRoutes)
  v1.use('/', menuRoutes)
  v1.use('/', tableRoutes)
  app.use('/api/v1', v1)

  app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' })
  })
  app.use(errorHandler)

  return app
}
