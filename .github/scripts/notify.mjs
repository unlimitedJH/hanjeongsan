// 새 버전 알림 메일: 도구 HTML의 APP_VERSION이 바뀐 push에서 Buttondown으로 구독자에게 메일을 보낸다.
// 환경변수: BUTTONDOWN_API_KEY(저장소 Secret), TOOL_NAME, TOOL_FILE, PAGE_URL, PREV_FILE(직전 커밋의 같은 파일, 없으면 빈 값), MODE(send|draft)
import fs from 'node:fs';
const { BUTTONDOWN_API_KEY: KEY, TOOL_NAME, TOOL_FILE, PAGE_URL, PREV_FILE, MODE = 'send' } = process.env;
const ver = s => (/const APP_VERSION = '([^']+)'/.exec(s) || [])[1] || '';
const cur = fs.readFileSync(TOOL_FILE, 'utf8'), prev = PREV_FILE && fs.existsSync(PREV_FILE) ? fs.readFileSync(PREV_FILE, 'utf8') : '';
const v = ver(cur), pv = ver(prev);
if (!v) { console.log('APP_VERSION을 찾지 못해 보내지 않습니다'); process.exit(0); }
if (MODE === 'send' && v === pv) { console.log(`버전이 그대로(${v})라 보내지 않습니다`); process.exit(0); }
if (!KEY) { console.log('::warning::BUTTONDOWN_API_KEY Secret이 없어 알림 메일을 보내지 않았습니다'); process.exit(0); }
const i = cur.indexOf('const HISTORY = ['), j = cur.indexOf('\n];\n', i);
const H = (0, eval)(cur.slice(i + 'const HISTORY = '.length, j + 3)), last = H[H.length - 1];
const TAG = { add: '새 기능', imp: '개선', fix: '고침' };
const subject = `[${TOOL_NAME}] ${v} 새 버전 — ${last[0] === v ? last[2] : '업데이트'}`;
const body = [
  `**${TOOL_NAME} ${v}** 새 버전이 공개되었습니다.`, '',
  `### 바뀐 내용 (${last[1]})`, ...(last[0] === v ? last[3].map(([k, t]) => `- **${TAG[k] || '기타'}** ${t}`) : ['- 안내 페이지를 참고해 주세요.']), '',
  `### 내려받기`, `[${TOOL_NAME} 내려받기 페이지](${PAGE_URL})에서 「최신판 내려받기」를 누르세요.`, '',
  `### 새 버전으로 바꾸는 방법`,
  `1. 쓰던 판에서 설정·목록 백업 파일을 먼저 내보내 두세요(안내 페이지의 「새 버전으로 바꾸는 방법」 참고).`,
  `2. 새 파일을 **쓰던 PC의 같은 크롬**으로 열면 쓰던 설정과 목록이 자동으로 이어집니다.`,
  `3. 다른 브라우저·PC에서 열었으면 1번의 백업 파일을 넣어 주세요.`,
].join('\n');
const api = (path, method, data) => fetch('https://api.buttondown.com/v1' + path, { method, headers: { Authorization: `Token ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  .then(async r => { const t = await r.text(); if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${t.slice(0, 300)}`); return JSON.parse(t); });
const em = await api('/emails', 'POST', { subject, body, status: 'draft' });
console.log('초안 만듦:', em.id, subject);
if (MODE === 'send') { await api(`/emails/${em.id}`, 'PATCH', { status: 'about_to_send' }); console.log('발송 시작'); }
else console.log('초안만 만들었습니다(MODE=draft) — Buttondown 화면에서 확인하세요');
