-- Статус заказа. Меняет администратор (см. README), коды те же, что в ORDER_STATUSES (shared/order.ts).
ALTER TABLE orders ADD COLUMN status TEXT NOT NULL DEFAULT 'new'
  CHECK (status IN ('new', 'confirmed', 'ready', 'shipped', 'completed', 'cancelled'));
