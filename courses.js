"use strict";

const courseInfo = [
  {
    name: "한밭수목원 ~ 동물원 ~ 금동고개길",
    stops: "한밭수목원 → 평송수련원 → 유등천 하상도로 → 유등교 → 복수교 → 동물원 → 금동고개",
    distance: "17km",
    duration: "왕복 3~4시간 소요",
    map: "course-01.jpg"
  },
  {
    name: "한밭수목원 ~ 월드컵경기장 ~ 동학사",
    stops: "한밭수목원 → 대전문화예술의 전당 → 하나로아파트 앞 도로 → 갑천대교 → 충남대 → 월드컵경기장 → 현충원 → 박정자삼거리 → 동학사 주차장",
    distance: "17km",
    duration: "왕복 3~4시간 소요",
    map: "course-02.jpg"
  },
  {
    name: "한밭수목원 ~ 대청댐가는길",
    stops: "한밭수목원 → 엑스포다리 건너 하상도로 → 갑천 하상도로(전민동 방면) → 원천교 하상도로 → 대전 정수장 → 전민동 엑스포 아파트 → 구즉 묵마을 입구 → 구즉 신구교 → 한국타이어 → 신탄진 → 대청댐",
    distance: "18km",
    duration: "왕복 3~4시간 소요",
    map: "course-03.jpg"
  },
  {
    name: "한밭수목원 ~ 침산동뿌리공원",
    stops: "한밭수목원 → 평송수련원 → 유등천 하상도로 → 유등교 → 복수교 → 안영동 농협마트 → 안영교 → 뿌리공원",
    distance: "11km",
    duration: "왕복 2시간 소요",
    map: "course-04.jpg"
  },
  {
    name: "과학기술대 ~ 연구단지길",
    stops: "한밭수목원 → 대덕대교 건너 좌회전 → 기상청 → 카이스트 우회전 → 연구단지 체육공원",
    distance: "4km",
    duration: "왕복 1시간 소요",
    map: "course-05.jpg"
  }
];

const featuredCourses = [
  {
    name: "대청호 자연 생태 자전거길",
    label: "대청호 자연 생태 자전거길_연인길",
    category: "연인길",
    intro: "대청호반을 따라 달리며 자연생태관, 추동습지보호구역, 국화꽃단지를 둘러볼 수 있다. 인근에는 드라마 촬영지와 찬샘마을, 연꽃마을, 신선바위가 있다. 계절마다 풍경이 달라 연인이나 가족과 함께 자전거를 타기 좋은 코스다.",
    stops: "대청호반 자연생태공원 → 대청호 자연생태관 → 국화꽃단지 → 전망좋은 곳",
    distance: "5.8km (왕복)",
    duration: "1시간 30분 (시속 15km 기준)",
    directions: "대전역 동광장 버스정류소에서 대청호반 자연생태공원까지 약 15km",
    tips: "가을에는 대청호반 억새밭에서 호수 풍경을 감상할 수 있다."
  },
  {
    name: "보문산의 자전거길",
    label: "보문산의 자전거 길_건강길",
    category: "건강길",
    intro: "보문산의 맑은 공기를 마시며 달리는 건강 코스다. 출발점과 도착점이 공원에 있어 자전거 나들이에 좋다.",
    stops: "보문산입구 → 청년의 광장 → 사정공원 → 대전오월드 → 뿌리공원",
    distance: "10km",
    duration: "왕복 2시간",
    directions: "대전역에서 보문산 입구까지 약 2.5km\n시내버스 802번",
    tips: "뿌리축제 기간에는 효월드를 함께 둘러볼 수 있다. 대전오월드의 주랜드, 조이랜드, 플라워랜드도 가족과 함께 들러볼 만하다."
  },
  {
    name: "로하스(신타길) 자전거길",
    label: "로하스(신타길) 자전거길_관광길",
    category: "관광길",
    intro: "금강 자전거길 국토종주 구간이자 2016년 투르 드 코리아가 열린 길이다. 신탄진역과 신탄진 IC에서 접근하기 편하다. 자전거를 타고 로하스 가족공원에서 캠핑을 하거나 레포츠센터에서 수상스포츠를 즐길 수 있다.",
    stops: "신탄진역 → 현도교 → 대청대교 → 레포츠센터 → 미호교 → 대청공원",
    distance: "7km",
    duration: "왕복 1시간 (시속 15km 기준)",
    directions: "신탄진역 하차 후 현도교 방향\n신탄진 IC 통과 후 신탄진 방면 좌회전(신탄진역까지 약 1.3km)",
    tips: "금강변을 따라 자전거를 탄 뒤 로하스 가족공원 캠핑장에서 오토캠핑, 글램핑, 카라반을 즐길 수 있다."
  }
];

