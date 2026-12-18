"use strict";

const demoCenter = [36.352, 127.4209];
const demoRental = { id: "ST0289", count: 14 };
// Westbound lanes from the transport corporation past Gyeryongdaegyo.
const simulationRoute = [
  [36.34975, 127.35249],
  [36.349637, 127.352273],
  [36.349412, 127.352005],
  [36.34917, 127.351629],
  [36.349006, 127.351329],
  [36.348894, 127.351039],
  [36.348816, 127.350803],
  [36.34873, 127.350502],
  [36.348661, 127.35002],
  [36.348609, 127.349526],
  [36.348617, 127.34841],
  [36.348617, 127.347638],
  [36.348617, 127.346458],
  [36.3486, 127.34460]
];
const simulationSpeed = 22;
const simulationArrivalOffset = 45;
const simulationRebalanceStationId = "ST0202";
const simulationStandardStationId = "ST0712";
const overviewZoom = 15;
const detailZoom = 17;
const stationRefreshInterval = 60_000;
const rebalanceReward = 150;
const lowStockLimit = 2;
const rebalanceMarkerLimit = 4;
const rideRecommendationRadius = 200;
const noticeUrl = "https://bike.tashu.or.kr/noticeDetail.do?seq=28";
let stations = window.tashuStations ?? [];
const message = document.querySelector("#map-message");
const toast = document.querySelector("#toast");
const menuButton = document.querySelector('[data-action="menu"]');
const mainMenu = document.querySelector("#main-menu");
const historyScreen = document.querySelector("#history-screen");
const customerScreen = document.querySelector("#customer-screen");
const bikeInfoScreen = document.querySelector("#bike-info-screen");
const insuranceScreen = document.querySelector("#insurance-screen");
const guideScreen = document.querySelector("#guide-screen");
const guideScroll = guideScreen.querySelector(".guide-scroll");
const mileageScreen = document.querySelector("#mileage-screen");
const mileagePanel = document.querySelector("#mileage-panel");
const mileageOverview = document.querySelector("#mileage-overview");
const teamRanking = document.querySelector("#team-ranking");
const goodsShop = document.querySelector("#goods-shop");
const paymentScreen = document.querySelector("#payment-screen");
const reportScreen = document.querySelector("#report-screen");
const searchScreen = document.querySelector("#search-screen");
const searchTitle = document.querySelector("#search-title");
const searchForm = document.querySelector("#station-search-form");
const searchQuery = document.querySelector("#station-query");
const searchOriginStatus = document.querySelector("#station-search-origin");
const searchScroll = document.querySelector(".station-search-scroll");
const searchResults = document.querySelector("#station-search-results");
const searchEmpty = document.querySelector("#station-search-empty");
const searchResultTemplate = document.querySelector("#station-search-result");
const historyPanel = document.querySelector("#history-panel");
const rideHistoryTab = document.querySelector("#ride-history-tab");
const paymentHistoryTab = document.querySelector("#payment-history-tab");
const sheet = document.querySelector("#sheet");
const sheetTitle = document.querySelector("#sheet-title");
const sheetBody = document.querySelector("#sheet-body");
const rentButton = document.querySelector("#rent-button");
const rideDock = document.querySelector("#ride-dock");
const rideReturnHelpButton = rideDock.querySelector('[data-action="rideReturnHelp"]');
const rideElapsed = document.querySelector("#ride-elapsed");
const simulationButton = document.querySelector('[data-action="simulation"]');
const simulationLabel = simulationButton.querySelector("span");
const refreshButton = document.querySelector('[data-action="refresh"]');
const locateButton = document.querySelector('[data-action="locate"]');
const locationLoading = document.querySelector("#location-loading");
const application = document.querySelector(".application");
const startupScreen = document.querySelector("#startup-screen");
const stationPanel = document.querySelector("#station-panel");
const stationPanelTitle = document.querySelector("#station-panel-title");
const stationPanelCount = document.querySelector("#station-panel-count");
const rideRecommendationPanel = document.querySelector("#ride-recommendation");
const rideRecommendationName = document.querySelector("#ride-recommendation-name");
const rideRecommendationDistance = document.querySelector("#ride-recommendation-distance");
const rideRecommendationReward = document.querySelector("#ride-recommendation-reward");
const rideRecommendationStatus = document.querySelector("#ride-recommendation-status");
let inventory = new Map(stations.map(station => [
  station.id,
  station.id === demoRental.id ? demoRental.count : station.count
]));
let stationSource = "demo";
let availabilityRequest;
let stationApiEnabled = true;
let lastAvailabilityRequestAt = 0;
let map;
let markers;
let locationLayer;
let locationMarker;
let locationHeading;
let lastKnownLocation;
let simulatedLocation;
let simulationFrame;
let simulationOnlyRide = false;
let searchOrigin;
let searchSession = 0;
let searchReturning = false;
let searchStations = [];
let gpsHeading = null;
let compassHeading = null;
let compassRequested = false;
let selectedStation;
let rideInProgress = false;
let rideStartedAt;
let rideElapsedTimer;
let rideLocation;
let rideLocationWatch;
let rideRecommendation;
const dismissedRideStations = new Set();
let toastTimer;
let renderFrame;
let tileLoaded = false;

function icon(name) {
  return `<svg aria-hidden="true"><use href="#icon-${name}"/></svg>`;
}

function showToast(text) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

function setBusy(button, busy) {
  button.disabled = busy;
  if (busy) button.setAttribute("aria-busy", "true");
  else button.removeAttribute("aria-busy");
}

function setLocationLoading(loading) {
  setBusy(locateButton, loading);
  locationLoading.hidden = !loading;
  application.inert = loading;
}

function updateLocationHeading() {
  if (!locationHeading) return;
  const heading = simulatedLocation ? null : compassHeading ?? gpsHeading;
  locationHeading.hidden = heading === null;
  if (heading !== null) locationHeading.style.setProperty("--location-heading", `${heading}deg`);
}

function showMapLocation(location, center = true) {
  const label = simulatedLocation ? "시뮬레이션 위치" : "내 위치";
  locationLayer.clearLayers();
  locationMarker = L.marker(location, {
    pane: "tooltipPane", interactive: false, keyboard: false,
    icon: L.divIcon({
      className: "my-location-icon",
      html: `<span class="my-location-marker" role="img" aria-label="${label}"><span class="my-location-heading" aria-hidden="true" hidden></span><span class="my-location-dot"></span></span>`,
      iconSize: [28, 28], iconAnchor: [14, 14]
    })
  }).addTo(locationLayer);
  locationHeading = locationMarker.getElement().querySelector(".my-location-heading");
  updateLocationHeading();
  if (center) map.setView(location, Math.max(detailZoom, map.getZoom()));
}

function onCompassReading(event) {
  if (Number.isFinite(event.webkitCompassHeading) && event.webkitCompassHeading >= 0) {
    compassHeading = event.webkitCompassHeading % 360;
  } else if ((event.absolute || event.type === "deviceorientationabsolute") && Number.isFinite(event.alpha)) {
    // Alpha increases counterclockwise. Map bearings increase clockwise from north.
    compassHeading = (360 - event.alpha) % 360;
  } else {
    return;
  }
  updateLocationHeading();
}

async function startCompass() {
  const orientation = window.DeviceOrientationEvent;
  if (!orientation || compassRequested) return;
  compassRequested = true;
  if (typeof orientation.requestPermission === "function") {
    try {
      if (await orientation.requestPermission(true) !== "granted") return;
    } catch {
      return;
    }
  }
  window.addEventListener("deviceorientation", onCompassReading);
  window.addEventListener("deviceorientationabsolute", onCompassReading);
}

function showSheet(title) {
  sheetTitle.textContent = title;
  sheetBody.replaceChildren();
  if (!sheet.open) sheet.showModal();
}

function openMenuScreen(screen) {
  mainMenu.close();
  screen.showModal();
}

