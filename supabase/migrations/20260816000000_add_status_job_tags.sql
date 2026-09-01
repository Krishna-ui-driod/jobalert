-- Add STATUS-type tags to job_tags table
INSERT INTO job_tags (name, slug, color) VALUES
  ('New Job',               'new-job',              '#FF7A00'),
  ('Result Out',             'result-out',           '#059669'),
  ('Admit Card Released',    'admit-card-released',  '#2563EB'),
  ('Answer Key Released',    'answer-key-released',  '#7C3AED'),
  ('Syllabus Available',     'syllabus-available',   '#0891B2')
ON CONFLICT (slug) DO UPDATE 
SET name = EXCLUDED.name, color = EXCLUDED.color;
