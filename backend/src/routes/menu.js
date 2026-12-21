import { Router } from 'express'
import { z } from 'zod'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { mapCategory, mapMenuItem } from '../lib/mappers.js'
import { CATEGORY_KINDS } from '../lib/orderFlow.js'
import { getSupabase, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const idParams = z.object({ id: z.string().uuid() })

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  kind: z.enum(CATEGORY_KINDS),
})

const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === '' || /^https?:\/\/\S+$/i.test(value), 'Enter a valid image URL')

const menuSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(120),
  description: z.string().trim().max(500).optional().default(''),
  price: z.coerce.number().positive('Enter a valid price').max(100000),
  categoryId: z.string().uuid('Choose a category'),
  isVeg: z.boolean(),
  imageUrl: imageUrlSchema.optional().default(''),
  available: z.boolean().optional().default(true),
})

const menuUpdateSchema = menuSchema.partial()
const availabilitySchema = z.object({ available: z.boolean() })

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
router.get('/categories', requireAuth, async (req, res) => {
  const supabase = getSupabase()
  const rows = unwrap(
    await supabase
      .from('categories')
      .select('*')
      .eq('restaurant_id', req.user.restaurantId)
      .order('sort_order', { ascending: true }),
    'Could not load categories',
  )
  res.json(rows.map(mapCategory))
})

router.post('/categories', requireAuth, requireRole('owner'), validate(categorySchema), async (req, res) => {
  const supabase = getSupabase()
  const { name, kind } = req.valid.body
  const { data: last } = await supabase
    .from('categories')
    .select('sort_order')
    .eq('restaurant_id', req.user.restaurantId)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { data, error } = await supabase
    .from('categories')
    .insert({
      restaurant_id: req.user.restaurantId,
      name,
      kind,
      sort_order: (last?.sort_order ?? 0) + 1,
    })
    .select('*')
    .single()
  if (error?.code === '23505') throw conflict('A category with this name already exists')
  if (error) throw error

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'category.created',
    entity: 'category',
    entityId: data.id,
    metadata: { name, kind },
    ip: req.ip,
  })
  res.status(201).json(mapCategory(data))
})

router.patch('/categories/:id', requireAuth, requireRole('owner'), validate(idParams, 'params'), validate(categorySchema.partial()), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params
  const patch = req.valid.body
  if (Object.keys(patch).length === 0) throw badRequest('Nothing to update')

  const { data, error } = await supabase
    .from('categories')
    .update(patch)
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('*')
    .maybeSingle()
  if (error?.code === '23505') throw conflict('A category with this name already exists')
  if (error) throw error
  if (!data) throw notFound('Category not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'category.updated',
    entity: 'category',
    entityId: id,
    metadata: patch,
    ip: req.ip,
  })
  res.json(mapCategory(data))
})

router.delete('/categories/:id', requireAuth, requireRole('owner'), validate(idParams, 'params'), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params

  const { count, error: countError } = await supabase
    .from('menu_items')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', id)
    .eq('restaurant_id', req.user.restaurantId)
  if (countError) throw countError
  if ((count ?? 0) > 0) throw badRequest('Move or delete the items in this category first')

  const { data, error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Category not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'category.deleted',
    entity: 'category',
    entityId: id,
    ip: req.ip,
  })
  res.status(204).end()
})

// ---------------------------------------------------------------------------
// Menu items
// ---------------------------------------------------------------------------
router.get('/menu', requireAuth, async (req, res) => {
  const supabase = getSupabase()
  const rows = unwrap(
    await supabase.from('menu_items').select('*').eq('restaurant_id', req.user.restaurantId).order('name'),
    'Could not load the menu',
  )
  res.json(rows.map(mapMenuItem))
})

async function assertCategory(supabase, restaurantId, categoryId) {
  const { data, error } = await supabase
    .from('categories')
    .select('id')
    .eq('id', categoryId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw badRequest('Choose a valid category')
}

router.post('/menu', requireAuth, requireRole('owner'), validate(menuSchema), async (req, res) => {
  const supabase = getSupabase()
  const body = req.valid.body
  await assertCategory(supabase, req.user.restaurantId, body.categoryId)

  const { data, error } = await supabase
    .from('menu_items')
    .insert({
      restaurant_id: req.user.restaurantId,
      category_id: body.categoryId,
      name: body.name,
      description: body.description,
      price: body.price,
      is_veg: body.isVeg,
      image_url: body.imageUrl,
      available: body.available,
    })
    .select('*')
    .single()
  if (error) throw error

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'menu_item.created',
    entity: 'menu_item',
    entityId: data.id,
    metadata: { name: data.name, price: data.price },
    ip: req.ip,
  })
  res.status(201).json(mapMenuItem(data))
})

router.patch('/menu/:id', requireAuth, requireRole('owner'), validate(idParams, 'params'), validate(menuUpdateSchema), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params
  const body = req.valid.body
  if (Object.keys(body).length === 0) throw badRequest('Nothing to update')
  if (body.categoryId) await assertCategory(supabase, req.user.restaurantId, body.categoryId)

  const patch = {}
  if (body.name !== undefined) patch.name = body.name
  if (body.description !== undefined) patch.description = body.description
  if (body.price !== undefined) patch.price = body.price
  if (body.categoryId !== undefined) patch.category_id = body.categoryId
  if (body.isVeg !== undefined) patch.is_veg = body.isVeg
  if (body.imageUrl !== undefined) patch.image_url = body.imageUrl
  if (body.available !== undefined) patch.available = body.available

  const { data, error } = await supabase
    .from('menu_items')
    .update(patch)
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('*')
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Menu item not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'menu_item.updated',
    entity: 'menu_item',
    entityId: id,
    metadata: patch,
    ip: req.ip,
  })
  res.json(mapMenuItem(data))
})

router.patch('/menu/:id/availability', requireAuth, requireRole('owner'), validate(idParams, 'params'), validate(availabilitySchema), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params
  const { data, error } = await supabase
    .from('menu_items')
    .update({ available: req.valid.body.available })
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('*')
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Menu item not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'menu_item.availability',
    entity: 'menu_item',
    entityId: id,
    metadata: { available: data.available },
    ip: req.ip,
  })
  res.json(mapMenuItem(data))
})

router.delete('/menu/:id', requireAuth, requireRole('owner'), validate(idParams, 'params'), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params
  const { data, error } = await supabase
    .from('menu_items')
    .delete()
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Menu item not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'menu_item.deleted',
    entity: 'menu_item',
    entityId: id,
    ip: req.ip,
  })
  res.status(204).end()
})

export default router
