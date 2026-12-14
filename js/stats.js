// ==================== 6. 강사별 · 학교(기관)별 · 교구별 현황 ====================
function resetStatsFilter() {
  document.getElementById('statsStartDate').value = '';
  document.getElementById('statsEndDate').value = '';
  document.getElementById('statsStatusFilter').value = 'VALID';
  renderStats();
}

function switchStatsSub(sub) {
  state.statsSubTab = sub;
  document.querySelectorAll('[data-stat-sub]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.statSub === sub);
  });
  renderStats();
}

function toggleOrgItemSort(key) {
  if (state.statsOrgSortKey === key) {
    state.statsOrgSortDir = state.statsOrgSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    state.statsOrgSortKey = key;
    state.statsOrgSortDir = (key === 'orderQty' || key === 'returnQty' || key === 'netQty' || key === 'netAmt' || key === 'unitPrice') ? 'desc' : 'asc';
  }
  renderStats();
}

function resetOrgItemFilters() {
  state.statsOrgTypeFilter = 'ALL';
  state.statsOrgQuarterFilter = 'ALL';
  state.statsOrgInstructorFilter = 'ALL';
  state.statsOrgFilter = 'ALL';
  state.statsOrgCatFilter = 'ALL';
  state.statsOrgSearch = '';
  renderStats();
}

function getFilteredOrdersForStats() {
  const sDate = document.getElementById('statsStartDate').value;
  const eDate = document.getElementById('statsEndDate').value;
  const mode = document.getElementById('statsStatusFilter').value;

  return state.orders.filter(o => {
    if (o.status === '취소') return false;
    if (mode === 'DONE' && o.status !== '출고완료' && o.status !== '반품완료') return false;
    const d = (o.orderDate || '').slice(0, 10);
    if (sDate && d < sDate) return false;
    if (eDate && d > eDate) return false;
    return true;
  });
}

