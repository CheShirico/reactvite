-- Картинки «Фотостудии» переехали в Workers KV (ключи version:<id> и site:<товар>:<id>), в D1 остаются только описания.
-- На опубликованной базе применять после того, как картинки скопированы в KV и новый код опубликован.
ALTER TABLE photo_versions DROP COLUMN image;
ALTER TABLE site_photos DROP COLUMN image;
