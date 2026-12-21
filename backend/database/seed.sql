-- jkRestaurant — seed data (single restaurant, 5 tables, 16 menu items)
-- Safe to re-run: every insert is idempotent.

insert into public.restaurants (id, name, address, phone, order_counter)
values (
  '11111111-1111-4111-8111-111111111111',
  'jkRestaurant',
  '12, MG Road, Indore, Madhya Pradesh 452001',
  '+91 98765 43210',
  1041
)
on conflict (id) do update
  set name = excluded.name,
      address = excluded.address,
      phone = excluded.phone;

insert into public.restaurant_settings (restaurant_id, gst_enabled, gst_percent, whatsapp_bill, customer_app_url)
values ('11111111-1111-4111-8111-111111111111', true, 5, true, 'https://jkrestaurant.vercel.app')
on conflict (restaurant_id) do update
  set gst_enabled = excluded.gst_enabled,
      gst_percent = excluded.gst_percent,
      whatsapp_bill = excluded.whatsapp_bill,
      customer_app_url = excluded.customer_app_url;

-- Tables 1-5 with one active QR token each
insert into public.restaurant_tables (id, restaurant_id, number, capacity, active)
values
  ('33333333-3333-4333-8333-000000000001', '11111111-1111-4111-8111-111111111111', 1, 4, true),
  ('33333333-3333-4333-8333-000000000002', '11111111-1111-4111-8111-111111111111', 2, 4, true),
  ('33333333-3333-4333-8333-000000000003', '11111111-1111-4111-8111-111111111111', 3, 4, true),
  ('33333333-3333-4333-8333-000000000004', '11111111-1111-4111-8111-111111111111', 4, 4, true),
  ('33333333-3333-4333-8333-000000000005', '11111111-1111-4111-8111-111111111111', 5, 6, true)
on conflict (id) do nothing;

insert into public.qr_codes (table_id, token, active)
select t.id, replace(gen_random_uuid()::text, '-', ''), true
from public.restaurant_tables t
where t.restaurant_id = '11111111-1111-4111-8111-111111111111'
  and not exists (select 1 from public.qr_codes q where q.table_id = t.id and q.active);

-- Categories
insert into public.categories (id, restaurant_id, name, kind, sort_order)
values
  ('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-111111111111', 'Starters', 'both', 1),
  ('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-111111111111', 'Main Course', 'both', 2),
  ('22222222-2222-4222-8222-000000000003', '11111111-1111-4111-8111-111111111111', 'Breads', 'veg', 3),
  ('22222222-2222-4222-8222-000000000004', '11111111-1111-4111-8111-111111111111', 'Desserts', 'veg', 4),
  ('22222222-2222-4222-8222-000000000005', '11111111-1111-4111-8111-111111111111', 'Beverages', 'veg', 5)
on conflict (id) do nothing;

-- Menu items
insert into public.menu_items (id, restaurant_id, category_id, name, description, price, is_veg, image_url, available)
values
  ('44444444-4444-4444-8444-000000000001', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000001', 'Paneer Tikka', 'Char-grilled cottage cheese with smoky spices', 260, true, 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000002', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000001', 'Chicken Tikka', 'Tandoori chicken skewers, mint chutney on the side', 320, false, 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000003', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000001', 'Veg Spring Rolls', 'Crispy rolls stuffed with garden vegetables', 180, true, 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000004', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000002', 'Butter Chicken', 'Tender chicken in a silky tomato-butter gravy', 380, false, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000005', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000002', 'Paneer Butter Masala', 'Soft paneer simmered in rich cashew tomato gravy', 300, true, 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000006', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000002', 'Dal Makhani', 'Slow-cooked black lentils finished with cream', 240, true, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000007', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000002', 'Hyderabadi Chicken Biryani', 'Dum-cooked basmati rice with spiced chicken', 340, false, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000008', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000002', 'Veg Biryani', 'Fragrant basmati rice with seasonal vegetables', 260, true, 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000009', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000003', 'Butter Naan', 'Tandoor-baked naan brushed with butter', 50, true, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000010', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000003', 'Garlic Naan', 'Naan topped with roasted garlic and coriander', 70, true, 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000011', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000003', 'Tandoori Roti', 'Whole wheat roti straight from the tandoor', 30, true, 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000012', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000004', 'Gulab Jamun', 'Warm milk dumplings in cardamom syrup', 120, true, 'https://images.unsplash.com/photo-1601303516361-4f2d5b1b1b1b?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000013', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000004', 'Chocolate Brownie', 'Fudgy brownie served warm with vanilla scoop', 180, true, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000014', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000005', 'Masala Chai', 'Kadak chai brewed with ginger and cardamom', 60, true, 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000015', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000005', 'Fresh Lime Soda', 'Chilled soda with lime, sweet or salted', 90, true, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&q=80', true),
  ('44444444-4444-4444-8444-000000000016', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-000000000005', 'Mango Lassi', 'Thick Alphonso mango yoghurt shake', 110, true, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=400&q=80', true)
on conflict (id) do nothing;
