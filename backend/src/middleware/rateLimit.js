import rateLimit from 'express-rate-limit'
import { config } from '../config.js'

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.isTest,
  message: { message: 'Too many requests. Please try again in a few minutes.' },
}

export const generalLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 600 })

export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 20 })

export const orderLimiter = rateLimit({ ...base, windowMs: 10 * 60 * 1000, limit: 40 })
