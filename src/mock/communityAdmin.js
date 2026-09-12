export const communityModules = [
  {
    title: "社區公約",
    route: "/community/rules",
    icon: "fas fa-book-open",
    accent: "bg-info",
    summary: "管理社區公約、規章文件與住戶查閱設定。",
    progress: "資料表與前後台流程已拆解，適合優先落地。",
    metrics: ["12 份上架中", "5 種分類", "單筆最多 5 份文件"],
  },
  {
    title: "郵務管理",
    route: "/community/logistics",
    icon: "fas fa-box",
    accent: "bg-success",
    summary: "處理包裹到件、推播通知、住戶領件與退回流程。",
    progress: "狀態流轉與戶別格式已明確，可直接接物流清單。",
    metrics: ["6 種狀態", "每筆可附 3 張圖片", "支援逾時提醒"],
  },
  {
    title: "巡邏管理",
    route: "/community/patrol",
    icon: "fas fa-route",
    accent: "bg-warning",
    summary: "管理巡邏點、巡邏動線、班別、人員與每日統計。",
    progress: "後台配置和警衛 APP 任務流可拆階段實作。",
    metrics: ["10 個實體", "每日排程產任務", "10:00 / 22:00 統計"],
  },
  {
    title: "公設管理",
    route: "/community/facilities",
    icon: "fas fa-dumbbell",
    accent: "bg-danger",
    summary: "提供公設預約、審核、黑名單與封館時段管理。",
    progress: "規則完整，適合先做預約與審核兩條主流程。",
    metrics: ["30 分鐘最小單位", "no-show 管控", "審核與封館並存"],
  },
  {
    title: "資產管理",
    route: "/community/assets",
    icon: "fas fa-tools",
    accent: "bg-primary",
    summary: "管理社區資產、耗材、借用記錄與維養計畫。",
    progress: "目前為功能藍圖，可先落設備台帳與借還流程。",
    metrics: ["設備 / 耗材雙主軸", "支援住戶借出歸還", "維養計畫可獨立模組化"],
  },
  {
    title: "點數管理",
    route: "/community/points",
    icon: "fas fa-coins",
    accent: "bg-secondary",
    summary: "記錄戶別點數增減、來源事件與使用門檻。",
    progress: "可先做台帳與統計，後續再接獎懲或兌換規則。",
    metrics: ["戶別維度統計", "可查詢異動來源", "支援審核欄位擴充"],
  },
];

export const dashboardStats = [
  { label: "規劃模組", value: "6", hint: "後台主功能" },
  { label: "核心資料表", value: "27", hint: "依規格初步拆解" },
  { label: "高優先流程", value: "14", hint: "優先涵蓋查詢 / 建立 / 審核" },
  { label: "待串接項目", value: "API / 推播 / APP", hint: "目前先完成 UI 原型" },
];

export const dashboardMilestones = [
  {
    title: "Phase 1",
    description: "社區公約、郵務管理、公設預約先完成列表、建立、編輯與狀態切換。",
  },
  {
    title: "Phase 2",
    description: "巡邏管理補齊排班、任務排程與每日巡邏統計，並規劃警衛 APP API。",
  },
  {
    title: "Phase 3",
    description: "資產與點數模組接入借還、維養、獎懲事件與報表匯出。",
  },
];

export const dashboardEntities = [
  { name: "公約與文件", count: "2 張主表" },
  { name: "郵務與圖片", count: "2 張主表" },
  { name: "巡邏設定 / 任務 / 統計", count: "10 張主表" },
  { name: "公設與預約", count: "2 張主表" },
  { name: "資產與耗材", count: "待細化" },
  { name: "點數與紀錄", count: "待細化" },
];

export const dashboardHighlights = [
  "沿用現有 AdminLTE 卡片、表格、徽章與側欄導航風格。",
  "每個模組都先放入 KPI、篩選區、主資料表與規則摘要，方便後續直接接 API。",
  "頁面命名與資訊架構對齊規格書，避免後續 DB、API、權限命名再重整一次。",
  "對巡邏、公設兩個規則型模組額外補上狀態說明與流程資訊，降低實作歧義。",
];

