-- «Фотостудия»: все обработанные версии фото товаров и те из них, что сейчас стоят на сайте.
-- Картинки лежат прямо в D1: одна строка не больше 2 МБ.
CREATE TABLE photo_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  prompt_ru TEXT NOT NULL,
  prompt_en TEXT NOT NULL,
  image BLOB NOT NULL,
  mime TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX photo_versions_product ON photo_versions (product_id, id);

-- Замена на сайте: квадратный WebP 640 px. Нет строки — на сайте исходное фото.
CREATE TABLE site_photos (
  product_id TEXT PRIMARY KEY,
  version_id INTEGER NOT NULL,
  image BLOB NOT NULL,
  mime TEXT NOT NULL
);