function selectTab(tabs, selected, panel) {
  for (const tab of tabs) {
    tab.setAttribute("aria-selected", String(tab === selected));
    tab.tabIndex = tab === selected ? 0 : -1;
  }
  panel.setAttribute("aria-labelledby", selected.id);
}

function bindTabs(tabs, select) {
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", event => {
      let nextTab;
      if (event.key === "Home") nextTab = tabs[0];
      else if (event.key === "End") nextTab = tabs.at(-1);
      else if (event.key === "ArrowLeft") nextTab = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (event.key === "ArrowRight") nextTab = tabs[(index + 1) % tabs.length];
      if (!nextTab) return;
      event.preventDefault();
      select(nextTab);
      nextTab.focus();
    });
  }
}

const historyTabs = [rideHistoryTab, paymentHistoryTab];
const selectHistoryTab = tab => selectTab(historyTabs, tab, historyPanel);
const mileageTabs = [...mileageScreen.querySelectorAll('[role="tab"]')];

function selectMileageTab(tab) {
  selectTab(mileageTabs, tab, mileagePanel);
  mileageOverview.hidden = tab.id !== "mileage-tab-overview";
  teamRanking.hidden = tab.id !== "mileage-tab-team";
  goodsShop.hidden = tab.id !== "mileage-tab-shop";
  mileagePanel.scrollTop = 0;
}

const mileageStorageKey = "tashu-demo-mileage";
const mileageEntries = loadMileageEntries();
const mileageFilters = [...mileageOverview.querySelectorAll("[data-mileage-filter]")];
const mileageDateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });
const formatPoints = points => `${points.toLocaleString("ko-KR")} P`;
let mileageFilter = "all";

function getMileageBalance(entries = mileageEntries) {
  return entries.reduce((sum, entry) => sum + entry.points, 0);
}

function loadMileageEntries() {
  // 시연용 내역: 채움 대여소 반납 24회(24 × 150P = 3,600P)
  const day = 24 * 60 * 60 * 1000;
  const today = new Date().setHours(18, 30, 0, 0);
  const recentReturns = [
    ["어은동 한빛아파트(126동 건너편)", 1],
    ["어은동 어은치안센터 입구", 2],
    ["어은동 한빛아파트(126동 건너편)", 3],
    ["만년동 행정복지센터", 5],
    ["둔산동 가람아파트 상가", 6],
    ["어은동 어은치안센터 입구", 8]
  ];
  const entries = recentReturns.map(([station, daysAgo]) =>
    ({ title: `${station} 반납`, points: rebalanceReward, occurredAt: today - daysAgo * day }));
  entries.push({ title: `지난달 채움 반납 ${24 - recentReturns.length}회`, points: rebalanceReward * (24 - recentReturns.length), occurredAt: null });
  const startingBalance = getMileageBalance(entries);
  try {
    const savedBalance = sessionStorage.getItem("tashu-demo-goods-balance");
    const savedPoints = Number(savedBalance);
    if (savedBalance?.trim() && Number.isSafeInteger(savedPoints) && savedPoints >= 0 && savedPoints < startingBalance) {
      entries.unshift({ title: "이전 굿즈 교환", points: savedPoints - startingBalance, occurredAt: null });
    }

    const savedEntries = JSON.parse(sessionStorage.getItem(mileageStorageKey));
    if (Array.isArray(savedEntries) && savedEntries.length && savedEntries.every(entry =>
      typeof entry?.title === "string" && Number.isSafeInteger(entry.points) && entry.points !== 0
      && (entry.occurredAt === null || (Number.isSafeInteger(entry.occurredAt) && Number.isFinite(new Date(entry.occurredAt).getTime()))))) {
      const balance = getMileageBalance(savedEntries);
      if (Number.isSafeInteger(balance) && balance >= 0) return savedEntries;
    }
  } catch {
    // The demo can use an in-memory balance when storage is unavailable.
  }
  return entries;
}

function renderMileageHistory() {
  const list = mileageOverview.querySelector("#mileage-entries");
  const empty = mileageOverview.querySelector("#mileage-empty");
  const entries = mileageEntries.filter(({ points }) =>
    mileageFilter === "all" || (mileageFilter === "earned" ? points > 0 : points < 0));
  empty.textContent = mileageFilter === "spent" ? "아직 사용 내역이 없어요." : "표시할 이용 내역이 없어요.";
  renderMileageEntries(entries, list, empty);
}

function renderMileageEntries(entries, list, empty) {
  const template = mileageOverview.querySelector("#mileage-entry");
  const rows = document.createDocumentFragment();
  for (const { title, points, occurredAt } of entries) {
    const row = template.content.cloneNode(true);
    const earned = points > 0;
    row.querySelector("li").classList.toggle("is-earned", earned);
    row.querySelector(".mileage-entry-title").textContent = title;
    row.querySelector(".mileage-entry-type").textContent = earned ? "적립" : "사용";
    row.querySelector(".mileage-entry-points").textContent = `${earned ? "+" : "−"}${formatPoints(Math.abs(points))}`;
    const date = row.querySelector("time");
    date.hidden = occurredAt === null;
    if (occurredAt !== null) {
      date.dateTime = new Date(occurredAt).toISOString();
      date.textContent = mileageDateFormat.format(occurredAt);
    }
    rows.append(row);
  }
  list.replaceChildren(rows);
  list.hidden = entries.length === 0;
  empty.hidden = entries.length > 0;
}

function updateMileageBalances() {
  const formattedBalance = formatPoints(getMileageBalance());
  mileageOverview.querySelector("#mileage-balance").textContent = formattedBalance;
  goodsShop.querySelector("#shop-balance").textContent = formattedBalance;
}

function recordMileage(title, points, kind) {
  mileageEntries.unshift({ title, points, occurredAt: Date.now(), kind });
  try {
    sessionStorage.setItem(mileageStorageKey, JSON.stringify(mileageEntries));
  } catch {
    // The current page still reflects the updated balance.
  }
  updateMileageBalances();
  renderMileageHistory();
}

