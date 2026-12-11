'use strict';
/* ============================================================
   21math 이원수학 · 상담 신청 폼
   ------------------------------------------------------------
   신청 내용은 학습 기록과 같은 Google Apps Script 웹 앱
   (assets/21math-record.js 의 ENDPOINT)으로 보냅니다.
   서버를 따로 두지 않으므로 "보냈다"까지만 확인할 수 있고,
   시트에 실제로 쌓였는지는 학원에서 확인합니다.
   그래서 접수 안내와 함께 전화·문자 안내를 늘 같이 보여 줍니다.
   ============================================================ */
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwSjA3KtFWA9AsM5iu1kUuP6O01uS6yXGxpoj_0RWBFSV-d8VK5jkXaLujaq9Q5UdxY/exec';
const PHONE = '051-612-8489';
const PHONE_HREF = 'tel:051-612-8489';
const SMS_HREF = 'sms:0516128489';

const form = document.getElementById('consult-form');
const submit = document.getElementById('submit-button');
const submitLabel = document.getElementById('submit-label');
const status = document.getElementById('form-status');
let submitting = false;
let submitted = false;
const ids = ['parent-name', 'phone', 'grade', 'program', 'consent'];
const errors = { 'parent-name': 'name-error', phone: 'phone-error', grade: 'grade-error', program: 'program-error', consent: 'consent-error' };

function errorFor(id) {
  const field = document.getElementById(id);
  if (id === 'consent') return field.checked ? '' : '개인정보 수집·이용 안내를 확인하고 동의해 주세요.';
  const value = field.value.trim();
  if (!value) return ({ 'parent-name': '학부모 성함을 입력해 주세요.', phone: '연락처를 입력해 주세요.', grade: '학생 학년을 선택해 주세요.', program: '관심 프로그램을 선택해 주세요.' })[id];
  if (id === 'phone') {
    const digits = value.replace(/[\s()-]/g, '');
    if (!/^\d+$/.test(digits) || !/^(?:010\d{8}|01[16789]\d{7,8}|02\d{7,8}|0(?:3[1-3]|4[1-4]|5[1-5]|6[1-4])\d{7,8}|070\d{8})$/.test(digits)) return '유효한 국내 연락처를 입력해 주세요. 예: 010-0000-0000, 051-000-0000';
  }
  return '';
}

function validate(id) {
  const message = errorFor(id);
  const field = document.getElementById(id);
  document.getElementById(errors[id]).textContent = message;
  field.setAttribute('aria-invalid', String(Boolean(message)));
  return !message;
}

ids.forEach(id => {
  const field = document.getElementById(id);
  field.addEventListener('blur', () => validate(id));
  field.addEventListener(id === 'consent' || field.tagName === 'SELECT' ? 'change' : 'input', () => {
    if (field.getAttribute('aria-invalid') === 'true') validate(id);
    if (!submitting && !submitted) status.hidden = true;
  });
});

/* ---------- 진단 결과 → 상담 내용 넘겨받기 ---------- */
let attachedDiagnostic = '';
const diagnosticHandoff = document.getElementById('diagnostic-handoff');
const diagnosticNote = document.getElementById('diagnostic-handoff-note');
const diagnosticRemove = document.getElementById('remove-diagnostic');
const requestedDiagnostic = new URLSearchParams(location.search).get('diagnostic');
const diagnosticGrades = { e5: '초5', e6: '초6', m1: '중1', m2: '중2', m3: '중3', h1: '고1' };
if (Object.hasOwn(diagnosticGrades, requestedDiagnostic)) {
  const grade = diagnosticGrades[requestedDiagnostic];
  document.getElementById('grade').value = grade;
  document.getElementById('program').value = '상담 후 결정하고 싶어요';
  diagnosticNote.textContent = grade + ' 진단에서 상담으로 이동했습니다. 결과는 자동 접수되지 않습니다. 필요한 내용을 적어 주세요.';
  diagnosticRemove.hidden = true;
  try {
    const saved = JSON.parse(sessionStorage.getItem('21math-diagnostic') || 'null');
    sessionStorage.removeItem('21math-diagnostic');
    const age = Date.now() - saved?.createdAt;
    if (saved?.grade === grade && typeof saved.summary === 'string' && saved.summary.length <= 1200 && age >= 0 && age < 30 * 60 * 1000) {
      attachedDiagnostic = saved.summary;
      document.getElementById('message').value = attachedDiagnostic;
      diagnosticNote.textContent = '선택한 진단 요약을 상담 내용에 넣었습니다. 아래 내용을 확인·수정한 뒤 신청해 주세요. 아직 학원으로 전송되지 않았습니다.';
      diagnosticRemove.hidden = false;
    }
  } catch { /* 임시 저장이 막혀 있어도 상담 신청은 그대로 쓸 수 있습니다. */ }
  diagnosticHandoff.hidden = false;
  const cleanURL = new URL(location.href);
  cleanURL.searchParams.delete('diagnostic');
  history.replaceState(null, '', cleanURL.pathname + cleanURL.search + cleanURL.hash);
}

diagnosticRemove.addEventListener('click', () => {
  if (submitting) return;
  const message = document.getElementById('message');
  if (attachedDiagnostic && message.value.includes(attachedDiagnostic)) {
    message.value = message.value.replace(attachedDiagnostic, '').trim();
    diagnosticHandoff.hidden = true;
    attachedDiagnostic = '';
  } else {
    diagnosticNote.textContent = '요약 내용이 수정되었습니다. 상담 희망 내용에서 제외할 부분을 직접 지워 주세요.';
  }
  message.focus();
});