const coursesScreen = document.querySelector("#courses-screen");
const coursePanel = document.querySelector("#course-panel");
const courseTabs = [...coursesScreen.querySelectorAll('[role="tab"]')];
const coursePicker = document.querySelector(".course-picker");
const courseToggle = document.querySelector("#course-picker-toggle");
const courseLabel = courseToggle.querySelector("span");
const courseOptions = document.querySelector("#course-options");
const courseCategory = document.querySelector("#course-category");
const courseName = document.querySelector("#course-name");
const courseIntro = document.querySelector("#course-intro");
const courseTripHeading = document.querySelector("#course-trip-heading");
const courseStops = document.querySelector("#course-stops");
const courseDistance = document.querySelector("#course-distance");
const courseDuration = document.querySelector("#course-duration");
const courseDirections = document.querySelector("#course-directions");
const courseTips = document.querySelector("#course-tips");
const courseMap = document.querySelector("#course-map");
const courseImage = courseMap.querySelector("img");

const courseGroups = [courseInfo, featuredCourses];
const courseSelections = [0, 0];
let courseGroupIndex = 0;

function setCoursePickerExpanded(expanded) {
  courseToggle.setAttribute("aria-expanded", String(expanded));
  courseOptions.hidden = !expanded;
}

function renderCourse() {
  const selectedIndex = courseSelections[courseGroupIndex];
  const courses = courseGroups[courseGroupIndex];
  const course = courses[selectedIndex];
  const featured = Boolean(course.category);
  coursePanel.classList.toggle("featured", featured);
  courseLabel.textContent = course.label ?? course.name;
  courseOptions.replaceChildren(...courses.map((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.courseIndex = index;
    button.textContent = option.label ?? option.name;
    if (index === selectedIndex) button.setAttribute("aria-current", "true");
    return button;
  }));
  courseCategory.textContent = course.category ?? "";
  courseName.textContent = course.name;
  courseIntro.textContent = course.intro ?? "";
  courseStops.textContent = course.stops;
  courseDistance.textContent = course.distance;
  courseDuration.textContent = course.duration;
  courseDirections.querySelector("p").textContent = course.directions ?? "";
  courseTips.querySelector("p").textContent = course.tips ?? "";
  for (const part of [courseCategory, courseIntro, courseTripHeading, courseDirections, courseTips]) {
    part.hidden = !featured;
  }
  courseMap.hidden = !course.map;
  if (course.map) {
    courseImage.src = `assets/${course.map}`;
    courseImage.alt = `${course.name} 코스 안내 지도`;
  }
}

function selectCourseTab(tab) {
  courseGroupIndex = courseTabs.indexOf(tab);
  selectTab(courseTabs, tab, coursePanel);
  setCoursePickerExpanded(false);
  renderCourse();
  coursePanel.scrollTop = 0;
}

function openRecommendedCourses() {
  courseSelections.fill(0);
  selectCourseTab(courseTabs[0]);
  coursesScreen.showModal();
}

bindTabs(courseTabs, selectCourseTab);
courseToggle.addEventListener("click", () => setCoursePickerExpanded(courseOptions.hidden));
courseOptions.addEventListener("click", event => {
  const option = event.target.closest("button[data-course-index]");
  if (!option) return;
  courseSelections[courseGroupIndex] = Number(option.dataset.courseIndex);
  setCoursePickerExpanded(false);
  renderCourse();
  courseToggle.focus({ preventScroll: true });
});
coursesScreen.addEventListener("click", event => {
  if (!coursePicker.contains(event.target)) setCoursePickerExpanded(false);
});
coursesScreen.addEventListener("cancel", event => {
  if (courseOptions.hidden) return;
  event.preventDefault();
  setCoursePickerExpanded(false);
  courseToggle.focus({ preventScroll: true });
});
