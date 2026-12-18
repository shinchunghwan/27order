// ==================== 7. 관리자 전용 기능 (주문상태, 재고, 입출금, 회원승인) ====================
async function adminChangeOrderStatus(orderNo, status) {
  if (!confirm(`주문번호 [${orderNo}]의 상태를 '${status}'(으)로 변경하시겠습니까?\n(출고완료 시 재고 차감, 반품완료 시 재고 입고가 자동 반영됩니다.)`)) {
    renderOrderHistory();
    return;
  }
  const res = await apiCall({
    action: 'adminUpdateOrderStatus',
    orderNo,
    status,
    manager: state.user.name
  }, '주문 상태 및 재고 반영 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

async function adminBulkChangeOrderStatus() {
  const orderNos = [...document.querySelectorAll('.hist-row-chk:checked')].map(cb => cb.value);
  if (!orderNos.length) {
    alert('상태를 변경할 주문을 먼저 체크해 주세요.');
    return;
  }
  const status = document.getElementById('bulkOrderStatusSelect').value;
  if (!confirm(`선택한 ${orderNos.length}건의 주문 상태를 모두 '${status}'(으)로 일괄 변경하시겠습니까?`)) return;

  const res = await apiCall({
    action: 'adminBulkUpdateOrderStatus',
    orderNos,
    status,
    manager: state.user.name
  }, `${orderNos.length}건 진행상태 일괄 변경 중...`);
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

async function adminDeleteOrder(orderNo) {
  if (!confirm(`⚠️ 주문번호 [${orderNo}] 내역을 시트에서 완전히 삭제하시겠습니까?

· '취소'는 기록을 남기며 상태만 취소로 바꾸는 기능이고, '삭제'는 행 자체를 영구 제거합니다.
· 이미 '출고완료/반품완료' 처리되어 차감·입고된 재고가 있다면 자동으로 원상복구됩니다.`)) return;

  const res = await apiCall({
    action: 'adminDeleteOrders',
    orderNos: [orderNo],
    manager: state.user.name
  }, '주문/반품 내역 삭제 및 재고 원복 중...');
  alert(res.message);
  if (res.ok) await refreshAllData();
}

async function adminBulkDeleteOrders() {
  const orderNos = [...document.querySelectorAll('.hist-row-chk:checked')].map(cb => cb.value);
  if (!orderNos.length) {
    alert('삭제할 주문/반품 내역을 먼저 체크해 주세요.');
    return;
  }
  if (!confirm(`⚠️ 선택한 ${orderNos.length}건의 주문/반품 내역을 시트에서 완전히 삭제하시겠습니까?
(출고완료·반품완료로 변동된 재고는 자동으로 원상복구되며, 삭제 후 복구할 수 없습니다.)`)) return;

  const res = await apiCall({
    action: 'adminDeleteOrders',
    orderNos,
    manager: state.user.name
  }, `${orderNos.length}건 내역 삭제 및 재고 원복 중...`);
  alert(res.message);
  if (res.ok) await refreshAllData();
}

function getStockCategoryRank(p) {
  const cat = String(p.category || '').trim();
  const idx = STOCK_CAT_PRIORITY.indexOf(cat);
  if (idx !== -1) return idx;
  if (cat.includes('테크닉')) return 0;
  if (cat.includes('커넥트')) return 1;
  if (cat.includes('익사이팅')) return 2;
  if (cat.includes('말랑')) return 3;
  if (cat.includes('코드팅커') || cat.includes('코드킹커')) return 4;
  if (cat.includes('네모')) return 5;
  if (cat.includes('비누')) return 6;
  if (cat.includes('타교구') || cat.includes('타로봇') || (p.maker || '').includes('엑스로보')) return 7;
  return 99;
}

function ensureStockFavorites() {
  if (state.stockFavorites instanceof Set) return state.stockFavorites;
  const saved = localStorage.getItem(STOCK_FAV_KEY);
  if (saved) {
    try {
      const arr = JSON.parse(saved);
      if (Array.isArray(arr)) {
        state.stockFavorites = new Set(arr);
        return state.stockFavorites;
      }
    } catch (e) {}
  }
  // 기본값: 구분이 '키트'인 품목 전체 자동 즐겨찾기 등록
  const defaultCodes = state.products
    .filter(p => String(p.group || '').trim() === '키트')
    .map(p => p.code);
  state.stockFavorites = new Set(defaultCodes);
  localStorage.setItem(STOCK_FAV_KEY, JSON.stringify([...state.stockFavorites]));
  return state.stockFavorites;
}

function toggleStockFavorite(code) {
  const favSet = ensureStockFavorites();
  if (favSet.has(code)) {
    favSet.delete(code);
    showToast('재고 즐겨찾기에서 해제되었습니다.');
  } else {
    favSet.add(code);
    showToast('재고 즐겨찾기에 추가되었습니다.');
  }
  localStorage.setItem(STOCK_FAV_KEY, JSON.stringify([...favSet]));
  renderStockTab();
}

function resetStockFavorites() {
  if (!confirm('재고 즐겨찾기를 기본값(모든 키트 품목)으로 초기화하시겠습니까?')) return;
  localStorage.removeItem(STOCK_FAV_KEY);
  state.stockFavorites = null;
  ensureStockFavorites();
  renderStockTab();
  showToast('키트 전체 즐겨찾기로 초기화되었습니다.');
}

function renderStockTab() {
  const favSet = ensureStockFavorites();
  const favCountEl = document.getElementById('stockFavCount');
  if (favCountEl) {
    const validFavCount = state.products.filter(p => favSet.has(p.code)).length;
    favCountEl.textContent = validFavCount;
  }

  const lowCount = state.products.filter(p => p.stock <= p.safeStock).length;
  const badge = document.getElementById('lowStockBadge');
  badge.textContent = lowCount;
  badge.style.display = lowCount > 0 ? 'inline-block' : 'none';

  const onlyFav = document.getElementById('onlyStockFav')?.checked || false;
  const onlyLow = document.getElementById('onlyLowStock').checked;
  const q = (document.getElementById('stockSearch').value || '').trim().toLowerCase();

  const list = state.products.filter(p => {
    if (onlyFav && !favSet.has(p.code)) return false;
    if (onlyLow && p.stock > p.safeStock) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.code.toLowerCase().includes(q) && !(p.category || '').toLowerCase().includes(q)) return false;
    return true;
  });

  // 즐겨찾기 품목 우선 + 요청하신 카테고리 순서(테크닉, 커넥트, 익사이팅, 말랑말랑코딩여행, 코드팅커, 네모, 비누, 타로봇) 정렬
  list.sort((a, b) => {
    const fa = favSet.has(a.code) ? 0 : 1;
    const fb = favSet.has(b.code) ? 0 : 1;
    if (fa !== fb) return fa - fb;
    const ra = getStockCategoryRank(a);
    const rb = getStockCategoryRank(b);
    if (ra !== rb) return ra - rb;
    return String(a.code || '').localeCompare(String(b.code || ''), 'ko-KR', { numeric: true });
  });

  document.getElementById('stockTableBody').innerHTML = list.map(p => {
    const isLow = p.stock <= p.safeStock;
    const isFav = favSet.has(p.code);
    return `
      <tr style="${isFav ? 'background:#fffdf4;' : ''}">
        <td class="center">
          <button type="button" onclick="toggleStockFavorite('${p.code}')" title="${isFav ? '즐겨찾기 해제' : '즐겨찾기 등록'}" style="border:none;background:transparent;cursor:pointer;font-size:18px;line-height:1;color:${isFav ? '#f59e0b' : '#cbd5e1'};">${isFav ? '★' : '☆'}</button>
        </td>
        <td>${p.code}</td>
        <td>${p.category}</td>
        <td>${p.group}</td>
        <td><strong>${p.name}</strong></td>
        <td class="num">${fmt(p.price)}원</td>
        <td class="num"><strong style="color:${isLow ? 'var(--danger)' : 'var(--text)'};">${fmt(p.stock)}</strong></td>
        <td class="num">${fmt(p.safeStock)}</td>
        <td class="center">${isLow ? '<span class="badge-pill b-red">부족</span>' : '<span class="badge-pill b-green">정상</span>'}</td>
        <td class="center">
          <button type="button" class="btn btn-sm btn-outline" onclick="promptAdjustStock('${p.code}', '${p.name.replace(/'/g, "\\'")}', '입고')">+ 입고</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="promptAdjustStock('${p.code}', '${p.name.replace(/'/g, "\\'")}', '재고실사')">실사수정</button>
        </td>
      </tr>
    `;
  }).join('') || `<tr><td colspan="10" class="center" style="padding:28px;color:#94a3b8;">조건에 맞는 품목이 없습니다.</td></tr>`;

  document.getElementById('stockLogBody').innerHTML = [...state.stockLogs].reverse().slice(0, 50).map(l => `
    <tr>
      <td>${l.logNo}</td>
      <td style="font-size:12.5px;">${l.date}</td>
      <td>${l.itemCode}</td>
      <td>${l.itemName}</td>
      <td><span class="badge-pill b-gray">${l.type}</span></td>
      <td class="num" style="color:${l.changeQty >= 0 ? 'var(--success)' : 'var(--danger)'};"><strong>${l.changeQty > 0 ? '+' : ''}${fmt(l.changeQty)}</strong></td>
      <td class="num">${fmt(l.afterQty)}</td>
      <td>${l.orderNo || '-'}</td>
      <td>${l.manager}</td>
      <td>${l.note || '-'}</td>
    </tr>
  `).join('') || `<tr><td colspan="10" class="center" style="padding:24px;color:#94a3b8;">재고 변동 이력이 없습니다.</td></tr>`;
}

async function promptAdjustStock(itemCode, itemName, type) {
  const msg = type === '입고'
    ? `[${itemName}] 입고할 수량을 입력하세요:`
    : `[${itemName}] 실제 확인된 현재 재고 수량을 입력하세요:`;
  const val = prompt(msg);
  if (val === null || val.trim() === '') return;
  const qty = Number(val);
  if (isNaN(qty)) {
    alert('숫자를 입력해 주세요.');
    return;
  }
  const note = prompt('비고(메모)를 입력하세요 (선택):', '') || '';
  const res = await apiCall({
    action: 'adminAdjustStock',
    itemCode,
    type,
    qty,
    manager: state.user.name,
    note
  }, '재고 반영 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

async function handleAddTransactionSubmit(e) {
  e.preventDefault();
  const payload = {
    action: 'adminAddTransaction',
    txDate: document.getElementById('txDate').value,
    type: document.getElementById('txType').value,
    method: document.getElementById('txMethod').value,
    targetName: document.getElementById('txTarget').value.trim(),
    orgName: document.getElementById('txOrg').value.trim(),
    amount: Number(document.getElementById('txAmount').value) || 0,
    orderNo: document.getElementById('txOrderNo').value.trim(),
    note: document.getElementById('txNote').value.trim()
  };
  const res = await apiCall(payload, '입출금 내역 등록 중...');
  showToast(res.message);
  if (res.ok) {
    document.getElementById('txTarget').value = '';
    document.getElementById('txOrg').value = '';
    document.getElementById('txAmount').value = '';
    document.getElementById('txOrderNo').value = '';
    document.getElementById('txNote').value = '';
    await refreshAllData();
  }
}

async function adminUpdateTxStatus(txNo, payStatus) {
  const res = await apiCall({
    action: 'adminUpdateTransactionStatus',
    txNo,
    payStatus
  }, '입금상태 변경 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

async function adminDeleteTransaction(txNo) {
  if (!confirm(`입출금 거래번호 [${txNo}] 내역을 삭제하시겠습니까?`)) return;
  const res = await apiCall({
    action: 'adminDeleteTransaction',
    txNo
  }, '입출금 내역 삭제 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

async function adminSyncBankDeposits() {
  const res = await apiCall({
    action: 'syncBankDeposits',
    manager: state.user.name
  }, '우리은행 · 기업은행 입출금 내역 대조 중...');

  const box = document.getElementById('bankSyncResultBox');
  if (box) {
    box.style.display = 'block';
    box.innerHTML = `<div style="white-space:pre-line;line-height:1.6;">${res.message || ''}</div>`;
  }
  alert(res.message);
  if (res.ok) {
    await refreshAllData();
  }
}

function selectBankDepositForBundle(bankId) {
  state.selectedBankId = (state.selectedBankId === bankId) ? '' : bankId;
  renderBankBundleMatcher();
}

function findClientExactSubset(items, targetAmt) {
  const n = Math.min(items.length, 20);
  let found = null;
  function dfs(idx, sum, picked) {
    if (found) return;
    if (sum === targetAmt && picked.length >= 1) {
      found = picked.slice();
      return;
    }
    if (sum >= targetAmt || idx >= n || picked.length >= 8) return;
    picked.push(items[idx].txNo);
    dfs(idx + 1, sum + items[idx].amount, picked);
    picked.pop();
    dfs(idx + 1, sum, picked);
  }
  dfs(0, 0, []);
  return found;
}

function autoPickBundleSubset() {
  const bank = (state.unmatchedBankDeposits || []).find(b => b.bankId === state.selectedBankId);
  if (!bank) return;
  const pending = (state.transactions || []).filter(t => t.type === '입금' && t.payStatus === '입금대기' && t.amount > 0);
  const subset = findClientExactSubset(pending, bank.amount);
  if (!subset || !subset.length) {
    showToast('정확히 합계가 일치하는 조합을 찾지 못했습니다. 직접 체크해 주세요.');
    return;
  }
  document.querySelectorAll('.bundle-tx-chk').forEach(cb => {
    cb.checked = subset.includes(cb.value);
  });
  updateBundleSelectionSummary();
  showToast(`금액이 정확히 일치하는 ${subset.length}건을 자동 선택했습니다!`);
}

function updateBundleSelectionSummary() {
  const bank = (state.unmatchedBankDeposits || []).find(b => b.bankId === state.selectedBankId);
  const checked = [...document.querySelectorAll('.bundle-tx-chk:checked')];
  const selTxNos = checked.map(c => c.value);
  const selSum = selTxNos.reduce((s, no) => {
    const t = state.transactions.find(x => x.txNo === no);
    return s + (t ? (Number(t.amount) || 0) : 0);
  }, 0);

  const el = document.getElementById('bundleSummaryText');
  const btn = document.getElementById('btnExecuteBundleMatch');
  if (!el) return;

  if (!bank) {
    el.innerHTML = '좌측에서 <strong>은행 미매칭 입금 1건</strong>을 먼저 클릭해 선택해 주세요.';
    if (btn) btn.disabled = true;
    return;
  }

  const diff = bank.amount - selSum;
  const diffColor = diff === 0 ? '#16a34a' : '#dc2626';
  el.innerHTML = `
    선택 은행입금: <strong>[${bank.bankName}] ${bank.memo} (${fmt(bank.amount)}원)</strong> &nbsp;|&nbsp;
    체크한 항목(${selTxNos.length}건): <strong>${fmt(selSum)}원</strong> &nbsp;|&nbsp;
    차액: <strong style="color:${diffColor};">${diff > 0 ? '+' : ''}${fmt(diff)}원</strong>
  `;
  if (btn) btn.disabled = selTxNos.length === 0;
}

async function executeBankBundleMatch() {
  const bank = (state.unmatchedBankDeposits || []).find(b => b.bankId === state.selectedBankId);
  const txNos = [...document.querySelectorAll('.bundle-tx-chk:checked')].map(c => c.value);
  if (!bank || !txNos.length) {
    alert('은행 입금 1건과 매칭할 입금대기 항목을 선택해 주세요.');
    return;
  }
  const selSum = txNos.reduce((s, no) => {
    const t = state.transactions.find(x => x.txNo === no);
    return s + (t ? (Number(t.amount) || 0) : 0);
  }, 0);
  const diff = bank.amount - selSum;
  if (!confirm(`[${bank.bankName}] ${bank.memo} (${fmt(bank.amount)}원) 입금 내역을\n선택한 ${txNos.length}건(합계 ${fmt(selSum)}원 / 차액 ${fmt(diff)}원)과 일괄 매칭하여 [입금완료] 처리하시겠습니까?`)) {
    return;
  }

  const res = await apiCall({
    action: 'adminMatchBankBundle',
    bankName: bank.bankName,
    rowIndex: bank.rowIndex,
    statusCol: bank.statusCol,
    bankMemo: bank.memo,
    bankDate: bank.txDate,
    bankAmount: bank.amount,
    txNos: txNos
  }, '합산입금 일괄 매칭 처리 중...');
  alert(res.message);
  if (res.ok) {
    state.selectedBankId = '';
    await refreshAllData();
  }
}

function renderBankBundleMatcher() {
  const bankBox = document.getElementById('bundleBankList');
  const txBox = document.getElementById('bundlePendingTxList');
  const autoBtn = document.getElementById('btnAutoPickBundle');
  if (!bankBox || !txBox) return;

  const banks = state.unmatchedBankDeposits || [];
  const pending = (state.transactions || []).filter(t => t.type === '입금' && t.payStatus === '입금대기' && t.amount > 0);

  if (!banks.length) {
    bankBox.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:24px;">시트에 미매칭 은행 입금 내역이 없습니다.</div>`;
  } else {
    bankBox.innerHTML = banks.map(b => `
      <div class="bank-pick-row ${state.selectedBankId === b.bankId ? 'selected' : ''}" onclick="selectBankDepositForBundle('${b.bankId}')">
        <div>
          <span class="badge-pill ${b.bankName === '우리은행' ? 'b-blue' : 'b-teal'}">${b.bankName}</span>
          <strong style="margin-left:4px;">${b.memo || '(적요없음)'}</strong>
          <div style="font-size:11.5px;color:#64748b;margin-top:2px;">${b.txDate}</div>
        </div>
        <div style="font-size:14.5px;font-weight:800;color:var(--primary-dark);white-space:nowrap;">${fmt(b.amount)}원</div>
      </div>
    `).join('');
  }

  if (!pending.length) {
    txBox.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:24px;">현재 [입금대기] 상태인 항목이 없습니다.</div>`;
  } else {
    txBox.innerHTML = pending.map(t => {
      const subBadge = t.subType === '강사개별입금' ? 'b-amber' : (t.subType === '업체청구(선공제)' ? 'b-teal' : 'b-blue');
      return `
        <label class="bank-pick-row" style="margin-bottom:6px;">
          <div style="display:flex;align-items:flex-start;gap:8px;">
            <input type="checkbox" class="bundle-tx-chk" value="${t.txNo}" onchange="updateBundleSelectionSummary()" style="margin-top:3px;" />
            <div>
              <span class="badge-pill ${subBadge}">${t.subType || '일반'}</span>
              <strong style="margin-left:4px;">${t.orgName || '-'}</strong>
              <span style="font-size:12px;color:#475569;">(${t.targetName}${t.depositorName && t.depositorName !== t.targetName ? ' · 입금자:' + t.depositorName : ''})</span>
              <div style="font-size:11.5px;color:#64748b;margin-top:2px;">${t.txDate} · ${t.txNo}</div>
            </div>
          </div>
          <div style="font-size:14px;font-weight:800;color:#1e293b;white-space:nowrap;">${fmt(t.amount)}원</div>
        </label>
      `;
    }).join('');
  }

  if (autoBtn) {
    autoBtn.style.display = state.selectedBankId ? 'inline-flex' : 'none';
  }
  updateBundleSelectionSummary();
}

function renderFinanceTab() {
  renderBankBundleMatcher();
  document.getElementById('financeTableBody').innerHTML = [...state.transactions].reverse().map(t => {
    const badge = t.type === '입금' ? 'b-green' : (t.type === '출금' ? 'b-amber' : 'b-red');
    const subCls = t.subType === '강사개별입금' ? 'b-amber'
      : (t.subType === '업체청구(선공제)' ? 'b-teal'
      : (String(t.subType || '').startsWith('위탁수수료') ? 'b-red' : 'b-gray'));

    const curPayStatus = t.payStatus || (t.type === '출금' ? '출금완료' : '입금완료');
    const statusOptions = t.type === '출금'
      ? ['출금대기', '출금완료']
      : ['입금대기', '입금완료', '반품취소'];
    const stColor = (curPayStatus === '입금완료' || curPayStatus === '출금완료') ? '#166534' : (curPayStatus === '반품취소' ? '#64748b' : '#92400e');

    const statusCell = `
      <select class="form-control" style="padding:4px 6px;font-size:12px;width:auto;font-weight:700;color:${stColor};" onchange="adminUpdateTxStatus('${t.txNo}', this.value)">
        ${statusOptions.map(op => `<option value="${op}" ${curPayStatus === op ? 'selected' : ''}>${op}</option>`).join('')}
      </select>
    `;

    const docInfo = (t.docType && t.docType !== '-')
      ? `<span class="badge-pill ${t.docStatus === '발행완료' || t.docStatus === '수취완료' ? 'b-green' : 'b-amber'}">${t.docType} ${t.docStatus || ''}</span>`
      : '-';

    return `
      <tr>
        <td>${t.txNo}</td>
        <td>${t.txDate}</td>
        <td>
          <span class="badge-pill ${badge}">${t.type}</span>
          <div style="margin-top:3px;"><span class="badge-pill ${subCls}" style="font-size:11px;">${t.subType || '일반'}</span></div>
        </td>
        <td><strong>${t.targetName}</strong>${t.depositorName ? `<div style="font-size:11.5px;color:#1e3a8a;">입금자: ${t.depositorName}</div>` : ''}</td>
        <td><strong>${t.orgName || '-'}</strong></td>
        <td class="num"><strong>${fmt(t.amount)}원</strong></td>
        <td>${t.method}</td>
        <td style="font-size:12px;">${t.orderNo || '-'}</td>
        <td class="center">${docInfo}</td>
        <td class="center">${statusCell}</td>
        <td style="font-size:12px;">${t.note || '-'}</td>
        <td class="center"><button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="adminDeleteTransaction('${t.txNo}')">삭제</button></td>
      </tr>
    `;
  }).join('') || `<tr><td colspan="12" class="center" style="padding:24px;color:#94a3b8;">등록된 입출금 내역이 없습니다.</td></tr>`;
}

function renderUserAdminTab() {
  const pendingCount = state.users.filter(u => u.status === '승인대기' || (u.note || '').includes('비번초기화요청')).length;
  const badge = document.getElementById('pendingUserBadge');
  badge.textContent = pendingCount;
  badge.style.display = pendingCount > 0 ? 'inline-block' : 'none';

  document.getElementById('userAdminTableBody').innerHTML = state.users.map(u => {
    const stBadge = u.status === '승인완료' ? 'b-green' : (u.status === '승인대기' ? 'b-amber' : 'b-red');
    const hasResetReq = (u.note || '').includes('비번초기화요청');
    const noteHtml = hasResetReq
      ? `<span class="badge-pill b-red">🔑 비번초기화요청</span><div style="font-size:11.5px;color:#64748b;margin-top:2px;">${u.note}</div>`
      : `<span style="font-size:12px;color:#64748b;">${u.note || '-'}</span>`;
    const curSubject = u.subject || '미지정';
    const curGrade = u.grade || '일반강사';
    return `
      <tr>
        <td><strong>${u.id}</strong></td>
        <td>${u.name}</td>
        <td>${u.email}</td>
        <td>${formatPhoneStr(u.phone)}</td>
        <td>${u.homeAddress || '-'}</td>
        <td style="font-size:12.5px;">${u.createdAt}</td>
        <td>${noteHtml}</td>
        <td class="center">
          <select class="form-control" style="padding:4px 6px;font-size:12.5px;width:auto;" onchange="adminUpdateUser('${u.id}', { role: this.value })">
            <option value="강사" ${u.role === '강사' ? 'selected' : ''}>강사</option>
            <option value="관리자" ${u.role === '관리자' ? 'selected' : ''}>관리자</option>
          </select>
        </td>
        <td class="center">
          <select id="sub_${u.id}" class="form-control" style="padding:4px 6px;font-size:12.5px;width:auto;" onchange="adminUpdateUser('${u.id}', { subject: this.value })">
            <option value="미지정" ${curSubject === '미지정' ? 'selected' : ''}>미지정</option>
            <option value="로봇" ${curSubject === '로봇' ? 'selected' : ''}>로봇</option>
            <option value="코딩" ${curSubject === '코딩' ? 'selected' : ''}>코딩</option>
            <option value="로봇/코딩" ${curSubject === '로봇/코딩' ? 'selected' : ''}>로봇/코딩</option>
          </select>
        </td>
        <td class="center">
          <select id="grd_${u.id}" class="form-control" style="padding:4px 6px;font-size:12.5px;width:auto;font-weight:700;color:${curGrade === '도담강사' ? '#0d9488' : '#254689'};" onchange="adminUpdateUser('${u.id}', { grade: this.value })">
            <option value="일반강사" ${curGrade === '일반강사' ? 'selected' : ''}>일반강사</option>
            <option value="도담강사" ${curGrade === '도담강사' ? 'selected' : ''}>도담강사</option>
          </select>
        </td>
        <td class="center"><span class="badge-pill ${stBadge}">${u.status}</span></td>
        <td class="center" style="white-space:nowrap;">
          ${u.status !== '승인완료' ? `<button type="button" class="btn btn-sm btn-accent" onclick="adminApproveWithGrade('${u.id}')">승인완료</button>` : ''}
          <button type="button" class="btn btn-sm btn-outline" style="color:var(--primary);border-color:#93c5fd;" onclick="adminSendResetMail('${escapeJsStr(u.id)}', '${escapeJsStr(u.name)}', '${escapeJsStr(u.email)}')">🔑 비번초기화 메일발송</button>
          ${u.status !== '사용중지' ? `<button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="adminUpdateUser('${u.id}', { status: '사용중지' })">중지</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

async function adminApproveWithGrade(targetId) {
  const subjectEl = document.getElementById('sub_' + targetId);
  const gradeEl = document.getElementById('grd_' + targetId);
  const subject = subjectEl ? subjectEl.value : '로봇/코딩';
  const grade = gradeEl ? gradeEl.value : '일반강사';
  await adminUpdateUser(targetId, { status: '승인완료', subject, grade });
}

async function adminSendResetMail(targetId, targetName, targetEmail) {
  if (!targetEmail || !targetEmail.includes('@')) {
    alert('해당 회원의 이메일 주소가 올바르지 않습니다. 회원정보 시트를 확인해 주세요.');
    return;
  }
  if (!confirm(`[${targetName} (${targetId})] 님의 비밀번호를 초기화하고,
등록된 이메일(${targetEmail})로 비밀번호 변경 링크를 발송하시겠습니까?`)) return;

  const resetBaseUrl = window.location.origin + window.location.pathname;
  const res = await apiCall({
    action: 'adminResetPassword',
    targetId,
    resetBaseUrl
  }, '비밀번호 초기화 및 안내 메일 발송 중...');
  alert(res.message);
  if (res.ok) await refreshAllData();
}

async function adminUpdateUser(targetId, updates) {
  const res = await apiCall({
    action: 'adminUpdateUser',
    adminId: state.user.id,
    targetId,
    ...updates
  }, '회원 정보(과목·등급·상태) 업데이트 중...');
  showToast(res.message);
  if (res.ok) {
    if (targetId === state.user.id) {
      if (updates.subject) state.user.subject = updates.subject;
      if (updates.grade) state.user.grade = updates.grade;
      if (updates.role) state.user.role = updates.role;
      localStorage.setItem('dodam_user', JSON.stringify(state.user));
    }
    await refreshAllData();
  }
}

// ==================== 앱 초기화 ====================
window.addEventListener('resize', () => {
  const qModal = document.getElementById('quoteModal');
  if (qModal && qModal.classList.contains('show')) {
    applyQuoteZoom();
  }
});

function setupQuotePinchZoom() {
  const vp = document.getElementById('quoteViewport');
  if (!vp) return;
  let pinchStartDist = 0;
  let pinchStartMult = 1;
  let lastTapTime = 0;

  vp.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDist = Math.hypot(dx, dy);
      pinchStartMult = state.quoteZoomMultiplier || 1;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTime < 280) {
        e.preventDefault();
        state.quoteZoomMultiplier = (state.quoteZoomMultiplier > 1.05) ? 1 : 2.0;
        applyQuoteZoom();
      }
      lastTapTime = now;
    }
  }, { passive: false });

  vp.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchStartDist > 0) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const curDist = Math.hypot(dx, dy);
      state.quoteZoomMultiplier = pinchStartMult * (curDist / pinchStartDist);
      applyQuoteZoom();
    }
  }, { passive: false });

  vp.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) {
      pinchStartDist = 0;
    }
  });
}

window.addEventListener('DOMContentLoaded', () => {
  initLayoutFromPageDefault();
  setupQuotePinchZoom();
  const params = new URLSearchParams(window.location.search);
  const deepOrderNo = params.get('openOrder');
  if (deepOrderNo) {
    sessionStorage.setItem('dodam_open_order', deepOrderNo);
  }
  if (params.get('action') === 'resetPw' && params.get('id') && params.get('token')) {
    localStorage.removeItem('dodam_user');
    state.user = null;
    document.getElementById('appView').classList.remove('show');
    document.getElementById('authView').style.display = 'flex';
    document.getElementById('resetIdInput').value = params.get('id');
    document.getElementById('resetTokenInput').value = params.get('token');
    switchAuthTab('resetPw');
    return;
  }

  const saved = localStorage.getItem('dodam_user');
  if (saved) {
    try {
      state.user = JSON.parse(saved);
      enterApp();
    } catch (e) {
      localStorage.removeItem('dodam_user');
    }
  }
});
