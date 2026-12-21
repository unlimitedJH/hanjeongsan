// 새 버전 알림 메일: 도구 HTML의 APP_VERSION이 바뀐 push에서 Brevo 캠페인으로 구독자 목록에 메일을 보낸다.
// 저장소 Secret: BREVO_API_KEY, BREVO_LIST_ID(구독자 목록 번호), BREVO_SENDER_EMAIL(Brevo에서 확인된 보내는 주소)
// 그 밖의 환경변수: TOOL_NAME, TOOL_FILE, PAGE_URL, PREV_FILE(직전 커밋의 같은 파일, 없으면 빈 값), MODE(send|draft)
import fs from 'node:fs';
const { BREVO_API_KEY: KEY, BREVO_LIST_ID: LIST, BREVO_SENDER_EMAIL: FROM, TOOL_NAME, TOOL_FILE, PAGE_URL, PREV_FILE, MODE = 'send' } = process.env;
const ver = s => (/const APP_VERSION = '([^']+)'/.exec(s) || [])[1] || '';
const cur = fs.readFileSync(TOOL_FILE, 'utf8'), prev = PREV_FILE && fs.existsSync(PREV_FILE) ? fs.readFileSync(PREV_FILE, 'utf8') : '';
const v = ver(cur), pv = ver(prev);
if (!v) { console.log('APP_VERSION을 찾지 못해 보내지 않습니다'); process.exit(0); }
if (MODE === 'send' && v === pv) { console.log(`버전이 그대로(${v})라 보내지 않습니다`); process.exit(0); }
const miss = [['BREVO_API_KEY', KEY], ['BREVO_LIST_ID', LIST], ['BREVO_SENDER_EMAIL', FROM]].filter(([, x]) => !x).map(([k]) => k);
if (miss.length) { console.log(`::warning::Secret ${miss.join(', ')} 이(가) 없어 알림 메일을 보내지 않았습니다`); process.exit(0); }
const i = cur.indexOf('const HISTORY = ['), j = cur.indexOf('\n];\n', i);
const H = (0, eval)(cur.slice(i + 'const HISTORY = '.length, j + 3)), last = H[H.length - 1];
const TAG = { add: '새 기능', imp: '개선', fix: '고침' };
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const title = last[0] === v ? last[2] : '업데이트';
const subject = `[${TOOL_NAME}] ${v} 새 버전 — ${title}`;
const items = last[0] === v ? last[3].map(([k, t]) => `<li><b>${TAG[k] || '기타'}</b> ${esc(t)}</li>`).join('') : '<li>안내 페이지를 참고해 주세요.</li>';
const htmlContent = `<!DOCTYPE html><html><body style="font-family:'Malgun Gothic',sans-serif;line-height:1.6;color:#1d2733">
<p><b>${esc(TOOL_NAME)} ${esc(v)}</b> 새 버전이 공개되었습니다.</p>
<h3>바뀐 내용 (${esc(last[1])})</h3><ul>${items}</ul>
<h3>내려받기</h3><p><a href="${PAGE_URL}">${esc(TOOL_NAME)} 내려받기 페이지</a>에서 「최신판 내려받기」를 누르세요.</p>
<h3>새 버전으로 바꾸는 방법</h3><ol>
<li>쓰던 판에서 설정·목록 백업 파일을 먼저 내보내 두세요(안내 페이지의 「새 버전으로 바꾸는 방법」 참고).</li>
<li>새 파일을 <b>쓰던 PC의 같은 크롬</b>으로 열면 쓰던 설정과 목록이 자동으로 이어집니다.</li>
<li>다른 브라우저·PC에서 열었으면 1번의 백업 파일을 넣어 주세요.</li></ol>
<p style="font-size:12px;color:#667">그만 받으려면 아래 수신 거부 링크를 누르세요.</p>
<p style="font-size:12px;color:#667"><a href="{{ unsubscribe }}">수신 거부</a></p>
</body></html>`;
const api = (path, data) => fetch('https://api.brevo.com/v3' + path, { method: 'POST', headers: { 'api-key': KEY, 'Content-Type': 'application/json', accept: 'application/json' }, body: data ? JSON.stringify(data) : undefined })
  .then(async r => { const t = await r.text(); if (!r.ok) throw new Error(`POST ${path} → ${r.status} ${t.slice(0, 300)}`); return t ? JSON.parse(t) : {}; });
const c = await api('/emailCampaigns', { name: `${TOOL_NAME} ${v} 새 버전 알림`, subject, sender: { name: `${TOOL_NAME} 알림`, email: FROM }, htmlContent, recipients: { listIds: [Number(LIST)] } });
console.log('캠페인 초안 만듦:', c.id, subject);
if (MODE === 'send') { await api(`/emailCampaigns/${c.id}/sendNow`); console.log('발송 시작'); }
else console.log('초안만 만들었습니다(MODE=draft) — Brevo 화면 Campaigns에서 확인하세요');
