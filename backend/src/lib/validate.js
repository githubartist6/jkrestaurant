export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source] ?? {})
    if (!parsed.success) {
      return res.status(400).json({
        message: 'Invalid request',
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      })
    }
    req.valid = { ...(req.valid ?? {}), [source]: parsed.data }
    next()
  }
}
