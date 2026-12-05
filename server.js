import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { StringDecoder } from 'node:string_decoder'
import { handle } from './lib/backend.js'

const preview = process.argv.includes('--preview')
const rows = new Map()
let attempts = 0
const store = preview ? () => ({
  insert(row) { if (!rows.has(row.id)) rows.set(row.id,row) },
  read() { return [...rows.values()].map(({region,answers})=>({region,answers})) },
  allowAttempt() { return ++attempts <= 12 }
}) : undefined
const assets = new Map([
  ['/','index.html'],['/results','index.html'],['/results/','index.html'],
  ['/style.css','style.css'],['/app.js','app.js'],['/questions.js','questions.js'],
  ['/sinuiuju-logo.png','sinuiuju-logo.png'],['/favicon.png','favicon.png']
])
const types = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png'}

createServer(async (req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname
  if (path === '/api/submit' || path === '/api/results') {
    const decoder = new StringDecoder('utf8')
    let data = ''
    let input = null
    for await (const chunk of req) {
      data += decoder.write(chunk)
      if (data.length > 20000) {
        res.writeHead(413,{'Content-Type':'application/json'}).end(JSON.stringify({error:'답변이 너무 깁니다.'}))
        return
      }
    }
    try { input = JSON.parse(data + decoder.end()) } catch {}
    const {status,body} = await handle(path.split('/').at(-1),req.method,input,store)
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
    res.end(JSON.stringify(body))
    return
  }
  try {
    const file = assets.get(path)
    if (!file) throw new Error('Missing file')
    const data = await readFile(new URL('./public/'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)]})
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
}).listen(Number(process.env.PORT || 3000),'127.0.0.1',()=>console.log('http://127.0.0.1:'+(process.env.PORT||3000)))

