export class AppError extends Error {
  constructor(status, message, details) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.details = details
  }
}

export const badRequest = (message, details) => new AppError(400, message, details)
export const unauthorized = (message = 'Sign in required') => new AppError(401, message)
export const forbidden = (message = 'You do not have permission to do that') => new AppError(403, message)
export const notFound = (message = 'Not found') => new AppError(404, message)
export const conflict = (message) => new AppError(409, message)
export const serviceUnavailable = (message) => new AppError(503, message)

const PG_STATUS = {
  P0002: 404,
  PGRST116: 404,
  '42501': 403,
  '22023': 400,
  '23505': 409,
  '23503': 400,
  '23514': 400,
  '22P02': 400,
}

export function toAppError(error, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof AppError) return error
  const code = error?.code
  if (code && PG_STATUS[code]) {
    const message =
      code === '23505'
        ? 'That record already exists'
        : code === '23503'
          ? 'A related record is missing'
          : error.message || fallback
    return new AppError(PG_STATUS[code], message)
  }
  return new AppError(500, fallback)
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message, details: err.details })
  }
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      message: 'Invalid request',
      details: (err.issues ?? []).map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    })
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON body' })
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' })
  }

  const mapped = toAppError(err)
  if (mapped.status >= 500) {
    console.error('[error]', req.method, req.originalUrl, err?.message ?? err)
  }
  return res.status(mapped.status).json({ message: mapped.message })
}
