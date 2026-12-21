export function mapOrder(row) {
  const items = (row.order_items ?? []).map((item) => ({
    id: item.id,
    menuItemId: item.menu_item_id,
    name: item.name,
    price: Number(item.price),
    quantity: item.quantity,
    isVeg: item.is_veg,
  }))
  const statusHistory = (row.order_status_history ?? [])
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((entry) => ({ status: entry.status, at: entry.created_at }))

  return {
    id: row.id,
    orderNumber: row.order_number,
    tableId: row.table_id,
    tableNumber: row.table_number,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    subtotal: Number(row.subtotal),
    tax: Number(row.tax),
    total: Number(row.total),
    items,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    statusHistory,
  }
}

export function mapCategory(row) {
  return { id: row.id, name: row.name, kind: row.kind, sortOrder: row.sort_order }
}

export function mapMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    price: Number(row.price),
    categoryId: row.category_id,
    isVeg: row.is_veg,
    imageUrl: row.image_url ?? '',
    available: row.available,
  }
}

export function mapTable(row, qrToken, occupied) {
  return {
    id: row.id,
    number: row.number,
    capacity: row.capacity,
    active: row.active,
    qrToken: qrToken ?? '',
    occupied: Boolean(occupied),
  }
}

export function mapPayment(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.orders?.order_number ?? 0,
    tableNumber: row.orders?.table_number ?? 0,
    amount: Number(row.amount),
    method: row.method,
    status: row.status,
    createdAt: row.created_at,
    reference: row.razorpay_payment_id ?? null,
  }
}

export function mapStaff(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    active: row.active,
    createdAt: row.created_at,
  }
}

export function mapSettings(restaurant, settings) {
  return {
    name: restaurant?.name ?? '',
    address: restaurant?.address ?? '',
    phone: restaurant?.phone ?? '',
    gstEnabled: settings?.gst_enabled ?? true,
    gstPercent: Number(settings?.gst_percent ?? 0),
    whatsappBill: settings?.whatsapp_bill ?? true,
    customerAppUrl: settings?.customer_app_url ?? '',
  }
}

export function mapWhatsAppLog(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.orders?.order_number ?? 0,
    phone: row.phone,
    status: row.status,
    createdAt: row.created_at,
  }
}
