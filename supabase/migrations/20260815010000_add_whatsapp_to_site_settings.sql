-- Ensure whatsapp_url column exists in site_settings
ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS whatsapp_url text DEFAULT 'https://chat.whatsapp.com/jobalertin';

-- Update default record
UPDATE site_settings
SET whatsapp_url = COALESCE(whatsapp_url, 'https://chat.whatsapp.com/jobalertin')
WHERE id = 'default';

-- Enable RLS and create policies
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read site_settings" ON site_settings;
CREATE POLICY "Allow public read site_settings"
  ON site_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public insert/update site_settings" ON site_settings;
CREATE POLICY "Allow public insert/update site_settings"
  ON site_settings FOR ALL
  USING (true);
