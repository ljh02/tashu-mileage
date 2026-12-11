"use strict";

const rentalPages = [
  [
    ["guide-helmet", "안전모 착용!", "브레이크, 체인, 안장 높이도 확인해요.\n운행 중 휴대전화 및 이어폰을 사용하지 않아요."],
    ["guide-signal", "과속금지 및 교통법규 준수!", "자전거도 차예요. 교통법규를 지키고,\n보행자의 보호와 안전을 위해 과속하지 않아요."],
    ["guide-drink", "음주 운전 금지!", "음주 후에는 절대 운전하지 마세요.\n자신과 타인의 생명을 위협합니다."],
    ["guide-passengers", "2인 이상 동반 탑승 금지!", "타슈는 1인용이에요.\n2인 이상 탑승할 경우 사고 날 확률이 높아져요."],
    ["guide-crossing", "횡단보도 주행 금지!", "횡단보도에서는 자전거에서 내려서 끌고 가요.\n야간 운행 시 전조등과 후미등을 꼭 확인해요."]
  ],
  [
    ["icon-qr", "자전거를 빌릴 때", "자전거 뒷부분에 붙은 QR코드를 스캔해주세요."],
    ["guide-helmet", "출발 전 확인", "잠금이 해제됐는지 확인하고 안전모를 착용한 후 출발해주세요."]
  ],
  [
    ["guide-storm", "눈, 비, 태풍에는 이용 자제!", "길이 미끄러우면 속도를 줄이고, 기상 상황이 나쁘면 이용을 자제해요."],
    ["guide-basket", "짐바구니는 가볍게!", "너무 무거운 짐을 실으면 자전거를 조종하기 어려워요."],
    ["guide-purpose", "타슈는 일반 생활용!", "경주, 산악등반, 자전거 묘기 등 특수한 목적으로 사용하지 않아요."]
  ],
  [
    ["icon-location", "타슈 대여소에 반납", "가까운 타슈 대여소를 찾아 자전거를 세워주세요."],
    ["icon-bike", "반납 완료 확인", "뒷부분의 잠금장치를 잠그고 반납 완료 알림을 확인해주세요."]
  ],
  [
    ["icon-support", "반납이 되지 않나요?", "대여소 앞에서 앱의 반납 기능을 이용하거나 고객센터에 문의해주세요."]
  ]
];

const rentalSafety = document.querySelector("#rental-safety");
const safetyRules = document.querySelector("#rental-safety-rules");
const safetyRuleTemplate = document.querySelector("#rental-safety-rule");
const safetyNext = document.querySelector("#rental-safety-next");
const safetyDots = [...rentalSafety.querySelectorAll(".rental-page-dots button")];
const rentalCamera = document.querySelector("#rental-camera");
const rentalVideo = document.querySelector("#rental-video");
const scanFrame = document.querySelector("#rental-scan-frame");
const cameraStatus = document.querySelector("#rental-camera-status");
const torchButton = document.querySelector("#rental-torch");
const manualDialog = document.querySelector("#rental-manual");
const bikeNumber = document.querySelector("#rental-bike-number");
const bikeNumberError = document.querySelector("#rental-number-error");
const qrCanvas = document.createElement("canvas");
qrCanvas.width = qrCanvas.height = 320;
const qrContext = qrCanvas.getContext("2d", { willReadFrequently: true });
let safetyPage = 0;
let rentalStationId;
let cameraSession = 0;
let rentalStream;
let scanTimer;

function renderSafetyPage(index) {
  safetyPage = index;
  const list = document.createDocumentFragment();
  for (const [iconId, heading, description] of rentalPages[index]) {
    const rule = safetyRuleTemplate.content.cloneNode(true);
    rule.querySelector("use").setAttribute("href", `#${iconId}`);
    rule.querySelector("h2").textContent = heading;
    rule.querySelector("p").textContent = description;
    list.append(rule);
  }
  safetyRules.replaceChildren(list);
  safetyRules.scrollTop = 0;
  safetyDots.forEach((dot, page) => {
    if (page === index) dot.setAttribute("aria-current", "step");
    else dot.removeAttribute("aria-current");
  });
  safetyNext.textContent = index === rentalPages.length - 1 ? "처음" : "다음";
}

function openRentalSafety(stationId) {
  rentalStationId = stationId;
  renderSafetyPage(0);
  rentalSafety.showModal();
}

function setCameraStatus(message) {
  if (cameraStatus.textContent === message) return;
  cameraStatus.textContent = message;
  cameraStatus.hidden = !message;
}

