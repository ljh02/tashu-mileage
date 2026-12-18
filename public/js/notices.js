"use strict";

const noticePages = [
  [
    [32, "공영자전거 타슈 이용약관 개정 알림(2024년 12월 20일)", "2025-04-10"],
    [50, "2026년 타슈 이용만족도 조사 실시", "2026-12-04"],
    [47, "타슈 앱 업데이트 안내", "2026-11-27"],
    [36, '"타슈" 대여 전 안전수칙 확인 후 대여 하도록 절차 개선!', "2025-10-28"],
    [27, "타슈 대여소에 반드시 반납해주세요!!!(타슈 앱에 보이는 대여소)", "2023-08-02"],
    [26, "★ 지도에 표시되는 자전거 위치는 실제와 다를 수 있습니다", "2023-08-02"],
    [24, "☆ 반납사진은 대여소 위치를 확인할 수 있도록 촬영해주세요", "2023-08-02"],
    [49, "임시 폐쇄 대여소 안내(2026. 12. 09.)", "2026-11-30"],
    [28, "타슈 Open API 설명서-23-001-공영자전거타슈대여소현황", "2023-08-23"],
    [6, "☎ 문의사항은 타슈 관제센터(1899-2282)로 연락주세요", "2022-07-28"]
  ],
  [
    [3, "♥ 기본이용시간 1시간은 무료로 이용하실 수 있습니다.(재 대여 시 추가 요금 없음)", "2022-07-20"],
    [1, "♬ 타슈 시즌2 정식운영을 시작합니다", "2022-07-20"]
  ]
];

const noticeScreen = document.querySelector("#notice-screen");
const noticeList = document.querySelector("#notice-list");
const noticeScroll = noticeScreen.querySelector(".notice-scroll");
const noticeRow = document.querySelector("#notice-row");
const noticePageButtons = noticeScreen.querySelectorAll("[data-page]");

function renderNoticePage(page) {
  const rows = document.createDocumentFragment();
  for (const [id, title, date] of noticePages[page - 1]) {
    const row = noticeRow.content.cloneNode(true);
    row.querySelector("a").href = `https://bike.tashu.or.kr/noticeDetail.do?seq=${id}`;
    row.querySelector("strong").textContent = title;
    const dateElement = row.querySelector("time");
    dateElement.dateTime = date;
    dateElement.textContent = date.replaceAll("-", "/");
    rows.append(row);
  }
  noticeList.replaceChildren(rows);
  for (const button of noticePageButtons) {
    if (Number(button.dataset.page) === page) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  noticeScroll.scrollTop = 0;
}

function openNotices() {
  renderNoticePage(1);
  noticeScreen.showModal();
  noticeScroll.scrollTop = 0;
}

for (const button of noticePageButtons) {
  button.addEventListener("click", () => renderNoticePage(Number(button.dataset.page)));
}