export const ruleStats = [
  { label: "上架公約", value: "12", badge: "badge-success" },
  { label: "草稿 / 下架", value: "4", badge: "badge-warning" },
  { label: "本月更新", value: "9", badge: "badge-info" },
  { label: "總瀏覽次數", value: "3,842", badge: "badge-primary" },
];

export const ruleItems = [
  {
    uid: "RULE-2026-001",
    type: "一般",
    title: "住戶裝潢施工公約",
    publishWindow: "2026-03-01 ~ 2026-12-31",
    attachments: ["裝潢施工申請表.pdf", "施工切結書.docx"],
    visitCount: 342,
    updatedAt: "2026-03-12 09:30",
    publishText: "上架中",
    publishBadge: "badge-success",
  },
  {
    uid: "RULE-2026-002",
    type: "維修保養",
    title: "公共區域停水維護公告",
    publishWindow: "2026-03-15 ~ 2026-03-25",
    attachments: ["停水動線說明.pdf"],
    visitCount: 128,
    updatedAt: "2026-03-14 17:20",
    publishText: "排程上架",
    publishBadge: "badge-info",
  },
  {
    uid: "RULE-2026-003",
    type: "會議",
    title: "114 年第一次區分所有權人會議辦法",
    publishWindow: "2026-02-20 ~ 2026-04-10",
    attachments: ["會議議程.pdf", "委託書.doc"],
    visitCount: 511,
    updatedAt: "2026-03-10 11:05",
    publishText: "上架中",
    publishBadge: "badge-success",
  },
  {
    uid: "RULE-2026-004",
    type: "系統",
    title: "住戶 APP 服務條款",
    publishWindow: "2026-01-01 ~ 長期刊登",
    attachments: ["服務條款.pdf"],
    visitCount: 89,
    updatedAt: "2026-03-02 08:45",
    publishText: "下架",
    publishBadge: "badge-secondary",
  },
];

export const ruleFieldHighlights = [
  "主欄位需支援 type、title、content、isPublic、visitCount 與刊登區間。",
  "文件關聯同時支援外部連結與檔案路徑，更新時採刪除後重建。",
  "單一公約最多關聯 5 個文件，後台需明確提示上限。",
];

export const ruleWorkflow = [
  "建立公約並設定刊登區間與分類。",
  "上傳或掛載關聯文件，控制是否上架。",
  "住戶從 APP 依類別、日期、關鍵字查詢。",
  "點擊詳情時累計瀏覽次數並開啟文件。",
];

export const logisticsStats = [
  { label: "今日到件", value: "38", badge: "badge-info" },
  { label: "待領取", value: "21", badge: "badge-warning" },
  { label: "逾時未領", value: "3", badge: "badge-danger" },
  { label: "已完成推播", value: "34", badge: "badge-success" },
];

export const logisticsItems = [
  {
    uid: "LOG-20260315-001",
    householdUid: "1_A9_3",
    type: "冷藏包裹",
    vendor: "黑貓宅急便",
    itemName: "生鮮蔬果箱",
    trackingNumber: "TCAT9384921",
    arrivedAt: "2026-03-15 09:12",
    deadlineAt: "2026-03-16 20:00",
    statusText: "待領取",
    statusBadge: "badge-warning",
    notifyText: "已推播",
    notifyBadge: "badge-success",
  },
  {
    uid: "LOG-20260315-002",
    householdUid: "356_1_3",
    type: "一般包裹",
    vendor: "新竹物流",
    itemName: "淨水器濾芯",
    trackingNumber: "HCT0029184",
    arrivedAt: "2026-03-15 10:45",
    deadlineAt: "2026-03-17 18:00",
    statusText: "已領取",
    statusBadge: "badge-success",
    notifyText: "已推播",
    notifyBadge: "badge-success",
  },
  {
    uid: "LOG-20260314-014",
    householdUid: "2_B2_8",
    type: "文件掛號",
    vendor: "中華郵政",
    itemName: "保險文件",
    trackingNumber: "POST220184",
    arrivedAt: "2026-03-14 14:18",
    deadlineAt: "2026-03-15 18:00",
    statusText: "逾時未領",
    statusBadge: "badge-danger",
    notifyText: "待再次通知",
    notifyBadge: "badge-warning",
  },
  {
    uid: "LOG-20260313-009",
    householdUid: "3_C5_12",
    type: "大型包裹",
    vendor: "蝦皮店到店",
    itemName: "摺疊椅 2 入",
    trackingNumber: "SPX5560192",
    arrivedAt: "2026-03-13 19:26",
    deadlineAt: "2026-03-15 12:00",
    statusText: "退回要求",
    statusBadge: "badge-secondary",
    notifyText: "已推播",
    notifyBadge: "badge-success",
  },
];

