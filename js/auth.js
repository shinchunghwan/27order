// ==================== 1. 로그인 / 회원가입 ====================
function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((btn, idx) => {
    btn.classList.toggle('active', (tab === 'login' && idx === 0) || (tab === 'register' && idx === 1));
  });
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('forgotForm').style.display = tab === 'forgot' ? 'block' : 'none';
  document.getElementById('resetPwForm').style.display = tab === 'resetPw' ? 'block' : 'none';
}

async function handleForgotSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('forgotId').value.trim();
  const email = document.getElementById('forgotEmail').value.trim();
  const res = await apiCall({ action: 'requestPasswordReset', id, email }, '비밀번호 초기화 요청 접수 중...');
  alert(res.message);
  if (res.ok) {
    document.getElementById('forgotForm').reset();
    switchAuthTab('login');
  }
}

async function handleCompleteResetSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('resetIdInput').value.trim();
  const token = document.getElementById('resetTokenInput').value.trim();
  const newPassword = document.getElementById('resetNewPw').value.trim();
  const newPassword2 = document.getElementById('resetNewPw2').value.trim();
  if (newPassword !== newPassword2) {
    alert('새 비밀번호 확인이 일치하지 않습니다.');
    return;
  }
  const res = await apiCall({ action: 'completePasswordReset', id, token, newPassword }, '새 비밀번호 적용 중...');
  alert(res.message);
  if (res.ok) {
    window.history.replaceState({}, document.title, window.location.pathname);
    document.getElementById('resetPwForm').reset();
    switchAuthTab('login');
    document.getElementById('loginId').value = id;
  }
}