function renderStats() {
  const filtered = getFilteredOrdersForStats();

  let orderQty = 0, returnQty = 0, orderAmt = 0, returnAmt = 0;
  filtered.forEach(o => {
    if (o.tradeType === '주문') {
      orderQty += o.qty;
      orderAmt += o.amount;
    } else {
      returnQty += o.qty;
      returnAmt += o.amount;
    }
  });

  document.getElementById('kpiNetQty').textContent = `${fmt(orderQty - returnQty)}개`;
  document.getElementById('kpiOrderAmt').textContent = `${fmt(orderAmt)}원`;
  document.getElementById('kpiReturnAmt').textContent = `${fmt(returnAmt)}원`;
  document.getElementById('kpiNetAmt').textContent = `${fmt(orderAmt - returnAmt)}원`;

  const container = document.getElementById('statsTableContainer');
  const sub = state.statsSubTab;

  if (sub === 'instructor') {
    const map = {};
    filtered.forEach(o => {
      const key = o.userId || o.userName;
      if (!map[key]) map[key] = { userId: o.userId, userName: o.userName, orderQty: 0, returnQty: 0, orderAmt: 0, returnAmt: 0, paidAmt: 0 };
      if (o.tradeType === '주문') { map[key].orderQty += o.qty; map[key].orderAmt += o.amount; }
      else { map[key].returnQty += o.qty; map[key].returnAmt += o.amount; }
    });
    // 입금 내역 연결 (관리자일 경우 미수금 계산)
    state.transactions.forEach(tx => {
      if (tx.type === '입금') {
        const hit = Object.values(map).find(m => m.userName === tx.targetName);
        if (hit) hit.paidAmt += tx.amount;
      }
    });
    const rows = Object.values(map);
    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>강사명</th>
            <th>아이디</th>
            <th class="num">주문수량</th>
            <th class="num">반품수량</th>
            <th class="num">순출고수량</th>
            <th class="num">주문금액</th>
            <th class="num">반품금액</th>
            <th class="num">순정산금액</th>
            ${state.user.role === '관리자' ? '<th class="num">입금액</th><th class="num">잔여미수금</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(r => {
            const netAmt = r.orderAmt - r.returnAmt;
            const unpaid = netAmt - r.paidAmt;
            return `
              <tr>
                <td><strong>${r.userName}</strong></td>
                <td>${r.userId}</td>
                <td class="num">${fmt(r.orderQty)}</td>
                <td class="num" style="color:var(--danger);">${fmt(r.returnQty)}</td>
                <td class="num"><strong>${fmt(r.orderQty - r.returnQty)}</strong></td>
                <td class="num">${fmt(r.orderAmt)}원</td>
                <td class="num" style="color:var(--danger);">${fmt(r.returnAmt)}원</td>
                <td class="num"><strong>${fmt(netAmt)}원</strong></td>
                ${state.user.role === '관리자' ? `<td class="num" style="color:var(--success);">${fmt(r.paidAmt)}원</td><td class="num" style="color:${unpaid > 0 ? 'var(--danger)' : '#64748b'};"><strong>${fmt(unpaid)}원</strong></td>` : ''}
              </tr>
            `;
          }).join('') : '<tr><td colspan="10" class="center" style="padding:28px;color:#94a3b8;">집계 데이터가 없습니다.</td></tr>'}
        </tbody>
      </table>
    `;
  } else if (sub === 'org') {
    const map = {};
    filtered.forEach(o => {
      const key = `${o.orgType}|${o.orgName}`;
      if (!map[key]) map[key] = { orgType: o.orgType, orgName: o.orgName, instructors: new Set(), orderQty: 0, returnQty: 0, orderAmt: 0, returnAmt: 0 };
      map[key].instructors.add(o.userName);
      if (o.tradeType === '주문') { map[key].orderQty += o.qty; map[key].orderAmt += o.amount; }
      else { map[key].returnQty += o.qty; map[key].returnAmt += o.amount; }
    });
    const rows = Object.values(map);
    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>구분</th>
            <th>학교 / 기관명</th>
            <th>출강 강사</th>
            <th class="num">주문수량</th>
            <th class="num">반품수량</th>
            <th class="num">순수량</th>
            <th class="num">주문금액</th>
            <th class="num">반품금액</th>
            <th class="num">순합계금액</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(r => `
            <tr>
              <td><span class="badge-pill b-blue">${r.orgType}</span></td>
              <td><strong>${r.orgName}</strong></td>
              <td>${[...r.instructors].join(', ')}</td>
              <td class="num">${fmt(r.orderQty)}</td>
              <td class="num" style="color:var(--danger);">${fmt(r.returnQty)}</td>
              <td class="num"><strong>${fmt(r.orderQty - r.returnQty)}</strong></td>
              <td class="num">${fmt(r.orderAmt)}원</td>
              <td class="num" style="color:var(--danger);">${fmt(r.returnAmt)}원</td>
              <td class="num"><strong>${fmt(r.orderAmt - r.returnAmt)}원</strong></td>
            </tr>
          `).join('') : '<tr><td colspan="9" class="center" style="padding:28px;color:#94a3b8;">집계 데이터가 없습니다.</td></tr>'}
        </tbody>
      </table>
    `;
  } else if (sub === 'orgItem') {
    const isAdmin = state.user && state.user.role === '관리자';

    // Extract distinct option lists from period/status-filtered orders
    const allTypes = [...new Set(filtered.map(o => o.orgType).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko-KR'));
    const allQuarters = [...new Set(filtered.map(o => o.quarter || inferQuarterFromOrder(o)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko-KR'));
    const allInstructors = [...new Set(filtered.map(o => o.userName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko-KR'));
    const allCats = [...new Set(filtered.map(o => o.category).filter(Boolean))].sort((a, b) => {
      const ia = CAT_ORDER.indexOf(a);
      const ib = CAT_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    const allOrgs = [...new Set(
      filtered
        .filter(o => {
          if (state.statsOrgTypeFilter !== 'ALL' && o.orgType !== state.statsOrgTypeFilter) return false;
          const qtr = o.quarter || inferQuarterFromOrder(o);
          if (state.statsOrgQuarterFilter !== 'ALL' && qtr !== state.statsOrgQuarterFilter) return false;
          if (state.statsOrgInstructorFilter !== 'ALL' && o.userName !== state.statsOrgInstructorFilter) return false;
          return true;
        })
        .map(o => o.orgName)
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, 'ko-KR'));

    if (state.statsOrgTypeFilter !== 'ALL' && !allTypes.includes(state.statsOrgTypeFilter)) state.statsOrgTypeFilter = 'ALL';
    if (state.statsOrgQuarterFilter !== 'ALL' && !allQuarters.includes(state.statsOrgQuarterFilter)) state.statsOrgQuarterFilter = 'ALL';
    if (state.statsOrgInstructorFilter !== 'ALL' && !allInstructors.includes(state.statsOrgInstructorFilter)) state.statsOrgInstructorFilter = 'ALL';
    if (state.statsOrgCatFilter !== 'ALL' && !allCats.includes(state.statsOrgCatFilter)) state.statsOrgCatFilter = 'ALL';
    if (state.statsOrgFilter !== 'ALL' && !allOrgs.includes(state.statsOrgFilter)) state.statsOrgFilter = 'ALL';

    const qOrg = (state.statsOrgSearch || '').trim().toLowerCase();

    const map = {};
    filtered.forEach(o => {
      const qtr = o.quarter || inferQuarterFromOrder(o);
      if (state.statsOrgTypeFilter !== 'ALL' && o.orgType !== state.statsOrgTypeFilter) return;
      if (state.statsOrgQuarterFilter !== 'ALL' && qtr !== state.statsOrgQuarterFilter) return;
      if (state.statsOrgInstructorFilter !== 'ALL' && o.userName !== state.statsOrgInstructorFilter) return;
      if (state.statsOrgFilter !== 'ALL' && o.orgName !== state.statsOrgFilter) return;
      if (state.statsOrgCatFilter !== 'ALL' && o.category !== state.statsOrgCatFilter) return;

      if (qOrg) {
        const hay = `${o.orgType} ${o.orgName} ${o.userName} ${o.category} ${o.itemCode} ${o.itemName} ${qtr}`.toLowerCase();
        if (!hay.includes(qOrg)) return;
      }
      const key = `${o.orgType}|${o.orgName}|${o.itemCode}|${o.unitPrice}`;
      if (!map[key]) {
        map[key] = {
          orgType: o.orgType,
          orgName: o.orgName,
          instructors: new Set(),
          quarters: new Set(),
          code: o.itemCode,
          category: o.category,
          itemName: o.itemName,
          unitPrice: o.unitPrice,
          orderQty: 0,
          returnQty: 0,
          orderAmt: 0,
          returnAmt: 0
        };
      }
      if (o.userName) map[key].instructors.add(o.userName);
      if (qtr) map[key].quarters.add(qtr);
      if (o.tradeType === '주문') {
        map[key].orderQty += o.qty;
        map[key].orderAmt += o.amount;
      } else {
        map[key].returnQty += o.qty;
        map[key].returnAmt += o.amount;
      }
    });

    const sortKey = state.statsOrgSortKey || 'orgName';
    const sortMult = state.statsOrgSortDir === 'desc' ? -1 : 1;

    const rows = Object.values(map).sort((a, b) => {
      if (sortKey === 'unitPrice') return (a.unitPrice - b.unitPrice) * sortMult;
      if (sortKey === 'orderQty') return (a.orderQty - b.orderQty) * sortMult;
      if (sortKey === 'returnQty') return (a.returnQty - b.returnQty) * sortMult;
      if (sortKey === 'netQty') return ((a.orderQty - a.returnQty) - (b.orderQty - b.returnQty)) * sortMult;
      if (sortKey === 'netAmt') return ((a.orderAmt - a.returnAmt) - (b.orderAmt - b.returnAmt)) * sortMult;
      if (sortKey === 'orgType') {
        const c = String(a.orgType || '').localeCompare(String(b.orgType || ''), 'ko-KR') * sortMult;
        if (c !== 0) return c;
      }
      if (sortKey === 'instructor') {
        const ia = [...a.instructors].join(', ');
        const ib = [...b.instructors].join(', ');
        const c = ia.localeCompare(ib, 'ko-KR') * sortMult;
        if (c !== 0) return c;
      }
      if (sortKey === 'quarter') {
        const qa = [...a.quarters].join(', ');
        const qb = [...b.quarters].join(', ');
        const c = qa.localeCompare(qb, 'ko-KR') * sortMult;
        if (c !== 0) return c;
      }
      if (sortKey === 'category') {
        const c = String(a.category || '').localeCompare(String(b.category || ''), 'ko-KR') * sortMult;
        if (c !== 0) return c;
      }
      if (sortKey === 'itemName') {
        const c = String(a.itemName || '').localeCompare(String(b.itemName || ''), 'ko-KR', { numeric: true }) * sortMult;
        if (c !== 0) return c;
      }
      const orgCmp = String(a.orgName || '').localeCompare(String(b.orgName || ''), 'ko-KR') * (sortKey === 'orgName' ? sortMult : 1);
      if (orgCmp !== 0) return orgCmp;
      const catCmp = String(a.category || '').localeCompare(String(b.category || ''), 'ko-KR');
      if (catCmp !== 0) return catCmp;
      return String(a.itemName || '').localeCompare(String(b.itemName || ''), 'ko-KR', { numeric: true });
    });

    let sumOrdQty = 0, sumRetQty = 0, sumNetQty = 0, sumNetAmt = 0;
    rows.forEach(r => {
      sumOrdQty += r.orderQty;
      sumRetQty += r.returnQty;
      sumNetQty += (r.orderQty - r.returnQty);
      sumNetAmt += (r.orderAmt - r.returnAmt);
    });

    const sortArrow = (k) => {
      if (sortKey !== k) return '<span style="color:#cbd5e1;font-size:11px;margin-left:3px;">⇅</span>';
      return state.statsOrgSortDir === 'asc'
        ? '<span style="color:var(--primary);font-size:11px;margin-left:3px;">▲</span>'
        : '<span style="color:var(--primary);font-size:11px;margin-left:3px;">▼</span>';
    };

    const hasActiveFilter = (
      state.statsOrgTypeFilter !== 'ALL' ||
      state.statsOrgQuarterFilter !== 'ALL' ||
      state.statsOrgInstructorFilter !== 'ALL' ||
      state.statsOrgFilter !== 'ALL' ||
      state.statsOrgCatFilter !== 'ALL' ||
      qOrg !== ''
    );

    container.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;background:#f8fafc;padding:10px 12px;border-radius:8px;border:1px solid var(--border);">
        <select class="form-control" style="width:auto;min-width:105px;padding:6px 10px;font-size:13px;font-weight:600;" onchange="state.statsOrgTypeFilter = this.value; renderStats();" title="구분 필터">
          <option value="ALL" ${state.statsOrgTypeFilter === 'ALL' ? 'selected' : ''}>구분: 전체</option>
          ${allTypes.map(t => `<option value="${t.replace(/"/g, '&quot;')}" ${state.statsOrgTypeFilter === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>

        <select class="form-control" style="width:auto;min-width:110px;padding:6px 10px;font-size:13px;font-weight:600;" onchange="state.statsOrgQuarterFilter = this.value; renderStats();" title="분기 필터">
          <option value="ALL" ${state.statsOrgQuarterFilter === 'ALL' ? 'selected' : ''}>분기: 전체</option>
          ${allQuarters.map(q => `<option value="${q.replace(/"/g, '&quot;')}" ${state.statsOrgQuarterFilter === q ? 'selected' : ''}>${q}</option>`).join('')}
        </select>

        <select class="form-control" style="width:auto;min-width:175px;padding:6px 10px;font-size:13px;font-weight:700;color:var(--primary-dark);" onchange="state.statsOrgFilter = this.value; renderStats();" title="학교/기관 선택">
          <option value="ALL" ${state.statsOrgFilter === 'ALL' ? 'selected' : ''}>🏫 학교/기관: 전체 (${allOrgs.length}곳)</option>
          ${allOrgs.map(name => `<option value="${name.replace(/"/g, '&quot;')}" ${state.statsOrgFilter === name ? 'selected' : ''}>${name}</option>`).join('')}
        </select>

        ${isAdmin ? `
        <select class="form-control" style="width:auto;min-width:125px;padding:6px 10px;font-size:13px;font-weight:600;" onchange="state.statsOrgInstructorFilter = this.value; renderStats();" title="강사 필터">
          <option value="ALL" ${state.statsOrgInstructorFilter === 'ALL' ? 'selected' : ''}>👨‍🏫 강사: 전체</option>
          ${allInstructors.map(inst => `<option value="${inst.replace(/"/g, '&quot;')}" ${state.statsOrgInstructorFilter === inst ? 'selected' : ''}>${inst}</option>`).join('')}
        </select>` : ''}

        <select class="form-control" style="width:auto;min-width:135px;padding:6px 10px;font-size:13px;font-weight:600;" onchange="state.statsOrgCatFilter = this.value; renderStats();" title="카테고리 필터">
          <option value="ALL" ${state.statsOrgCatFilter === 'ALL' ? 'selected' : ''}>🤖 카테고리: 전체</option>
          ${allCats.map(cat => `<option value="${cat.replace(/"/g, '&quot;')}" ${state.statsOrgCatFilter === cat ? 'selected' : ''}>${cat}</option>`).join('')}
        </select>

        <input type="text" class="form-control" style="width:200px;padding:6px 10px;font-size:13px;" value="${(state.statsOrgSearch || '').replace(/"/g, '&quot;')}" placeholder="교구 품명·코드 검색..." oninput="state.statsOrgSearch = this.value; renderStats();" />

        ${hasActiveFilter ? `<button type="button" class="btn btn-sm btn-outline" style="background:#fff;color:#dc2626;border-color:#fca5a5;" onclick="resetOrgItemFilters()">필터 초기화</button>` : ''}

        <span style="margin-left:auto;font-size:12.5px;color:var(--muted);">총 <strong>${rows.length}건</strong> · 순출고 <strong>${fmt(sumNetQty)}개</strong></span>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('orgType')">구분${sortArrow('orgType')}</th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('orgName')">학교 / 기관명${sortArrow('orgName')}</th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('instructor')">출강 강사${sortArrow('instructor')}</th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('quarter')">분기${sortArrow('quarter')}</th>
            <th style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('category')">카테고리${sortArrow('category')}</th>
            ${isAdmin ? '<th>품목코드</th>' : ''}
            <th style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('itemName')">교구 품명${sortArrow('itemName')}</th>
            <th class="num" style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('unitPrice')">단가${sortArrow('unitPrice')}</th>
            <th class="num" style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('orderQty')">주문수량${sortArrow('orderQty')}</th>
            <th class="num" style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('returnQty')">반품수량${sortArrow('returnQty')}</th>
            <th class="num" style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('netQty')">순출고수량${sortArrow('netQty')}</th>
            <th class="num" style="cursor:pointer;user-select:none;" onclick="toggleOrgItemSort('netAmt')">순합계금액${sortArrow('netAmt')}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(r => `
            <tr>
              <td><span class="badge-pill b-blue">${r.orgType}</span></td>
              <td><strong>${r.orgName}</strong></td>
              <td>${[...r.instructors].join(', ')}</td>
              <td>${[...r.quarters].join(', ') || '-'}</td>
              <td>${r.category}</td>
              ${isAdmin ? `<td>${r.code}</td>` : ''}
              <td><strong>${r.itemName}</strong></td>
              <td class="num">${fmt(r.unitPrice)}원</td>
              <td class="num">${fmt(r.orderQty)}</td>
              <td class="num" style="color:var(--danger);">${fmt(r.returnQty)}</td>
              <td class="num"><strong>${fmt(r.orderQty - r.returnQty)}</strong></td>
              <td class="num"><strong>${fmt(r.orderAmt - r.returnAmt)}원</strong></td>
            </tr>
          `).join('') : `<tr><td colspan="${isAdmin ? 12 : 11}" class="center" style="padding:28px;color:#94a3b8;">조회된 학교별·교구별 출고 내역이 없습니다.</td></tr>`}
        </tbody>
        ${rows.length ? `
        <tfoot>
          <tr style="background:#f1f5f9;font-weight:800;">
            <td colspan="${isAdmin ? 8 : 7}" class="center">조회 결과 합계</td>
            <td class="num">${fmt(sumOrdQty)}</td>
            <td class="num" style="color:var(--danger);">${fmt(sumRetQty)}</td>
            <td class="num">${fmt(sumNetQty)}</td>
            <td class="num" style="color:var(--primary);">${fmt(sumNetAmt)}원</td>
          </tr>
        </tfoot>` : ''}
      </table>
    `;
  } else if (sub === 'quoteDiff') {
    const qList = [...(state.quoteRequests || [])].reverse();
    const rows = [];
    qList.forEach(qr => {
      let qItems = [];
      try { qItems = JSON.parse(qr.itemsJson || '[]'); } catch (e) { qItems = []; }
      const origOrders = state.orders.filter(o => {
        if (o.status === '취소' || o.tradeType !== '주문') return false;
        if (o.orgName !== qr.orgName) return false;
        if (qr.userId && o.userId !== qr.userId) return false;
        if (qr.quarter && qr.quarter !== '전체 분기' && inferQuarterFromOrder(o) !== qr.quarter) return false;
        return true;
      });

      const catSet = new Set([
        ...qItems.map(i => String(i.name || '').trim()),
        ...origOrders.map(o => String(o.category || '기타교구').trim())
      ]);

      catSet.forEach(catName => {
        if (!catName) return;
        const ordMatched = origOrders.filter(o => String(o.category || '기타교구').trim() === catName);
        const qMatched = qItems.filter(i => String(i.name || '').trim() === catName);
        const ordQty = ordMatched.reduce((s, o) => s + (Number(o.qty) || 0), 0);
        const ordAmt = ordMatched.reduce((s, o) => s + (Number(o.amount) || 0), 0);
        const estQty = qMatched.reduce((s, i) => s + (Number(i.qty) || 0), 0);
        const estAmt = qMatched.reduce((s, i) => s + ((Number(i.qty) || 0) * (Number(i.unitPrice) || 0)), 0);
        rows.push({
          reqNo: qr.reqNo,
          quarter: qr.quarter,
          userName: qr.userName,
          orgName: qr.orgName,
          catName,
          ordQty,
          estQty,
          diffQty: estQty - ordQty,
          ordAmt,
          estAmt,
          diffAmt: estAmt - ordAmt,
          status: qr.status
        });
      });
    });

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>견적번호</th>
            <th>분기</th>
            <th>강사명</th>
            <th>학교 / 기관명</th>
            <th>분류(품목)</th>
            <th class="num">실제 주문수량</th>
            <th class="num">견적 수량</th>
            <th class="num">수량 차이 (견적-주문)</th>
            <th class="num">주문금액</th>
            <th class="num">견적금액</th>
            <th class="num">금액 차이</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(r => {
            const diffColor = r.diffQty === 0 ? '#64748b' : (r.diffQty > 0 ? '#16a34a' : '#dc2626');
            const amtColor = r.diffAmt === 0 ? '#64748b' : (r.diffAmt > 0 ? '#16a34a' : '#dc2626');
            return `
              <tr>
                <td><strong>${r.reqNo}</strong></td>
                <td>${r.quarter}</td>
                <td>${r.userName}</td>
                <td><strong>${r.orgName}</strong></td>
                <td>${r.catName}</td>
                <td class="num">${fmt(r.ordQty)}개</td>
                <td class="num">${fmt(r.estQty)}개</td>
                <td class="num" style="color:${diffColor};"><strong>${r.diffQty > 0 ? '+' : ''}${fmt(r.diffQty)}개</strong></td>
                <td class="num">${fmt(r.ordAmt)}원</td>
                <td class="num">${fmt(r.estAmt)}원</td>
                <td class="num" style="color:${amtColor};"><strong>${r.diffAmt > 0 ? '+' : ''}${fmt(r.diffAmt)}원</strong></td>
              </tr>
            `;
          }).join('') : '<tr><td colspan="11" class="center" style="padding:28px;color:#94a3b8;">비교할 견적 요청 내역이 없습니다.</td></tr>'}
        </tbody>
      </table>
    `;
  } else {
    const map = {};
    filtered.forEach(o => {
      const key = o.itemCode;
      if (!map[key]) {
        const prod = state.products.find(p => p.code === key);
        map[key] = { code: key, category: o.category, name: o.itemName, unitPrice: o.unitPrice, orderQty: 0, returnQty: 0, orderAmt: 0, returnAmt: 0, stock: prod ? prod.stock : '-' };
      }
      if (o.tradeType === '주문') { map[key].orderQty += o.qty; map[key].orderAmt += o.amount; }
      else { map[key].returnQty += o.qty; map[key].returnAmt += o.amount; }
    });
    const isAdmin = state.user && state.user.role === '관리자';
    const rows = Object.values(map).sort((a, b) => (b.orderQty - b.returnQty) - (a.orderQty - a.returnQty));
    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            ${isAdmin ? '<th>품목코드</th>' : ''}
            <th>카테고리</th>
            <th>품명</th>
            <th class="num">단가</th>
            <th class="num">주문수량</th>
            <th class="num">반품수량</th>
            <th class="num">순출고수량</th>
            <th class="num">순합계금액</th>
            ${isAdmin ? '<th class="num">현재재고</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(r => `
            <tr>
              ${isAdmin ? `<td>${r.code}</td>` : ''}
              <td>${r.category}</td>
              <td><strong>${r.name}</strong></td>
              <td class="num">${fmt(r.unitPrice)}원</td>
              <td class="num">${fmt(r.orderQty)}</td>
              <td class="num" style="color:var(--danger);">${fmt(r.returnQty)}</td>
              <td class="num"><strong>${fmt(r.orderQty - r.returnQty)}</strong></td>
              <td class="num"><strong>${fmt(r.orderAmt - r.returnAmt)}원</strong></td>
              ${isAdmin ? `<td class="num">${r.stock}</td>` : ''}
            </tr>
          `).join('') : '<tr><td colspan="9" class="center" style="padding:28px;color:#94a3b8;">집계 데이터가 없습니다.</td></tr>'}
        </tbody>
      </table>
    `;
  }
}

function exportCurrentStatsCSV() {
  const table = document.querySelector('#statsTableContainer table');
  if (!table) return;
  const rows = [...table.querySelectorAll('tr')].map(tr =>
    [...tr.querySelectorAll('th, td')].map(td => `"${td.innerText.replace(/"/g, '""')}"`).join(',')
  );
  const csv = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `도담교육_현황집계_${state.statsSubTab}_${todayStr()}.csv`;
  a.click();
}

