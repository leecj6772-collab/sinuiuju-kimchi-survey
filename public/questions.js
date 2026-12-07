export const regions = ['서울','경기','인천','강원','충청','전라','경상']
const types = ['석박지','깍두기','무생채','배추겉절이','기타']
const usesHeadquartersKimchi = '해당 없음(본사 김치 사용 중)'
const seokbakjiPrices = ['25,000원~27,000원','27,000원~29,000원','30,000원~32,000원','34,000원~36,000원','기타']

export const questions = [
  { key:'region', title:'매장이 위치한 지역은 어디인가요?', options:regions },
  { key:'types', title:'현재 매장에서 사용하는 김치 종류는 무엇인가요? (복수선택)', options:types, multiple:true, otherText:true },
  { key:'sources', title:'현재 사용하는 김치는 어떻게 조달하시나요?', options:['본사 제품','사입 제품','직접 제조','본사 + 사입 제품','본사 + 직접 제조','사입 + 직접 제조'] },
  { key:'preferred', title:'신의주에 가장 잘 어울리는 김치는 무엇이라고 생각하시나요?', options:types, otherText:true },
  { key:'reasons', title:'본사 김치를 사용하지 않는 이유는 무엇인가요? (복수선택)', options:['공급 가격이 비싸다','품질이 좋지 않다','김치는 직접 제조하는 것이 좋다','맛이 없다',usesHeadquartersKimchi], multiple:true, exclusive:usesHeadquartersKimchi, hint:'‘해당 없음’을 선택하시는 경우 해당 항목만 표시해 주세요.' },
  { key:'seokbakji', title:'석박지의 적당한 공급 가격이 얼마라고 생각하십니까? (10kg 기준)', options:seokbakjiPrices, price:true },
  { key:'kkakdugi', title:'깍두기의 적당한 공급 가격이 얼마라고 생각하십니까? (10kg 기준)', options:['16,000원~20,000원','21,000원~24,000원','25,000원~28,000원','29,000원~32,000원','기타'], price:true },
  { key:'origin', title:'어떤 원산지의 김치를 선호하시나요?', options:['국내산','중국산','원산지는 상관없다'] },
  { key:'awareness', title:'김치가 본사 필수 구매 품목이라는 점을 알고 계셨나요?', options:['알고 있다','전혀 몰랐다','알고 있지만 본사에서 관리하지 않는 것 같다'] },
  { key:'feedback', title:'김치와 관련해 본사에 바라는 점을 적어주세요.' }
]

export function validate(input) {
  const answers = {}
  for (const [index,q] of questions.entries()) {
    const value = input?.[q.key]
    const invalid = () => ({ key:q.key, error:(index+1)+'번 문항의 답변을 확인해 주세요.' })
    if (!q.options) {
      if (typeof value !== 'string' || !value.trim() || value.trim().length > 3000) return invalid()
      answers[q.key] = value.trim()
      continue
    }
    const selected = q.multiple ? value ?? [] : [value]
    if (!Array.isArray(selected) || !selected.length ||
        new Set(selected).size !== selected.length || !selected.every(option => q.options.includes(option))) return invalid()
    if (q.exclusive && selected.length > 1 && selected.includes(q.exclusive)) return invalid()
    answers[q.key] = q.multiple ? selected : value
    if (q.otherText && selected.includes('기타')) {
      const other = input[q.key+'Other']
      if (typeof other !== 'string' || !other.trim() || other.trim().length > 100) return invalid()
      answers[q.key+'Other'] = other.trim()
    }
    if (q.price && value === '기타') {
      const price = input[q.key+'Price']
      if (!Number.isSafeInteger(price) || price < 1 || price > 999999999) return invalid()
      answers[q.key+'Price'] = price
    }
  }
  return { answers }
}
