export async function logAudit(supabase, { restaurantId, actor, action, entity, entityId, metadata, ip }) {
  try {
    await supabase.from('audit_logs').insert({
      restaurant_id: restaurantId,
      actor_id: actor?.id ?? null,
      actor_role: actor?.role ?? null,
      action,
      entity,
      entity_id: entityId ? String(entityId) : null,
      metadata: metadata ?? {},
      ip: ip ?? null,
    })
  } catch (error) {
    console.error('[audit]', error?.message ?? error)
  }
}