export const logisticsWorkflow = [
  "管理員收件後先建立郵務資訊，記錄物流單位、類型、收件戶別。",
  "建立或編輯完成即推播住戶 APP，提醒住戶前往領取。",
  "住戶點擊推播可直接進入郵務明細，查看收件時間與物流資訊。",
  "逾時、退件、取消都需要可追蹤的狀態歷程。",
];

export const logisticsFieldHighlights = [
  "householdUid 需統一格式，例如 1_A9_3 或 356_1_3。",
  "status 至少涵蓋 arrival、pick-up、canceled、return-requested、returned、overdue。",
  "每筆物流資料最多關聯 3 張現場照片，方便對件與爭議追蹤。",
];

export const patrolStatsCards = [
  { label: "啟用巡邏點", value: "18", badge: "badge-info" },
  { label: "今日任務", value: "24", badge: "badge-primary" },
  { label: "進行中", value: "6", badge: "badge-warning" },
  { label: "未完成", value: "2", badge: "badge-danger" },
];

export const patrolLines = [
  {
    lineName: "夜間動線 A",
    points: "大門口 -> 中庭 -> 地下室 -> 機房",
    className: "晚班",
    person: "王大明",
    schedule: "週一到週日 / 每日 2 次",
  },
  {
    lineName: "白天動線 B",
    points: "大廳 -> 包裹室 -> 健身房 -> 頂樓水塔",
    className: "早班",
    person: "陳怡君",
    schedule: "週一到週五 / 每日 1 次",
  },
  {
    lineName: "機電巡檢 C",
    points: "發電機室 -> 消防泵浦 -> 電梯機房",
    className: "中班",
    person: "林志宏",
    schedule: "週一、三、五 / 每日 1 次",
  },
];

export const patrolTasks = [
  {
    patrolDate: "2026-03-15",
    seqNumber: "#1",
    className: "早班",
    lineName: "白天動線 B",
    person: "陳怡君",
    timeRange: "06:00 - 08:00",
    statusText: "已完成",
    statusBadge: "badge-success",
  },
  {
    patrolDate: "2026-03-15",
    seqNumber: "#2",
    className: "中班",
    lineName: "機電巡檢 C",
    person: "林志宏",
    timeRange: "13:00 - 15:00",
    statusText: "進行中",
    statusBadge: "badge-warning",
  },
  {
    patrolDate: "2026-03-15",
    seqNumber: "#3",
    className: "晚班",
    lineName: "夜間動線 A",
    person: "王大明",
    timeRange: "20:00 - 22:00",
    statusText: "未開始",
    statusBadge: "badge-secondary",
  },
];

