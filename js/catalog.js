// ==================== 2. 교구 카탈로그 & 주문/반품 장바구니 ====================
function toggleMobileCart(open) {
  const col = document.getElementById('cartColumn');
  const bg = document.getElementById('mobileCartBackdrop');
  if (!col || !bg) return;
  if (open) {
    col.classList.add('mobile-open');
    bg.classList.add('show');
  } else {
    col.classList.remove('mobile-open');
    bg.classList.remove('show');
  }
}

function setViewMode(mode) {
  state.viewMode = mode;
  document.getElementById('btnViewList').classList.toggle('active', mode === 'list');
  document.getElementById('btnViewTile').classList.toggle('active', mode === 'tile');
  renderProducts();
}

function updateProductCardQtyUI(code, qty) {
  const safeQty = Math.max(0, Number(qty) || 0);
  const input = document.getElementById(`qty_${code}`);
  if (input) input.value = safeQty;

  const container = document.getElementById('productGrid');
  if (!container) return;

  const escaped = (window.CSS && CSS.escape) ? CSS.escape(code) : code.replace(/"/g, '\\"');
  const card = container.querySelector(`[data-code="${escaped}"]`);
  if (card) card.classList.toggle('in-cart', safeQty > 0);

  const stepper = container.querySelector(`[data-stepper="${escaped}"]`);
  if (stepper) stepper.classList.toggle('has-qty', safeQty > 0);
}

function resetAllProductCardQtyUI() {
  const container = document.getElementById('productGrid');
  if (!container) return;
  container.querySelectorAll('.in-cart').forEach(el => el.classList.remove('in-cart'));
  container.querySelectorAll('.stepper.has-qty').forEach(el => el.classList.remove('has-qty'));
  container.querySelectorAll('input[id^="qty_"]').forEach(el => { el.value = 0; });
}

function changeCardQty(code, delta) {
  const existing = state.cart.find(c => c.code === code);
  const curQty = existing ? existing.qty : 0;
  const nextQty = Math.max(0, curQty + delta);
  setCardQty(code, nextQty);
}

function setCardQty(code, rawVal) {
  const prod = state.products.find(p => p.code === code);
  if (!prod) return;
  const parsed = parseInt(rawVal, 10);
  const nextQty = isNaN(parsed) ? 0 : Math.max(0, parsed);

  if (nextQty <= 0) {
    state.cart = state.cart.filter(c => c.code !== code);
    if (!state.cart.length) {
      state.lastAddedText = '담긴 교구 없음';
    }
  } else {
    const existing = state.cart.find(c => c.code === code);
    if (existing) {
      existing.qty = nextQty;
    } else {
      state.cart.push({
        code: prod.code,
        category: prod.category,
        group: prod.group,
        name: prod.name,
        imageUrl: prod.imageUrl || '',
        price: getAppliedPrice(prod),
        qty: nextQty
      });
    }
    state.lastAddedText = `방금: ${prod.name} (${nextQty}개)`;
    const mBar = document.getElementById('mobileCartBar');
    if (mBar) {
      mBar.classList.remove('pulse');
      void mBar.offsetWidth;
      mBar.classList.add('pulse');
    }
  }
  renderCart();
  updateProductCardQtyUI(code, nextQty);
}

function getProductMajor(p) {
  if (p.major === '로봇' || p.major === '코딩') return p.major;
  return ROBOT_CATS.includes(p.category) ? '로봇' : '코딩';
}

function getAppliedPrice(p) {
  if (!state.user) return Number(p.price) || 0;
  if (state.user.role === '관리자') {
    if (state.adminPriceMode === '도담강사') return Number(p.dodamPrice ?? p.price) || 0;
    if (state.adminPriceMode === '일반강사') return Number(p.normalPrice ?? p.price) || 0;
    return Number(p.price) || 0;
  }
  if (state.user.grade === '도담강사') {
    return Number(p.dodamPrice ?? p.price) || 0;
  }
  return Number(p.normalPrice ?? p.price) || 0;
}

function changeAdminPriceMode(mode) {
  state.adminPriceMode = mode;
  state.cart.forEach(c => {
    const prod = state.products.find(p => p.code === c.code);
    if (prod) c.price = getAppliedPrice(prod);
  });
  renderProducts();
  renderCart();
}

function buildFilterPills() {
  const majors = ['전체', '로봇', '코딩'];
  document.getElementById('majorPills').innerHTML = majors.map(m => {
    const label = m === '로봇' ? '🤖 로봇' : (m === '코딩' ? '💻 코딩' : '전체');
    return `<button type="button" class="pill-btn ${state.selectedMajor === m ? 'active' : ''}" onclick="selectMajor('${m}')">${label}</button>`;
  }).join('');

  const rawCats = [...new Set(state.products.map(p => p.category).filter(Boolean))];
  rawCats.sort((a, b) => {
    const ia = CAT_ORDER.indexOf(a);
    const ib = CAT_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const filteredCats = rawCats.filter(c => {
    if (state.selectedMajor === '전체') return true;
    return state.products.some(p => p.category === c && getProductMajor(p) === state.selectedMajor);
  });
  const cats = ['전체', ...filteredCats];
  const groups = ['전체', '키트', '회로보드', '프레임', '기구물', '관련상품'];

  document.getElementById('categoryPills').innerHTML = cats.map(c =>
    `<button type="button" class="pill-btn ${state.selectedCategory === c ? 'active' : ''}" onclick="selectCategory('${c}')">${c}</button>`
  ).join('');

  document.getElementById('groupPills').innerHTML = groups.map(g =>
    `<button type="button" class="pill-btn sub ${state.selectedGroup === g ? 'active' : ''}" onclick="selectGroup('${g}')">${g}</button>`
  ).join('');
}

function selectMajor(maj) {
  state.selectedMajor = maj;
  if (state.selectedCategory !== '전체' && maj !== '전체') {
    const valid = state.products.some(p => p.category === state.selectedCategory && getProductMajor(p) === maj);
    if (!valid) {
      state.selectedCategory = '전체';
    }
  }
  buildFilterPills();
  renderProducts();
}

function selectCategory(cat) {
  state.selectedCategory = cat;
  buildFilterPills();
  renderProducts();
}
function selectGroup(grp) {
  state.selectedGroup = grp;
  buildFilterPills();
  renderProducts();
}

function renderProducts() {
  const isAdmin = state.user && state.user.role === '관리자';
  const q = (document.getElementById('productSearch').value || '').trim().toLowerCase();
  const list = state.products.filter(p => {
    const maj = getProductMajor(p);
    if (state.selectedMajor !== '전체' && maj !== state.selectedMajor) return false;
    if (state.selectedCategory !== '전체' && p.category !== state.selectedCategory) return false;
    if (state.selectedGroup !== '전체' && p.group !== state.selectedGroup) return false;
    if (q) {
      const matchName = p.name.toLowerCase().includes(q);
      const matchMaker = (p.maker || '').toLowerCase().includes(q);
      const matchCode = isAdmin && p.code.toLowerCase().includes(q);
      if (!matchName && !matchMaker && !matchCode) return false;
    }
    return true;
  });

  document.getElementById('filteredCount').textContent = list.length;
  const container = document.getElementById('productGrid');
  container.className = state.viewMode === 'list' ? 'product-list' : 'product-grid';

  if (!list.length) {
    container.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#94a3b8;">조건에 맞는 교구가 없습니다.</div>`;
    return;
  }

  const cartMap = {};
  state.cart.forEach(c => { cartMap[c.code] = c.qty; });

  if (state.viewMode === 'list') {
    container.innerHTML = list.map(p => {
      const inCartQty = cartMap[p.code] || 0;
      const appliedPrice = getAppliedPrice(p);
      const isDiscounted = appliedPrice < p.price;
      const safeName = escapeHtmlAttr(p.name);
      const stockClass = p.stock <= p.safeStock ? 'color:#d97706;font-weight:700;' : 'color:#16a34a;font-weight:600;';
      const adminExtra = isAdmin
        ? `<div style="font-size:11px;margin-bottom:2px;display:flex;gap:5px;align-items:center;"><span class="code-chip">${p.code}</span><span style="${stockClass}">재고 ${p.stock}</span></div>`
        : '';
      const priceHtml = isAdmin
        ? `${fmt(appliedPrice)}원 ${(p.normalPrice < p.price || p.dodamPrice < p.price) ? `<span style="font-size:11.5px;font-weight:600;color:#0d9488;margin-left:4px;">(일반 ${fmt(p.normalPrice)} / 도담 ${fmt(p.dodamPrice)})</span>` : ''}`
        : `${isDiscounted ? `<span style="font-size:12px;color:#94a3b8;text-decoration:line-through;font-weight:500;margin-right:4px;">${fmt(p.price)}원</span>` : ''}${fmt(appliedPrice)}원`;
      const imgTag = p.imageUrl
        ? `<img src="${p.imageUrl}" alt="${safeName}" loading="lazy" onerror="this.style.display='none'" />`
        : `<span style="color:#94a3b8;font-size:10px;">없음</span>`;

      return `
        <div class="prod-row ${inCartQty > 0 ? 'in-cart' : ''}" data-code="${p.code}">
          <div class="prod-row-thumb" onclick="changeCardQty('${p.code}', 1)" title="클릭할 때마다 수량 +1">
            ${imgTag}
          </div>
          <div class="prod-row-info" onclick="changeCardQty('${p.code}', 1)" title="클릭할 때마다 수량 +1">
            ${adminExtra}
            <div class="prod-row-name">${p.name}</div>
            <div class="prod-row-price">${priceHtml}</div>
          </div>
          <div class="prod-row-actions">
            <div class="stepper ${inCartQty > 0 ? 'has-qty' : ''}" data-stepper="${p.code}">
              <button type="button" onclick="changeCardQty('${p.code}', -1)">－</button>
              <input type="number" id="qty_${p.code}" value="${inCartQty}" min="0" onchange="setCardQty('${p.code}', this.value)" onfocus="this.select()" />
              <button type="button" onclick="changeCardQty('${p.code}', 1)">＋</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
    return;
  }

  container.innerHTML = list.map(p => {
    const inCartQty = cartMap[p.code] || 0;
    const appliedPrice = getAppliedPrice(p);
    const isDiscounted = appliedPrice < p.price;
    const safeName = escapeHtmlAttr(p.name);
    const adminCodeTag = isAdmin ? `<span class="prod-code-tag">${p.code}</span>` : '';
    const adminStockTag = isAdmin
      ? (p.stock <= p.safeStock
          ? `<span class="prod-stock-tag b-amber">재고 ${p.stock}</span>`
          : `<span class="prod-stock-tag b-green">재고 ${p.stock}</span>`)
      : '';
    const priceHtml = isAdmin
      ? `${fmt(appliedPrice)}원${(p.normalPrice < p.price || p.dodamPrice < p.price) ? `<div style="font-size:11px;font-weight:600;color:#0d9488;margin-top:2px;">일반 ${fmt(p.normalPrice)} / 도담 ${fmt(p.dodamPrice)}</div>` : ''}`
      : `${isDiscounted ? `<span style="font-size:12px;color:#94a3b8;text-decoration:line-through;font-weight:500;margin-right:4px;">${fmt(p.price)}</span>` : ''}${fmt(appliedPrice)}원`;
    const imgTag = p.imageUrl
      ? `<img src="${p.imageUrl}" alt="${safeName}" loading="lazy" onerror="this.style.display='none'" />`
      : `<span style="color:#94a3b8;font-size:12px;">이미지 없음</span>`;

    return `
      <div class="prod-card ${inCartQty > 0 ? 'in-cart' : ''}" data-code="${p.code}">
        <div class="prod-img-wrap" onclick="changeCardQty('${p.code}', 1)" title="클릭할 때마다 수량 +1">
          ${adminCodeTag}
          ${adminStockTag}
          ${imgTag}
        </div>
        <div class="prod-body">
          <div class="prod-name" onclick="changeCardQty('${p.code}', 1)">${p.name}</div>
          <div class="prod-price" onclick="changeCardQty('${p.code}', 1)">${priceHtml}</div>
          <div class="prod-actions">
            <div class="stepper tile-stepper ${inCartQty > 0 ? 'has-qty' : ''}" data-stepper="${p.code}">
              <button type="button" onclick="changeCardQty('${p.code}', -1)">－</button>
              <input type="number" id="qty_${p.code}" value="${inCartQty}" min="0" onchange="setCardQty('${p.code}', this.value)" onfocus="this.select()" />
              <button type="button" onclick="changeCardQty('${p.code}', 1)">＋</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function setTradeMode(mode) {
  state.tradeMode = mode;
  const card = document.getElementById('cartCard');
  const mBar = document.getElementById('mobileCartBar');
  const btnOrder = document.getElementById('btnModeOrder');
  const btnReturn = document.getElementById('btnModeReturn');
  const submitBtn = document.getElementById('submitOrderBtn');
  const mBarSubmitBtn = document.getElementById('mBarSubmitBtn');

  if (mode === '주문') {
    card.classList.remove('return-mode');
    if (mBar) mBar.classList.remove('return-mode');
    btnOrder.className = 'trade-btn active-order';
    btnReturn.className = 'trade-btn';
    document.getElementById('cartTitle').textContent = '교구 주문서 작성';
    document.getElementById('cartAmountLabel').textContent = '총 주문금액 (VAT포함)';
    submitBtn.className = 'btn btn-primary';
    submitBtn.textContent = '주문 신청하기';
    if (mBarSubmitBtn) {
      mBarSubmitBtn.className = 'btn btn-sm btn-primary';
      mBarSubmitBtn.textContent = '주문확인';
    }
  } else {
    card.classList.add('return-mode');
    if (mBar) mBar.classList.add('return-mode');
    btnOrder.className = 'trade-btn';
    btnReturn.className = 'trade-btn active-return';
    document.getElementById('cartTitle').textContent = '교구 반품 신청서';
    document.getElementById('cartAmountLabel').textContent = '총 반품금액 (VAT포함)';
    submitBtn.className = 'btn btn-danger';
    submitBtn.textContent = '반품 신청하기';
    if (mBarSubmitBtn) {
      mBarSubmitBtn.className = 'btn btn-sm btn-danger';
      mBarSubmitBtn.textContent = '반품확인';
    }
  }
  updateSelectedLocationPreview();
}



function updateCartQty(code, newQty) {
  const q = parseInt(newQty, 10);
  if (!q || q <= 0) {
    state.cart = state.cart.filter(c => c.code !== code);
  } else {
    const item = state.cart.find(c => c.code === code);
    if (item) item.qty = q;
  }
  if (!state.cart.length) {
    state.lastAddedText = '담긴 교구 없음';
  }
  renderCart();
  updateProductCardQtyUI(code, (!q || q <= 0) ? 0 : q);
}

function clearCart() {
  state.cart = [];
  state.lastAddedText = '담긴 교구 없음';
  renderCart();
  resetAllProductCardQtyUI();
}

function renderCart() {
  const listEl = document.getElementById('cartList');
  const mBarCount = document.getElementById('mBarCount');
  const mBarAmount = document.getElementById('mBarAmount');
  const mBarRecent = document.getElementById('mBarRecent');

  if (!state.cart.length) {
    listEl.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:28px 0;">좌측에서 교구를 담아주세요.</div>`;
    document.getElementById('cartItemCount').textContent = '0종';
    document.getElementById('cartTotalQty').textContent = '0개';
    document.getElementById('cartTotalAmount').textContent = '0원';
    if (mBarCount) mBarCount.textContent = '0종 · 0개';
    if (mBarAmount) mBarAmount.textContent = '0원';
    if (mBarRecent) mBarRecent.textContent = '담긴 교구 없음';
    return;
  }

  let totalQty = 0;
  let totalAmt = 0;
  listEl.innerHTML = state.cart.map(item => {
    const sub = item.qty * item.price;
    totalQty += item.qty;
    totalAmt += sub;
    return `
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-name" title="${item.name}">${item.name}</div>
          <div class="cart-item-sub">${fmt(item.price)}원 × ${item.qty} = <strong>${fmt(sub)}원</strong></div>
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          <input type="number" class="qty-input" style="width:50px;padding:4px;" value="${item.qty}" min="1" onchange="updateCartQty('${item.code}', this.value)" />
          <button type="button" class="btn btn-sm btn-outline" style="padding:4px 7px;color:#dc2626;" onclick="updateCartQty('${item.code}', 0)">×</button>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('cartItemCount').textContent = `${state.cart.length}종`;
  document.getElementById('cartTotalQty').textContent = `${fmt(totalQty)}개`;
  document.getElementById('cartTotalAmount').textContent = `${fmt(totalAmt)}원`;

  if (mBarCount) mBarCount.textContent = `${state.cart.length}종 · ${fmt(totalQty)}개`;
  if (mBarAmount) mBarAmount.textContent = `${fmt(totalAmt)}원`;
  if (mBarRecent) mBarRecent.textContent = state.lastAddedText;
}

function getRecentAddressStorageKey() {
  const uid = (state.user && state.user.id) ? state.user.id : 'guest';
  return `dodam_recent_delivery_addrs_${uid}`;
}

function getSavedRecentAddresses() {
  try {
    const raw = localStorage.getItem(getRecentAddressStorageKey());
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveRecentDeliveryAddress(address, detailAddress, labelHint = '') {
  const addr = String(address || '').trim();
  const detail = String(detailAddress || '').trim();
  if (!addr) return;
  const fullStr = `${addr} ${detail}`.trim();
  let list = getSavedRecentAddresses().filter(item =>
    `${item.address || ''} ${item.detailAddress || ''}`.trim() !== fullStr
  );
  list.unshift({
    address: addr,
    detailAddress: detail,
    label: labelHint ? `${labelHint} (${fullStr})` : fullStr,
    savedAt: todayStr()
  });
  if (list.length > 15) list = list.slice(0, 15);
  localStorage.setItem(getRecentAddressStorageKey(), JSON.stringify(list));
  renderRecentDeliverySelect();
}

function renderRecentDeliverySelect() {
  const sel = document.getElementById('recentDeliverySelect');
  if (!sel) return;
  const recents = getSavedRecentAddresses();
  const myLocs = state.user.role === '관리자'
    ? state.locations
    : state.locations.filter(l => l.userId === state.user.id);

  const options = [`<option value="">-- 최근 사용 / 등록 배송지 빠른 선택 --</option>`];
  const seen = new Set();

  if (recents.length) {
    options.push(`<optgroup label="🕒 최근 입력한 배송지">`);
    recents.forEach((r, idx) => {
      const full = `${r.address || ''} ${r.detailAddress || ''}`.trim();
      if (!full || seen.has(full)) return;
      seen.add(full);
      const val = encodeURIComponent(JSON.stringify({ address: r.address || '', detailAddress: r.detailAddress || '' }));
      options.push(`<option value="${val}">${r.label || full}</option>`);
    });
    options.push(`</optgroup>`);
  }

  if (myLocs.length) {
    options.push(`<optgroup label="🏫 등록된 기관 · 자택 배송지">`);
    myLocs.forEach(l => {
      const full = `${l.address || ''} ${l.detailAddress || ''}`.trim();
      if (!full || seen.has(full)) return;
      seen.add(full);
      const val = encodeURIComponent(JSON.stringify({ address: l.address || '', detailAddress: l.detailAddress || '' }));
      options.push(`<option value="${val}">[${l.type}] ${l.orgName} - ${full}</option>`);
    });
    options.push(`</optgroup>`);
  }

  sel.innerHTML = options.join('');
}

function applyRecentDeliveryAddress(encodedVal) {
  if (!encodedVal) return;
  try {
    const parsed = JSON.parse(decodeURIComponent(encodedVal));
    const addrEl = document.getElementById('orderCustomAddress');
    const detEl = document.getElementById('orderCustomDetailAddress');
    if (addrEl) addrEl.value = parsed.address || '';
    if (detEl) detEl.value = parsed.detailAddress || '';
    syncDeliveryAddressState();
    showToast('선택한 배송지가 적용되었습니다.');
  } catch (e) {}
}

function syncDeliveryAddressState() {
  const locId = document.getElementById('orderLocationSelect')?.value;
  const loc = state.locations.find(l => l.locId === locId);
  const addr = (document.getElementById('orderCustomAddress')?.value || '').trim();
  const detail = (document.getElementById('orderCustomDetailAddress')?.value || '').trim();
  const fullCustom = `${addr} ${detail}`.trim();
  const defaultLocAddr = loc ? `${loc.address || ''} ${loc.detailAddress || ''}`.trim() : '';

  const diffTagEl = document.getElementById('locAddrDiffBadge');
  if (diffTagEl) {
    diffTagEl.style.display = (loc && fullCustom && fullCustom !== defaultLocAddr) ? 'inline-block' : 'none';
  }
}

function onOrderLocationChange() {
  const locId = document.getElementById('orderLocationSelect').value;
  const loc = state.locations.find(l => l.locId === locId);
  const addrEl = document.getElementById('orderCustomAddress');
  const detEl = document.getElementById('orderCustomDetailAddress');
  const recentSel = document.getElementById('recentDeliverySelect');
  if (recentSel) recentSel.value = '';

  if (loc && addrEl && detEl) {
    addrEl.value = loc.address || '';
    detEl.value = loc.detailAddress || '';
  } else if (addrEl && detEl) {
    addrEl.value = '';
    detEl.value = '';
  }
  updateSelectedLocationPreview();
  syncDeliveryAddressState();
}

function renderLocationSelect() {
  const sel = document.getElementById('orderLocationSelect');
  const prevLocId = sel.value;
  const myLocs = state.user.role === '관리자'
    ? state.locations
    : state.locations.filter(l => l.userId === state.user.id);

  if (!myLocs.length) {
    sel.innerHTML = `<option value="">-- 등록된 출강기관/배송지가 없습니다 (+ 기관/집 추가 클릭) --</option>`;
    renderRecentDeliverySelect();
    onOrderLocationChange();
    return;
  }

  // 기본배송지 우선 정렬
  const sorted = [...myLocs].sort((a, b) => (b.isDefault === 'Y' ? 1 : 0) - (a.isDefault === 'Y' ? 1 : 0));
  sel.innerHTML = sorted.map(l => {
    const ownerPrefix = state.user.role === '관리자' ? `[${l.userName}] ` : '';
    const defTag = l.isDefault === 'Y' ? ' ★기본' : '';
    return `<option value="${l.locId}">${ownerPrefix}[${l.type}] ${l.orgName}${defTag}</option>`;
  }).join('');
  if (prevLocId && sorted.some(l => l.locId === prevLocId)) {
    sel.value = prevLocId;
  }
  renderRecentDeliverySelect();
  onOrderLocationChange();
}

function updateSelectedLocationPreview() {
  const locId = document.getElementById('orderLocationSelect').value;
  const loc = state.locations.find(l => l.locId === locId);
  const box = document.getElementById('selectedLocPreview');
  const mBarLoc = document.getElementById('mBarLoc');
  const modeIcon = state.tradeMode === '주문' ? '📦 주문' : '↩️ 반품';

  if (!loc) {
    box.innerHTML = `등록된 출강기관 또는 자택 배송지를 먼저 추가해 주세요.`;
    if (mBarLoc) mBarLoc.textContent = `${modeIcon} · 배송지 선택필요`;
    return;
  }
  const cleanTime = formatTimeOnly(loc.time);
  const isPersonal = (loc.type === '개인' || loc.type === '자택');
  const subjPart = (!isPersonal && loc.subject) ? `[${loc.subject}] ` : '';
  const classStr = isPersonal
    ? '개인 배송'
    : (loc.type === '업체'
        ? `${subjPart}위탁업체 경유 · 수업:${loc.days || '-'}/시작 ${cleanTime}/${loc.room || '-'}`
        : `${subjPart}수업:${loc.days || '-'}/시작 ${cleanTime}/${loc.room || '-'}`);
  box.innerHTML = `
    <div><strong>[${loc.type}] ${loc.orgName}</strong> (${classStr}) <span id="locAddrDiffBadge" class="badge-pill b-amber" style="display:none;margin-left:4px;">배송지 별도지정</span></div>
    <div style="margin-top:3px;color:#64748b;">🏫 기관 기본주소: ${loc.address} ${loc.detailAddress || ''}</div>
    <div style="margin-top:2px;color:#64748b;">📞 수령인 연락처: ${loc.phone || '-'}</div>
  `;
  syncDeliveryAddressState();
  if (mBarLoc) mBarLoc.textContent = `${modeIcon} · [${loc.type}] ${loc.orgName}`;
}

async function submitCartOrder() {
  if (!state.cart.length) {
    alert('장바구니에 교구를 먼저 담아주세요.');
    return;
  }
  const locId = document.getElementById('orderLocationSelect').value;
  const loc = state.locations.find(l => l.locId === locId);
  if (!loc) {
    alert('출강기관 또는 배송지를 선택해 주세요.');
    return;
  }

  const quarter = (document.getElementById('orderQuarter')?.value || '1분기').trim();
  const deliveryDateEl = document.getElementById('orderDeliveryDate');
  const deliveryDate = (deliveryDateEl ? deliveryDateEl.value : '').trim();
  if (!deliveryDate) {
    alert('수업시작일을 입력해 주세요.');
    if (deliveryDateEl) deliveryDateEl.focus();
    return;
  }
  const deliveryMethod = document.getElementById('orderDeliveryMethod').value || '직접수령';
  const customAddr = (document.getElementById('orderCustomAddress')?.value || '').trim();
  const customDetail = (document.getElementById('orderCustomDetailAddress')?.value || '').trim();
  if (!customAddr) {
    alert('실제 배송지 주소를 입력해 주세요.');
    document.getElementById('orderCustomAddress')?.focus();
    return;
  }

  const cleanTime = formatTimeOnly(loc.time);
  const isPersonal = (loc.type === '개인' || loc.type === '자택');
  const classInfo = isPersonal
    ? '개인배송'
    : `${loc.days || '-'}/${cleanTime}/${loc.room || '-'}`;
  const fullAddr = `${customAddr} ${customDetail}`.trim();
  const defaultLocAddr = `${loc.address || ''} ${loc.detailAddress || ''}`.trim();
  const isDifferentAddr = fullAddr !== defaultLocAddr;

  // 사용자가 입력한 배송지를 최근 배송지 목록에 자동 저장
  saveRecentDeliveryAddress(customAddr, customDetail, isDifferentAddr ? `${loc.orgName} 별도배송지` : loc.orgName);

  if (!confirm(`[${loc.orgName}] 앞으로 총 ${state.cart.length}종 교구를 '${state.tradeMode}' 신청하시겠습니까?\n(분기: ${quarter} / 수업시작일: ${deliveryDate} / 배송방법: ${deliveryMethod}\n배송지: ${fullAddr})`)) return;

  const payload = {
    action: 'submitOrder',
    tradeType: state.tradeMode,
    userId: loc.userId || state.user.id,
    userName: loc.userName || state.user.name,
    orgType: loc.type,
    orgName: loc.orgName,
    classInfo: classInfo,
    address: fullAddr,
    quarter: quarter,
    deliveryDate: deliveryDate,
    deliveryMethod: deliveryMethod,
    note: document.getElementById('orderNote').value.trim(),
    clientBaseUrl: window.location.origin + window.location.pathname,
    items: state.cart
  };

  const res = await apiCall(payload, `${state.tradeMode} 내역을 스프레드시트에 기록 중...`);
  alert(res.message);
  if (res.ok) {
    state.cart = [];
    state.lastAddedText = '담긴 교구 없음';
    document.getElementById('orderNote').value = '';
    document.getElementById('orderDeliveryDate').value = '';
    renderCart();
    renderProducts();
    toggleMobileCart(false);
    await refreshAllData();
    switchTab('historyTab');
  }
}

