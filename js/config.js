// ==================== 설정 및 전역 상태 (v2) ====================
const API_URL = 'https://script.google.com/macros/s/AKfycbwy9pb2kXPV9-1d4_6LgaOv_qcL-8YolixZB8ev6usIkim-yxObSFpe9mgSHuZFwYplzw/exec';

const SUPPLIER = {
  corpName: '주식회사 도담교육',
  regNo: '541-88-01610',
  ceo: '신충환',
  address: '경기도 남양주시 다산중앙로 19번길 21, 5층 에프518호(다산동)',
  bizType: '도소매, 교육서비스업',
  bizItem: '문구,교구, 도서판매업, 교육컨텐츠 개발업, 방과후위탁운영',
  phone: '010-9211-9274',
  fax: '0504-017-9274',
  email: 'dodam_edu@naver.com',
  bank: '우리은행 1005-003-911302 (예금주: 주식회사도담교육)'
};

let state = {
  user: null,
  products: [],
  locations: [],
  orders: [],
  users: [],
  transactions: [],
  stockLogs: [],
  quoteRequests: [],
  schoolRules: [],
  unmatchedBankDeposits: [],
  selectedMajor: '전체',
  selectedCategory: '전체',
  selectedGroup: '키트',
  viewMode: 'tile',
  adminPriceMode: '정가',
  tradeMode: '주문',
  cart: [],
  lastAddedText: '담긴 교구 없음',
  statsSubTab: 'instructor',
  statsOrgFilter: 'ALL',
  statsOrgTypeFilter: 'ALL',
  statsOrgQuarterFilter: 'ALL',
  statsOrgInstructorFilter: 'ALL',
  statsOrgCatFilter: 'ALL',
  statsOrgSearch: '',
  statsOrgSortKey: 'orgName',
  statsOrgSortDir: 'asc',
  currentQuoteData: null,
  quoteFitScale: 1,
  quoteZoomMultiplier: 1,
  quoteReqItems: [],
  editingQuoteReqNo: '',
  qrRemainderMode: '강사개별입금',
  settlementFilter: 'ALL',
  selectedBankId: '',
  stockFavorites: null
};

const CAT_ORDER = ['프로보테크닉', '커넥트', '익사이팅', '말랑말랑코딩여행', '코드팅커', '비누', '네모', '타교구'];
const ROBOT_CATS = ['프로보테크닉', '커넥트', '익사이팅', '타교구'];

const STOCK_FAV_KEY = 'dodam_stock_favorites_v1';
const LAYOUT_STORAGE_KEY = 'dodam_ui_layout_v2';
const STOCK_CAT_PRIORITY = [
  '프로보테크닉',
  '커넥트',
  '익사이팅',
  '말랑말랑코딩여행',
  '코드팅커',
  '네모',
  '비누',
  '타교구'
];

const TAB_LABELS = {
  orderTab: '🛒 교구 주문/반품',
  locationTab: '🏫 출강기관·배송지 관리',
  historyTab: '📋 주문/반품 내역 & 주문서',
  quoteReqTab: '🧾 견적서 요청',
  statsTab: '📊 강사별·기관별·교구별 현황',
  settlementTab: '🚦 정산 통합 현황판',
  stockTab: '📦 재고관리',
  financeTab: '💳 입출금·미수금 관리',
  userAdminTab: '👥 회원 승인관리'
};

// 지연 렌더링(Lazy Render)용 탭 상태 관리
const ALL_TAB_IDS = Object.keys(TAB_LABELS);
const dirtyTabs = new Set(ALL_TAB_IDS);
