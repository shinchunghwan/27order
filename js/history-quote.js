// ==================== 4. 주문/반품 내역 & 주문서 발행 ====================
function groupOrdersByNo(orders) {
  const map = {};
  orders.forEach(o => {
    if (!map[o.orderNo]) {
      map[o.orderNo] = {
        orderNo: o.orderNo,
        orderDate: o.orderDate,
        tradeType: o.tradeType,
        userId: o.userId,
        userName: o.userName,
        orgType: o.orgType,
        orgName: o.orgName,
        classInfo: cleanClassInfo(o.classInfo),
        address: o.address,
        quarter: o.quarter || inferQuarterFromOrder(o),
        deliveryDate: o.deliveryDate || '',
        deliveryMethod: o.deliveryMethod || '',
        status: o.status,
        note: o.note,
        items: [],
        totalQty: 0,
        totalAmt: 0
      };
    }
    map[o.orderNo].items.push(o);
    map[o.orderNo].totalQty += o.qty;
    map[o.orderNo].totalAmt += o.amount;
  });
  return Object.values(map).sort((a, b) => b.orderDate.localeCompare(a.orderDate));
}

function statusBadgeHtml(status) {
  const map = {
    '접수대기': 'b-amber',
    '주문확정': 'b-blue',
    '포장완료': 'b-teal',
    '출고완료': 'b-green',
    '반품요청': 'b-red',
    '반품완료': 'b-teal',
    '취소': 'b-gray'
  };
  return `<span class="badge-pill ${map[status] || 'b-gray'}">${status}</span>`;
}

function toggleAllHistoryChecks(checked) {
  document.querySelectorAll('.hist-row-chk').forEach(cb => {
    cb.checked = checked;
  });
  updateHistorySelectedCount();
}

function updateHistorySelectedCount() {
  const checked = document.querySelectorAll('.hist-row-chk:checked');
  const span = document.getElementById('histSelectedCount');
  if (span) span.textContent = `${checked.length}건 선택됨`;
  const allChk = document.getElementById('histCheckAll');
  const total = document.querySelectorAll('.hist-row-chk').length;
  if (allChk) allChk.checked = total > 0 && checked.length === total;
}

