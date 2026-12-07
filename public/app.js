import { questions, regions, validate } from './questions.js'

const content = document.querySelector('#content')
const number = new Intl.NumberFormat('ko-KR')
function element(tag, text, attributes = {}) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value)
  return node
}
function heading(q, index, showStatus = false) {
  const h = element('h2',null,{id:'label-'+q.key})
  h.append(element('span',String(index+1),{class:'number'}),element('span',q.title))
  if (showStatus) h.append(element('small','필수'))
  return h
}
function optionLabel(q,option) { return (q.price || q.otherText) && option === '기타' ? '기타(직접입력)' : option }
function errorBox() { return element('p',null,{class:'error',role:'alert'}) }
function primary(text) { return element('button',text,{class:'primary',type:'submit'}) }
async function post(path,data) {
  let response
  try {
    response = await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  } catch {
    throw new Error('연결이 원활하지 않습니다. 잠시 후 다시 시도해 주세요.')
  }
  const body = await response.json().catch(()=>({}))
  if (!response.ok) throw new Error(body.error || '잠시 후 다시 시도해 주세요.')
  return body
}

function survey() {
  const form = element('form',null,{novalidate:''})
  const submissionId = crypto.randomUUID()
  questions.forEach((q,index)=>{
    const field = element('fieldset',null,{'aria-labelledby':'label-'+q.key})
    field.append(heading(q,index,true))
    if (q.hint) field.append(element('p',q.hint,{class:'muted'}))
    if (!q.options) {
      field.append(element('textarea',null,{name:q.key,maxlength:'3000',required:'','aria-labelledby':'label-'+q.key,placeholder:'( 솔직한 의견 부탁드립니다)'}))
    } else {
      const choices = element('div',null,{class:'choices'})
      for (const option of q.options) {
        const label = element('label',null,{class:'choice'})
        label.append(element('input',null,{name:q.key,value:option,type:q.multiple?'checkbox':'radio'}),element('span',optionLabel(q,option)))
        choices.append(label)
      }
      if (q.exclusive) {
        choices.addEventListener('change',event=>{
          const selected = event.target
          if (!selected.checked) return
          for (const input of choices.querySelectorAll('input')) {
            if (input !== selected && (selected.value === q.exclusive || input.value === q.exclusive)) input.checked = false
          }
        })
      }
      field.append(choices)
      if (q.price || q.otherText) {
        const label = element('label',q.price?'희망 가격 (원)':'김치 이름',{class:'price',hidden:''})
        const input = q.price
          ? element('input',null,{type:'number',name:q.key+'Price',inputmode:'numeric',min:'1',max:'999999999',step:'1',disabled:''})
          : element('input',null,{type:'text',name:q.key+'Other',maxlength:'100',placeholder:'김치 이름을 입력해 주세요.',disabled:''})
        label.append(input)
        field.append(label)
        field.addEventListener('change',()=>{
          label.hidden = !choices.querySelector('input[value="기타"]:checked')
          input.disabled = label.hidden
          input.required = !label.hidden
        })
      }
    }
    form.append(field)
  })
  const error = errorBox()
  const button = primary('설문 제출하기')
  const footer = element('div',null,{class:'footer'})
  footer.append(element('p','설문에 참여해 주셔서 감사합니다.',{class:'survey-thanks'}),button)
  form.append(error,footer)
  form.addEventListener('submit',async event=>{
    event.preventDefault()
    if (button.disabled) return
    const fields = new FormData(form)
    const payload = Object.fromEntries(fields)
    for (const q of questions) {
      if (q.multiple) payload[q.key] = fields.getAll(q.key)
      if (q.price && payload[q.key] === '기타') payload[q.key+'Price'] = Number(fields.get(q.key+'Price'))
    }
    const result = validate(payload)
    if (result.error) {
      error.textContent = result.error
      document.getElementById('label-'+result.key).scrollIntoView({block:'center'})
      const detail = [result.key+'Price',result.key+'Other'].find(name=>fields.has(name))
      const target = detail ? form.elements[detail] : form.querySelector('[name="'+result.key+'"]')
      target.focus({preventScroll:true})
      return
    }
    error.textContent = ''
    button.disabled = true
    button.textContent = '제출 중…'
    try {
      await post('submit',{id:submissionId,answers:result.answers})
      const confirmation = element('section',null,{class:'panel',tabindex:'-1'})
      confirmation.append(element('h2','설문을 제출했습니다.'),element('p','점주님의 의견을 보내주셔서 감사합니다.'))
      content.replaceChildren(confirmation)
      confirmation.focus()
      window.scrollTo(0,0)
    } catch (failure) {
      error.textContent = failure.message
      button.disabled = false
      button.textContent = '설문 제출하기'
    }
  })
  content.replaceChildren(form)
}