function setupMileageConversion() {
  const dialog = document.querySelector("#mileage-conversion");
  const overview = dialog.querySelector("#mileage-conversion-overview");
  const route = dialog.querySelector(".mileage-conversion-route");
  const start = dialog.querySelector("#mileage-conversion-start");
  const history = dialog.querySelector("#mileage-conversion-entries");
  const historyEmpty = dialog.querySelector("#mileage-conversion-empty");
  const historyTitle = dialog.querySelector("#mileage-conversion-history-title");
  const form = dialog.querySelector("#mileage-conversion-form");
  const amount = dialog.querySelector("#mileage-conversion-amount");
  const error = dialog.querySelector("#mileage-conversion-error");
  const next = dialog.querySelector("#mileage-conversion-next");
  const all = dialog.querySelector("#mileage-conversion-all");
  const review = dialog.querySelector("#mileage-conversion-review");
  const result = dialog.querySelector("#mileage-conversion-result");
  const conversionKind = "ontong-conversion";
  // 채워탔슈 2 P를 보람마일리지 1 P로 바꿔요. 현금성 전환보다 굿즈 교환이 유리하도록 정한 비율이에요.
  const conversionRate = 2;
  const toOntong = points => Math.floor(points / conversionRate);
  const convertibleBalance = () => getMileageBalance() - (getMileageBalance() % conversionRate);
  let pendingPoints = 0;

  function showPoints(id, points) {
    dialog.querySelector(`#mileage-conversion-${id}`).textContent = formatPoints(points);
  }

  function showOverview() {
    pendingPoints = 0;
    overview.hidden = false;
    route.hidden = true;
    form.hidden = true;
    review.hidden = true;
    result.hidden = true;
    const balance = getMileageBalance();
    const totalEarned = getMileageBalance(mileageEntries.filter(entry => entry.points > 0));
    showPoints("earned", totalEarned);
    showPoints("eligible", balance);
    start.disabled = balance === 0;
    const conversions = mileageEntries.filter(entry => entry.kind === conversionKind && entry.points < 0);
    renderMileageEntries(conversions, history, historyEmpty);
  }

  function validateAmount() {
    const balance = getMileageBalance();
    const value = amount.value.trim();
    const numeric = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value);
    const points = numeric ? Number(value.replaceAll(",", "")) : NaN;
    let message = "";
    if (balance === 0) message = "전환할 수 있는 포인트가 없어요.";
    else if (value && (!Number.isSafeInteger(points) || points <= 0)) message = `${conversionRate} P 이상의 정수로 입력해 주세요.`;
    else if (points > balance) message = "보유 포인트 이내로 입력해 주세요.";
    else if (points % conversionRate) message = `${conversionRate} P 단위로 입력해 주세요.`;
    const valid = Boolean(value) && !message;
    error.textContent = message;
    error.hidden = !message;
    amount.setAttribute("aria-invalid", String(Boolean(value && message)));
    next.disabled = !valid;
    all.disabled = convertibleBalance() === 0;
    return valid ? points : 0;
  }

  function showAmountStep() {
    pendingPoints = 0;
    overview.hidden = true;
    route.hidden = false;
    form.hidden = false;
    review.hidden = true;
    result.hidden = true;
    showPoints("available", getMileageBalance());
    validateAmount();
  }

  start.addEventListener("click", () => {
    amount.value = "";
    showAmountStep();
    amount.focus();
  });
  amount.addEventListener("input", validateAmount);
  all.addEventListener("click", () => {
    amount.value = String(convertibleBalance());
    validateAmount();
    amount.focus();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!dialog.open || form.hidden) return;
    pendingPoints = validateAmount();
    if (!pendingPoints) return;
    showPoints("cost", pendingPoints);
    showPoints("receive", toOntong(pendingPoints));
    showPoints("remainder", getMileageBalance() - pendingPoints);
    form.hidden = true;
    review.hidden = false;
    review.querySelector("h2").focus();
  });
  dialog.querySelector("#mileage-conversion-edit").addEventListener("click", () => {
    showAmountStep();
    amount.focus();
  });
  dialog.querySelector("#mileage-conversion-confirm").addEventListener("click", () => {
    if (!dialog.open || review.hidden || !pendingPoints) return;
    const points = pendingPoints;
    if (points > getMileageBalance()) {
      showAmountStep();
      amount.focus();
      return;
    }
    pendingPoints = 0;
    recordMileage(`온통대전 보람마일리지 ${formatPoints(toOntong(points))} 전환`, -points, conversionKind);
    const total = mileageEntries.reduce((sum, entry) =>
      entry.kind === conversionKind && entry.points < 0 ? sum + toOntong(-entry.points) : sum, 0);
    showPoints("transferred", toOntong(points));
    showPoints("total", total);
    showPoints("balance", getMileageBalance());
    review.hidden = true;
    result.hidden = false;
    result.querySelector("h2").focus();
  });
  dialog.querySelector("#mileage-conversion-done").addEventListener("click", () => {
    showOverview();
    historyTitle.focus();
  });

  return () => {
    showOverview();
    dialog.querySelector(".mileage-conversion-scroll").scrollTop = 0;
    dialog.showModal();
  };
}

function renderGoodsShop() {
  const products = [
    // 1P = 1원. 반납 1회 150P, 하루 300P·월 3,000P 상한 기준으로 단계를 나눴어요.
    // 입문(3,000~4,000P): 반납 20~27회, 하루 상한까지 모으면 10~14일
    {
      name: "꿈돌이 스티커",
      exchangePoints: 3000,
      photo: "goods-kkumdori-stickers.png",
      description: "꿈돌이와 꿈씨 패밀리를 담은 스티커 2종이에요. 다이어리나 휴대폰 케이스를 꾸밀 수 있어요."
    },
    {
      name: "꿈돌이 볼펜",
      exchangePoints: 3000,
      photo: "goods-kkumdori-pen.png",
      description: "펜 끝에 꿈돌이가 달린 다색 볼펜이에요. 수업이나 업무에서 가볍게 쓸 수 있어요."
    },
    {
      name: "꿈돌이 아크릴 키링",
      exchangePoints: 4000,
      photo: "goods-kkumdori-keyring.png",
      description: "로켓을 탄 꿈돌이 아크릴 키링이에요. 가방이나 열쇠에 달아 보세요."
    },
    {
      name: "꿈돌이 마그넷",
      exchangePoints: 4000,
      photo: "goods-kkumdori-magnets.jpg",
      description: "꿈돌이 꿈나라 마그넷이에요. 냉장고나 사무실 보드에 붙여 쓸 수 있어요."
    },
    {
      name: "꿈돌이 반사 스티커",
      exchangePoints: 4000,
      photo: "goods-kkumdori-reflective-stickers.jpg",
      description: "꿈돌이 얼굴과 자전거, 별 모양을 담은 반사 스티커예요. 개인 헬멧이나 소지품에 붙여 꾸밀 수 있어요."
    },
    // 기본(5,000~7,000P): 반납 34~47회, 월 상한 기준 2~3개월
    {
      name: "꿈돌이 방수 안장 커버",
      exchangePoints: 5000,
      photo: "goods-kkumdori-saddle-cover.jpg",
      description: "젖은 안장에 씌워 쓰는 휴대용 커버예요. 타슈를 반납할 때는 벗겨서 챙길 수 있어요."
    },
    {
      name: "꿈돌이 반사 발목 밴드",
      exchangePoints: 7000,
      photo: "goods-kkumdori-ankle-band.jpg",
      description: "발목에 감아 착용하는 반사 밴드예요. 야간에 빛을 받으면 은색 띠가 눈에 띄어요."
    },
    {
      name: "꿈돌이 클립 후미등",
      exchangePoints: 7000,
      photo: "goods-kkumdori-clip-taillight.jpg",
      description: "가방이나 옷에 집어 쓰는 꿈돌이 후미등이에요. 밤길에 뒤에서 오는 차와 자전거에 내 위치를 알려 줘요."
    },
    // 중급(10,000~12,000P): 반납 67~80회, 3~4개월
    {
      name: "꿈돌이 라이딩 물통",
      exchangePoints: 10000,
      photo: "goods-kkumdori-cycling-bottle.jpg",
      description: "노란 몸체에 꿈돌이를 담은 550mL 물통이에요. 가방에 챙겨 두고 쉬어 갈 때 한 모금 마셔보세요."
    },
    {
      name: "꿈돌이 에코백",
      exchangePoints: 10000,
      photo: "goods-kkumdori-tote.jpg",
      description: "꿈돌이를 담은 천 에코백이에요. 타슈 바구니에 쏙 들어가는 크기예요."
    },
    {
      name: "꿈돌이 텀블러",
      exchangePoints: 12000,
      photo: "goods-kkumdori-tumbler.jpg",
      description: "꿈돌이를 새긴 스테인리스 텀블러예요. 일회용 컵 대신 써 보세요."
    },
    // 장기 목표(17,000~20,000P): 반납 114~134회, 6~7개월
    {
      name: "꿈돌이 라이딩 반장갑",
      exchangePoints: 17000,
      photo: "goods-kkumdori-cycling-gloves.jpg",
      description: "손등에 꿈돌이를 담은 라이딩 반장갑이에요. 손바닥에는 핸들을 잡을 때 손을 받쳐 주는 패드를 댔어요."
    },
    {
      name: "꿈돌이 미니 슬링백",
      exchangePoints: 20000,
      photo: "goods-kkumdori-sling-bag.jpg",
      description: "휴대폰, 카드지갑, 열쇠를 챙겨 가볍게 멜 수 있는 슬링백이에요. 길이 조절이 가능한 어깨끈과 앞 지퍼 주머니가 있어요."
    }
  ];
  const formatProductPrice = points => points === null ? "교환 포인트 미정" : formatPoints(points);
  goodsShop.querySelector("#shop-user").textContent = mainMenu.querySelector(".drawer-name").textContent;

  const checkout = document.querySelector("#goods-checkout");
  const checkoutScroll = checkout.querySelector(".goods-checkout-scroll");
  const details = checkout.querySelector("#goods-checkout-details");
  const summary = checkout.querySelector(".goods-checkout-summary");
  const receipt = checkout.querySelector("#goods-checkout-receipt");
  const pay = checkout.querySelector("#goods-checkout-pay");
  const done = checkout.querySelector("#goods-checkout-done");
  let selectedProduct = null;

  function openCheckout(product) {
    selectedProduct = product;
    const { name, exchangePoints, photo, description } = product;
    const balance = getMileageBalance();
    const price = formatProductPrice(exchangePoints);
    const remaining = exchangePoints === null ? null : balance - exchangePoints;
    checkout.querySelector("#goods-checkout-image").src = `assets/${photo}`;
    checkout.querySelector("#goods-checkout-name").textContent = name;
    checkout.querySelector("#goods-checkout-description").textContent = description;
    checkout.querySelector("#goods-checkout-price").textContent = price;
    summary.hidden = remaining === null;
    if (remaining !== null) {
      checkout.querySelector("#goods-checkout-balance").textContent = formatPoints(balance);
      checkout.querySelector("#goods-checkout-cost").textContent = price;
      checkout.querySelector("#goods-checkout-remainder-label").textContent = remaining < 0 ? "부족한 마일리지" : "교환 후 잔액";
      checkout.querySelector("#goods-checkout-remainder").textContent = formatPoints(Math.abs(remaining));
    }
    details.hidden = false;
    receipt.hidden = true;
    pay.hidden = false;
    done.hidden = true;
    pay.disabled = remaining === null || remaining < 0;
    if (remaining === null) pay.textContent = "교환 준비 중";
    else pay.textContent = remaining < 0 ? `${formatPoints(-remaining)} 부족` : "포인트로 교환하기";
    checkout.showModal();
    checkoutScroll.scrollTop = 0;
  }

  pay.addEventListener("click", () => {
    if (!checkout.open || !selectedProduct || pay.disabled) return;
    const { name, exchangePoints } = selectedProduct;
    const balance = getMileageBalance();
    if (exchangePoints === null || balance < exchangePoints) return;

    selectedProduct = null;
    recordMileage(`${name} 교환`, -exchangePoints);
    checkout.querySelector("#goods-checkout-receipt-name").textContent = name;
    checkout.querySelector("#goods-checkout-receipt-cost").textContent = formatPoints(exchangePoints);
    checkout.querySelector("#goods-checkout-receipt-balance").textContent = formatPoints(getMileageBalance());
    details.hidden = true;
    pay.hidden = true;
    receipt.hidden = false;
    done.hidden = false;
    checkoutScroll.scrollTop = 0;
    checkout.querySelector("#goods-checkout-complete").focus();
  });

  const template = goodsShop.querySelector("#shop-product");
  const rows = document.createDocumentFragment();
  for (const product of products) {
    const { name, exchangePoints, photo } = product;
    const row = template.content.cloneNode(true);
    const button = row.querySelector("button");
    row.querySelector(".shop-product-photo").src = `assets/${photo}`;
    row.querySelector(".shop-product-name").textContent = name;
    row.querySelector(".shop-product-price").textContent = formatProductPrice(exchangePoints);
    button.addEventListener("click", () => openCheckout(product));
    rows.append(row);
  }
  goodsShop.querySelector("#shop-products").append(rows);
}