function renderOrderHistory() {
  const tFilter = document.getElementById('histTradeFilter').value;
  const sFilter = document.getElementById('histStatusFilter').value;
  const q = (document.getElementById('histSearch').value || '').trim().toLowerCase();

  const grouped = groupOrdersByNo(state.orders).filter(g => {
    if (tFilter !== 'ALL' && g.tradeType !== tFilter) return false;
    if (sFilter !== 'ALL' && g.status !== sFilter) return false;
    if (q) {
      const hay = `${g.orderNo} ${g.userName} ${g.orgName} ${g.items.map(i => i.itemName).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const isAdmin = state.user.role === '관리자';
  const tbody = document.getElementById('historyTableBody');
  const allChk = document.getElementById('histCheckAll');
  if (allChk) allChk.checked = false;

  if (!grouped.length) {
    tbody.innerHTML = `<tr><td colspan="${isAdmin ? 12 : 11}" class="center" style="padding:32px;color:#94a3b8;">조회된 주문/반품 내역이 없습니다.</td></tr>`;
    updateHistorySelectedCount();
    return;
  }

  tbody.innerHTML = grouped.map(g => {
    const firstItem = g.items[0]?.itemName || '';
    const itemSummary = g.items.length > 1 ? `${firstItem} 외 ${g.items.length - 1}종` : firstItem;
    const tradeBadge = g.tradeType === '주문' ? '<span class="badge-pill b-blue">주문</span>' : '<span class="badge-pill b-red">반품</span>';

    const statusControl = isAdmin
      ? `<select class="form-control" style="padding:4px 6px;font-size:12.5px;width:auto;" onchange="adminChangeOrderStatus('${g.orderNo}', this.value)">
          ${['주문확정', '포장완료', '출고완료', '반품요청', '반품완료', '취소'].map(st =>
            `<option value="${st}" ${g.status === st ? 'selected' : ''}>${st}</option>`
          ).join('')}
         </select>`
      : statusBadgeHtml(g.status);

    const chkTd = isAdmin
      ? `<td class="center"><input type="checkbox" class="hist-row-chk" value="${g.orderNo}" onchange="updateHistorySelectedCount()" /></td>`
      : '';

    return `
      <tr>
        ${chkTd}
        <td><strong>${g.orderNo}</strong></td>
        <td style="font-size:12.5px;">${g.orderDate}</td>
        <td>${tradeBadge}</td>
        <td>${g.userName}</td>
        <td><strong>[${g.orgType}] ${g.orgName}</strong></td>
        <td style="font-size:12.5px;">${g.classInfo}</td>
        <td>${itemSummary}</td>
        <td class="num">${fmt(g.totalQty)}개</td>
        <td class="num"><strong>${fmt(g.totalAmt)}원</strong></td>
        <td class="center">${statusControl}</td>
        <td class="center" style="white-space:nowrap;">
          <button type="button" class="btn btn-sm btn-outline" onclick="openOrderDetail('${g.orderNo}')">상세</button>
          <button type="button" class="btn btn-sm btn-primary" onclick="openQuoteFromOrder('${g.orderNo}')">주문서</button>
          ${isAdmin ? `<button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="adminDeleteOrder('${g.orderNo}')">삭제</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
  updateHistorySelectedCount();
}

function openOrderDetail(orderNo) {
  const g = groupOrdersByNo(state.orders).find(x => x.orderNo === orderNo);
  if (!g) return;
  const isAdmin = state.user && state.user.role === '관리자';
  document.getElementById('detailModalTitle').textContent = `상세 내역 (${g.orderNo})`;
  document.getElementById('orderDetailContent').innerHTML = `
    <div class="loc-preview" style="margin-bottom:14px;">
      <div><strong>거래구분:</strong> ${g.tradeType} | <strong>진행상태:</strong> ${g.status} | <strong>일시:</strong> ${g.orderDate}</div>
      <div style="margin-top:4px;"><strong>강사명:</strong> ${g.userName} | <strong>출강기관/배송지:</strong> [${g.orgType}] ${g.orgName} (${g.classInfo})</div>
      <div style="margin-top:4px;"><strong>분기 / 수업시작일 / 배송방법:</strong> ${g.quarter || '-'} / ${g.deliveryDate || '-'} / ${g.deliveryMethod || '-'}</div>
      <div style="margin-top:4px;"><strong>배송주소:</strong> ${g.address}</div>
      <div style="margin-top:4px;"><strong>비고:</strong> ${g.note || '-'}</div>
    </div>
    <table class="data-table">
      <thead>
        <tr>
          ${isAdmin ? '<th>품목코드</th>' : ''}
          <th>카테고리</th>
          <th>품명</th>
          <th class="num">수량</th>
          <th class="num">단가</th>
          <th class="num">금액</th>
        </tr>
      </thead>
      <tbody>
        ${g.items.map(it => `
          <tr>
            ${isAdmin ? `<td>${it.itemCode}</td>` : ''}
            <td>${it.category}</td>
            <td>${it.itemName}</td>
            <td class="num">${fmt(it.qty)}</td>
            <td class="num">${fmt(it.unitPrice)}원</td>
            <td class="num"><strong>${fmt(it.amount)}원</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div style="text-align:right;margin-top:14px;font-size:16px;font-weight:800;">
      합계: ${fmt(g.totalQty)}개 / ${fmt(g.totalAmt)}원
    </div>
  `;
  openModal('orderDetailModal');
}

// ==================== 5. 주문서 미리보기 및 발행 ====================
function openQuoteFromCart() {
  if (!state.cart.length) {
    alert('주문서를 미리볼 교구를 장바구니에 먼저 담아주세요.');
    return;
  }
  const locId = document.getElementById('orderLocationSelect').value;
  const loc = state.locations.find(l => l.locId === locId);
  const recipient = loc && loc.type !== '자택' && loc.type !== '개인' ? loc.orgName : `${state.user.name} 강사`;
  const deliveryDate = document.getElementById('orderDeliveryDate').value || '';
  const deliveryMethod = document.getElementById('orderDeliveryMethod').value || '직접수령';

  const customAddr = (document.getElementById('orderCustomAddress')?.value || '').trim();
  const customDetail = (document.getElementById('orderCustomDetailAddress')?.value || '').trim();
  const fullCustomAddr = `${customAddr} ${customDetail}`.trim();
  if (customAddr) {
    const defaultLocAddr = loc ? `${loc.address || ''} ${loc.detailAddress || ''}`.trim() : '';
    saveRecentDeliveryAddress(customAddr, customDetail, (loc && fullCustomAddr !== defaultLocAddr) ? `${loc.orgName} 별도배송지` : (loc ? loc.orgName : ''));
  }

  const placeName = loc ? loc.orgName : '지정 배송지';
  const isLocPersonal = loc && (loc.type === '자택' || loc.type === '개인');
  const startTime = (loc && !isLocPersonal && loc.time && loc.time !== '-')
    ? formatTimeOnly(loc.time)
    : '';
  const room = loc
    ? (isLocPersonal ? '' : (loc.room && loc.room !== '-' ? loc.room : ''))
    : '';
  const deliveryAddressVal = fullCustomAddr || (loc ? `${loc.address || ''} ${loc.detailAddress || ''}`.trim() : '');

  const quarterVal = (document.getElementById('orderQuarter')?.value || '1분기').trim();
  const noteVal = (document.getElementById('orderNote')?.value || '').trim();
  const subjectVal = (loc && loc.subject && loc.subject !== '-')
    ? loc.subject
    : (state.cart.some(c => ROBOT_CATS.includes(c.category)) ? '로봇' : '코딩');

  const modalTitle = document.querySelector('#quoteModal .modal-title');
  if (modalTitle) modalTitle.textContent = '주문서 미리보기 및 PDF 발행';
  state.currentQuoteData = {
    docType: '주문서',
    fromCart: true,
    tradeMode: state.tradeMode || '주문',
    subject: subjectVal,
    quarter: quarterVal,
    orgName: loc ? loc.orgName : recipient,
    instructorName: state.user ? state.user.name : '',
    note: noteVal,
    recipient: recipient,
    date: todayStr(),
    deliveryDate: deliveryDate,
    deliveryMethod: deliveryMethod,
    placeName: placeName,
    startTime: startTime === '-' ? '' : startTime,
    room: room,
    deliveryAddress: deliveryAddressVal,
    items: state.cart.map(c => {
      const prod = state.products.find(p => p.code === c.code);
      return {
        name: c.name,
        spec: `${c.category} (${c.group})`,
        imageUrl: c.imageUrl || (prod ? prod.imageUrl : ''),
        qty: c.qty,
        unitPrice: c.price,
        amount: c.qty * c.price
      };
    })
  };
  initQuoteModal();
}

function openQuoteFromOrder(orderNo) {
  const g = groupOrdersByNo(state.orders).find(x => x.orderNo === orderNo);
  if (!g) return;
  const recipient = (g.orgType !== '자택' && g.orgType !== '개인') ? g.orgName : `${g.userName} 강사`;
  const orderDay = (g.orderDate || todayStr()).slice(0, 10);

  let placeName = g.orgName || '지정 배송지';
  let startTime = '';
  let room = '';
  if (g.orgType !== '자택' && g.orgType !== '개인' && g.classInfo !== '자택배송' && g.classInfo !== '개인배송') {
    const parts = String(g.classInfo || '').split('/').map(s => s.trim());
    if (parts[1] && parts[1] !== '-') {
      const t = formatTimeOnly(parts[1]);
      startTime = (t && t !== '-') ? t : '';
    }
    if (parts[2] && parts[2] !== '-') {
      room = parts[2];
    }
  }

  const matchedLoc = state.locations.find(l => l.orgName === g.orgName && l.subject && l.subject !== '-');
  const subjectVal = matchedLoc
    ? matchedLoc.subject
    : (g.items.some(it => ROBOT_CATS.includes(it.category)) ? '로봇' : '코딩');

  const modalTitle = document.querySelector('#quoteModal .modal-title');
  if (modalTitle) modalTitle.textContent = '주문서 미리보기 및 PDF 발행';
  state.currentQuoteData = {
    docType: '주문서',
    fromCart: false,
    orderNo: g.orderNo,
    subject: subjectVal,
    quarter: g.quarter || '1분기',
    orgName: g.orgName || recipient,
    instructorName: g.userName || '',
    note: g.note || '',
    recipient: recipient,
    date: orderDay,
    deliveryDate: g.deliveryDate || '',
    deliveryMethod: g.deliveryMethod || '직접수령',
    placeName: placeName,
    startTime: startTime,
    room: room,
    deliveryAddress: g.address || '',
    items: g.items.map(it => {
      const prod = state.products.find(p => p.code === it.itemCode) || state.products.find(p => p.name === it.itemName);
      return {
        name: it.itemName,
        spec: prod ? `${it.category} (${prod.group})` : it.category,
        imageUrl: prod ? (prod.imageUrl || '') : '',
        qty: it.qty,
        unitPrice: it.unitPrice,
        amount: it.amount
      };
    })
  };
  initQuoteModal();
}

function toggleQuoteEditToolbar() {
  const tb = document.getElementById('quoteToolbar');
  const btn = document.getElementById('btnToggleQuoteEdit');
  if (!tb || !btn) return;
  const collapsed = tb.classList.toggle('mobile-collapsed');
  btn.textContent = collapsed ? '✏️ 내용 수정 열기' : '▲ 내용 수정 접기';
  requestAnimationFrame(() => applyQuoteZoom());
}

function resetQuoteZoom() {
  state.quoteZoomMultiplier = 1;
  applyQuoteZoom();
  const vp = document.getElementById('quoteViewport');
  if (vp) { vp.scrollLeft = 0; vp.scrollTop = 0; }
}

function stepQuoteZoom(delta) {
  state.quoteZoomMultiplier = Math.min(3.0, Math.max(1.0, (state.quoteZoomMultiplier || 1) + delta));
  applyQuoteZoom();
}

function applyQuoteZoom() {
  const vp = document.getElementById('quoteViewport');
  const sizer = document.getElementById('quoteSizer');
  const paper = document.getElementById('quotePaper');
  const label = document.getElementById('quoteZoomLabel');
  if (!vp || !sizer || !paper) return;

  const baseWidth = 780;
  const style = window.getComputedStyle(vp);
  const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  const availWidth = Math.max(260, vp.clientWidth - padX);

  state.quoteFitScale = Math.min(1, availWidth / baseWidth);
  const maxMult = Math.max(1.5, 1.35 / state.quoteFitScale);
  state.quoteZoomMultiplier = Math.min(maxMult, Math.max(1, state.quoteZoomMultiplier || 1));

  const actualScale = state.quoteFitScale * state.quoteZoomMultiplier;
  paper.style.width = baseWidth + 'px';
  paper.style.transform = actualScale < 0.999 ? `scale(${actualScale})` : 'none';

  const rawHeight = paper.offsetHeight || 900;
  sizer.style.width = Math.ceil(baseWidth * actualScale) + 'px';
  sizer.style.height = Math.ceil(rawHeight * actualScale) + 'px';

  if (label) {
    if (state.quoteZoomMultiplier <= 1.02) {
      label.textContent = state.quoteFitScale < 0.99 ? `화면맞춤 (${Math.round(actualScale * 100)}%)` : '100%';
    } else {
      label.textContent = `${Math.round(actualScale * 100)}%`;
    }
  }
}

function initQuoteModal() {
  const isEstimate = state.currentQuoteData.docType === '견적서';
  document.querySelectorAll('#quoteToolbar .order-only-field').forEach(el => {
    el.style.display = isEstimate ? 'none' : 'inline-block';
  });
  const submitPreviewBtn = document.getElementById('btnQuoteSubmitOrder');
  if (submitPreviewBtn) {
    if (!isEstimate && state.currentQuoteData.fromCart) {
      submitPreviewBtn.style.display = 'inline-flex';
      const isRet = state.currentQuoteData.tradeMode === '반품';
      submitPreviewBtn.className = isRet ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-accent';
      submitPreviewBtn.textContent = isRet ? '✅ 확인 후 반품 신청하기' : '✅ 확인 후 주문 신청하기';
    } else {
      submitPreviewBtn.style.display = 'none';
    }
  }

  document.getElementById('quoteRecipientInput').value = state.currentQuoteData.recipient || '';
  const dInput = document.getElementById('quoteDateInput');
  if (dInput) dInput.value = state.currentQuoteData.date || todayStr();
  const ddInput = document.getElementById('quoteDeliveryDateInput');
  if (ddInput) ddInput.value = state.currentQuoteData.deliveryDate || '';
  const methodSel = document.getElementById('quoteDeliveryMethodInput');
  if (methodSel && state.currentQuoteData.deliveryMethod) {
    methodSel.value = state.currentQuoteData.deliveryMethod;
  }
  const pInput = document.getElementById('quotePlaceNameInput');
  if (pInput) pInput.value = state.currentQuoteData.placeName || '';
  const tInput = document.getElementById('quoteStartTimeInput');
  if (tInput) tInput.value = state.currentQuoteData.startTime || '';
  const rInput = document.getElementById('quoteRoomInput');
  if (rInput) rInput.value = state.currentQuoteData.room || '';
  const aInput = document.getElementById('quoteAddressInput');
  if (aInput) aInput.value = state.currentQuoteData.deliveryAddress || '';

  state.quoteZoomMultiplier = 1;
  openModal('quoteModal');
  refreshQuoteRender();
  requestAnimationFrame(() => applyQuoteZoom());
}

function refreshQuoteRender() {
  if (!state.currentQuoteData) return;
  const isEstimate = state.currentQuoteData.docType === '견적서';
  const recipient = document.getElementById('quoteRecipientInput').value || '수신처';
  const qDate = (!isEstimate && document.getElementById('quoteDateInput')?.value)
    ? document.getElementById('quoteDateInput').value
    : (state.currentQuoteData.date || todayStr());
  const deliveryDate = document.getElementById('quoteDeliveryDateInput')?.value || state.currentQuoteData.deliveryDate || '';
  const deliveryMethod = document.getElementById('quoteDeliveryMethodInput')?.value || state.currentQuoteData.deliveryMethod || '직접수령';
  const placeName = (document.getElementById('quotePlaceNameInput')?.value ?? state.currentQuoteData.placeName ?? '').trim();
  const startTime = (document.getElementById('quoteStartTimeInput')?.value ?? state.currentQuoteData.startTime ?? '').trim();
  const room = (document.getElementById('quoteRoomInput')?.value ?? state.currentQuoteData.room ?? '').trim();
  const deliveryAddr = (document.getElementById('quoteAddressInput')?.value ?? state.currentQuoteData.deliveryAddress ?? '').trim();
  const classDetailStr = [placeName, startTime, room].filter(v => v && v !== '-').join(' - ') || '지정 기관';

  const vatMode = document.getElementById('quoteVatMode').value;
  const showStamp = document.getElementById('quoteStampToggle').checked;

  const sortedItems = [...state.currentQuoteData.items].sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'ko-KR', { numeric: true, sensitivity: 'base' })
  );

  let grandTotal = 0;
  const rowsHtml = sortedItems.map((it, idx) => {
    let supply = it.amount;
    let vat = 0;
    let unitDisplay = it.unitPrice;
    if (vatMode === 'SPLIT') {
      unitDisplay = Math.round(it.unitPrice / 1.1);
      supply = unitDisplay * it.qty;
      vat = it.amount - supply;
    }
    grandTotal += it.amount;

    const catCellHtml = (!isEstimate && it.imageUrl)
      ? `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
           <img src="${it.imageUrl}" alt="" style="width:44px;height:44px;object-fit:contain;border-radius:4px;border:1px solid #e2e8f0;background:#fff;" onerror="this.style.display='none'" />
           <span style="font-size:10.5px;color:#475569;line-height:1.2;">${it.spec || '-'}</span>
         </div>`
      : `${it.spec || '-'}`;

    return `
      <tr>
        <td class="center">${idx + 1}</td>
        <td>${it.name}</td>
        <td class="center" style="padding:4px 6px;">${catCellHtml}</td>
        <td class="center">${fmt(it.qty)}</td>
        <td class="num">${fmt(unitDisplay)}</td>
        <td class="num">${fmt(supply)}</td>
        <td class="num">${vatMode === 'SPLIT' ? fmt(vat) : '포함'}</td>
      </tr>
    `;
  }).join('');

  const emptyCount = Math.max(0, 7 - state.currentQuoteData.items.length);
  const emptyRows = Array.from({ length: emptyCount }).map(() =>
    `<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`
  ).join('');

  const totalSupply = vatMode === 'SPLIT' ? Math.round(grandTotal / 1.1) : grandTotal;
  const totalVat = vatMode === 'SPLIT' ? (grandTotal - totalSupply) : 0;
  const korTotal = numberToKorean(grandTotal);

  document.getElementById('quotePaper').innerHTML = `
    <div class="quote-title">${isEstimate ? '견 적 서' : '주 문 서'}</div>
    <div class="quote-top-grid">
      <div class="quote-recipient">
        <div>
          <div style="font-size:12px;color:#475569;margin-bottom:6px;">${isEstimate ? '견적일자' : '주문일자'}: ${isEstimate ? formatKoreanDate(qDate) : qDate}</div>
          <div class="quote-recipient-name">${recipient} 귀하</div>
          <div style="font-size:13px;line-height:1.75;">
            ${isEstimate
              ? `아래와 같이 견적합니다.<br/>· 대상구분: ${state.currentQuoteData.quarter || '-'}<br/>· 유효기간: 견적일로부터 30일`
              : `아래와 같이 배송합니다.<br/>· 학교(기관): ${classDetailStr}<br/>· 배송주소: <strong>${deliveryAddr || '기관 주소와 동일'}</strong><br/>· 수업시작일: ${deliveryDate} (${deliveryMethod})`
            }
          </div>
        </div>
        <div style="font-size:12px;color:#475569;margin-top:10px;">
          * 본 ${isEstimate ? '견적서' : '주문서'}는 부가가치세 포함 금액 기준입니다.
        </div>
      </div>

      <div>
        <table class="supplier-table">
          <tr>
            <th>등록번호</th>
            <td colspan="3"><strong>${SUPPLIER.regNo}</strong></td>
          </tr>
          <tr>
            <th>상호</th>
            <td><strong>${SUPPLIER.corpName}</strong></td>
            <th>대표자</th>
            <td>
              <div class="stamp-wrap">
                <strong>${SUPPLIER.ceo}</strong> (인)
                ${showStamp ? `<img src="${STAMP_DATA_URI}" class="stamp-img" alt="직인" />` : ''}
              </div>
            </td>
          </tr>
          <tr>
            <th>소재지</th>
            <td colspan="3">${SUPPLIER.address}</td>
          </tr>
          <tr>
            <th>업태</th>
            <td>${SUPPLIER.bizType}</td>
            <th>종목</th>
            <td>${SUPPLIER.bizItem}</td>
          </tr>
          <tr>
            <th>연락처</th>
            <td>${SUPPLIER.phone}</td>
            <th>팩스</th>
            <td>${SUPPLIER.fax}</td>
          </tr>
          <tr>
            <th>이메일</th>
            <td colspan="3">${SUPPLIER.email}</td>
          </tr>
        </table>
      </div>
    </div>

    <div class="quote-total-bar">
      <span>합계금액 (일금 ${korTotal}원정)</span>
      <span>￦ ${fmt(grandTotal)}원 (VAT포함)</span>
    </div>

    <table class="quote-items-table">
      <thead>
        <tr>
          <th style="width:42px;">No</th>
          <th>품 명</th>
          <th style="width:115px;">${isEstimate ? '규 격' : '교구/분류'}</th>
          <th style="width:55px;">수량</th>
          <th style="width:88px;">단가</th>
          <th style="width:98px;">공급가액</th>
          <th style="width:78px;">세액</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${emptyRows}
        <tr style="background:#f1f5f9;font-weight:800;">
          <td colspan="5" class="center">합 계</td>
          <td class="num">${fmt(totalSupply)}</td>
          <td class="num">${vatMode === 'SPLIT' ? fmt(totalVat) : '포함'}</td>
        </tr>
      </tbody>
    </table>

    <div class="quote-footer-box">
      ${(!isEstimate && state.currentQuoteData.note) ? `<div style="margin-bottom:6px;padding-bottom:6px;border-bottom:1px dashed #cbd5e1;color:#1e293b;"><strong>[요청사항 / 비고]</strong> ${state.currentQuoteData.note}</div>` : ''}
      <strong>[입금 계좌 안내]</strong> ${SUPPLIER.bank}<br/>
      <strong>[문의 및 세금계산서 발행]</strong> ${SUPPLIER.corpName} (${SUPPLIER.phone} / ${SUPPLIER.email})
    </div>
  `;
  requestAnimationFrame(() => applyQuoteZoom());
}

function printDocumentOnly() {
  window.print();
}

async function submitOrderFromQuotePreview() {
  closeModal('quoteModal');
  await submitCartOrder();
}

function buildSuggestedPdfFilename() {
  const d = state.currentQuoteData || {};
  const subj = (d.subject || '로봇').trim();
  const qtr = (d.quarter || '1분기').trim();
  const org = (d.orgName || document.getElementById('quoteRecipientInput')?.value || '학교').trim();
  const inst = (d.instructorName || (state.user && state.user.name) || '강사').trim();
  const docLabel = d.docType === '견적서' ? '견적서' : '주문서';
  const rawName = `${subj}_${qtr}_${org}${docLabel}(${inst})`;
  return rawName.replace(/[\/:*?"<>|]/g, '_') + '.pdf';
}

async function downloadCurrentDocumentPdf() {
  if (!state.currentQuoteData) return;
  const isEstimate = state.currentQuoteData.docType === '견적서';
  const recipient = document.getElementById('quoteRecipientInput')?.value || state.currentQuoteData.recipient || '수신처';
  const qDate = (!isEstimate && document.getElementById('quoteDateInput')?.value)
    ? document.getElementById('quoteDateInput').value
    : (state.currentQuoteData.date || todayStr());
  const deliveryDate = document.getElementById('quoteDeliveryDateInput')?.value || state.currentQuoteData.deliveryDate || '';
  const deliveryMethod = document.getElementById('quoteDeliveryMethodInput')?.value || state.currentQuoteData.deliveryMethod || '직접수령';
  const placeName = (document.getElementById('quotePlaceNameInput')?.value ?? state.currentQuoteData.placeName ?? '').trim();
  const startTime = (document.getElementById('quoteStartTimeInput')?.value ?? state.currentQuoteData.startTime ?? '').trim();
  const room = (document.getElementById('quoteRoomInput')?.value ?? state.currentQuoteData.room ?? '').trim();
  const deliveryAddr = (document.getElementById('quoteAddressInput')?.value ?? state.currentQuoteData.deliveryAddress ?? '').trim();
  const classDetailStr = [placeName, startTime, room].filter(v => v && v !== '-').join(' - ') || '지정 기관';
  const deliveryPlace = deliveryAddr ? `${classDetailStr} / 주소: ${deliveryAddr}` : classDetailStr;
  const vatMode = document.getElementById('quoteVatMode')?.value || 'INCLUDED';
  const showStamp = document.getElementById('quoteStampToggle')?.checked ?? true;
  const fileName = buildSuggestedPdfFilename();

  const sortedItems = [...state.currentQuoteData.items].sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'ko-KR', { numeric: true, sensitivity: 'base' })
  );

  const res = await apiCall({
    action: 'generateDocumentPdf',
    docType: state.currentQuoteData.docType || '주문서',
    fileName: fileName,
    recipient: recipient,
    date: qDate,
    quarter: state.currentQuoteData.quarter || '',
    deliveryDate: deliveryDate,
    deliveryMethod: deliveryMethod,
    deliveryPlace: deliveryPlace,
    note: state.currentQuoteData.note || '',
    vatMode: vatMode,
    stampDataUri: showStamp ? STAMP_DATA_URI : '',
    items: sortedItems
  }, 'PDF 파일 생성 중...');

  if (!res.ok || !res.pdfBase64) {
    alert(res.message || 'PDF 생성에 실패했습니다.');
    return;
  }

  const byteChars = atob(res.pdfBase64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = res.fileName || fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  showToast(`PDF 저장 완료: ${res.fileName || fileName}`);
}

// ==================== 5-2. 견적서 요청 (강사: 수량+잔여처리 전용 / 관리자: 정산규칙·80%자동·원클릭발송) ====================
function inferQuarterFromOrder(o) {
  if (o.quarter) return String(o.quarter).trim();
  if (o.orgType === '자택' || o.orgType === '개인') return '개인';
  const dStr = String(o.deliveryDate || o.orderDate || '').slice(0, 10);
  const m = parseInt(dStr.slice(5, 7), 10);
  if (!m || isNaN(m)) return '1분기';
  if (m <= 3) return '1분기';
  if (m <= 6) return '2분기';
  if (m <= 9) return '3분기';
  return '4분기';
}

function getSchoolRule(orgName) {
  if (!orgName || !state.schoolRules) return null;
  return state.schoolRules.find(r => r.schoolName === orgName) || null;
}

function getCategoryRegularPriceClient(catName) {
  const prod = state.products.find(p => p.category === catName && p.group === '키트')
    || state.products.find(p => p.category === catName);
  return prod ? (Number(prod.price) || 85000) : 85000;
}

function getOriginalAggregatedForQuote(quarter, orgName) {
  if (!orgName) return [];
  const matched = state.orders.filter(o => {
    if (o.status === '취소') return false;
    if (o.tradeType !== '주문') return false;
    if (o.orgName !== orgName) return false;
    const oQuarter = inferQuarterFromOrder(o);
    if (quarter !== 'ALL' && oQuarter !== quarter) return false;
    return true;
  });

  const isAdmin = state.user && state.user.role === '관리자';
  const rule = isAdmin ? getSchoolRule(orgName) : null;
  const isDeduct = rule && rule.settlementType === '위탁-선공제';
  const feeRate = rule ? (Number(rule.feeRate) || 20) : 0;

  // 분류(프로보테크닉, 커넥트 등) 기준으로 합산
  const catMap = {};
  matched.forEach(o => {
    const catName = String(o.category || '기타교구').trim();
    const regPrice = getCategoryRegularPriceClient(catName);
    const baseUnitPrice = (rule && rule.schoolUnitPrice > 0) ? Number(rule.schoolUnitPrice) : (regPrice || Number(o.unitPrice) || 85000);
    const appliedUnitPrice = isDeduct ? Math.round(baseUnitPrice * (100 - feeRate) / 100) : baseUnitPrice;
    const key = catName;
    if (!catMap[key]) {
      catMap[key] = {
        name: catName,
        spec: '키트',
        orderedQty: 0,
        qty: 0,
        unitPrice: appliedUnitPrice,
        regularPrice: regPrice
      };
    }
    const q = Number(o.qty) || 0;
    catMap[key].orderedQty += q;
    catMap[key].qty += q;
  });

  return Object.values(catMap).sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'ko-KR', { numeric: true, sensitivity: 'base' })
  );
}

function initQuoteRequestTab() {
  const isAdmin = state.user && state.user.role === '관리자';
  const subtitleEl = document.getElementById('qrSubtitle');
  if (subtitleEl) {
    subtitleEl.innerHTML = isAdmin
      ? '분기와 학교(기관)를 선택하면 <strong>학교별 정산규칙(단가·위탁 선공제 80% 등)</strong>이 자동 적용됩니다. 확인 후 <strong>[승인 및 메일발송]</strong> 버튼 1번으로 PDF 견적서 발송과 입출금·수수료 등록이 완료됩니다.'
      : '분기와 학교(기관)를 선택한 뒤 <strong>실제 청구할 수량</strong>을 확인해 주세요. 주문 수량보다 청구 수량이 적으면 하단에서 <strong>개별 입금(입금자명·입금일)</strong> 또는 <strong>반품 예정</strong>을 선택해 요청하시면 관리자가 확인 후 견적서를 발송합니다.';
  }

  const emailWrap = document.getElementById('qrRecipientEmail');
  if (emailWrap) {
    emailWrap.style.display = isAdmin ? 'inline-block' : 'none';
  }
  const previewBtn = document.getElementById('qrPreviewBtn');
  if (previewBtn) {
    previewBtn.style.display = isAdmin ? 'inline-flex' : 'none';
  }
  const submitBtn = document.getElementById('qrSubmitBtn');
  if (submitBtn && !state.editingQuoteReqNo) {
    submitBtn.textContent = isAdmin ? '📨 견적서 등록 (정산 자동연동)' : '📨 견적서 승인 요청하기';
  }

  const orgSel = document.getElementById('qrOrgSelect');
  if (orgSel) {
    const prevVal = orgSel.value;
    const orgSet = new Set();
    const myLocs = isAdmin
      ? state.locations
      : state.locations.filter(l => l.userId === state.user.id);
    myLocs.forEach(l => { if (l.orgName) orgSet.add(l.orgName); });
    state.orders.forEach(o => { if (o.orgName) orgSet.add(o.orgName); });

    const orgList = [...orgSet].sort((a, b) => a.localeCompare(b, 'ko-KR'));
    orgSel.innerHTML = `<option value="">-- 학교 / 기관 선택 --</option>` +
      orgList.map(name => `<option value="${escapeHtmlAttr(name)}">${name}</option>`).join('');

    if (prevVal && orgList.includes(prevVal)) {
      orgSel.value = prevVal;
    } else if (orgList.length > 0) {
      orgSel.value = orgList[0];
    }
    loadQuoteRequestItems();
  }
  renderQuoteRequestHistory();
}

function loadQuoteRequestItems() {
  const isAdmin = state.user && state.user.role === '관리자';
  const quarter = document.getElementById('qrQuarterSelect')?.value || '1분기';
  const orgName = document.getElementById('qrOrgSelect')?.value || '';
  const infoEl = document.getElementById('qrSummaryInfo');
  const emailEl = document.getElementById('qrRecipientEmail');

  const rule = isAdmin ? getSchoolRule(orgName) : null;
  if (emailEl && isAdmin) {
    const loc = state.locations.find(l => l.orgName === orgName && l.email);
    emailEl.value = (rule && rule.billingEmail) || (loc ? loc.email : '');
  }

  if (!orgName) {
    state.quoteReqItems = [];
    if (infoEl) infoEl.innerHTML = '분기와 학교(기관)를 선택해 주세요.';
    renderQuoteRequestTable();
    return;
  }

  state.quoteReqItems = getOriginalAggregatedForQuote(quarter, orgName);

  if (infoEl) {
    const qLabel = quarter === 'ALL' ? '전체 분기' : quarter;
    let ruleHtml = '';
    if (isAdmin) {
      if (rule) {
        const badgeCls = rule.settlementType === '위탁-선공제' ? 'b-teal' : (rule.settlementType === '위탁-후지급' ? 'b-amber' : 'b-blue');
        const extra = rule.settlementType === '위탁-선공제'
          ? `업체(${rule.vendorName}) 앞 <strong>${100 - (rule.feeRate || 20)}% 선공제 단가</strong> 자동 적용`
          : (rule.settlementType === '위탁-후지급'
            ? `학교 100% 청구 + 업체(${rule.vendorName}) <strong>${rule.feeRate || 20}% 수수료 출금대기(${rule.purchaseDocType})</strong> 자동 생성`
            : `직계약 학교 100% 청구`);
        ruleHtml = `<div style="margin-top:6px;" class="rule-badge-bar"><span class="badge-pill ${badgeCls}">${rule.settlementType}</span> <span style="font-size:12.5px;">기준단가 ${fmt(rule.schoolUnitPrice)}원 · ${extra}</span></div>`;
      } else {
        ruleHtml = `<div style="margin-top:6px;font-size:12px;color:#64748b;">ℹ️ 등록된 정산규칙이 없어 <strong>직계약(기본정가)</strong>으로 처리됩니다. (위탁업체/학교별 단가 설정은 [🚦 정산 통합 현황판]에서 등록 가능)</div>`;
      }
    }

    if (state.quoteReqItems.length) {
      infoEl.innerHTML = isAdmin
        ? `<strong>[${qLabel}] ${orgName}</strong> 주문 내역 <strong>${state.quoteReqItems.length}건</strong>을 불러왔습니다.${ruleHtml}`
        : `<strong>[${qLabel}] ${orgName}</strong> 주문 내역 <strong>${state.quoteReqItems.length}건</strong>을 불러왔습니다. 실제 학교/기관에 청구할 <strong>최종 청구수량</strong>만 확인·수정해 주세요.`;
    } else {
      infoEl.innerHTML = `<strong>[${qLabel}] ${orgName}</strong>에 해당하는 주문 내역이 없습니다. 필요시 <strong>'+ 품목 추가'</strong> 버튼으로 직접 입력하실 수 있습니다.${ruleHtml}`;
    }
  }
  renderQuoteRequestTable();
}

function selectRemainderMode(mode) {
  state.qrRemainderMode = mode;
  renderRemainderBox();
}

function getQuoteRemainderStats() {
  const quarter = document.getElementById('qrQuarterSelect')?.value || '1분기';
  const orgName = document.getElementById('qrOrgSelect')?.value || '';
  const origItems = getOriginalAggregatedForQuote(quarter, orgName);

  const origTotalQty = origItems.reduce((s, it) => s + (Number(it.orderedQty ?? it.qty) || 0), 0);
  const newTotalQty = state.quoteReqItems.reduce((s, it) => s + Math.max(0, Number(it.qty) || 0), 0);
  const remainderQty = Math.max(0, origTotalQty - newTotalQty);

  // 잔여 수량 정가 합계 산출
  let remainderAmount = 0;
  if (remainderQty > 0) {
    const editedMap = {};
    state.quoteReqItems.forEach(ed => {
      const k = String(ed.name || '').trim();
      editedMap[k] = (editedMap[k] || 0) + Math.max(0, Number(ed.qty) || 0);
    });
    origItems.forEach(o => {
      const diff = Math.max(0, (Number(o.orderedQty ?? o.qty) || 0) - (editedMap[o.name] || 0));
      if (diff > 0) {
        remainderAmount += diff * (Number(o.regularPrice) || getCategoryRegularPriceClient(o.name));
      }
    });
    if (remainderAmount <= 0) {
      const fallbackReg = origItems[0] ? (origItems[0].regularPrice || 85000) : 85000;
      remainderAmount = remainderQty * fallbackReg;
    }
  }

  return { origTotalQty, newTotalQty, remainderQty, remainderAmount };
}

function renderRemainderBox() {
  const box = document.getElementById('qrRemainderBox');
  if (!box) return;
  const orgName = document.getElementById('qrOrgSelect')?.value || '';
  if (!orgName || !state.quoteReqItems.length) {
    box.style.display = 'none';
    return;
  }

  const { origTotalQty, newTotalQty, remainderQty, remainderAmount } = getQuoteRemainderStats();
  if (remainderQty <= 0) {
    box.style.display = 'block';
    box.className = 'remainder-box matched-ok';
    box.innerHTML = `<div style="font-weight:700;color:#166534;">✅ 주문 수량(${fmt(origTotalQty)}개) 대비 미청구 잔여 수량이 없습니다. (청구 수량: ${fmt(newTotalQty)}개)</div>`;
    return;
  }

  const prevName = document.getElementById('qrDepositorName')?.value || (state.user ? state.user.name : '');
  const prevDate = document.getElementById('qrDepositDate')?.value || '';
  const mode = state.qrRemainderMode || '강사개별입금';

  box.style.display = 'block';
  box.className = 'remainder-box';
  box.innerHTML = `
    <div style="font-size:14px;font-weight:800;color:#92400e;">
      ⚠️ 잔여 수량 ${fmt(remainderQty)}개 발생 (주문 ${fmt(origTotalQty)}개 → 청구 ${fmt(newTotalQty)}개)
    </div>
    <div style="font-size:12.5px;color:#78350f;margin-top:3px;">
      청구되지 않은 나머지 <strong>${fmt(remainderQty)}개</strong>의 처리 방식을 선택해 주세요.
    </div>
    <div class="remainder-options">
      <label class="rem-radio-card ${mode === '강사개별입금' ? 'selected' : ''}" onclick="selectRemainderMode('강사개별입금')">
        <input type="radio" name="qrRemMode" value="강사개별입금" ${mode === '강사개별입금' ? 'checked' : ''} style="margin-top:3px;" />
        <div>
          <div style="font-weight:800;color:#1e293b;">💳 강사 개별입금 (정가 기준)</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">도담교육 통장으로 개별 입금 (예상 정가: <strong>${fmt(remainderAmount)}원</strong>)</div>
        </div>
      </label>
      <label class="rem-radio-card ${mode === '반품예정' ? 'selected' : ''}" onclick="selectRemainderMode('반품예정')">
        <input type="radio" name="qrRemMode" value="반품예정" ${mode === '반품예정' ? 'checked' : ''} style="margin-top:3px;" />
        <div>
          <div style="font-weight:800;color:#1e293b;">↩️ 반품 예정</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">교구를 반납할 예정입니다. (반품 승인 시 자동 정산)</div>
        </div>
      </label>
    </div>
    ${mode === '강사개별입금' ? `
      <div class="deposit-input-panel">
        <div class="bank-account-banner">
          🏦 <strong>개별 입금 계좌:</strong> ${SUPPLIER.bank}
        </div>
        <div class="grid-2">
          <div class="form-group" style="margin-bottom:0;">
            <label>입금자명<span class="req">*</span></label>
            <input type="text" id="qrDepositorName" class="form-control" value="${escapeHtmlAttr(prevName)}" placeholder="통장에 찍히는 입금자 성함" />
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>입금일 (입금 예정일 또는 완료일)</label>
            <input type="date" id="qrDepositDate" class="form-control" value="${escapeHtmlAttr(prevDate)}" />
          </div>
        </div>
        <div style="font-size:12px;color:#64748b;margin-top:6px;">
          · 아직 입금 전이시면 입금일을 비워두셔도 되며, 입금 후 아래 요청 내역에서 <strong>[입금정보 입력]</strong>으로 언제든 등록하실 수 있습니다.<br/>
          · 추후 반품으로 변경되어 반품 승인되면 개별입금 대기 내역은 자동으로 취소됩니다.
        </div>
      </div>
    ` : ''}
  `;
}

function renderQuoteRequestTable() {
  const isAdmin = state.user && state.user.role === '관리자';
  const thead = document.getElementById('qrItemsTableHead');
  const tbody = document.getElementById('qrItemsTableBody');
  const tfoot = document.getElementById('qrItemsTableFoot');
  if (!tbody) return;

  if (thead) {
    thead.innerHTML = isAdmin
      ? `<tr>
          <th class="center" style="width:46px;">No</th>
          <th>품명 (분류명)<span class="req">*</span></th>
          <th style="width:120px;">규격</th>
          <th class="num" style="width:88px;">주문수량</th>
          <th class="num" style="width:98px;">청구수량</th>
          <th class="num" style="width:130px;">적용단가(원)</th>
          <th class="num" style="width:130px;">합계금액(원)</th>
          <th class="center" style="width:66px;">삭제</th>
        </tr>`
      : `<tr>
          <th class="center" style="width:50px;">No</th>
          <th>품명 (분류명)<span class="req">*</span></th>
          <th style="width:130px;">규격</th>
          <th class="num" style="width:110px;">주문수량</th>
          <th class="num" style="width:130px;">최종 청구수량</th>
          <th class="center" style="width:70px;">삭제</th>
        </tr>`;
  }

  const colCount = isAdmin ? 8 : 6;
  if (!state.quoteReqItems.length) {
    tbody.innerHTML = `<tr><td colspan="${colCount}" class="center" style="padding:32px;color:#94a3b8;">표시할 품목이 없습니다. 다른 분기/학교를 선택하거나 '+ 품목 추가'를 눌러주세요.</td></tr>`;
    if (tfoot) {
      tfoot.innerHTML = isAdmin
        ? `<tr style="background:#f8fafc;font-weight:800;"><td colspan="3" class="center">합 계</td><td class="num">0개</td><td class="num" id="qrTotalQty">0개</td><td></td><td class="num" style="color:var(--primary);" id="qrTotalAmount">0원</td><td></td></tr>`
        : `<tr style="background:#f8fafc;font-weight:800;"><td colspan="3" class="center">합 계</td><td class="num">0개</td><td class="num" style="color:var(--primary);" id="qrTotalQty">0개</td><td></td></tr>`;
    }
    renderRemainderBox();
    return;
  }

  let totalOrdQty = 0;
  let totalQty = 0;
  let totalAmt = 0;
  tbody.innerHTML = state.quoteReqItems.map((it, idx) => {
    const ordQty = Math.max(0, Number(it.orderedQty ?? it.qty) || 0);
    const qty = Math.max(0, Number(it.qty) || 0);
    const price = Math.max(0, Number(it.unitPrice) || 0);
    const sub = qty * price;
    totalOrdQty += ordQty;
    totalQty += qty;
    totalAmt += sub;

    if (!isAdmin) {
      return `
        <tr>
          <td class="center">${idx + 1}</td>
          <td>
            <input type="text" class="form-control" style="padding:5px 8px;font-size:13px;font-weight:700;" value="${escapeHtmlAttr(it.name || '')}" placeholder="분류/품명 입력" oninput="updateQuoteReqRow(${idx}, 'name', this.value)" />
          </td>
          <td>
            <input type="text" class="form-control" style="padding:5px 8px;font-size:13px;" value="${escapeHtmlAttr(it.spec || '키트')}" placeholder="키트" oninput="updateQuoteReqRow(${idx}, 'spec', this.value)" />
          </td>
          <td class="num" style="color:#64748b;font-weight:600;">${fmt(ordQty)}개</td>
          <td class="num">
            <input type="number" class="form-control num" style="padding:5px 8px;font-size:14px;font-weight:800;color:var(--primary);" value="${qty}" min="0" oninput="updateQuoteReqRow(${idx}, 'qty', this.value)" />
          </td>
          <td class="center">
            <button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="removeQuoteReqRow(${idx})">삭제</button>
          </td>
        </tr>
      `;
    }

    return `
      <tr>
        <td class="center">${idx + 1}</td>
        <td>
          <input type="text" class="form-control" style="padding:5px 8px;font-size:13px;font-weight:700;" value="${escapeHtmlAttr(it.name || '')}" placeholder="분류/품명 입력" oninput="updateQuoteReqRow(${idx}, 'name', this.value)" />
        </td>
        <td>
          <input type="text" class="form-control" style="padding:5px 8px;font-size:13px;" value="${escapeHtmlAttr(it.spec || '키트')}" placeholder="키트" oninput="updateQuoteReqRow(${idx}, 'spec', this.value)" />
        </td>
        <td class="num" style="color:#64748b;">${fmt(ordQty)}개</td>
        <td class="num">
          <input type="number" class="form-control num" style="padding:5px 8px;font-size:13.5px;font-weight:700;" value="${qty}" min="0" oninput="updateQuoteReqRow(${idx}, 'qty', this.value)" />
        </td>
        <td class="num">
          <input type="number" class="form-control num" style="padding:5px 8px;font-size:13.5px;font-weight:700;" value="${price}" min="0" step="100" oninput="updateQuoteReqRow(${idx}, 'unitPrice', this.value)" />
        </td>
        <td class="num" id="qrRowSub_${idx}"><strong>${fmt(sub)}원</strong></td>
        <td class="center">
          <button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="removeQuoteReqRow(${idx})">삭제</button>
        </td>
      </tr>
    `;
  }).join('');

  if (tfoot) {
    tfoot.innerHTML = isAdmin
      ? `<tr style="background:#f8fafc;font-weight:800;"><td colspan="3" class="center">합 계</td><td class="num">${fmt(totalOrdQty)}개</td><td class="num" id="qrTotalQty">${fmt(totalQty)}개</td><td></td><td class="num" style="color:var(--primary);" id="qrTotalAmount">${fmt(totalAmt)}원</td><td></td></tr>`
      : `<tr style="background:#f8fafc;font-weight:800;"><td colspan="3" class="center">합 계</td><td class="num">${fmt(totalOrdQty)}개</td><td class="num" style="color:var(--primary);" id="qrTotalQty">${fmt(totalQty)}개</td><td></td></tr>`;
  }
  renderRemainderBox();
}

function updateQuoteReqRow(idx, field, val) {
  const row = state.quoteReqItems[idx];
  if (!row) return;
  if (field === 'qty' || field === 'unitPrice') {
    row[field] = Math.max(0, Number(val) || 0);
    const sub = (Number(row.qty) || 0) * (Number(row.unitPrice) || 0);
    const cell = document.getElementById(`qrRowSub_${idx}`);
    if (cell) cell.innerHTML = `<strong>${fmt(sub)}원</strong>`;
    let totalQty = 0, totalAmt = 0;
    state.quoteReqItems.forEach(it => {
      totalQty += Math.max(0, Number(it.qty) || 0);
      totalAmt += Math.max(0, Number(it.qty) || 0) * Math.max(0, Number(it.unitPrice) || 0);
    });
    const qtyEl = document.getElementById('qrTotalQty');
    if (qtyEl) qtyEl.textContent = `${fmt(totalQty)}개`;
    const amtEl = document.getElementById('qrTotalAmount');
    if (amtEl) amtEl.textContent = `${fmt(totalAmt)}원`;
    if (field === 'qty') renderRemainderBox();
  } else {
    row[field] = val;
  }
}

function addQuoteRequestBlankRow() {
  state.quoteReqItems.push({
    name: '',
    spec: '키트',
    orderedQty: 0,
    qty: 1,
    unitPrice: 85000
  });
  renderQuoteRequestTable();
}

function removeQuoteReqRow(idx) {
  state.quoteReqItems.splice(idx, 1);
  renderQuoteRequestTable();
}

function computeQuoteDiffs(quarter, orgName, editedItems) {
  const isAdmin = state.user && state.user.role === '관리자';
  const origItems = getOriginalAggregatedForQuote(quarter, orgName);
  const diffs = [];

  const origTotalQty = origItems.reduce((s, it) => s + (Number(it.orderedQty ?? it.qty) || 0), 0);
  const newTotalQty = editedItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);

  const usedOrigIdx = new Set();
  editedItems.forEach(ed => {
    const idx = origItems.findIndex((o, i) => !usedOrigIdx.has(i) && o.name === ed.name);
    if (idx === -1) {
      diffs.push(`· [추가] ${ed.name} (${ed.spec}): ${fmt(ed.qty)}개`);
    } else {
      usedOrigIdx.add(idx);
      const o = origItems[idx];
      const oQty = Number(o.orderedQty ?? o.qty) || 0;
      const partDiff = [];
      if (oQty !== ed.qty) {
        const dQty = ed.qty - oQty;
        partDiff.push(`수량 ${fmt(oQty)}개 → ${fmt(ed.qty)}개 (${dQty > 0 ? '+' : ''}${fmt(dQty)}개)`);
      }
      if (isAdmin && o.unitPrice !== ed.unitPrice) {
        partDiff.push(`단가 ${fmt(o.unitPrice)}원 → ${fmt(ed.unitPrice)}원`);
      }
      if (partDiff.length) {
        diffs.push(`· [변경] ${ed.name}: ${partDiff.join(', ')}`);
      }
    }
  });

  origItems.forEach((o, i) => {
    if (!usedOrigIdx.has(i)) {
      diffs.push(`· [제외] ${o.name}: 기존 주문 ${fmt(o.orderedQty ?? o.qty)}개 제외됨`);
    }
  });

  if (origTotalQty !== newTotalQty) {
    const diffQty = newTotalQty - origTotalQty;
    diffs.push(`▶ 전체 수량 차이: 주문 ${fmt(origTotalQty)}개 → 청구 ${fmt(newTotalQty)}개 (${diffQty > 0 ? '+' : ''}${fmt(diffQty)}개)`);
  }

  return diffs;
}

function openOfficialQuoteFromRequest() {
  const validItems = state.quoteReqItems.filter(it => String(it.name || '').trim() && (Number(it.qty) || 0) > 0);
  if (!validItems.length) {
    alert('견적서에 출력할 품목(품명 및 수량 1개 이상)이 없습니다.');
    return;
  }
  const quarter = document.getElementById('qrQuarterSelect')?.value || '1분기';
  const orgName = document.getElementById('qrOrgSelect')?.value || '';
  const rule = getSchoolRule(orgName);
  const recipient = (rule && rule.settlementType === '위탁-선공제' && rule.vendorName)
    ? rule.vendorName
    : ((orgName && orgName !== '자택(집)' && orgName !== '개인') ? orgName : `${state.user.name} 강사`);

  state.currentQuoteData = {
    docType: '견적서',
    quarter: quarter === 'ALL' ? '전체 분기' : quarter,
    orgName: orgName,
    recipient: recipient,
    date: todayStr(),
    items: validItems.map(it => ({
      name: it.name.trim(),
      spec: (it.spec || '키트').trim(),
      qty: Number(it.qty) || 0,
      unitPrice: Number(it.unitPrice) || 0,
      amount: (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)
    }))
  };

  const modalTitle = document.querySelector('#quoteModal .modal-title');
  if (modalTitle) modalTitle.textContent = '견적서 미리보기 및 PDF 발행';
  initQuoteModal();
}

async function submitQuoteRequestWithDiffCheck() {
  const isAdmin = state.user && state.user.role === '관리자';
  const validItems = state.quoteReqItems
    .filter(it => String(it.name || '').trim() && (Number(it.qty) || 0) > 0)
    .map(it => ({
      name: String(it.name || '').trim(),
      spec: String(it.spec || '키트').trim(),
      qty: Number(it.qty) || 0,
      unitPrice: Number(it.unitPrice) || 0,
      amount: (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)
    }));

  if (!validItems.length) {
    alert('견적 요청할 품목(품명 및 수량 1개 이상)을 입력해 주세요.');
    return;
  }

  const quarter = document.getElementById('qrQuarterSelect')?.value || '1분기';
  const orgName = document.getElementById('qrOrgSelect')?.value || '';
  const recipientEmail = isAdmin ? (document.getElementById('qrRecipientEmail')?.value || '').trim() : '';
  if (!orgName) {
    alert('학교(기관)를 선택해 주세요.');
    return;
  }

  const { remainderQty, remainderAmount } = getQuoteRemainderStats();
  const remainderMode = remainderQty > 0 ? (state.qrRemainderMode || '강사개별입금') : '없음';
  let depositorName = '';
  let depositDate = '';

  if (remainderQty > 0 && remainderMode === '강사개별입금') {
    depositorName = (document.getElementById('qrDepositorName')?.value || '').trim();
    depositDate = (document.getElementById('qrDepositDate')?.value || '').trim();
    if (!depositorName) {
      alert('강사 개별입금 선택 시 입금자명을 입력해 주세요.');
      document.getElementById('qrDepositorName')?.focus();
      return;
    }
  }

  const diffs = computeQuoteDiffs(quarter, orgName, validItems);
  if (remainderQty > 0) {
    diffs.push(
      remainderMode === '강사개별입금'
        ? `▶ 잔여 ${fmt(remainderQty)}개 처리: 강사 개별입금 (입금자: ${depositorName}${depositDate ? ' / 입금일: ' + depositDate : ''})`
        : `▶ 잔여 ${fmt(remainderQty)}개 처리: 반품 예정`
    );
  }
  const diffSummaryText = diffs.length ? diffs.join('\n') : '주문 내역과 동일 (차이 없음)';

  const qtrLabel = quarter === 'ALL' ? '전체 분기' : quarter;
  const confirmMsg = diffs.length > 0
    ? `⚠️ 주문 내역과 청구 수량에 아래 차이가 확인되었습니다:\n\n${diffSummaryText}\n\n이 내용으로 견적서를 요청하시겠습니까?`
    : `[${qtrLabel}] ${orgName} 견적서 승인을 요청하시겠습니까?\n(관리자 확인 후 학교/업체 담당자 이메일로 자동 발송됩니다.)`;

  if (!confirm(confirmMsg)) return;

  const recipient = (orgName && orgName !== '자택(집)' && orgName !== '개인') ? orgName : `${state.user.name} 강사`;
  const deptName = getQuoteDeptName(validItems, orgName, state.user.id);
  const defaultSubject = `${orgName} ${qtrLabel} ${deptName} 견적서 제출합니다.`.replace(/\s+/g, ' ').trim();

  const isEditing = Boolean(state.editingQuoteReqNo);
  const payload = {
    action: isEditing ? 'updateQuoteRequest' : 'submitQuoteRequest',
    reqNo: state.editingQuoteReqNo || '',
    submitterRole: state.user.role,
    userId: state.user.id,
    userName: state.user.name,
    quarter: qtrLabel,
    orgName: orgName,
    recipient: recipient,
    recipientEmail: recipientEmail,
    emailSubject: defaultSubject,
    items: validItems,
    diffSummary: diffSummaryText,
    remainderQty: remainderQty,
    remainderMode: remainderMode,
    remainderAmount: remainderAmount,
    depositorName: depositorName,
    depositDate: depositDate
  };

  const res = await apiCall(payload, isEditing ? '견적서 수정 내용 반영 중...' : '견적서 요청 등록 및 정산 연동 중...');
  alert(res.message);
  if (res.ok) {
    cancelEditQuoteRequest(true);
    await refreshAllData();
  }
}

function startEditQuoteRequest(reqNo) {
  const qr = state.quoteRequests.find(x => x.reqNo === reqNo);
  if (!qr) return;
  let items = [];
  try { items = JSON.parse(qr.itemsJson || '[]'); } catch (e) { items = []; }

  const qVal = (qr.quarter === '전체 분기') ? 'ALL' : (qr.quarter || '1분기');
  const origItems = getOriginalAggregatedForQuote(qVal, qr.orgName);
  const origQtyMap = {};
  origItems.forEach(o => { origQtyMap[o.name] = o.orderedQty ?? o.qty; });

  state.editingQuoteReqNo = qr.reqNo;
  state.qrRemainderMode = (qr.remainderMode && qr.remainderMode !== '없음') ? qr.remainderMode : '강사개별입금';

  const qSel = document.getElementById('qrQuarterSelect');
  if (qSel) qSel.value = qVal;
  const orgSel = document.getElementById('qrOrgSelect');
  if (orgSel) {
    if (![...orgSel.options].some(o => o.value === qr.orgName)) {
      const opt = document.createElement('option');
      opt.value = qr.orgName;
      opt.textContent = qr.orgName;
      orgSel.appendChild(opt);
    }
    orgSel.value = qr.orgName;
  }
  const emailEl = document.getElementById('qrRecipientEmail');
  if (emailEl) emailEl.value = qr.recipientEmail || '';

  state.quoteReqItems = items.map(it => ({
    name: it.name || '',
    spec: it.spec || '키트',
    orderedQty: origQtyMap[it.name] !== undefined ? origQtyMap[it.name] : (Number(it.qty) || 0),
    qty: Number(it.qty) || 0,
    unitPrice: Number(it.unitPrice) || 0
  }));

  const banner = document.getElementById('qrEditModeBanner');
  if (banner) {
    banner.style.display = 'block';
    banner.innerHTML = `✏️ <strong>견적서 수정 모드 (${qr.reqNo} · ${qr.orgName})</strong> — 수량 및 잔여처리를 수정한 뒤 <strong>'💾 견적서 수정 저장'</strong>을 눌러주세요.`;
  }
  const submitBtn = document.getElementById('qrSubmitBtn');
  if (submitBtn) submitBtn.textContent = '💾 견적서 수정 저장';
  const cancelBtn = document.getElementById('qrCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'inline-flex';

  renderQuoteRequestTable();
  const depNameEl = document.getElementById('qrDepositorName');
  if (depNameEl && qr.depositorName) depNameEl.value = qr.depositorName;
  const depDateEl = document.getElementById('qrDepositDate');
  if (depDateEl && qr.depositDate) depDateEl.value = qr.depositDate;

  document.getElementById('quoteReqTab')?.scrollIntoView({ behavior: 'smooth' });
}

function cancelEditQuoteRequest(skipReload = false) {
  const isAdmin = state.user && state.user.role === '관리자';
  state.editingQuoteReqNo = '';
  const banner = document.getElementById('qrEditModeBanner');
  if (banner) banner.style.display = 'none';
  const submitBtn = document.getElementById('qrSubmitBtn');
  if (submitBtn) submitBtn.textContent = isAdmin ? '📨 견적서 등록 (정산 자동연동)' : '📨 견적서 승인 요청하기';
  const cancelBtn = document.getElementById('qrCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (!skipReload) {
    loadQuoteRequestItems();
  }
}

function openInstructorDepositModal(reqNo) {
  const qr = state.quoteRequests.find(x => x.reqNo === reqNo);
  if (!qr) return;
  document.getElementById('depModalReqNo').value = qr.reqNo;
  document.getElementById('depModalInfo').innerHTML = `
    <strong>[${qr.quarter}] ${qr.orgName}</strong> · 잔여 수량 <strong>${fmt(qr.remainderQty)}개</strong> (강사 개별입금)<br/>
    <span style="color:#1e3a8a;font-size:12.5px;">🏦 입금 계좌: ${SUPPLIER.bank}</span>
  `;
  document.getElementById('depModalName').value = qr.depositorName || qr.userName || '';
  document.getElementById('depModalDate').value = qr.depositDate || todayStr();
  openModal('instructorDepositModal');
}

async function handleSaveInstructorDepositSubmit(e) {
  e.preventDefault();
  const reqNo = document.getElementById('depModalReqNo').value;
  const depositorName = document.getElementById('depModalName').value.trim();
  const depositDate = document.getElementById('depModalDate').value.trim();

  const res = await apiCall({
    action: 'updateInstructorDepositInfo',
    reqNo,
    depositorName,
    depositDate
  }, '입금자명 및 입금일 저장 중...');
  alert(res.message);
  if (res.ok) {
    closeModal('instructorDepositModal');
    await refreshAllData();
  }
}

async function deleteQuoteRequest(reqNo) {
  const qr = state.quoteRequests.find(x => x.reqNo === reqNo);
  if (!qr) return;
  if (!confirm(`[${qr.reqNo}] ${qr.orgName} 견적서 요청 내역을 삭제하시겠습니까?\n(연동된 입출금내역 항목도 함께 삭제됩니다.)`)) return;

  const res = await apiCall({
    action: 'deleteQuoteRequest',
    reqNo: reqNo,
    userId: state.user.id,
    role: state.user.role
  }, '견적서 요청 삭제 중...');
  alert(res.message);
  if (res.ok) {
    if (state.editingQuoteReqNo === reqNo) {
      cancelEditQuoteRequest(true);
    }
    await refreshAllData();
  }
}

function openQuoteFromRequestRecord(reqNo) {
  const qr = state.quoteRequests.find(x => x.reqNo === reqNo);
  if (!qr) return;
  let items = [];
  try { items = JSON.parse(qr.itemsJson || '[]'); } catch (e) { items = []; }
  state.currentQuoteData = {
    docType: '견적서',
    quarter: qr.quarter || '-',
    orgName: qr.orgName || '',
    recipient: qr.recipient || qr.orgName,
    date: (qr.reqDate || todayStr()).slice(0, 10),
    items: items.map(it => ({
      name: it.name,
      spec: it.spec || '키트',
      qty: Number(it.qty) || 0,
      unitPrice: Number(it.unitPrice) || 0,
      amount: (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)
    }))
  };
  const modalTitle = document.querySelector('#quoteModal .modal-title');
  if (modalTitle) modalTitle.textContent = `견적서 미리보기 (${qr.reqNo})`;
  initQuoteModal();
}

function getQuoteDeptName(items, orgName = '', userId = '') {
  if (orgName) {
    const matchedLoc = state.locations.find(l =>
      l.orgName === orgName && (!userId || l.userId === userId) && l.subject && l.subject !== '-'
    ) || state.locations.find(l => l.orgName === orgName && l.subject && l.subject !== '-');
    if (matchedLoc) {
      const s = String(matchedLoc.subject).trim();
      if (s === '로봇') return '로봇부';
      if (s === '코딩') return '코딩부';
      if (s === '기타') return '기타부';
    }
  }
  const hasRobot = (items || []).some(it => {
    const n = String(it.name || '').trim();
    return n.includes('프로보테크닉') || n.includes('커넥트');
  });
  return hasRobot ? '로봇부' : '코딩부';
}

function getDefaultQuoteEmailSubject(qr) {
  if (qr.emailSubject) return qr.emailSubject;
  let items = [];
  try { items = JSON.parse(qr.itemsJson || '[]'); } catch (e) { items = []; }
  const org = (qr.orgName || qr.recipient || '').trim();
  const qtr = (qr.quarter || '').trim();
  const dept = getQuoteDeptName(items, org, qr.userId || '');
  return `${org} ${qtr} ${dept} 견적서 제출합니다.`.replace(/\s+/g, ' ').trim();
}

async function adminApproveAndSendQuote(reqNo) {
  const qr = state.quoteRequests.find(x => x.reqNo === reqNo);
  if (!qr) return;
  const emailInput = document.getElementById(`qrAdminEmail_${reqNo}`);
  const subjInput = document.getElementById(`qrAdminSubject_${reqNo}`);
  const email = (emailInput ? emailInput.value : (qr.recipientEmail || '')).trim();
  const emailSubject = (subjInput ? subjInput.value : getDefaultQuoteEmailSubject(qr)).trim();

  if (!email || !email.includes('@')) {
    alert('발송할 담당자 이메일 주소를 입력해 주세요.');
    if (emailInput) emailInput.focus();
    return;
  }

  const actionLabel = qr.status === '승인완료' ? '메일 재발송' : '확인 및 메일 자동발송';
  const confirmMsg = `[${qr.reqNo}] ${qr.orgName} (${qr.settlementType || '직계약'}) 견적서 ${actionLabel}을 진행하시겠습니까?\n· 수신처: ${qr.recipient}\n· 합계금액: ${fmt(qr.totalAmount)}원\n· 수신 이메일: ${email}\n· 메일 제목: ${emailSubject}`;
  if (!confirm(confirmMsg)) return;

  const res = await apiCall({
    action: 'adminApproveQuoteRequest',
    reqNo: reqNo,
    recipientEmail: email,
    emailSubject: emailSubject,
    stampDataUri: STAMP_DATA_URI,
    manager: state.user.name
  }, '견적서 승인 및 PDF 첨부 메일 발송 중...');
  alert(res.message);
  if (res.ok) {
    await refreshAllData();
  }
}

function formatCleanDateTime(raw) {
  const s = String(raw || '').trim();
  if (!s) return '-';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 16);
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}`;
  }
  return s;
}

function renderQuoteRequestHistory() {
  const isAdmin = state.user && state.user.role === '관리자';
  const thead = document.getElementById('quoteReqHistoryHead');
  const tbody = document.getElementById('quoteReqHistoryBody');
  if (!tbody) return;

  if (thead) {
    thead.innerHTML = isAdmin
      ? `<tr>
          <th>요청번호</th>
          <th>요청일시</th>
          <th>강사명</th>
          <th>분기</th>
          <th>기관명 / 정산유형</th>
          <th>수신 이메일 · 제목</th>
          <th class="num">청구수량</th>
          <th class="num">합계금액</th>
          <th>잔여처리 / 차이내역</th>
          <th class="center">승인상태</th>
          <th class="center">견적서 / 확인·발송</th>
        </tr>`
      : `<tr>
          <th>요청번호</th>
          <th>요청일시</th>
          <th>분기</th>
          <th>학교 / 기관명</th>
          <th class="num">청구수량</th>
          <th>잔여 수량 처리 (입금자명·입금일)</th>
          <th class="center">처리상태</th>
          <th class="center">관리</th>
        </tr>`;
  }

  const colCount = isAdmin ? 11 : 8;
  const list = [...(state.quoteRequests || [])].reverse();
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="${colCount}" class="center" style="padding:28px;color:#94a3b8;">요청된 견적서 내역이 없습니다.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(qr => {
    const stBadge = qr.status === '승인완료' ? 'b-green' : (qr.status === '반려' ? 'b-red' : 'b-amber');
    let remHtml = '<span style="color:#64748b;font-size:12px;">잔여 없음</span>';
    if ((qr.remainderQty || 0) > 0) {
      if (qr.remainderMode === '강사개별입금') {
        remHtml = `<div style="font-size:12px;color:#1e3a8a;">
          <span class="badge-pill b-blue">개별입금 ${fmt(qr.remainderQty)}개</span><br/>
          입금자: <strong>${qr.depositorName || '미입력'}</strong> / 입금일: <strong>${qr.depositDate || '미입력'}</strong>
        </div>`;
      } else {
        remHtml = `<span class="badge-pill b-amber">반품예정 ${fmt(qr.remainderQty)}개</span>`;
      }
    }

    if (!isAdmin) {
      const depBtn = (qr.remainderQty > 0 && qr.remainderMode === '강사개별입금')
        ? `<button type="button" class="btn btn-sm btn-accent" onclick="openInstructorDepositModal('${qr.reqNo}')">💳 입금정보</button>`
        : '';
      const sentTag = qr.sentAt ? `<div style="font-size:11px;color:#16a34a;margin-top:3px;">메일발송완료</div>` : '';
      return `
        <tr>
          <td><strong>${qr.reqNo}</strong></td>
          <td style="font-size:12.5px;">${formatCleanDateTime(qr.reqDate)}</td>
          <td>${qr.quarter}</td>
          <td><strong>${qr.orgName}</strong></td>
          <td class="num"><strong>${fmt(qr.totalQty)}개</strong></td>
          <td>${remHtml}</td>
          <td class="center"><span class="badge-pill ${stBadge}">${qr.status}</span>${sentTag}</td>
          <td class="center" style="white-space:nowrap;">
            ${depBtn}
            <button type="button" class="btn btn-sm btn-outline" onclick="startEditQuoteRequest('${qr.reqNo}')">수정</button>
            <button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="deleteQuoteRequest('${qr.reqNo}')">삭제</button>
          </td>
        </tr>
      `;
    }

    const stType = qr.settlementType || '직계약';
    const stTypeCls = stType === '위탁-선공제' ? 'b-teal' : (stType === '위탁-후지급' ? 'b-amber' : 'b-blue');
    const diffHtml = (qr.diffSummary && qr.diffSummary !== '주문 내역과 동일 (차이 없음)')
      ? `<div style="color:#b45309;font-size:11.5px;white-space:pre-line;margin-top:4px;">${qr.diffSummary}</div>`
      : '';

    const defaultSubj = getDefaultQuoteEmailSubject(qr);
    const emailCellHtml = `<div style="display:flex;flex-direction:column;gap:4px;min-width:210px;">
       <input type="email" id="qrAdminEmail_${qr.reqNo}" class="form-control" style="padding:4px 7px;font-size:12.5px;" value="${escapeHtmlAttr(qr.recipientEmail || '')}" placeholder="담당자 이메일 입력" />
       <input type="text" id="qrAdminSubject_${qr.reqNo}" class="form-control" style="padding:4px 7px;font-size:12px;color:#1e3a8a;background:#f8fafc;" value="${escapeHtmlAttr(defaultSubj)}" placeholder="이메일 제목 입력" title="발송될 이메일 제목 수정" />
     </div>`;

    const adminActionBtn = qr.status !== '승인완료'
      ? `<button type="button" class="btn btn-sm btn-accent" onclick="adminApproveAndSendQuote('${qr.reqNo}')">✅ 확인·메일발송</button>`
      : `<button type="button" class="btn btn-sm btn-primary" onclick="adminApproveAndSendQuote('${qr.reqNo}')">📧 재발송</button>`;
    const sentInfoHtml = qr.sentAt
      ? `<div style="font-size:11px;color:#16a34a;margin-top:3px;">발송완료 (${formatCleanDateTime(qr.sentAt)})</div>`
      : '';

    return `
      <tr>
        <td><strong>${qr.reqNo}</strong></td>
        <td style="font-size:12.5px;">${formatCleanDateTime(qr.reqDate)}</td>
        <td>${qr.userName}</td>
        <td>${qr.quarter}</td>
        <td>
          <strong>${qr.orgName}</strong>
          <div style="margin-top:3px;"><span class="badge-pill ${stTypeCls}">${stType}</span>${qr.vendorName ? ` <span style="font-size:11.5px;color:#475569;">(${qr.vendorName})</span>` : ''}</div>
        </td>
        <td>${emailCellHtml}</td>
        <td class="num">${fmt(qr.totalQty)}개</td>
        <td class="num"><strong>${fmt(qr.totalAmount)}원</strong></td>
        <td>${remHtml}${diffHtml}</td>
        <td class="center"><span class="badge-pill ${stBadge}">${qr.status}</span></td>
        <td class="center" style="white-space:nowrap;">
          <button type="button" class="btn btn-sm btn-outline" onclick="openQuoteFromRequestRecord('${qr.reqNo}')">견적서</button>
          <button type="button" class="btn btn-sm btn-outline" onclick="startEditQuoteRequest('${qr.reqNo}')">수정</button>
          <button type="button" class="btn btn-sm btn-outline" style="color:#dc2626;" onclick="deleteQuoteRequest('${qr.reqNo}')">삭제</button>
          ${adminActionBtn}
          ${sentInfoHtml}
        </td>
      </tr>
    `;
  }).join('');
}
