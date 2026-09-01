import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://frxkrxptwmrluhnsbepm.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZyeGtyeHB0d21ybHVobnNiZXBtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NTIyMDkyMywiZXhwIjoyMTAwNzk2OTIzfQ.Vu2QQTqREhGktz6K2DUdSRNRTymevQo3qlHD1UO6OjY'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function testTagFlow() {
  console.log('Testing tag-based flow...')

  // 1. Fetch one exam
  const { data: exams, error: examErr } = await supabase
    .from('exams')
    .select('id, title, slug, exam_job_tags(job_tags(id, name, slug, color))')
    .limit(1)

  if (examErr || !exams || exams.length === 0) {
    console.error('Failed to fetch test exam:', examErr)
    return
  }

  const testExam = exams[0]
  console.log(`Using test exam: "${testExam.title}" (ID: ${testExam.id})`)
  console.log('Current tags:', testExam.exam_job_tags)

  // 2. Fetch "Result Out" tag
  const { data: resultTag } = await supabase
    .from('job_tags')
    .select('*')
    .eq('slug', 'result-out')
    .single()

  console.log('Found Result Out tag in DB:', resultTag)

  if (resultTag) {
    // 3. Ensure test exam has Result Out tag
    const { data: existingLink } = await supabase
      .from('exam_job_tags')
      .select('*')
      .eq('exam_id', testExam.id)
      .eq('job_tag_id', resultTag.id)
      .maybeSingle()

    if (!existingLink) {
      await supabase
        .from('exam_job_tags')
        .insert({ exam_id: testExam.id, job_tag_id: resultTag.id })
      console.log('Successfully tagged exam with "Result Out"!')
    } else {
      console.log('Exam is already tagged with "Result Out".')
    }

    // 4. Query exams with "result-out" tag as public /results page does
    const { data: resultsExams, error: qErr } = await supabase
      .from('exams')
      .select('id, title, slug, categories(name), exam_job_tags(job_tags(name, slug, color))')

    const filteredForResults = (resultsExams || []).filter(e =>
      e.exam_job_tags?.some((ejt) => ejt.job_tags?.slug === 'result-out' || ejt.job_tags?.name?.toLowerCase().includes('result'))
    )

    console.log(`Exams appearing on /results page: ${filteredForResults.length}`)
    filteredForResults.forEach(e => {
      console.log(` - ${e.title} => Tags:`, e.exam_job_tags.map((t) => t.job_tags?.name).join(', '))
    })
  }
}

testTagFlow()
