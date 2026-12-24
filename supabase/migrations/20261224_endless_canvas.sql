-- The canvas has no edges now. Lines drawn while zoomed far out are wide in
-- canvas units, so allow wider ones. Safe to run twice; no rows are changed.
alter table public.strokes drop constraint if exists strokes_sane;
alter table public.strokes add constraint strokes_sane check (
  color ~ '^#[0-9A-Fa-f]{6}$'
  and stroke_width > 0 and stroke_width <= 10000
  and jsonb_typeof(points) = 'array'
  and jsonb_array_length(points) between 1 and 5000
) not valid;
