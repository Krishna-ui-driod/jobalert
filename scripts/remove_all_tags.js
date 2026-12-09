import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ryxzetvfydtpaoqhhxdu.supabase.co'
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'REPLACE_WITH_NEW_SECRET_KEY'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function main() {
  console.log('Inspecting existing job tags in database...')
  const { data: tags, error: fetchErr } = await supabase.from('job_tags').select('*')
  if (fetchErr) {
    console.error('Error fetching job_tags:', fetchErr)
    return
  }

  console.log(`Found ${tags?.length ?? 0} existing job tag(s):`, tags)

  console.log('Clearing exam_job_tags relationships...')
  const { error: relErr } = await supabase.from('exam_job_tags').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  if (relErr) {
    console.warn('Error clearing exam_job_tags:', relErr.message)
  } else {
    console.log('Cleared exam_job_tags.')
  }

  console.log('Deleting all rows from job_tags...')
  const { error: delErr } = await supabase.from('job_tags').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  if (delErr) {
    console.error('Error deleting job_tags:', delErr)
  } else {
    console.log('Successfully deleted all existing job tags!')
  }
}

main()