// 시연용 이번 주 채움 대수. 두 기준의 합계는 같아요(348대).
const teamRankings = {
  district: {
    label: "동네별",
    teams: [
      { name: "어은·궁동", bikes: 64, previousRank: 2 },
      { name: "둔산·용문", bikes: 57, previousRank: 1 },
      { name: "중리·오정", bikes: 49, previousRank: 3 },
      { name: "봉명·장대", bikes: 43, previousRank: 5 },
      { name: "월평·만년", bikes: 38, previousRank: 4 },
      { name: "도안·관저", bikes: 32, previousRank: 6 },
      { name: "홍도·용전", bikes: 26, previousRank: 8 },
      { name: "송촌·법동", bikes: 21, previousRank: 7 },
      { name: "탄방·갈마", bikes: 18, previousRank: 9 }
    ]
  },
  age: {
    label: "연령대별",
    teams: [
      { name: "20대", bikes: 132, previousRank: 1 },
      { name: "30대", bikes: 71, previousRank: 2 },
      { name: "40대", bikes: 54, previousRank: 3 },
      { name: "10대", bikes: 38, previousRank: 5 },
      { name: "50대", bikes: 33, previousRank: 4 },
      { name: "60대 이상", bikes: 20, previousRank: 6 }
    ]
  }
};
const teamRankingButtons = [...document.querySelectorAll("[data-team-ranking]")];

function renderTeamRankings(groupBy = "district") {
  const { label, teams } = teamRankings[groupBy];
  const title = `${label} 채움 순위`;
  document.querySelector("#team-ranking-title").textContent = title;
  document.querySelector("#team-standings").setAttribute("aria-label", title);
  for (const button of teamRankingButtons) button.setAttribute("aria-pressed", String(button.dataset.teamRanking === groupBy));
  const rowTemplate = document.querySelector("#team-ranking-row");
  const rows = document.createDocumentFragment();
  [...teams].sort((left, right) => right.bikes - left.bikes).forEach(({ name, bikes, previousRank }, index) => {
    const rank = index + 1;
    const movement = previousRank - rank;
    const row = rowTemplate.content.cloneNode(true);
    const number = row.querySelector(".team-rank-number");
    number.textContent = rank;
    number.setAttribute("aria-label", `${rank}위`);
    row.querySelector("h3").textContent = name;
    row.querySelector(".team-rank-total strong").textContent = bikes.toLocaleString("ko-KR");
    const change = row.querySelector(".team-rank-change");
    if (rank <= 3) {
      change.remove();
    } else if (movement === 0) {
      change.textContent = "–";
      change.setAttribute("aria-label", "지난주와 순위 같음");
    } else {
      const direction = movement > 0 ? "상승" : "하락";
      change.dataset.direction = movement > 0 ? "up" : "down";
      change.textContent = `${movement > 0 ? "▲" : "▼"} ${Math.abs(movement)}`;
      change.setAttribute("aria-label", `지난주보다 ${Math.abs(movement)}계단 ${direction}`);
    }
    rows.append(row);
  });
  document.querySelector("#team-standings").replaceChildren(rows);
}

const guideTabs = [...guideScreen.querySelectorAll('[role="tab"]')];
const guidePanels = [...guideScroll.querySelectorAll('[role="tabpanel"]')];

function selectGuideTab(tab) {
  const activePanel = document.getElementById(tab.getAttribute("aria-controls"));
  selectTab(guideTabs, tab, activePanel);
  for (const panel of guidePanels) panel.hidden = panel !== activePanel;
  guideScroll.scrollTop = 0;
}

function addNote(text, container = sheetBody) {
  const note = document.createElement("p");
  note.textContent = text;
  container.append(note);
}

function addAction(label, handler, primary = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = primary ? "sheet-action primary" : "sheet-action";
  button.textContent = label;
  button.addEventListener("click", handler);
  sheetBody.append(button);
}

function addLink(label, href) {
  const link = document.createElement("a");
  link.className = "sheet-action";
  link.textContent = label;
  link.href = href;
  if (href.startsWith("https://")) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  sheetBody.append(link);
}

function stationCount(station) {
  return inventory.get(station.id) ?? 0;
}

function isSimulationRebalanceStation(station) {
  return Boolean(simulatedLocation) && station.id === simulationRebalanceStationId;
}

function isRebalanceStation(station) {
  if (isSimulationRebalanceStation(station)) return true;
  if (simulatedLocation && station.id === simulationStandardStationId) return false;
  const hasCurrentInventory = stationSource === "live" || (stationSource === "demo" && simulatedLocation);
  return Boolean(hasCurrentInventory) && inventory.get(station.id) <= lowStockLimit;
}