export const patrolRecords = [
  {
    generatedAt: "2026-03-15 10:00",
    person: "陳怡君",
    lineName: "白天動線 B",
    expected: 4,
    checked: 4,
    missed: 0,
    statusText: "已完成",
    statusBadge: "badge-success",
  },
  {
    generatedAt: "2026-03-15 22:00",
    person: "林志宏",
    lineName: "機電巡檢 C",
    expected: 3,
    checked: 2,
    missed: 1,
    statusText: "未完成",
    statusBadge: "badge-warning",
  },
  {
    generatedAt: "2026-03-14 22:00",
    person: "王大明",
    lineName: "夜間動線 A",
    expected: 4,
    checked: 1,
    missed: 3,
    statusText: "已逾期",
    statusBadge: "badge-danger",
  },
];

export const patrolRules = [
  "巡邏任務 patrolTask 由每日排程產生，不建議人工直接新增。",
  "每日 10:00 與 22:00 統計已結束班別，跨日班別需在結束後再統計。",
  "打卡資料需綁定任務、巡邏點與上傳圖片，才能支撐漏點與異常追蹤。",
];

export const facilityStats = [
  { label: "啟用公設", value: "8", badge: "badge-info" },
  { label: "今日預約", value: "27", badge: "badge-primary" },
  { label: "待審核", value: "5", badge: "badge-warning" },
  { label: "no-show", value: "2", badge: "badge-danger" },
];

export const facilityItems = [
  {
    name: "健身房",
    location: "B1",
    openHours: "06:00 - 22:00",
    slotMinutes: 60,
    bookingWindow: "可提前 7 天",
    approvalText: "自動核准",
    approvalBadge: "badge-success",
  },
  {
    name: "KTV",
    location: "1F",
    openHours: "10:00 - 22:00",
    slotMinutes: 120,
    bookingWindow: "可提前 3 天",
    approvalText: "人工審核",
    approvalBadge: "badge-warning",
  },
  {
    name: "會議室",
    location: "2F",
    openHours: "08:00 - 21:00",
    slotMinutes: 30,
    bookingWindow: "可提前 14 天",
    approvalText: "自動核准",
    approvalBadge: "badge-success",
  },
];

export const facilityReservations = [
  {
    reservationUid: "RSV-10021",
    facilityName: "KTV",
    householdUid: "1_A9_3",
    contactName: "許小姐",
    timeRange: "2026-03-16 19:00 - 21:00",
    statusText: "pending",
    statusBadge: "badge-warning",
    checkInText: "尚未產生",
  },
  {
    reservationUid: "RSV-10019",
    facilityName: "健身房",
    householdUid: "2_B8_10",
    contactName: "張先生",
    timeRange: "2026-03-15 07:00 - 08:00",
    statusText: "checked_in",
    statusBadge: "badge-info",
    checkInText: "QR-4512-98",
  },
  {
    reservationUid: "RSV-10012",
    facilityName: "會議室",
    householdUid: "356_1_3",
    contactName: "社區主委",
    timeRange: "2026-03-14 14:00 - 16:00",
    statusText: "completed",
    statusBadge: "badge-success",
    checkInText: "已結案",
  },
];

export const facilityBlacklist = [
  {
    householdUid: "5_D3_6",
    reason: "兩次 no-show",
    effectiveRange: "2026-03-10 ~ 2026-04-10",
    operator: "管理員 Amy",
  },
  {
    householdUid: "2_B1_12",
    reason: "超時使用未配合離場",
    effectiveRange: "2026-03-01 ~ 2026-05-01",
    operator: "管理員 Kevin",
  },
];

export const facilityRules = [
  "同一公設於相同時段不可重疊，需以 startedAt / endAt 做衝突檢查。",
  "住戶取消需檢查 cancelDeadlineMinutes，逾期可視為爽約。",
  "check-in 規則需控管 startAt 前後時間窗，並支援 no-show 補進場。",
  "blackout 封館時段不可新增預約，已成立預約需提供通知取消入口。",
];

export const assetStats = [
  { label: "設備總數", value: "126", badge: "badge-primary" },
  { label: "耗材預警", value: "8", badge: "badge-warning" },
  { label: "借出中", value: "14", badge: "badge-info" },
  { label: "待保養", value: "6", badge: "badge-danger" },
];

