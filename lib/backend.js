import { createHash, timingSafeEqual } from 'node:crypto'
import { validate } from '../public/questions.js'

const digest = value => createHash('sha256').update(value).digest()
const table = 'franchise_kimchi_survey_responses'
const reply = (status, body) => ({ status, body })

export function supabase() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Storage configuration missing')
  async function request(path, options = {}) {
    const response = await fetch(new URL('/rest/v1/'+path,SUPABASE_URL),{
      ...options,
      headers:{apikey:SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type':'application/json',...options.headers},
      signal:AbortSignal.timeout(8000)
    })
    if (!response.ok) throw new Error('Storage status '+response.status)
    const body = await response.text()
    if (body) return JSON.parse(body)
  }
  return {
    async insert(row) {
      await request(table+'?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(row)})
    },
    async allowAttempt() {
      return request('rpc/franchise_kimchi_results_allow_attempt',{method:'POST',body:'{}'})
    },
    async read() {
      const rows = []
      let cursor = ''
      while (true) {
        const params = new URLSearchParams({select:'id,region,answers',order:'id.asc',limit:'1000'})
        if (cursor) params.set('id','gt.'+cursor)
        const page = await request(table+'?'+params)
        if (!page.length) return rows
        for (const row of page) rows.push({region:row.region,answers:row.answers})
        cursor = page.at(-1).id
      }
    }
  }
}

export async function handle(route, method, input, getStore = supabase) {
  if (method !== 'POST') return reply(405,{error:'허용되지 않는 요청입니다.'})
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return reply(400,{error:'요청을 확인해 주세요.'})
  try {
    if (route === 'submit') {
      const { id } = input
      if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply(400,{error:'제출 정보를 확인해 주세요.'})
      const result = validate(input.answers)
      if (result.error) return reply(400,{error:result.error})
      await getStore().insert({id,region:result.answers.region,answers:result.answers})
      return reply(201,{ok:true})
    }
    if (route === 'results') {
      const expected = process.env.RESULTS_PASSWORD
      if (!expected) throw new Error('Results password missing')
      const store = getStore()
      const password = typeof input.password === 'string' && input.password.length <= 64 ? input.password : ''
      if (!timingSafeEqual(digest(expected),digest(password))) {
        if (!await store.allowAttempt()) return reply(429,{error:'조회 시도가 많습니다. 잠시 후 다시 시도해 주세요.'})
        return reply(401,{error:'비밀번호가 올바르지 않습니다.'})
      }
      if (!await store.allowAttempt()) return reply(429,{error:'조회 시도가 많습니다. 잠시 후 다시 시도해 주세요.'})
      return reply(200,{rows:await store.read()})
    }
    return reply(404,{error:'페이지를 찾을 수 없습니다.'})
  } catch (error) {
    console.error('Survey API:',error.message)
    return reply(503,{error:'설문 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'})
  }
}

export function endpoint(route) {
  return async (req,res) => {
    let input = req.body ?? null
    if (typeof input === 'string') {
      try { input = JSON.parse(input) } catch { input = null }
    }
    const result = await handle(route,req.method,input)
    res.setHeader('Cache-Control','no-store')
    if (result.status === 405) res.setHeader('Allow','POST')
    res.status(result.status).json(result.body)
  }
}

