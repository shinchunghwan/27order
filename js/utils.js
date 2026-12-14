// ==================== 공통 유틸 ====================
function showLoading(msg = '처리 중입니다...') {
  document.getElementById('loadingText').textContent = msg;
  document.getElementById('loadingOverlay').classList.add('show');
}
function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('show');
}
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}
function fmt(n) {
  return Number(n || 0).toLocaleString('ko-KR');
}
function formatPhoneStr(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('10')) {
    digits = '0' + digits;
  }
  if (!digits) return '';
  if (digits.startsWith('02')) {
    if (digits.length <= 2) return digits;
    if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (digits.length <= 9) return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
}
function formatPhoneInput(el) {
  el.value = formatPhoneStr(el.value);
}
function formatTimeOnly(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '-') return '-';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
  const gmtMatch = s.match(/(?:1899|1900|20\d{2})\s+(\d{1,2}:\d{2})(?::\d{2})?\s*GMT[^/]*/);
  if (gmtMatch) {
    return gmtMatch[1].padStart(5, '0');
  }
  const hmMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (hmMatch) {
    return `${hmMatch[1].padStart(2, '0')}:${hmMatch[2]}`;
  }
  return s;
}
function cleanClassInfo(info) {
  return String(info || '').replace(/[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{4}\s+(\d{1,2}:\d{2})(?::\d{2})?\s*GMT[^/]*/g, (_, hm) => hm.padStart(5, '0'));
}
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function formatKoreanDate(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    return `${m[1]}년 ${parseInt(m[2], 10)}월 ${parseInt(m[3], 10)}일`;
  }
  const d = new Date();
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}
function numberToKorean(num) {
  num = Math.round(Number(num) || 0);
  if (num === 0) return '영';
  const units = ['', '십', '백', '천'];
  const bigUnits = ['', '만', '억', '조'];
  const nums = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  let result = '';
  let bigIdx = 0;
  while (num > 0) {
    const part = num % 10000;
    if (part > 0) {
      let partStr = '';
      let p = part;
      for (let i = 0; i < 4; i++) {
        const digit = p % 10;
        if (digit > 0) {
          const numWord = (digit === 1 && i > 0) ? '' : nums[digit];
          partStr = numWord + units[i] + partStr;
        }
        p = Math.floor(p / 10);
      }
      result = partStr + bigUnits[bigIdx] + result;
    }
    num = Math.floor(num / 10000);
    bigIdx++;
  }
  return result;
}

async function apiCall(payload, loadingMsg) {
  if (loadingMsg) showLoading(loadingMsg);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.error(err);
    return { ok: false, message: '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' };
  } finally {
    if (loadingMsg) hideLoading();
  }
}

function searchDaumAddress(targetInputId) {
  const PostcodeClass = (window.daum && window.daum.Postcode) || (window.kakao && window.kakao.Postcode);
  if (!PostcodeClass) {
    showToast('주소 검색 스크립트를 불러오지 못했습니다. 직접 입력해 주세요.');
    return;
  }
  new PostcodeClass({
    oncomplete: function(data) {
      const addr = data.roadAddress || data.jibunAddress;
      document.getElementById(targetInputId).value = addr;
    }
  }).open();
}

function openModal(id) { document.getElementById(id).classList.add('show'); }
function closeModal(id) { document.getElementById(id).classList.remove('show'); }

function escapeJsStr(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;');
}

function escapeHtmlAttr(str) {
  return String(str || '').replace(/"/g, '&quot;');
}
