-- =============================================================================
-- V5 · Plantillas de carta v2 (specs/plantillas-carta-v2/spec.md §5)
-- Dos plantillas gratuitas nuevas: `escaparate` (posición 4) y `deslizable` (5).
-- Pizarra y terraza (premium) pasan a las posiciones 6 y 7.
-- La API valida `template_id` contra esta tabla (`assertTemplateAllowed`): no hay
-- listas de ids en código; los negocios existentes no cambian.
-- =============================================================================

UPDATE templates SET position = 6 WHERE id = 'pizarra';
UPDATE templates SET position = 7 WHERE id = 'terraza';
INSERT INTO templates (id, name, description, is_premium, position) VALUES
  ('escaparate', 'Escaparate', 'Las categorías en tarjetas grandes; cada una se abre a pantalla completa, como una app.', 0, 4),
  ('deslizable', 'Deslizable', 'Un plato por pantalla sobre fondo oscuro; se pasan deslizando con el dedo.', 0, 5);
