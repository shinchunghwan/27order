// ==================== 6-2. 관리자 정산 통합 현황판 & 학교별 정산규칙 ====================
function setSettlementFilter(filterKey) {
  state.settlementFilter = filterKey;
  document.querySelectorAll('[data-settle-filter]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.settleFilter === filterKey);
  });
  renderSettlementTab();
}

function getTxByNo(txNo) {
  if (!txNo) return null;
  return (state.transactions || []).find(t => t.txNo === txNo) || null;
}

function renderSettlementTab() {
  const qrs = [...(state.quoteRequests || [])].reverse();
  const txList = state.transactions || [];

  // KPI 계산
  let unbilledCount = 0;
  let unpaidMainAmt = 0;
  let unpaidPersonalAmt = 0;
  let unpaidFeeAmt = 0;

  const enriched = qrs.map(qr => {
    const mainTx = getTxByNo(qr.txNo);
    const feeTx = getTxByNo(qr.feeTxNo);
    const personalTx = getTxByNo(qr.personalTxNo);
    const orderedQty = (Number(qr.totalQty) || 0) + (Number(qr.remainderQty) || 0);
    const invStatus = qr.invoiceStatus || '발행대기';
    const mainPayStatus = mainTx ? mainTx.payStatus : '입금대기';
    const feePayStatus = feeTx ? feeTx.payStatus : '-';
    const personalPayStatus = personalTx ? personalTx.payStatus : (qr.remainderMode === '반품예정' ? '반품예정' : '-');

    if (invStatus !== '발행완료') unbilledCount++;
    if (mainTx && mainTx.payStatus === '입금대기') unpaidMainAmt += Number(mainTx.amount) || 0;
    if (personalTx && personalTx.payStatus === '입금대기') unpaidPersonalAmt += Number(personalTx.amount) || 0;
    if (feeTx && feeTx.payStatus === '출금대기') unpaidFeeAmt += Number(feeTx.amount) || 0;

    return {
      qr, mainTx, feeTx, personalTx, orderedQty,
      invStatus, mainPayStatus, feePayStatus, personalPayStatus
    };
  });

  const elUnbilled = document.getElementById('kpiSettleUnbilled');
  const elUnpaidMain = document.getElementById('kpiSettleUnpaidMain');
  const elUnpaidPers = document.getElementById('kpiSettleUnpaidPersonal');
  const elUnpaidFee = document.getElementById('kpiSettleUnpaidFee');
  if (elUnbilled) elUnbilled.textContent = `${fmt(unbilledCount)}건`;
  if (elUnpaidMain) elUnpaidMain.textContent = `${fmt(unpaidMainAmt)}원`;
  if (elUnpaidPers) elUnpaidPers.textContent = `${fmt(unpaidPersonalAmt)}원`;
  if (elUnpaidFee) elUnpaidFee.textContent = `${fmt(unpaidFeeAmt)}원`;

  const f = state.settlementFilter || 'ALL';
  const search = (document.getElementById('settlementSearch')?.value || '').trim().toLowerCase();

  const filtered = enriched.filter(row => {
    if (f === 'UNBILLED' && row.invStatus === '발행완료') return false;
    if (f === 'UNPAID' && row.mainPayStatus !== '입금대기') return false;
    if (f === 'FEE' && !(row.qr.settlementType === '위탁-후지급' && (row.feePayStatus === '출금대기' || row.qr.purchaseDocStatus !== '수취완료'))) return false;
    if (f === 'PERSONAL' && !((row.qr.remainderQty || 0) > 0 && row.personalPayStatus !== '입금완료' && row.personalPayStatus !== '반품취소')) return false;
    if (search) {
      const hay = `${row.qr.reqNo} ${row.qr.orgName} ${row.qr.userName} ${row.qr.vendorName || ''} ${row.qr.quarter} ${row.qr.depositorName || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('settlementBoardBody');
  if (tbody) {
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="center" style="padding:32px;color:#94a3b8;">조건에 해당하는 정산 내역이 없습니다.</td></tr>`;
    } else {
      tbody.innerHTML = filtered.map(row => {
        const qr = row.qr;
        const stType = qr.settlementType || '직계약';
        const stCls = stType === '위탁-선공제' ? 'b-teal' : (stType === '위탁-후지급' ? 'b-amber' : 'b-blue');

        // 출고 / 청구 / 잔여
        const remTag = qr.remainderQty > 0
          ? `<div style="margin-top:2px;font-size:11.5px;color:#b45309;">잔여 ${fmt(qr.remainderQty)}개 (${qr.remainderMode})</div>`
          : '';

        // 견적 발송 상태
        const quoteCell = qr.sentAt
          ? `<span class="badge-pill b-green">발송완료</span><div style="font-size:11px;color:#64748b;margin-top:2px;">${formatCleanDateTime(qr.sentAt).slice(0, 10)}</div>`
          : `<button type="button" class="btn btn-sm btn-accent" onclick="switchTab('quoteReqTab')">확인·발송</button>`;

        // 매출 세금계산서 1-click 토글
        const nextInv = row.invStatus === '발행완료' ? '발행대기' : '발행완료';
        const invBtn = row.invStatus === '발행완료'
          ? `<button type="button" class="btn btn-sm btn-outline" style="background:#dcfce7;color:#166534;border-color:#86efac;" onclick="adminToggleQuoteInvoice('${qr.reqNo}', '${nextInv}')">✅ 발행완료</button><div style="font-size:11px;color:#64748b;margin-top:2px;">${qr.invoiceDate || ''}</div>`
          : `<button type="button" class="btn btn-sm btn-outline" style="background:#fef3c7;color:#92400e;border-color:#fcd34d;" onclick="adminToggleQuoteInvoice('${qr.reqNo}', '${nextInv}')">발행대기 → 완료</button>`;

        // 입금 상태 (메인 + 강사개별입금)
        const mainBadgeCls = row.mainPayStatus === '입금완료' ? 'b-green' : 'b-amber';
        let payCell = `<div><span class="badge-pill ${mainBadgeCls}">${stType === '위탁-선공제' ? '업체' : '학교'} ${row.mainPayStatus}</span> <strong>${fmt(qr.totalAmount)}원</strong></div>`;
        if (row.personalTx) {
          const pCls = row.personalTx.payStatus === '입금완료' ? 'b-green' : (row.personalTx.payStatus === '반품취소' ? 'b-gray' : 'b-red');
          payCell += `<div style="margin-top:4px;font-size:12px;">
            <span class="badge-pill ${pCls}">강사 ${row.personalTx.payStatus}</span> ${fmt(row.personalTx.amount)}원
            <div style="color:#475569;font-size:11px;">입금자: ${qr.depositorName || '-'} / ${qr.depositDate || '일정미입력'}</div>
          </div>`;
        } else if (qr.remainderMode === '반품예정' && qr.remainderQty > 0) {
          payCell += `<div style="margin-top:4px;"><span class="badge-pill b-amber">잔여 ${fmt(qr.remainderQty)}개 반품예정</span></div>`;
        }

        // 위탁 수수료(20%) 증빙 및 지급
        let feeCell = '<span style="color:#94a3b8;">-</span>';
        if (stType === '위탁-선공제') {
          feeCell = '<span class="badge-pill b-teal">선공제 완료 (80% 청구)</span>';
        } else if (stType === '위탁-후지급') {
          const pDocType = qr.purchaseDocType || '세금계산서';
          const pDocSt = qr.purchaseDocStatus || '수취대기';
          const nextDoc = pDocSt === '수취완료' ? '수취대기' : '수취완료';
          const feeAmt = row.feeTx ? row.feeTx.amount : Math.round((qr.totalAmount || 0) * 0.2);
          const feeSt = row.feeTx ? row.feeTx.payStatus : '출금대기';
          const nextFeeSt = feeSt === '출금완료' ? '출금대기' : '출금완료';
          feeCell = `
            <div style="display:flex;flex-direction:column;gap:4px;align-items:center;">
              <button type="button" class="btn btn-sm btn-outline" style="padding:3px 7px;font-size:11.5px;background:${pDocSt === '수취완료' ? '#dcfce7' : '#fffbeb'};color:${pDocSt === '수취완료' ? '#166534' : '#92400e'};" onclick="adminTogglePurchaseDoc('${qr.reqNo}', '${nextDoc}')">
                ${pDocType} ${pDocSt}
              </button>
              ${row.feeTx ? `
              <button type="button" class="btn btn-sm btn-outline" style="padding:3px 7px;font-size:11.5px;background:${feeSt === '출금완료' ? '#dbeafe' : '#fee2e2'};color:${feeSt === '출금완료' ? '#1e40af' : '#991b1b'};" onclick="adminUpdateTxStatus('${row.feeTx.txNo}', '${nextFeeSt}')">
                수수료 ${fmt(feeAmt)}원 ${feeSt}
              </button>` : `<span style="font-size:11.5px;">${fmt(feeAmt)}원</span>`}
            </div>
          `;
        }

        return `
          <tr>
            <td><strong>${qr.quarter}</strong><div style="font-size:11.5px;color:#64748b;">${qr.reqNo}</div></td>
            <td>
              <strong>${qr.orgName}</strong> <span style="font-size:12px;color:#64748b;">(${qr.userName})</span>
              <div style="margin-top:3px;"><span class="badge-pill ${stCls}">${stType}</span>${qr.vendorName ? ` <span style="font-size:11.5px;color:#334155;">${qr.vendorName}</span>` : ''}</div>
            </td>
            <td class="center"><strong>${fmt(row.orderedQty)}</strong> / <strong>${fmt(qr.totalQty)}</strong> / <strong style="color:${qr.remainderQty > 0 ? 'var(--danger)' : '#64748b'};">${fmt(qr.remainderQty)}</strong>${remTag}</td>
            <td class="center">${quoteCell}</td>
            <td class="center">${invBtn}</td>
            <td>${payCell}</td>
            <td class="center">${feeCell}</td>
            <td class="center">
              <button type="button" class="btn btn-sm btn-outline" onclick="openQuoteFromRequestRecord('${qr.reqNo}')">견적서</button>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  renderSchoolRulesSection();
}

async function adminToggleQuoteInvoice(reqNo, nextStatus) {
  const res = await apiCall({
    action: 'adminUpdateQuoteBillingStatus',
    reqNo: reqNo,
    invoiceStatus: nextStatus
  }, '매출 세금계산서 상태 반영 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

async function adminTogglePurchaseDoc(reqNo, nextStatus) {
  const res = await apiCall({
    action: 'adminUpdateQuoteBillingStatus',
    reqNo: reqNo,
    purchaseDocStatus: nextStatus
  }, '위탁 수수료 매입증빙 상태 반영 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

// ==================== 학교별 정산규칙 관리 ====================
function toggleRuleFormFields() {
  const type = document.getElementById('ruleSettlementType')?.value || '직계약';
  const isVendor = type !== '직계약';
  const isPostPay = type === '위탁-후지급';
  const vWrap = document.getElementById('ruleVendorWrap');
  const fWrap = document.getElementById('ruleFeeWrap');
  const dWrap = document.getElementById('ruleDocWrap');
  if (vWrap) vWrap.style.display = isVendor ? 'block' : 'none';
  if (fWrap) fWrap.style.display = isVendor ? 'block' : 'none';
  if (dWrap) dWrap.style.display = isPostPay ? 'block' : 'none';
}

function setQuickRulePrice(price) {
  const el = document.getElementById('ruleUnitPrice');
  if (el) el.value = price;
}

function fillRuleFormForEdit(schoolName) {
  const r = (state.schoolRules || []).find(x => x.schoolName === schoolName);
  if (!r) return;
  document.getElementById('ruleSchoolName').value = r.schoolName;
  document.getElementById('ruleSettlementType').value = r.settlementType || '직계약';
  document.getElementById('ruleVendorName').value = r.vendorName || '';
  document.getElementById('ruleUnitPrice').value = r.schoolUnitPrice || 85000;
  document.getElementById('ruleFeeRate').value = r.feeRate !== undefined ? r.feeRate : 20;
  document.getElementById('rulePurchaseDocType').value = (r.purchaseDocType && r.purchaseDocType !== '-') ? r.purchaseDocType : '세금계산서';
  document.getElementById('ruleBillingEmail').value = r.billingEmail || '';
  document.getElementById('ruleDepositorKeyword').value = r.depositorKeyword || '';
  document.getElementById('ruleNote').value = r.note || '';
  toggleRuleFormFields();
  document.getElementById('ruleFormCard')?.scrollIntoView({ behavior: 'smooth' });
}

function resetRuleForm() {
  document.getElementById('schoolRuleForm')?.reset();
  document.getElementById('ruleUnitPrice').value = 85000;
  document.getElementById('ruleFeeRate').value = 20;
  toggleRuleFormFields();
}

async function handleSaveSchoolRuleSubmit(e) {
  e.preventDefault();
  const payload = {
    action: 'adminSaveSchoolRule',
    schoolName: document.getElementById('ruleSchoolName').value.trim(),
    settlementType: document.getElementById('ruleSettlementType').value,
    vendorName: document.getElementById('ruleVendorName').value.trim(),
    schoolUnitPrice: Number(document.getElementById('ruleUnitPrice').value) || 85000,
    feeRate: Number(document.getElementById('ruleFeeRate').value) || 20,
    purchaseDocType: document.getElementById('rulePurchaseDocType').value,
    billingEmail: document.getElementById('ruleBillingEmail').value.trim(),
    depositorKeyword: document.getElementById('ruleDepositorKeyword').value.trim(),
    note: document.getElementById('ruleNote').value.trim()
  };
  const res = await apiCall(payload, '학교별 정산규칙 저장 중...');
  showToast(res.message);
  if (res.ok) {
    resetRuleForm();
    await refreshAllData();
  }
}

async function adminDeleteSchoolRule(schoolName) {
  if (!confirm(`[${schoolName}] 정산 규칙을 삭제하시겠습니까?`)) return;
  const res = await apiCall({ action: 'adminDeleteSchoolRule', schoolName }, '정산 규칙 삭제 중...');
  showToast(res.message);
  if (res.ok) await refreshAllData();
}

function renderSchoolRulesSection() {
  // 학교명 자동완성 datalist 채우기
  const dl = document.getElementById('knownSchoolsDatalist');
  if (dl) {
    const names = new Set();
    (state.locations || []).forEach(l => { if (l.orgName && l.type !== '개인') names.add(l.orgName); });
    (state.orders || []).forEach(o => { if (o.orgName && o.orgType !== '개인') names.add(o.orgName); });
    (state.schoolRules || []).forEach(r => { if (r.schoolName) names.add(r.schoolName); });
    dl.innerHTML = [...names].sort((a, b) => a.localeCompare(b, 'ko-KR'))
      .map(n => `<option value="${escapeHtmlAttr(n)}"></option>`).join('');
  }

  const tbody = document.getElementById('schoolRulesTableBody');
  if (!tbody) return;
  const rules = [...(state.schoolRules || [])].sort((a, b) => String(a.schoolName).localeCompare(String(b.schoolName), 'ko-KR'));

  if (!rules.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="center" style="padding:24px;color:#94a3b8;">등록된 학교별 정산규칙이 없습니다. 위 입력란에서 학교별 청구단가(85,000/88,000/89,000원)와 위탁유형을 등록해 주세요.</td></tr>`;
    return;
  }

  tbody.innerHTML = rules.map(r => {
    const cls = r.settlementType === '위탁-선공제' ? 'b-teal' : (r.settlementType === '위탁-후지급' ? 'b-amber' : 'b-blue');
    const billedUnit = r.settlementType === '위탁-선공제'
      ? Math.round((r.schoolUnitPrice || 85000) * (100 - (r.feeRate || 20)) / 100)
      : (r.schoolUnitPrice || 85000);
    return `
      <tr>
        <td><strong>${r.schoolName}</strong></td>
        <td><span class="badge-pill ${cls}">${r.settlementType}</span></td>
        <td>${r.vendorName || '-'}</td>
        <td class="num">
          <strong>${fmt(r.schoolUnitPrice)}원</strong>
          ${r.settlementType === '위탁-선공제' ? `<div style="font-size:11px;color:#0d9488;">80% 견적가: ${fmt(billedUnit)}원</div>` : ''}
        </td>
        <td class="center">${r.settlementType === '직계약' ? '-' : `${r.feeRate}%`}</td>
        <td class="center">${r.settlementType === '위탁-후지급' ? (r.purchaseDocType || '세금계산서') : '-'}</td>
        <td style="font-size:12px;">${r.billingEmail || '-'}</td>
        <td style="font-size:12px;">${r.depositorKeyword || '-'}</td>
        <td class="center" style="white-space:nowrap;">
          <button type="button" class="btn btn-sm btn-outline" onclick="fillRuleFormForEdit('${escapeJsStr(r.schoolName)}')">수정</button>
          ${r.source === '학교정산규칙' ? `<button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="adminDeleteSchoolRule('${escapeJsStr(r.schoolName)}')">삭제</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}
