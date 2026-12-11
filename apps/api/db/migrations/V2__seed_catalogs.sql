-- =============================================================================
-- V2 · Seed de catálogos (plan §3.1)
-- Copia exacta de supabase/migrations/20261112000006_seed_catalogs.sql:
-- 3 plantillas gratuitas + 2 premium y los 14 alérgenos obligatorios
-- (Reglamento UE 1169/2011, anexo II) con sus textos en los 8 idiomas.
-- icon = code (clave del icono en el frontend).
-- Pendiente: revisión por hablante nativo de euskera y gallego antes de producción.
-- =============================================================================

INSERT INTO templates (id, name, description, is_premium, position) VALUES
  ('clasica', 'Clásica', 'Sobria y elegante, con tipografía serif y mucho aire.', 0, 1),
  ('moderna', 'Moderna', 'Limpia y actual, con bloques de color y tipografía sans.', 0, 2),
  ('minimal', 'Minimal', 'Lo justo: texto grande, alto contraste y sin adornos.', 0, 3),
  ('pizarra', 'Pizarra', 'Estilo pizarra de bar, con fondo oscuro y letra de tiza.', 1, 4),
  ('terraza', 'Terraza', 'Luminosa y veraniega, pensada para terrazas y chiringuitos.', 1, 5);

INSERT INTO allergens (code, icon, position, texts) VALUES
  ('gluten', 'gluten', 1, json_object(
    'es', 'Gluten', 'eu', 'Glutena', 'ca', 'Gluten', 'gl', 'Glute',
    'en', 'Gluten', 'fr', 'Gluten', 'de', 'Gluten', 'it', 'Glutine')),
  ('crustaceans', 'crustaceans', 2, json_object(
    'es', 'Crustáceos', 'eu', 'Krustazeoak', 'ca', 'Crustacis', 'gl', 'Crustáceos',
    'en', 'Crustaceans', 'fr', 'Crustacés', 'de', 'Krebstiere', 'it', 'Crostacei')),
  ('eggs', 'eggs', 3, json_object(
    'es', 'Huevos', 'eu', 'Arrautzak', 'ca', 'Ous', 'gl', 'Ovos',
    'en', 'Eggs', 'fr', 'Œufs', 'de', 'Eier', 'it', 'Uova')),
  ('fish', 'fish', 4, json_object(
    'es', 'Pescado', 'eu', 'Arraina', 'ca', 'Peix', 'gl', 'Peixe',
    'en', 'Fish', 'fr', 'Poisson', 'de', 'Fisch', 'it', 'Pesce')),
  ('peanuts', 'peanuts', 5, json_object(
    'es', 'Cacahuetes', 'eu', 'Kakahueteak', 'ca', 'Cacauets', 'gl', 'Cacahuetes',
    'en', 'Peanuts', 'fr', 'Arachides', 'de', 'Erdnüsse', 'it', 'Arachidi')),
  ('soy', 'soy', 6, json_object(
    'es', 'Soja', 'eu', 'Soja', 'ca', 'Soja', 'gl', 'Soia',
    'en', 'Soybeans', 'fr', 'Soja', 'de', 'Soja', 'it', 'Soia')),
  ('milk', 'milk', 7, json_object(
    'es', 'Leche', 'eu', 'Esnea', 'ca', 'Llet', 'gl', 'Leite',
    'en', 'Milk', 'fr', 'Lait', 'de', 'Milch', 'it', 'Latte')),
  ('tree_nuts', 'tree_nuts', 8, json_object(
    'es', 'Frutos de cáscara', 'eu', 'Fruitu lehorrak', 'ca', 'Fruits de closca', 'gl', 'Froitos de casca',
    'en', 'Tree nuts', 'fr', 'Fruits à coque', 'de', 'Schalenfrüchte', 'it', 'Frutta a guscio')),
  ('celery', 'celery', 9, json_object(
    'es', 'Apio', 'eu', 'Apioa', 'ca', 'Api', 'gl', 'Apio',
    'en', 'Celery', 'fr', 'Céleri', 'de', 'Sellerie', 'it', 'Sedano')),
  ('mustard', 'mustard', 10, json_object(
    'es', 'Mostaza', 'eu', 'Ziapea', 'ca', 'Mostassa', 'gl', 'Mostaza',
    'en', 'Mustard', 'fr', 'Moutarde', 'de', 'Senf', 'it', 'Senape')),
  ('sesame', 'sesame', 11, json_object(
    'es', 'Sésamo', 'eu', 'Sesamoa', 'ca', 'Sèsam', 'gl', 'Sésamo',
    'en', 'Sesame', 'fr', 'Sésame', 'de', 'Sesam', 'it', 'Sesamo')),
  ('sulphites', 'sulphites', 12, json_object(
    'es', 'Sulfitos', 'eu', 'Sulfitoak', 'ca', 'Sulfits', 'gl', 'Sulfitos',
    'en', 'Sulphites', 'fr', 'Sulfites', 'de', 'Sulfite', 'it', 'Solfiti')),
  ('lupin', 'lupin', 13, json_object(
    'es', 'Altramuces', 'eu', 'Lupinuak', 'ca', 'Tramussos', 'gl', 'Chochos',
    'en', 'Lupin', 'fr', 'Lupin', 'de', 'Lupinen', 'it', 'Lupini')),
  ('molluscs', 'molluscs', 14, json_object(
    'es', 'Moluscos', 'eu', 'Moluskuak', 'ca', 'Mol·luscs', 'gl', 'Moluscos',
    'en', 'Molluscs', 'fr', 'Mollusques', 'de', 'Weichtiere', 'it', 'Molluschi'));
