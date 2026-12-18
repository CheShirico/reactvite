-- Воронка консультанта на сайте: одна строка на сессию (вкладку браузера) и шаг. Личных данных нет, только случайный номер сессии.
-- Отчёт: см. README, раздел «Воронка консультанта».
CREATE TABLE funnel_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  session TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('question', 'draft', 'assemble', 'to_cart', 'order')),
  UNIQUE (session, event)
);