function selectRebalanceStations(visible, viewport) {
  const selected = new Set();
  const center = map.getCenter();
  const recommendedId = rideRecommendation?.station.id;
  const candidates = visible
    .filter(station => isRebalanceStation(station)
      && (isSimulationRebalanceStation(station) || viewport.contains([station.lat, station.lng])))
    .map(station => ({ station, distance: center.distanceTo([station.lat, station.lng]) }))
    .sort((left, right) => Number(isSimulationRebalanceStation(right.station)) - Number(isSimulationRebalanceStation(left.station))
      || Number(right.station.id === recommendedId) - Number(left.station.id === recommendedId)
      || stationCount(left.station) - stationCount(right.station)
      || left.distance - right.distance || left.station.id.localeCompare(right.station.id));
  const markerPositions = [];
  for (const { station } of candidates) {
    const point = map.latLngToContainerPoint([station.lat, station.lng]);
    if (markerPositions.some(position => position.distanceTo(point) < 50)) continue;
    selected.add(station.id);
    markerPositions.push(point);
    if (selected.size === rebalanceMarkerLimit) break;
  }
  return selected;
}

function availabilityLabel() {
  if (stationSource === "live") return "타슈 Open API 조회 수량";
  if (stationSource === "last-known") return "마지막 API 조회 수량";
  return "시연용 수량";
}

function renderStationPanel(station) {
  stationPanelTitle.textContent = `${station.id.replace(/^ST0*/i, "")}. ${station.name}`;
  stationPanelCount.textContent = `${stationCount(station)}대`;
  stationPanelCount.title = availabilityLabel();
}

function selectStation(station) {
  selectedStation = station;
  renderStationPanel(station);
  rentButton.hidden = true;
  stationPanel.hidden = false;
  if (map) map.setView([station.lat, station.lng], Math.max(18, map.getZoom()));
  queueMarkerRender();
  stationPanelTitle.focus({ preventScroll: true });
}

function clearStationSelection() {
  if (!selectedStation) return;
  selectedStation = null;
  stationPanel.hidden = true;
  rentButton.hidden = rideInProgress;
  queueMarkerRender();
}

function openStation(station) {
  showSheet(station.name);
  addNote(station.address);
  addNote(`대여 가능 ${stationCount(station)}대 · ${availabilityLabel()}`);
  if (rideInProgress) {
    addAction("이 대여소에 반납하기", () => finishRide(station), true);
  } else if (stationCount(station) > 0) {
    addAction("대여하기", () => openRental(station), true);
  }
}

function stationsByDistance(point) {
  const radians = Math.PI / 180;
  const originLat = point.lat * radians;
  const originCos = Math.cos(originLat);
  return stations.map(station => {
    const stationLat = station.lat * radians;
    const deltaLng = (station.lng - point.lng) * radians;
    const chord = Math.sin((stationLat - originLat) / 2) ** 2
      + originCos * Math.cos(stationLat) * Math.sin(deltaLng / 2) ** 2;
    const distance = 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(chord)));
    return { station, distance };
  }).sort((left, right) => left.distance - right.distance);
}

function renderSearchResults() {
  const focusedStationId = searchResults.contains(document.activeElement)
    ? document.activeElement.dataset.stationId
    : undefined;
  const query = searchQuery.value.replace(/\s+/g, "").toLowerCase();
  const matches = query
    ? searchStations.filter(({ station }) => `${station.name} ${station.address ?? ""}`.replace(/\s+/g, "").toLowerCase().includes(query))
    : searchStations.slice(0, 30);
  const rows = document.createDocumentFragment();
  const countLabel = stationSource === "last-known" ? "마지막 조회" : "대여 가능";
  let focusTarget;
  for (const { station, distance } of matches) {
    const row = searchResultTemplate.content.cloneNode(true);
    const button = row.querySelector("button");
    button.dataset.stationId = station.id;
    if (station.id === focusedStationId) focusTarget = button;
    row.querySelector("strong").textContent = station.name;
    const distanceText = distance < 1000
      ? `${Math.round(distance)}m` : `${(distance / 1000).toFixed(1)}km`;
    row.querySelector(".station-search-distance").textContent = stationSource === "demo"
      ? distanceText : `${distanceText} · ${countLabel} ${stationCount(station)}대`;
    rows.append(row);
  }
  searchEmpty.hidden = matches.length > 0;
  searchResults.replaceChildren(rows);
  if (focusedStationId) (focusTarget ?? searchQuery).focus({ preventScroll: true });
}

function updateSearchStations() {
  searchStations = stationsByDistance(searchOrigin);
  renderSearchResults();
}

function openSearch(returning = false) {
  if (sheet.open) sheet.close();
  const center = map?.getCenter() ?? { lat: demoCenter[0], lng: demoCenter[1] };
  const session = ++searchSession;
  searchReturning = returning;
  searchOrigin = simulatedLocation ?? lastKnownLocation ?? center;
  searchOriginStatus.textContent = simulatedLocation ? "시뮬레이션 위치 기준" : lastKnownLocation ? "" : "지도 중심 기준";
  searchTitle.textContent = returning ? "반납 대여소 찾기" : "대여소 검색";
  searchQuery.value = "";
  updateSearchStations();
  searchScreen.showModal();
  searchScroll.scrollTop = 0;

  if (simulatedLocation || !navigator.geolocation) return;
  if (!lastKnownLocation) searchOriginStatus.textContent = "현재 위치 확인 중 · 지도 중심 기준";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (simulatedLocation || session !== searchSession || !searchScreen.open) return;
    lastKnownLocation = { lat: coords.latitude, lng: coords.longitude };
    searchOrigin = lastKnownLocation;
    searchOriginStatus.textContent = "";
    updateSearchStations();
  }, error => {
    if (simulatedLocation || session !== searchSession || !searchScreen.open) return;
    if (error.code === 1) lastKnownLocation = null;
    searchOrigin = lastKnownLocation ?? center;
    searchOriginStatus.textContent = lastKnownLocation ? "마지막 확인 위치 기준" : "지도 중심 기준";
    updateSearchStations();
  }, { maximumAge: 30000, timeout: 8000 });
}

function openRental(station) {
  if (rideInProgress) {
    openSearch(true);
    return;
  }
  if (!station || stationCount(station) === 0) {
    showSheet("자전거 대여");
    addNote("이 대여소에는 대여 가능한 자전거가 없습니다.");
    addAction("대여소 검색", () => openSearch());
    return;
  }
  if (sheet.open) sheet.close();
  openRentalSafety(station.id);
}

function nearbyRideStations() {
  const location = simulatedLocation ?? rideLocation;
  if (!rideInProgress || !location) return [];
  return stationsByDistance(location).filter(({ station, distance }) =>
    distance <= rideRecommendationRadius && isRebalanceStation(station));
}

function updateRideRecommendation(preferredStationId = rideRecommendation?.station.id, nearby = nearbyRideStations()) {
  const previousId = rideRecommendation?.station.id;
  rideRecommendation = nearby.find(({ station }) => station.id === preferredStationId && !dismissedRideStations.has(station.id))
    ?? nearby.find(({ station }) => station.id === previousId)
    ?? nearby.find(({ station }) => !dismissedRideStations.has(station.id));
  const nextId = rideRecommendation?.station.id;
  const isOpen = Boolean(rideRecommendation);
  if (isOpen) {
    const { station, distance } = rideRecommendation;
    rideRecommendationName.textContent = station.name;
    rideRecommendationDistance.textContent = `현재 위치에서 ${Math.round(distance)}m`;
    rideRecommendationReward.textContent = `+${rebalanceReward} P`;
  } else if (rideRecommendationPanel.contains(document.activeElement)) {
    (rideInProgress ? rideReturnHelpButton : rentButton).focus({ preventScroll: true });
  }
  rideRecommendationPanel.inert = !isOpen;
  rideRecommendationPanel.classList.toggle("is-open", isOpen);
  if (nextId !== previousId) {
    rideRecommendationStatus.textContent = isOpen ? `반납 추천 대여소 ${rideRecommendation.station.name}` : "";
    queueMarkerRender();
  }
}

