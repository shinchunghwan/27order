// ==================== 3. 출강기관 / 배송지 관리 ====================
function renderLocationTable() {
  const tbody = document.getElementById('locationTableBody');
  const list = state.user.role === '관리자'
    ? state.locations
    : state.locations.filter(l => l.userId === state.user.id);

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="11" class="center" style="padding:32px;color:#94a3b8;">등록된 출강기관이나 개인 배송지가 없습니다. 우측 상단 '+ 새 출강기관 / 집 등록' 버튼을 눌러 추가해 주세요.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(l => {
    const rawType = l.type === '자택' ? '개인' : l.type;
    const dispType = rawType === '학교' ? '학교(직계약)' : (rawType === '업체' ? '업체(위탁운영)' : '개인(자택/개인수령)');
    const badgeClass = rawType === '학교' ? 'b-blue' : (rawType === '업체' ? 'b-teal' : 'b-amber');
    const subjText = rawType === '개인' ? '-' : (l.subject || '-');
    const nameLabel = state.user.role === '관리자' ? `<strong>${l.orgName}</strong> <span style="font-size:12px;color:#64748b;">(${l.userName})</span>` : `<strong>${l.orgName}</strong>`;
    return `
      <tr>
        <td><span class="badge-pill ${badgeClass}">${dispType}</span></td>
        <td>${subjText}</td>
        <td>${nameLabel}</td>
        <td>${l.days || '-'}</td>
        <td>${formatTimeOnly(l.time)}</td>
        <td>${l.room || '-'}</td>
        <td>${l.address} ${l.detailAddress || ''}</td>
        <td>${l.phone || '-'}</td>
        <td>${l.email || '-'}</td>
        <td class="center">${l.isDefault === 'Y' ? '<span class="badge-pill b-green">기본</span>' : '-'}</td>
        <td class="center">
          <button type="button" class="btn btn-sm btn-outline" onclick="openLocationModal('${l.locId}')">수정</button>
          <button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="deleteLocation('${l.locId}')">삭제</button>
        </td>
      </tr>
    `;
  }).join('');
}

function toggleLocationFields() {
  const type = document.getElementById('locType').value;
  const isPersonal = (type === '개인' || type === '자택');
  document.getElementById('classDetailFields').style.display = isPersonal ? 'none' : 'block';
  const subjGroup = document.getElementById('locSubjectGroup');
  if (subjGroup) subjGroup.style.display = isPersonal ? 'none' : 'block';
  const lbl = document.getElementById('locOrgNameLabel');
  const inp = document.getElementById('locOrgName');
  if (lbl && inp) {
    if (isPersonal) {
      lbl.innerHTML = '기관명 / 이름<span class="req">*</span>';
      inp.placeholder = '예: 개인 (홍길동)';
    } else {
      lbl.innerHTML = '학교명<span class="req">*</span>';
      inp.placeholder = '예: 다산초등학교';
    }
  }
}

function openLocationModal(locId = '') {
  document.getElementById('locId').value = locId;
  document.querySelectorAll('input[name="locDay"]').forEach(cb => cb.checked = false);
  const defaultSubj = (state.user && (state.user.subject === '로봇' || state.user.subject === '코딩'))
    ? state.user.subject
    : '로봇';

  if (locId) {
    const loc = state.locations.find(l => l.locId === locId);
    if (!loc) return;
    document.getElementById('locModalTitle').textContent = '출강기관 / 배송지 수정';
    document.getElementById('locType').value = (loc.type === '자택' ? '개인' : loc.type);
    document.getElementById('locOrgName').value = loc.orgName;
    document.getElementById('locSubject').value = loc.subject || defaultSubj;
    const daysArr = (loc.days || '').split(',').map(s => s.trim());
    document.querySelectorAll('input[name="locDay"]').forEach(cb => {
      cb.checked = daysArr.includes(cb.value);
    });
    document.getElementById('locTime').value = loc.time === '-' ? '' : formatTimeOnly(loc.time);
    document.getElementById('locRoom').value = loc.room === '-' ? '' : loc.room;
    document.getElementById('locAddress').value = loc.address;
    document.getElementById('locDetailAddress').value = loc.detailAddress || '';
    document.getElementById('locPhone').value = formatPhoneStr(loc.phone || '');
    document.getElementById('locEmail').value = loc.email || '';
    document.getElementById('locIsDefault').value = loc.isDefault || 'N';
    document.getElementById('locNote').value = loc.note || '';
  } else {
    document.getElementById('locModalTitle').textContent = '새 출강기관 / 집 등록';
    document.getElementById('locType').value = '학교';
    document.getElementById('locOrgName').value = '';
    document.getElementById('locSubject').value = defaultSubj;
    document.getElementById('locTime').value = '';
    document.getElementById('locRoom').value = '';
    document.getElementById('locAddress').value = '';
    document.getElementById('locDetailAddress').value = '';
    document.getElementById('locPhone').value = formatPhoneStr(state.user.phone || '');
    document.getElementById('locEmail').value = '';
    document.getElementById('locIsDefault').value = 'N';
    document.getElementById('locNote').value = '';
  }
  toggleLocationFields();
  openModal('locationModal');
}

async function handleSaveLocationSubmit(e) {
  e.preventDefault();
  const type = document.getElementById('locType').value;
  const selectedDays = [...document.querySelectorAll('input[name="locDay"]:checked')].map(cb => cb.value).join(', ');

  const isPersonal = (type === '개인' || type === '자택');
  const subjectVal = isPersonal ? '-' : (document.getElementById('locSubject')?.value || '로봇');
  const payload = {
    action: 'saveLocation',
    locId: document.getElementById('locId').value,
    userId: state.user.id,
    userName: state.user.name,
    type: isPersonal ? '개인' : type,
    orgName: document.getElementById('locOrgName').value.trim(),
    subject: subjectVal,
    days: isPersonal ? '-' : (selectedDays || '-'),
    time: isPersonal ? '-' : (document.getElementById('locTime').value.trim() || '-'),
    room: isPersonal ? '개인 배송' : (document.getElementById('locRoom').value.trim() || '-'),
    address: document.getElementById('locAddress').value.trim(),
    detailAddress: document.getElementById('locDetailAddress').value.trim(),
    phone: document.getElementById('locPhone').value.trim(),
    email: document.getElementById('locEmail').value.trim(),
    isDefault: document.getElementById('locIsDefault').value,
    note: document.getElementById('locNote').value.trim()
  };

  const res = await apiCall(payload, '출강기관/배송지 저장 중...');
  if (!res.ok) {
    alert(res.message);
    return;
  }
  closeModal('locationModal');
  showToast(res.message);
  await refreshAllData();
}

async function deleteLocation(locId) {
  if (!confirm('이 출강기관/배송지를 삭제하시겠습니까?')) return;
  const res = await apiCall({ action: 'deleteLocation', locId, userId: state.user.id }, '삭제 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