export const assetItems = [
  {
    assetCode: "AST-0012",
    assetName: "高壓清洗機",
    category: "設備",
    location: "工具室",
    statusText: "可借用",
    statusBadge: "badge-success",
    maintainer: "工務組",
  },
  {
    assetCode: "AST-0048",
    assetName: "投影機",
    category: "會議設備",
    location: "會議室櫃體",
    statusText: "借出中",
    statusBadge: "badge-info",
    maintainer: "行政組",
  },
  {
    assetCode: "AST-0091",
    assetName: "割草機",
    category: "園藝設備",
    location: "地下室倉庫",
    statusText: "待保養",
    statusBadge: "badge-danger",
    maintainer: "外包廠商",
  },
];

export const assetConsumables = [
  {
    name: "清潔劑",
    stock: 12,
    safetyStock: 15,
    buyer: "總務採購",
    alertText: "低於安全存量",
    alertBadge: "badge-warning",
  },
  {
    name: "燈泡 E27",
    stock: 56,
    safetyStock: 20,
    buyer: "維護組",
    alertText: "庫存正常",
    alertBadge: "badge-success",
  },
  {
    name: "濾芯耗材",
    stock: 4,
    safetyStock: 10,
    buyer: "設備組",
    alertText: "急需補貨",
    alertBadge: "badge-danger",
  },
];

export const assetBorrowRecords = [
  {
    assetName: "投影機",
    borrower: "住戶 2_B8_10",
    borrowedAt: "2026-03-14 18:30",
    dueAt: "2026-03-15 22:00",
    statusText: "借出中",
    statusBadge: "badge-info",
  },
  {
    assetName: "高壓清洗機",
    borrower: "物業管理組",
    borrowedAt: "2026-03-12 09:00",
    dueAt: "2026-03-12 18:00",
    statusText: "已歸還",
    statusBadge: "badge-success",
  },
];

export const assetNotes = [
  "管理者端建議先做設備列表、借還記錄、耗材安全庫存與維養排程。",
  "住戶端後續可沿用同一資產主檔，補上登記、查詢、借出與歸還入口。",
  "若要支援折舊或報廢，建議後續增補資產生命周期欄位。",
];

export const pointStats = [
  { label: "本月發點", value: "+8,420", badge: "badge-success" },
  { label: "本月扣點", value: "-1,360", badge: "badge-danger" },
  { label: "活躍戶別", value: "87", badge: "badge-info" },
  { label: "待審核事件", value: "11", badge: "badge-warning" },
];

export const pointLedger = [
  {
    householdUid: "1_A9_3",
    eventName: "參與社區清潔日",
    change: "+120",
    balance: 980,
    operator: "活動管理員",
    createdAt: "2026-03-15 09:00",
    typeBadge: "badge-success",
    typeText: "加點",
  },
  {
    householdUid: "2_B1_12",
    eventName: "公設 no-show",
    change: "-80",
    balance: 410,
    operator: "公設管理員",
    createdAt: "2026-03-14 20:30",
    typeBadge: "badge-danger",
    typeText: "扣點",
  },
  {
    householdUid: "356_1_3",
    eventName: "回收分類達標",
    change: "+60",
    balance: 650,
    operator: "環保專員",
    createdAt: "2026-03-14 08:10",
    typeBadge: "badge-success",
    typeText: "加點",
  },
];

export const pointRanking = [
  { householdUid: "1_A9_3", score: 980, trend: "本月 +240" },
  { householdUid: "3_C5_12", score: 910, trend: "本月 +180" },
  { householdUid: "356_1_3", score: 650, trend: "本月 +60" },
  { householdUid: "5_D3_6", score: 320, trend: "本月 -40" },
];

export const pointRules = [
  "點數紀錄至少需要戶別、事件名稱、點數變化、餘額、操作人與時間。",
  "建議先做人工調整與事件匯入，之後再擴充自動發點規則。",
  "若後續接兌換商城，需補上凍結點數與消費流水。",
];