document.querySelectorAll('[data-program]').forEach(link => link.addEventListener('click', () => {
  if (submitting) return;
  document.getElementById('program').value = link.dataset.program;
  validate('program');
}));

/* ---------- 화면 아래 안내 칸 ---------- */
function fallbackLine() {
  const p = document.createElement('p');
  p.className = 'form-fallback';
  p.append('바로 확인이 필요하시면 ');
  const tel = document.createElement('a');
  tel.href = PHONE_HREF;
  tel.textContent = PHONE;
  p.append(tel, '로 전화 주시거나 ');
  const sms = document.createElement('a');
  sms.href = smsHref();
  sms.textContent = '문자로도 보내기';
  p.append(sms, '를 눌러 주세요.');
  return p;
}

let lastSummary = '';
function smsHref() {
  const body = lastSummary || ('21math 이원수학 상담 신청' + (document.getElementById('parent-name').value ? ' · ' + document.getElementById('parent-name').value : ''));
  return SMS_HREF + '?&body=' + encodeURIComponent(body);
}

function showStatus(kind, title, body) {
  status.className = 'form-status' + (kind === 'error' ? ' error' : '');
  status.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = title;
  status.append(strong);
  if (body) {
    const p = document.createElement('p');
    p.textContent = body;
    status.append(p);
  }
  status.append(fallbackLine());
  status.hidden = false;
  status.focus({ preventScroll: true });
}

/* 자바스크립트가 없으면 버튼이 잠긴 채로 전화 안내(noscript)가 남습니다. */
submit.disabled = false;

/* ---------- 전송 ---------- */
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitting || submitted) return;

  const invalid = ids.filter(id => !validate(id));
  if (invalid.length) {
    status.className = 'form-status error';
    status.textContent = '입력 내용을 확인해 주세요. 표시된 필수 항목 또는 연락처 형식에 오류가 있습니다.';
    status.hidden = false;
    document.getElementById(invalid[0]).focus();
    return;
  }

  const values = {
    parentName: document.getElementById('parent-name').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    grade: document.getElementById('grade').value,
    program: document.getElementById('program').value,
    message: document.getElementById('message').value.trim(),
    consent: document.getElementById('consent').checked,
    website: document.getElementById('website').value
  };
  if (values.website) return; // 자동 입력 방지용 칸

  // 시트의 기존 열(학년·이름·프로그램·단원·점수·오답)에 상담 내용을 담아 보냅니다.
  const phoneNote = '연락처 ' + values.phone;
  const messageNote = values.message ? ' / 희망 내용: ' + values.message : '';
  const payload = {
    grade: values.grade,
    student: values.parentName,
    app: '상담 신청',
    unit: values.program,
    score: 0,
    total: 0,
    wrong: (phoneNote + messageNote).slice(0, 300)
  };
  lastSummary = '[21math 이원수학 상담 신청] ' + values.parentName + ' · ' + values.grade + ' · ' + values.program +
    ' · ' + values.phone + (values.message ? '\n' + values.message : '');

  const controls = Array.from(form.querySelectorAll('input, select, textarea'));
  submitting = true;
  controls.forEach(control => { control.disabled = true; });
  submit.disabled = true;
  submitLabel.textContent = '상담 신청 보내는 중…';
  form.setAttribute('aria-busy', 'true');
  status.className = 'form-status';
  status.hidden = false;
  status.textContent = '신청 내용을 학원 상담 기록으로 보내고 있습니다. 잠시만 기다려 주세요.';

  try {
    await fetch(ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    submitted = true;
    showStatus('ok', '상담 신청을 보냈습니다.',
      '학원에서 확인한 뒤 ' + values.parentName + '님께 연락드리겠습니다. 보낸 내용이 접수되지 않았을 수 있으니, 하루 안에 연락이 없으면 학원으로 전화해 주세요.');
    form.reset();
    diagnosticHandoff.hidden = true;
    attachedDiagnostic = '';
  } catch {
    showStatus('error', '보내지 못했습니다.',
      '입력하신 내용은 화면에 그대로 남아 있습니다. 잠시 후 다시 보내 주시거나, 전화·문자로 알려 주세요.');
  } finally {
    submitting = false;
    controls.forEach(control => { control.disabled = submitted; });
    submit.disabled = submitted;
    submitLabel.textContent = submitted ? '상담 신청을 보냈습니다' : '맞춤 학습 전략 상담 신청하기';
    form.removeAttribute('aria-busy');
  }
});

/* ---------- 수업 자료 크게 보기 ---------- */
const materialDialog = document.getElementById('material-dialog');
const materialImage = document.getElementById('material-dialog-image');
const materialTitle = document.getElementById('material-dialog-title');
let materialOpener;
document.querySelectorAll('.material-open').forEach(button => {
  button.addEventListener('click', () => {
    const figure = button.closest('figure');
    const image = figure.querySelector('img');
    materialImage.src = image.getAttribute('src');
    materialImage.alt = image.alt;
    materialTitle.textContent = '초5-2 마지막 수업 · 학생이 스스로 정리한 칠판';
    materialOpener = button;
    materialDialog.showModal();
    document.body.classList.add('material-view-open');
  });
});
materialDialog.querySelector('.material-close').addEventListener('click', () => materialDialog.close());
materialDialog.addEventListener('close', () => {
  document.body.classList.remove('material-view-open');
  materialOpener?.focus({ preventScroll: true });
});
