# 신의주찹쌀순대 가맹점 김치 사용 실태 조사

## Vercel 및 Supabase 배포

1. Supabase SQL Editor에서 `supabase/setup.sql`을 실행합니다. 이 앱 전용 테이블과 결과 조회 시도 제한 함수를 만듭니다.
2. 이 폴더를 새 GitHub 저장소에 올린 뒤 Vercel에서 가져옵니다. 프레임워크는 Other이며 빌드 및 출력 설정은 `vercel.json`에 있습니다.
3. Vercel 프로젝트의 서버 환경 변수에 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESULTS_PASSWORD`를 등록하고 배포합니다. 각 값은 Supabase 프로젝트 URL, 서버 전용 service_role 키, 별도로 전달받은 결과 비밀번호입니다. 저장소에는 이 값을 올리지 않습니다.
4. 배포 URL의 `/`이 설문 주소이고 `/results`가 결과 주소입니다.

## 로컬 확인

Node.js 22에서 `node --env-file=.env.local server.js`를 실행하면 실제 Supabase로 연결합니다. `node --env-file=.env.local server.js --preview`는 응답을 메모리에만 저장하며 종료 시 초기화됩니다. 미리보기에는 `RESULTS_PASSWORD`만 필요합니다.

이 설문은 원본의 일곱 지역과 열 문항을 사용합니다. 3번과 5번은 선택이며, 가격 두 문항의 기타 선택에는 원 단위 가격을 입력해야 합니다. 응답 저장 시 이름이나 연락처를 별도 수집하지 않습니다.
