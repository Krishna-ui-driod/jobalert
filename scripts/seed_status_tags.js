import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ryxzetvfydtpaoqhhxdu.supabase.co'
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'REPLACE_WITH_NEW_SECRET_KEY'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

const STATUS_TAGS = [
  { name: 'New Job', slug: 'new-job', color: '#FF7A00' },
  { name: 'Result Out', slug: 'result-out', color: '#059669' },
  { name: 'Admit Card Released', slug: 'admit-card-released', color: '#2563EB' },
  { name: 'Answer Key Released', slug: 'answer-key-released', color: '#7C3AED' },
  { name: 'Syllabus Available', slug: 'syllabus-available', color: '#0891B2' },
]

async function main() {
  console.log('Upserting status tags to Supabase...')
  for (const tag of STATUS_TAGS) {
    const { data, error } = await supabase.from('job_tags').upsert(tag, { onConflict: 'slug' }).select()
    if (error) {
      console.error(`Error upserting ${tag.name}:`, error.message)
    } else {
      console.log(`Upserted status tag: ${tag.name} (${tag.slug}) =>`, data)
    }
  }

  const { data: allTags } = await supabase.from('job_tags').select('*').order('name')
  console.log('All current job_tags:', allTags)
}

main()