function dashboard(data) {
  const summary = element('section',null,{class:'summary panel','aria-labelledby':'result-scope'})
  const overview = element('div',null,{'aria-live':'polite'})
  const scope = element('h2','전체 종합 결과',{id:'result-scope'})
  const total = element('strong')
  overview.append(scope,total)

  const label = element('label','지역 선택')
  const select = element('select')
  select.append(element('option','전체 종합 결과',{value:''}))
  label.append(select)
  summary.append(overview,label,element('a','잠그기',{href:'/results'}))

  const regional = element('section',null,{class:'regional-overview','aria-labelledby':'regional-heading'})
  regional.append(element('h2','지역별 응답 현황',{id:'regional-heading'}))
  const regionCards = element('div',null,{class:'region-cards'})
  const rowsByRegion = new Map(regions.map(region=>[region,[]]))
  for (const row of data) rowsByRegion.get(row.region)?.push(row)

  const regionButtons = new Map()
  for (const [region,rows] of rowsByRegion) {
    const count = number.format(rows.length)+'건'
    select.append(element('option',region+' ('+count+')',{value:region}))
    const card = element('button',null,{type:'button',class:'region-card','aria-pressed':'false'})
    card.append(element('span',region),element('strong',count))
    card.addEventListener('click',()=>{
      select.value = region
      render()
    })
    regionButtons.set(region,card)
    regionCards.append(card)
  }
  regional.append(regionCards)
  const sections = element('section',null,{'aria-labelledby':'question-results'})
  content.replaceChildren(summary,regional,sections)

  function render() {
    const selectedRegion = select.value
    const rows = rowsByRegion.get(selectedRegion) ?? data
    scope.textContent = selectedRegion ? selectedRegion+' 지역 결과' : '전체 종합 결과'
    total.textContent = number.format(rows.length)+'건 응답'
    for (const [region,button] of regionButtons) {
      button.setAttribute('aria-pressed',String(region===selectedRegion))
    }
    sections.replaceChildren(element('h2','문항별 결과',{id:'question-results'}))
    if (!rows.length) {
      const emptyMessage = selectedRegion ? selectedRegion+' 지역에 접수된 응답이 없습니다.' : '아직 접수된 설문 응답이 없습니다.'
      sections.append(element('p',emptyMessage,{class:'muted'}))
      return
    }

    sections.append(element('p','비율은 해당 문항에 응답한 인원 기준입니다. 복수 선택이 가능했던 문항의 합계는 100%를 넘을 수 있습니다.',{class:'muted'}))
    questions.forEach((q,index)=>{
      const group = element('section',null,{class:'group','aria-labelledby':'label-'+q.key})
      group.append(heading(q,index))
      const values = rows.map(row=>row.answers[q.key]).filter(value=>value?.length)
      if (!q.options) {
        const list = element('ul')
        for (const value of values) list.append(element('li',value))
        group.append(list)
      } else {
        group.append(element('p','문항 응답 '+values.length+'건',{class:'muted'}))
        const previousOptions = [...new Set(values.flat().filter(value=>typeof value === 'string' && !q.options.includes(value)))]
        for (const option of [...q.options,...previousOptions]) {
          const count = values.filter(value=>Array.isArray(value) ? value.includes(option) : value===option).length
          const percent = values.length ? Math.round(100*count/values.length) : 0
          const bar = element('div',null,{class:'bar'})
          const caption = element('div')
          const display = previousOptions.includes(option) ? option+(q.price?' (이전 가격 구간)':' (이전 선택지)') : optionLabel(q,option)
          caption.append(element('span',display),element('span',count+'건 · '+percent+'%'))
          bar.append(caption,element('meter',null,{min:'0',max:'100',value:String(percent),'aria-label':display}))
          group.append(bar)
        }
        if (q.otherText) {
          const names = rows.map(row=>row.answers[q.key+'Other']).filter(name=>typeof name === 'string' && name.trim())
          if (names.length) {
            const details = element('details')
            const list = element('ul')
            for (const name of names) list.append(element('li',name))
            details.append(element('summary','기타 김치 직접입력 '+names.length+'건'),list)
            group.append(details)
          }
        }
        if (q.price) {
          const amounts = rows.map(row=>row.answers[q.key+'Price']).filter(Number.isSafeInteger)
          if (amounts.length) {
            const details = element('details')
            const list = element('ul')
            for (const amount of amounts) list.append(element('li',number.format(amount)+'원'))
            details.append(element('summary','기타 희망 가격 '+amounts.length+'건'),list)
            group.append(details)
          }
        }
      }
      sections.append(group)
    })
  }
  select.addEventListener('change',render)
  render()
}

function results() {
  document.title = '설문 결과 | 신의주찹쌀순대'
  document.querySelector('h1').textContent = '김치 사용 실태 조사 결과'
  document.querySelector('#intro').replaceChildren(element('p','전체 응답과 지역별 결과를 확인할 수 있습니다.'))
  const nav = document.querySelector('#nav')
  nav.href = '/'
  nav.textContent = '설문으로 돌아가기'
  const form = element('form',null,{class:'panel'})
  const label = element('label','결과 열람 비밀번호')
  const password = element('input',null,{type:'password',required:'',inputmode:'numeric',autocomplete:'current-password',maxlength:'64'})
  label.append(password)
  const error = errorBox()
  const button = primary('결과 열기')
  const footer = element('div',null,{class:'footer'})
  footer.append(button)
  form.append(label,error,footer)
  form.addEventListener('submit',async event=>{
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    error.textContent = ''
    try {
      const data = await post('results',{password:password.value})
      password.value = ''
      dashboard(data.rows)
    } catch (failure) {
      error.textContent = failure.message
    } finally {
      button.disabled = false
    }
  })
  content.replaceChildren(form)
}

if (location.pathname.replace(/\/$/,'') === '/results') {
  results()
  window.addEventListener('pageshow',event=>{ if (event.persisted) results() })
} else survey()