async function handleChangeOwnPwSubmit(e) {
  e.preventDefault();
  const currentPassword = document.getElementById('curOwnPw').value.trim();
  const newPassword = document.getElementById('newOwnPw').value.trim();
  const newPassword2 = document.getElementById('newOwnPw2').value.trim();
  if (newPassword !== newPassword2) {
    alert('새 비밀번호 확인이 일치하지 않습니다.');
    return;
  }
  const res = await apiCall({
    action: 'changeOwnPassword',
    userId: state.user.id,
    currentPassword,
    newPassword
  }, '비밀번호 변경 중...');
  alert(res.message);
  if (res.ok) {
    document.getElementById('curOwnPw').value = '';
    document.getElementById('newOwnPw').value = '';
    document.getElementById('newOwnPw2').value = '';
    closeModal('changeOwnPwModal');
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('loginId').value.trim();
  const password = document.getElementById('loginPw').value.trim();
  const res = await apiCall({ action: 'login', id, password }, '로그인 확인 중...');
  if (!res.ok) {
    alert(res.message);
    return;
  }
  state.user = res.user;
  localStorage.setItem('dodam_user', JSON.stringify(res.user));
  await enterApp();
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const pw = document.getElementById('regPw').value.trim();
  const pw2 = document.getElementById('regPw2').value.trim();
  if (pw !== pw2) {
    alert('비밀번호 확인이 일치하지 않습니다.');
    return;
  }
  const payload = {
    action: 'register',
    id: document.getElementById('regId').value.trim(),
    password: pw,
    name: document.getElementById('regName').value.trim(),
    email: document.getElementById('regEmail').value.trim(),
    phone: document.getElementById('regPhone').value.trim(),
    homeAddress: document.getElementById('regHomeAddr').value.trim(),
    homeDetail: document.getElementById('regHomeDetail').value.trim()
  };
  const res = await apiCall(payload, '회원가입 신청 중...');
  alert(res.message);
  if (res.ok) {
    document.getElementById('registerForm').reset();
    switchAuthTab('login');
    document.getElementById('loginId').value = payload.id;
  }
}

function logout() {
  localStorage.removeItem('dodam_user');
  state.user = null;
  state.cart = [];
  state.selectedMajor = '전체';
  state.selectedCategory = '전체';
  state.selectedGroup = '키트';
  state.viewMode = 'tile';
  state.adminPriceMode = '정가';
  document.getElementById('appView').classList.remove('show');
  document.getElementById('authView').style.display = 'flex';
}

async function enterApp() {
  document.getElementById('authView').style.display = 'none';
  document.getElementById('appView').classList.add('show');
  const isAdmin = state.user.role === '관리자';
  document.getElementById('userBadge').textContent = isAdmin
    ? `${state.user.name} (관리자)`
    : `${state.user.name} (${state.user.subject || '미지정'} · ${state.user.grade || '일반강사'})`;
  document.querySelectorAll('.admin-only').forEach(el => {
    if (!isAdmin) {
      el.style.display = 'none';
    } else if (el.tagName === 'TH' || el.tagName === 'TD') {
      el.style.display = 'table-cell';
    } else if (el.tagName === 'DIV') {
      el.style.display = 'flex';
    } else {
      el.style.display = 'inline-flex';
    }
  });
  const searchEl = document.getElementById('productSearch');
  if (searchEl) {
    searchEl.placeholder = isAdmin ? '품명, 제조사 또는 품목코드 검색...' : '교구 품명 또는 제조사 검색...';
  }

  applyDefaultFiltersForUser();
  const delivDateEl = document.getElementById('orderDeliveryDate');
  if (delivDateEl) delivDateEl.value = '';

  document.getElementById('txDate').value = todayStr();
  const mainEl = document.querySelector('main.container');
  if (mainEl) mainEl.classList.add('has-mobile-bar');
  await refreshAllData();
}

function applyDefaultFiltersForUser() {
  const isAdmin = state.user && state.user.role === '관리자';
  const subj = (state.user && state.user.subject) ? String(state.user.subject).trim() : '';
  if (!isAdmin && subj === '로봇') {
    state.selectedMajor = '로봇';
  } else if (!isAdmin && subj === '코딩') {
    state.selectedMajor = '코딩';
  } else {
    state.selectedMajor = '전체';
  }
  state.selectedCategory = '전체';
  state.selectedGroup = '키트';
}

function applyLayoutMode(mode, savePref = true) {
  const cleanMode = mode === 'top' ? 'top' : 'sidebar';
  document.body.classList.remove('layout-top', 'layout-sidebar');
  document.body.classList.add(cleanMode === 'top' ? 'layout-top' : 'layout-sidebar');
  if (savePref) {
    localStorage.setItem(LAYOUT_STORAGE_KEY, cleanMode);
  }
  const btn = document.getElementById('layoutToggleBtn');
  if (btn) {
    btn.textContent = cleanMode === 'sidebar' ? '🧭 상단메뉴' : '🧭 좌측메뉴';
  }
  const barBtn = document.getElementById('sidebarLayoutSwitchBtn');
  if (barBtn) {
    barBtn.textContent = cleanMode === 'sidebar' ? '🧭 상단 메뉴로 보기' : '🧭 좌측 메뉴로 보기';
  }
  toggleMobileSidebar(false);
}

function toggleLayoutMode() {
  const isSidebar = document.body.classList.contains('layout-sidebar');
  applyLayoutMode(isSidebar ? 'top' : 'sidebar', true);
  showToast(isSidebar ? '상단 메뉴 UI로 전환되었습니다.' : '좌측 사이드바 UI로 전환되었습니다.');
}

function toggleMobileSidebar(open) {
  const chrome = document.getElementById('appChrome');
  const bg = document.getElementById('sidebarBackdrop');
  if (!chrome || !bg) return;
  chrome.classList.toggle('mobile-open', Boolean(open));
  bg.classList.toggle('show', Boolean(open));
}

function initLayoutFromPageDefault() {
  const forced = document.body.dataset.forceLayout;
  if (forced === 'top' || forced === 'sidebar') {
    applyLayoutMode(forced, false);
    return;
  }
  const saved = localStorage.getItem(LAYOUT_STORAGE_KEY);
  const def = document.body.dataset.defaultLayout || 'sidebar';
  applyLayoutMode(saved || def, false);
}

function markAllTabsDirty() {
  ALL_TAB_IDS.forEach(t => dirtyTabs.add(t));
}

function getActiveTabId() {
  const activePanel = document.querySelector('.tab-panel.active');
  return activePanel ? activePanel.id : 'orderTab';
}

function updateAdminBadgesOnly() {
  if (!state.user || state.user.role !== '관리자') return;

  const lowCount = state.products.filter(p => p.stock <= p.safeStock).length;
  const lowBadge = document.getElementById('lowStockBadge');
  if (lowBadge) {
    lowBadge.textContent = lowCount;
    lowBadge.style.display = lowCount > 0 ? 'inline-block' : 'none';
  }

  const pendingCount = state.users.filter(u =>
    u.status === '승인대기' || (u.note || '').includes('비번초기화요청')
  ).length;
  const pendingBadge = document.getElementById('pendingUserBadge');
  if (pendingBadge) {
    pendingBadge.textContent = pendingCount;
    pendingBadge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
  }

  // 정산 현황판 미처리 알림 배지 (승인대기 견적 + 미발행 계산서 + 수수료 출금대기)
  const settlePending = (state.quoteRequests || []).filter(qr =>
    qr.status !== '승인완료' || (qr.invoiceStatus || '발행대기') !== '발행완료'
  ).length;
  const settleBadge = document.getElementById('settlementAlertBadge');
  if (settleBadge) {
    settleBadge.textContent = settlePending;
    settleBadge.style.display = settlePending > 0 ? 'inline-block' : 'none';
  }
}

function renderTabIfNeeded(tabId) {
  if (!dirtyTabs.has(tabId)) return;
  dirtyTabs.delete(tabId);
  switch (tabId) {
    case 'orderTab':
      buildFilterPills();
      renderProducts();
      renderLocationSelect();
      break;
    case 'locationTab':
      renderLocationTable();
      break;
    case 'historyTab':
      renderOrderHistory();
      break;
    case 'quoteReqTab':
      initQuoteRequestTab();
      break;
    case 'statsTab':
      renderStats();
      break;
    case 'settlementTab':
      if (state.user && state.user.role === '관리자') renderSettlementTab();
      break;
    case 'stockTab':
      if (state.user && state.user.role === '관리자') renderStockTab();
      break;
    case 'financeTab':
      if (state.user && state.user.role === '관리자') renderFinanceTab();
      break;
    case 'userAdminTab':
      if (state.user && state.user.role === '관리자') renderUserAdminTab();
      break;
  }
}

async function refreshAllData() {
  const res = await apiCall({
    action: 'getInitData',
    userId: state.user.id,
    role: state.user.role
  }, '최신 품목 및 내역 동기화 중...');

  if (!res.ok) {
    alert(res.message);
    return;
  }
  state.products = res.products || [];
  state.locations = res.locations || [];
  state.orders = res.orders || [];
  state.users = res.users || [];
  state.transactions = res.transactions || [];
  state.stockLogs = res.stockLogs || [];
  state.quoteRequests = res.quoteRequests || [];
  state.schoolRules = res.schoolRules || [];
  state.unmatchedBankDeposits = res.unmatchedBankDeposits || [];

  markAllTabsDirty();
  updateAdminBadgesOnly();

  const pendingOrderNo = sessionStorage.getItem('dodam_open_order');
  if (pendingOrderNo) {
    sessionStorage.removeItem('dodam_open_order');
    window.history.replaceState({}, document.title, window.location.pathname);
    switchTab('historyTab');
    const targetOrder = groupOrdersByNo(state.orders).find(x => x.orderNo === pendingOrderNo);
    if (targetOrder) {
      openQuoteFromOrder(pendingOrderNo);
    } else {
      alert(`요청하신 주문번호(${pendingOrderNo})를 찾을 수 없습니다.`);
    }
    return;
  }

  renderTabIfNeeded(getActiveTabId());
}

function switchTab(tabId) {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach(sec => {
    sec.classList.toggle('active', sec.id === tabId);
  });
  const titleEl = document.getElementById('currentTabTitle');
  if (titleEl && TAB_LABELS[tabId]) {
    titleEl.textContent = TAB_LABELS[tabId];
  }
  const mBar = document.getElementById('mobileCartBar');
  const mainEl = document.querySelector('main.container');
  if (mBar) {
    mBar.classList.toggle('hidden-tab', tabId !== 'orderTab');
  }
  if (mainEl) {
    mainEl.classList.toggle('has-mobile-bar', tabId === 'orderTab');
  }
  if (tabId !== 'orderTab') {
    toggleMobileCart(false);
  }
  toggleMobileSidebar(false);
  renderTabIfNeeded(tabId);
}