function dismissRideRecommendation() {
  for (const { station } of nearbyRideStations()) dismissedRideStations.add(station.id);
  rideRecommendation = null;
  rideRecommendationStatus.textContent = "";
  updateRideRecommendation();
  queueMarkerRender();
}

function startRideLocationWatch() {
  if (!rideInProgress || simulatedLocation || rideLocationWatch !== undefined || !navigator.geolocation) return;
  const watch = navigator.geolocation.watchPosition(({ coords }) => {
    if (rideLocationWatch !== watch) return;
    rideLocation = { lat: coords.latitude, lng: coords.longitude };
    lastKnownLocation = rideLocation;
    gpsHeading = Number.isFinite(coords.heading) ? coords.heading : null;
    if (map) showMapLocation(rideLocation, false);
    updateRideRecommendation();
  }, () => {
    if (rideLocationWatch !== watch) return;
    rideLocation = null;
    updateRideRecommendation();
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
  rideLocationWatch = watch;
}

function stopRideLocationWatch() {
  if (rideLocationWatch !== undefined) navigator.geolocation.clearWatch(rideLocationWatch);
  rideLocationWatch = undefined;
  rideLocation = null;
}

function updateRideElapsed() {
  if (!rideInProgress) return;
  const minutes = Math.max(0, Math.floor((Date.now() - rideStartedAt) / 60_000));
  rideElapsed.textContent = `${minutes}분`;
}

function startRide() {
  rideInProgress = true;
  dismissedRideStations.clear();
  rideStartedAt = Date.now();
  updateRideElapsed();
  rideElapsedTimer = setInterval(updateRideElapsed, 60_000);
  clearStationSelection();
  rentButton.hidden = true;
  rideDock.hidden = false;
  queueMarkerRender();
  startRideLocationWatch();
  updateRideRecommendation();
}

function stopSimulationMovement() {
  if (simulationFrame !== undefined) cancelAnimationFrame(simulationFrame);
  simulationFrame = undefined;
}

function setSimulationButton(active) {
  simulationButton.classList.toggle("is-active", active);
  simulationLabel.textContent = active ? "시뮬레이션 종료" : "시뮬레이션";
}

function clearSimulationLocation() {
  stopSimulationMovement();
  map.stop();
  simulatedLocation = null;
  setSimulationButton(false);
  if (lastKnownLocation && L.latLngBounds(map.options.maxBounds).contains(lastKnownLocation)) {
    showMapLocation(lastKnownLocation, false);
  } else {
    locationLayer.clearLayers();
    locationMarker = undefined;
    locationHeading = undefined;
  }
}

function endSimulation() {
  clearSimulationLocation();
  if (simulationOnlyRide) {
    stopRide();
  } else {
    rideLocation = lastKnownLocation;
    startRideLocationWatch();
    updateRideRecommendation();
    queueMarkerRender();
  }
}

function routePoint({ from, to }, fraction) {
  return L.latLng(
    from.lat + (to.lat - from.lat) * fraction,
    from.lng + (to.lng - from.lng) * fraction
  );
}

function closestSimulationPoint(segments, station) {
  // Scale longitude for the local latitude when projecting onto the road.
  const longitudeScale = Math.cos(station.lat * Math.PI / 180);
  const target = L.latLng(station.lat, station.lng);
  let closest;
  for (const segment of segments) {
    const { from, to, start, length } = segment;
    const dx = (to.lng - from.lng) * longitudeScale;
    const dy = to.lat - from.lat;
    const x = (station.lng - from.lng) * longitudeScale;
    const y = station.lat - from.lat;
    const fraction = Math.max(0, Math.min((x * dx + y * dy) / (dx * dx + dy * dy), 1));
    const point = routePoint(segment, fraction);
    const offset = point.distanceTo(target);
    if (!closest || offset < closest.offset) {
      closest = { station, point, offset, progress: start + length * fraction };
    }
  }
  return closest;
}

function startSimulationRide() {
  stopRideLocationWatch();
  const route = simulationRoute.map(point => L.latLng(point));
  let routeLength = 0;
  const segments = route.slice(1).map((to, index) => {
    const from = route[index];
    const length = from.distanceTo(to);
    const segment = { from, to, start: routeLength, length };
    routeLength += length;
    return segment;
  });
  simulatedLocation = route[0];
  setSimulationButton(true);
  showMapLocation(simulatedLocation);
  if (!rideInProgress) {
    simulationOnlyRide = true;
    startRide();
  } else {
    clearStationSelection();
    dismissedRideStations.clear();
    updateRideRecommendation();
    queueMarkerRender();
  }
  showToast("시뮬레이션 주행을 시작했어요.");

  const arrivalPoints = new WeakMap();
  let segmentIndex = 0;
  let progress = 0;
  let nextArrival;
  let lastTime = performance.now();
  let lastFollow = -Infinity;
  function advance(time) {
    const elapsed = Math.max(0, Math.min(time - lastTime, 100));
    lastTime = time;
    const follow = time - lastFollow >= 240;
    const nearby = follow ? nearbyRideStations() : undefined;
    if (nearby) {
      nextArrival = undefined;
      for (const { station } of nearby) {
        let candidate = arrivalPoints.get(station);
        if (!candidate) {
          candidate = closestSimulationPoint(segments, station);
          arrivalPoints.set(station, candidate);
        }
        if (candidate.offset > simulationArrivalOffset || candidate.progress < progress) continue;
        if (!nextArrival || candidate.progress < nextArrival.progress) nextArrival = candidate;
      }
    }
    progress = Math.min(progress + elapsed * simulationSpeed / 1000, routeLength);
    const arrival = nextArrival && progress >= nextArrival.progress
      && isRebalanceStation(nextArrival.station) ? nextArrival : null;
    while (segmentIndex < segments.length - 1 && progress >= segments[segmentIndex + 1].start) {
      segmentIndex++;
    }
    const segment = segments[segmentIndex];
    simulatedLocation = arrival?.point ?? routePoint(segment, (progress - segment.start) / segment.length);
    locationMarker.setLatLng(simulatedLocation);
    const reachedEnd = progress === routeLength;
    if (arrival) {
      updateRideRecommendation(arrival.station.id);
    } else if (follow || reachedEnd) {
      updateRideRecommendation(undefined, nearby);
    }
    if (follow || reachedEnd || arrival) {
      lastFollow = time;
      if (!sheet.open || arrival) map.panTo(simulatedLocation, { duration: 0.2, easeLinearity: 1 });
    }
    simulationFrame = arrival || reachedEnd ? undefined : requestAnimationFrame(advance);
  }
  simulationFrame = requestAnimationFrame(advance);
}

function beginDemoRide(stationId) {
  const count = inventory.get(stationId);
  if (rideInProgress || !count) return false;
  if (stationSource === "demo") inventory.set(stationId, count - 1);
  startRide();
  showToast("시연용 대여가 시작됐습니다.");
  return true;
}

function stopRide() {
  rideInProgress = false;
  simulationOnlyRide = false;
  clearInterval(rideElapsedTimer);
  const focusedRideAction = rideDock.contains(document.activeElement);
  rideDock.hidden = true;
  rentButton.hidden = false;
  if (focusedRideAction) rentButton.focus({ preventScroll: true });
  stopRideLocationWatch();
  updateRideRecommendation();
  queueMarkerRender();
}

function finishRide(station) {
  if (!rideInProgress) return;
  const earnsMileage = isRebalanceStation(station);
  if (stationSource === "demo" && !simulationOnlyRide) inventory.set(station.id, stationCount(station) + 1);
  if (simulatedLocation) clearSimulationLocation();
  stopRide();
  showSheet("반납 완료");
  addNote(`${station.name}에 시연용 반납을 완료했습니다.`);
  if (earnsMileage) {
    recordMileage(`${station.name} 반납`, rebalanceReward);
    addNote(`${formatPoints(rebalanceReward)}가 적립됐어요.`);
  }
  addAction("확인", () => sheet.close(), true);
}

function addMarker(coordinates, options, action) {
  const interactive = Boolean(action);
  const marker = L.marker(coordinates, {
    icon: L.divIcon(options),
    interactive,
    keyboard: interactive,
    zIndexOffset: options.zIndexOffset ?? 0
  });
  marker.addTo(markers);
  if (interactive) {
    marker.getElement().setAttribute("aria-label", options.label);
    marker.on("click", action);
  }
}

function formatMapBikeCount(count) {
  return count >= 30 ? "30+" : String(count);
}

function addClusters(visible, zoom) {
  const groups = new Map();
  const gridSize = 37;
  for (const station of visible) {
    const point = map.project([station.lat, station.lng], zoom);
    const key = `${Math.floor(point.x / gridSize)}:${Math.floor(point.y / gridSize)}`;
    const group = groups.get(key) ?? { lat: 0, lng: 0, count: 0, size: 0 };
    group.lat += station.lat;
    group.lng += station.lng;
    group.count += stationCount(station);
    group.size++;
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const point = [group.lat / group.size, group.lng / group.size];
    const side = group.count === 0 ? 31 : group.count >= 10 ? 45 : 42;
    addMarker(point, {
      className: "cluster-icon",
      html: `<span class="cluster-marker">${formatMapBikeCount(group.count)}</span>`,
      iconSize: [side, side],
      iconAnchor: [side / 2, side / 2],
      label: `대여소 ${group.size}곳, 자전거 ${group.count}대 · ${availabilityLabel()}. 클릭하면 확대합니다.`
    }, () => map.setView(point, Math.min(detailZoom + 1, zoom + 3)));
  }
}

function addStations(visible, zoom, rebalanceStations) {
  for (const station of visible) {
    const count = stationCount(station);
    const point = [station.lat, station.lng];
    const isSelected = selectedStation?.id === station.id;
    const isRebalance = rebalanceStations.has(station.id);
    if (stationSource === "demo" && zoom >= detailZoom && count > 0) {
      // Individual bike positions are deterministic demo offsets around each actual station.
      const origin = map.project(point, zoom);
      const bikeCount = Math.min(count, zoom >= 18 ? 5 : 2);
      for (let index = 0; index < bikeCount; index++) {
        const angle = index * 1.26 - 1.8;
        const distance = index % 2 === 0 ? 25 : 38;
        const offset = L.point(Math.cos(angle) * distance, Math.sin(angle) * distance);
        addMarker(map.unproject(origin.add(offset), zoom), {
          className: "bike-icon",
          html: `<span class="bike-pin" aria-hidden="true">${icon("bike")}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 26],
          zIndexOffset: -100
        });
      }
    }
    const markerClass = isRebalance ? "station-marker is-rebalance" : "station-marker";
    const reward = isRebalance ? `<span class="station-reward" aria-hidden="true">+${rebalanceReward}</span>` : "";
    const rewardLabel = isRebalance ? ` · 배치 필요, ${rebalanceReward}포인트` : "";
    addMarker(point, {
      className: "station-icon",
      html: `<span class="${markerClass}${isSelected ? " is-selected" : ""}"><img src="assets/station.svg" alt=""><span class="station-brand"></span><span class="station-count">${formatMapBikeCount(count)}</span>${reward}</span>`,
      iconSize: [44, 51],
      iconAnchor: [22, 47],
      zIndexOffset: isSelected ? 200 : isRebalance ? 130 : 100,
      label: `${station.name}, 자전거 ${count}대 · ${availabilityLabel()}${rewardLabel}`
    }, () => {
      if (rideInProgress) openStation(station);
      else selectStation(station);
    });
  }
}

function queueMarkerRender() {
  if (!map || renderFrame) return;
  renderFrame = requestAnimationFrame(() => {
    renderFrame = null;
    const zoom = map.getZoom();
    const viewport = map.getBounds();
    const bounds = viewport.pad(0.22);
    const visible = stations.filter(station => bounds.contains([station.lat, station.lng]));
    const rebalanceStations = selectRebalanceStations(visible, viewport);
    markers.clearLayers();
    if (zoom < detailZoom) {
      const individualStationIds = new Set(rebalanceStations);
      if (simulatedLocation) individualStationIds.add(simulationStandardStationId);
      addClusters(visible.filter(station => !individualStationIds.has(station.id)), zoom);
      addStations(visible.filter(station => individualStationIds.has(station.id)), zoom, rebalanceStations);
    } else {
      addStations(visible, zoom, rebalanceStations);
    }
  });
}

function startMap() {
  if (!window.L) {
    message.textContent = "지도 모듈을 불러올 수 없습니다. 연결을 확인한 다음 페이지를 새로고침하세요.";
    message.hidden = false;
    return;
  }
  map = L.map("map", {
    minZoom: overviewZoom - 1,
    maxZoom: 19,
    bounceAtZoomLimits: false,
    maxBounds: [[36.16, 127.19], [36.55, 127.61]],
    maxBoundsViscosity: 0.8,
    zoomControl: false,
    scrollWheelZoom: true,
    attributionControl: true
  }).setView(demoCenter, overviewZoom);
  map.attributionControl.setPrefix(false);
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    noWrap: true,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
  });
  tiles.on("tileload", () => {
    tileLoaded = true;
    message.hidden = true;
  });
  tiles.on("tileerror", () => {
    if (tileLoaded) return;
    message.textContent = "지도 배경에 연결할 수 없습니다. 잠시 후 새로고침을 눌러주세요.";
    message.hidden = false;
  });
  tiles.addTo(map);
  markers = L.layerGroup().addTo(map);
  locationLayer = L.layerGroup().addTo(map);
  map.on("moveend zoomend resize", queueMarkerRender);
  map.on("click", event => {
    if (!event.originalEvent.target.closest(".bike-icon")) clearStationSelection();
  });
  map.on("locationfound", event => {
    setLocationLoading(false);
    lastKnownLocation = event.latlng;
    if (!L.latLngBounds(map.options.maxBounds).contains(event.latlng)) {
      showToast("현재 위치는 대전 시연 범위 밖입니다.");
      return;
    }
    gpsHeading = Number.isFinite(event.heading) ? event.heading : null;
    showMapLocation(event.latlng);
    if (rideInProgress) {
      rideLocation = event.latlng;
      startRideLocationWatch();
      updateRideRecommendation();
    }
  });
  map.on("locationerror", event => {
    setLocationLoading(false);
    showToast(event.code === 1
      ? "브라우저에서 위치 접근을 허용해주세요."
      : "내 위치를 확인하지 못했습니다. 기기의 위치 설정을 확인해주세요.");
  });
  new ResizeObserver(() => map.invalidateSize({ pan: false })).observe(map.getContainer());
  queueMarkerRender();
  return tiles;
}

const tiles = startMap();

function loadStationAvailability() {
  if (!availabilityRequest) {
    lastAvailabilityRequestAt = Date.now();
    availabilityRequest = fetch("/api/stations", { signal: AbortSignal.timeout(8500) })
      .then(response => {
        if (!response.ok) throw new Error("Station API unavailable");
        return response.json();
      })
      .then(data => {
        stationApiEnabled = data.source !== "demo";
        if (data.source !== "live") {
          if (stationSource === "live") stationSource = "last-known";
          return;
        }
        if (!data.stations?.length) throw new Error("Empty station snapshot");
        const nextInventory = new Map(data.stations.map(station => [station.id, station.count]));
        stations = data.stations;
        inventory = nextInventory;
        stationSource = "live";
        if (selectedStation) {
          const nextSelection = stations.find(station => station.id === selectedStation.id);
          if (nextSelection) selectedStation = nextSelection;
          else clearStationSelection();
        }
      })
      .catch(() => {
        if (stationSource === "live") stationSource = "last-known";
      })
      .finally(() => {
        availabilityRequest = null;
        if (selectedStation) renderStationPanel(selectedStation);
        if (searchScreen.open) updateSearchStations();
        updateRideRecommendation();
        queueMarkerRender();
      });
  }
  return availabilityRequest;
}

function refreshVisibleStations() {
  if (stationApiEnabled && !document.hidden && Date.now() - lastAvailabilityRequestAt >= stationRefreshInterval) {
    loadStationAvailability();
  }
}

function waitForMapTiles(timeoutMs) {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timeout);
      tiles.off("load", finish);
      resolve();
    };
    const timeout = setTimeout(finish, timeoutMs);
    tiles.once("load", finish);
  });
}

function reloadMapTiles() {
  tileLoaded = false;
  const ready = waitForMapTiles(10000);
  tiles.redraw();
  return ready;
}

async function revealInitialMap() {
  const mapReady = tiles?.isLoading() ? waitForMapTiles(4000) : undefined;
  await Promise.all([loadStationAvailability(), mapReady]);
  requestAnimationFrame(() => {
    application.inert = false;
    startupScreen.classList.add("is-done");
    startupScreen.setAttribute("aria-hidden", "true");
    if (stationApiEnabled && stationSource === "demo") {
      showToast("실시간 대여소 정보를 불러오지 못해 시연용 수량을 표시합니다.");
    }
  });
}

const actions = {
  menu() {
    mainMenu.showModal();
    menuButton.setAttribute("aria-expanded", "true");
  },
  closeMenu() { mainMenu.close(); },
  history() {
    selectHistoryTab(rideHistoryTab);
    openMenuScreen(historyScreen);
  },
  closeHistory() { historyScreen.close(); },
  customerCenter() { openMenuScreen(customerScreen); },
  bikeInfo() { openMenuScreen(bikeInfoScreen); },
  insurance() {
    openMenuScreen(insuranceScreen);
    insuranceScreen.querySelector(".insurance-scroll").scrollTop = 0;
  },
  mileage() {
    selectMileageTab(mileageTabs[0]);
    openMenuScreen(mileageScreen);
  },
  convertMileage: setupMileageConversion(),
  mileageGoods() {
    const shopTab = document.querySelector("#mileage-tab-shop");
    selectMileageTab(shopTab);
    shopTab.focus({ preventScroll: true });
  },
  guide() {
    selectGuideTab(guideTabs[0]);
    openMenuScreen(guideScreen);
    guideScroll.scrollTop = 0;
  },
  guideFees() {
    showSheet("이용요금 안내");
    addNote("기본 이용시간 1시간은 무료입니다. 대여 1회 기준으로 초과 시간은 30분당 500원이며, 추가요금은 최대 5,000원입니다.");
    addNote("1시간 안에 반납한 뒤 다시 대여하면 추가요금 없이 이용할 수 있습니다.");
    addLink("타슈 공식 이용안내", "https://bike.tashu.or.kr/main.do#guide");
  },
  unlockRide() { if (sheet.open) sheet.close(); },
  rideUnlockHelp() {
    showSheet("잠금장치가 열리지 않을 때");
    addNote("자전거 옆에서 잠금 해제를 다시 시도해주세요.");
    addAction("잠금 해제 다시 시도", actions.unlockRide, true);
  },
  rideReturnHelp() {
    showSheet("잠갔는데 반납이 안 될 때");
    addNote("타슈 대여소에 자전거를 세웠다면 앱으로 반납을 진행할 수 있어요.");
    addAction("앱으로 반납", () => openSearch(true), true);
  },
  courses() {
    if (mainMenu.open) mainMenu.close();
    openRecommendedCourses();
  },
  payment() { openMenuScreen(paymentScreen); },
  simulation() {
    if (!map) {
      showToast("지도를 먼저 불러와주세요.");
      return;
    }
    if (simulatedLocation) {
      endSimulation();
      showToast("시뮬레이션을 종료했어요.");
    } else {
      startSimulationRide();
    }
  },
  dismissRideRecommendation,
  report() {
    document.querySelector("#report-form").reset();
    reportScreen.showModal();
  },
  search() { openSearch(); },
  myInquiries() {
    showSheet("나의 민원");
    addNote("조회된 내역이 없어요.");
  },
  bikeOpenApi() {
    showSheet("Open API");
    addNote(`대여소 수량 · ${availabilityLabel()}. 개별 자전거 마커 위치는 시연용입니다.`);
    addLink("타슈 Open API 안내", noticeUrl);
  },
  settings() {
    mainMenu.close();
    showSheet("설정");
    addAction("대여소 검색", () => openSearch());
    addAction("처음 지도 보기", () => {
      sheet.close();
      clearStationSelection();
      map?.setView(demoCenter, overviewZoom);
    });
  },
  notice() { openNotices(); },
  async refresh() {
    if (!map) {
      window.location.reload();
      return;
    }
    setBusy(refreshButton, true);
    try {
      await Promise.all([reloadMapTiles(), loadStationAvailability()]);
    } finally {
      setBusy(refreshButton, false);
    }
  },
  locate() {
    if (!map) {
      showToast("지도를 먼저 불러와주세요.");
      return;
    }
    if (!navigator.geolocation) {
      showToast("이 브라우저에서는 위치를 확인할 수 없습니다.");
      return;
    }
    if (simulatedLocation) endSimulation();
    toast.hidden = true;
    setLocationLoading(true);
    startCompass();
    map.locate({ setView: false, enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  },
  rent() {
    if (rideInProgress) {
      openSearch(true);
      return;
    }
    const center = map?.getCenter();
    const underDemoCenter = !center || center.distanceTo(demoCenter) < 100;
    const nearby = center ? stationsByDistance(center).map(entry => entry.station) : stations;
    const station = (stationSource === "demo" && underDemoCenter && stations.find(item => item.id === demoRental.id))
      || nearby.find(item => stationCount(item) > 0)
      || nearby[0];
    if (station) openRental(station);
    else showToast("선택할 대여소를 불러오지 못했습니다.");
  }
};

document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("click", () => actions[button.dataset.action]());
});
mainMenu.addEventListener("close", () => menuButton.setAttribute("aria-expanded", "false"));
bindTabs(historyTabs, selectHistoryTab);
bindTabs(guideTabs, selectGuideTab);
bindTabs(mileageTabs, selectMileageTab);
for (const filter of mileageFilters) {
  filter.addEventListener("click", () => {
    mileageFilter = filter.dataset.mileageFilter;
    for (const button of mileageFilters) button.setAttribute("aria-pressed", String(button === filter));
    renderMileageHistory();
  });
}
updateMileageBalances();
renderMileageHistory();
renderTeamRankings();
for (const button of teamRankingButtons) {
  button.addEventListener("click", () => renderTeamRankings(button.dataset.teamRanking));
}
renderGoodsShop();
searchForm.addEventListener("submit", event => {
  event.preventDefault();
  searchScroll.scrollTop = 0;
  renderSearchResults();
});
searchQuery.addEventListener("input", () => {
  searchScroll.scrollTop = 0;
  renderSearchResults();
});
searchResults.addEventListener("click", event => {
  const button = event.target.closest("button[data-station-id]");
  if (!button) return;
  const station = stations.find(item => item.id === button.dataset.stationId);
  if (!station) return;
  searchScreen.close();
  if (searchReturning || rideInProgress) {
    clearStationSelection();
    map?.setView([station.lat, station.lng], 18);
    openStation(station);
  } else selectStation(station);
});
document.querySelector(".sheet-close").addEventListener("click", () => sheet.close());
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.querySelector("dialog[open]") && selectedStation) {
    clearStationSelection();
    rentButton.focus();
  }
});
sheet.addEventListener("click", event => {
  if (event.target === sheet) sheet.close();
});

revealInitialMap();
window.setInterval(refreshVisibleStations, stationRefreshInterval);
document.addEventListener("visibilitychange", refreshVisibleStations);
document.addEventListener("visibilitychange", updateRideElapsed);
window.addEventListener("pagehide", stopRideLocationWatch);
window.addEventListener("pageshow", startRideLocationWatch);