function stopStream(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

function stopRentalCamera() {
  cameraSession += 1;
  clearTimeout(scanTimer);
  stopStream(rentalStream);
  rentalStream = null;
  rentalVideo.srcObject = null;
  rentalVideo.hidden = true;
  torchButton.disabled = true;
  torchButton.setAttribute("aria-pressed", "false");
}

function completeRental() {
  if (!beginDemoRide(rentalStationId)) return false;
  if (manualDialog.open) manualDialog.close();
  stopRentalCamera();
  rentalCamera.close();
  return true;
}

function readCameraCode() {
  const { videoWidth, videoHeight, clientWidth, clientHeight } = rentalVideo;
  const scale = Math.max(clientWidth / videoWidth, clientHeight / videoHeight);
  const crop = Math.min(videoWidth, videoHeight, scanFrame.clientWidth / scale);
  const { width, height } = qrCanvas;
  qrContext.drawImage(rentalVideo, (videoWidth - crop) / 2, (videoHeight - crop) / 2, crop, crop, 0, 0, width, height);
  const frame = qrContext.getImageData(0, 0, width, height);
  return window.jsQR(frame.data, width, height)?.data.trim();
}

function scanRentalCamera(session) {
  if (session !== cameraSession || !rentalCamera.open) return;
  if (!manualDialog.open && rentalVideo.readyState >= 2 && rentalVideo.videoWidth) {
    const code = readCameraCode();
    if (code) {
      if (!/^(?:TASHU[_ -][A-Z0-9-]{3,32}|DJ\d+-\d{3,})$/i.test(code)) {
        setCameraStatus("타슈 자전거의 QR코드를 스캔하거나 자전거 번호를 입력해주세요.");
      } else {
        if (completeRental()) return;
        setCameraStatus("대여소에 이용 가능한 자전거가 없습니다.");
      }
    }
  }
  scanTimer = setTimeout(() => scanRentalCamera(session), 200);
}

async function startRentalCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setCameraStatus("카메라를 사용할 수 없습니다. 자전거 번호를 직접 입력해주세요.");
    return;
  }
  const session = ++cameraSession;
  setCameraStatus("카메라를 열고 있습니다.");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
    if (session !== cameraSession || !rentalCamera.open) {
      stopStream(stream);
      return;
    }
    rentalStream = stream;
    rentalVideo.srcObject = stream;
    rentalVideo.hidden = false;
    await rentalVideo.play();
    if (session !== cameraSession || !rentalCamera.open) return;
    torchButton.disabled = !stream.getVideoTracks()[0]?.getCapabilities?.().torch;
    if (qrContext && typeof window.jsQR === "function") {
      setCameraStatus("");
      scanRentalCamera(session);
    } else {
      setCameraStatus("QR 인식을 사용할 수 없습니다. 자전거 번호를 직접 입력해주세요.");
    }
  } catch (error) {
    if (session !== cameraSession || !rentalCamera.open) return;
    stopRentalCamera();
    if (error.name === "NotAllowedError") setCameraStatus("카메라 권한을 허용하거나 자전거 번호를 직접 입력해주세요.");
    else setCameraStatus("카메라를 사용할 수 없습니다. 자전거 번호를 직접 입력해주세요.");
  }
}

safetyNext.addEventListener("click", () => renderSafetyPage((safetyPage + 1) % rentalPages.length));
safetyDots.forEach((dot, page) => dot.addEventListener("click", () => renderSafetyPage(page)));
document.querySelector("#rental-safety-confirm").addEventListener("click", () => {
  rentalSafety.close();
  rentalCamera.showModal();
  startRentalCamera();
});
rentalCamera.addEventListener("close", () => {
  if (!rentalCamera.open) stopRentalCamera();
});
window.addEventListener("pagehide", stopRentalCamera);

torchButton.addEventListener("click", async () => {
  const track = rentalStream?.getVideoTracks()[0];
  if (!track) return;
  const enabled = torchButton.getAttribute("aria-pressed") !== "true";
  torchButton.disabled = true;
  try {
    await track.applyConstraints({ advanced: [{ torch: enabled }] });
    if (track === rentalStream?.getVideoTracks()[0]) torchButton.setAttribute("aria-pressed", String(enabled));
  } catch {
    if (track === rentalStream?.getVideoTracks()[0]) setCameraStatus("이 카메라에서는 손전등을 켤 수 없습니다.");
  } finally {
    if (track === rentalStream?.getVideoTracks()[0]) torchButton.disabled = false;
  }
});

document.querySelector("#rental-manual-open").addEventListener("click", () => {
  stopRentalCamera();
  bikeNumber.value = "";
  bikeNumberError.hidden = true;
  manualDialog.showModal();
});
manualDialog.addEventListener("close", () => {
  if (rentalCamera.open && !manualDialog.open) startRentalCamera();
});
document.querySelector("#rental-number-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!/^[A-Z0-9][A-Z0-9_-]{2,39}$/i.test(bikeNumber.value.trim())) {
    bikeNumberError.textContent = "QR코드의 문자 코드를 다시 확인해주세요.";
  } else if (completeRental()) {
    return;
  } else {
    bikeNumberError.textContent = "대여소에 이용 가능한 자전거가 없습니다.";
  }
  bikeNumberError.hidden = false;
});
