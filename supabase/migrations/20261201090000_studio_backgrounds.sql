begin;

alter table public.studylab_plus_appearance
  drop constraint if exists studylab_plus_appearance_cover_check,
  add constraint studylab_plus_appearance_cover_check check (cover in (
    'default', 'mist', 'galaxy', 'forest', 'twilight', 'golden', 'prism', 'ocean', 'sunset', 'nebula', 'sakura', 'midnight', 'deep-space', 'lavender', 'paris-gold', 'citrus', 'starlight', 'celebration', 'moonbase', 'fairy-sunset', 'chalkboard', 'violet-fairy', 'paris-sky', 'arcade', 'aurora', 'crystal', 'tropical', 'space-blue', 'space-mint', 'ceramic', 'maker', 'space-lime', 'sunset-sketch', 'notebook', 'neon-science', 'charcoal', 'paper', 'cream', 'cotton-candy', 'ink', 'pastel', 'enchanted', 'silver-quest', 'math-night', 'math-sky', 'sage-quest', 'indigo', 'night-safari', 'peach-sorbet', 'sky-lagoon', 'lilac-light'
  ));

alter table public.studylab_plus_appearance
  drop constraint if exists studylab_plus_appearance_effect_check,
  add constraint studylab_plus_appearance_effect_check check (effect in (
    'default', 'aurora', 'galaxy', 'pulse', 'sakura', 'ocean', 'space-blue', 'space-mint', 'ceramic', 'maker', 'space-lime', 'sunset-sketch', 'notebook', 'neon-science', 'charcoal', 'paper', 'cream', 'cotton-candy', 'ink', 'pastel', 'enchanted', 'silver-quest', 'math-night', 'math-sky', 'sage-quest', 'indigo', 'night-safari', 'peach-sorbet', 'sky-lagoon', 'lilac-light'
  ));

commit;
