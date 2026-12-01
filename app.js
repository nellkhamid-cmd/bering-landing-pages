const menuButton = document.querySelector(".menu-toggle");
const menu = document.querySelector(".site-nav");
const desktop = matchMedia("(min-width: 960px)");
const mobile = matchMedia("(max-width: 749px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function setMenu(open, restoreFocus = false) {
  menu.classList.toggle("is-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.querySelector(".menu-label").textContent = open ? "Закрыть" : "Меню";
  if (restoreFocus) menuButton.focus();
}

menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (event) => {
  if (!desktop.matches && event.target.closest("a")) setMenu(false);
});
desktop.addEventListener("change", () => setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenu(false, true);
  }
});

const infoDialog = document.querySelector("#info-dialog");
const infoTitle = document.querySelector("#info-title");
const infoDescription = document.querySelector("#info-description");
const information = {
  quiz: ["Здесь будет квиз подбора квартир"],
  privacy: ["Политика конфиденциальности", "Для этого лендинга документ будет размещён перед запуском."],
  finance: ["Условия кредитования", "Полная стоимость кредита и условия программ будут добавлены после подтверждения банками."],
};

function showInformation(key) {
  const [title, description] = information[key];
  infoTitle.textContent = title;
  infoDescription.textContent = description || "";
  infoDescription.hidden = !description;
  infoDialog.showModal();
}

document.querySelectorAll("[data-quiz]").forEach((button) => {
  button.addEventListener("click", () => showInformation("quiz"));
});
document.querySelectorAll("[data-info]").forEach((button) => {
  button.addEventListener("click", () => showInformation(button.dataset.info));
});

const planTabs = document.querySelector(".plan-tabs");
const roomTabs = [...planTabs.querySelectorAll("[role='tab']")];
const planPanels = roomTabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
let selectedPlan = 0;
let planRequest = 0;

function syncPlanPanels() {
  planPanels.forEach((panel, index) => {
    panel.hidden = !desktop.matches && index !== selectedPlan;
    if (desktop.matches) {
      panel.removeAttribute("role");
      panel.removeAttribute("aria-labelledby");
    } else {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", roomTabs[index].id);
    }
  });
}

async function selectPlan(index, focus = false) {
  if (focus) roomTabs[index].focus();
  const request = ++planRequest;
  if (index === selectedPlan) return;
  try {
    await planPanels[index].querySelector("img").decode();
  } catch {
    return;
  }
  if (request !== planRequest || desktop.matches) return;

  selectedPlan = index;
  planTabs.style.setProperty("--plan-tab-index", index);
  roomTabs.forEach((tab, position) => {
    const selected = position === index;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  syncPlanPanels();
}

roomTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectPlan(index));
  tab.addEventListener("keydown", (event) => {
    const next = {
      ArrowLeft: (index + roomTabs.length - 1) % roomTabs.length,
      ArrowRight: (index + 1) % roomTabs.length,
      Home: 0,
      End: roomTabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectPlan(next, true);
  });
});

syncPlanPanels();
desktop.addEventListener("change", syncPlanPanels);

const imageDialog = document.querySelector("#image-dialog");
const imageTitle = document.querySelector("#image-title");
const viewerFrame = document.querySelector(".viewer-frame");
const controls = document.querySelector(".viewer-controls");
const viewerPosition = document.querySelector("#viewer-position");
const stepButtons = [...controls.querySelectorAll("[data-viewer-step]")];
const galleries = {
  house3: [
    ["house-3.webp", "Дом 3 · Визуализация двора"],
    ["district-overview.webp", "Квартал «Беринг» · Общий вид"],
  ],
  river: [["embankment.webp", "Набережная · Проектная визуализация"]],
  view: [["benefit-river-view.webp", "Вид на Обь · Проектная визуализация"]],
  finish: [["benefit-finish.webp", "Предчистовая отделка"]],
};
let frames = [];
let requestedFrame = 0;
let frameRequest = 0;

async function showFrame(index, step = 0) {
  const request = ++frameRequest;
  requestedFrame = index;
  const [file, title] = frames[index];
  const image = new Image();
  image.id = "viewer-image";
  image.alt = title;
  image.src = "assets/img/" + file;
  try {
    await image.decode();
  } catch {
    if (request !== frameRequest) return;
    imageTitle.textContent = "Изображение недоступно";
    viewerFrame.replaceChildren("Попробуйте открыть изображение ещё раз.");
    controls.hidden = true;
    if (!imageDialog.open) imageDialog.showModal();
    return;
  }
  if (request !== frameRequest) return;

  const previousFocus = document.activeElement;
  imageTitle.textContent = title;
  viewerFrame.replaceChildren(image);
  controls.hidden = frames.length < 2;
  viewerPosition.textContent = `${index + 1} из ${frames.length}`;
  stepButtons[0].disabled = index === 0;
  stepButtons[1].disabled = index === frames.length - 1;

  if (!imageDialog.open) imageDialog.showModal();
  if (step && stepButtons.includes(previousFocus) && previousFocus.disabled) {
    stepButtons[step > 0 ? 0 : 1].focus({ preventScroll: true });
  }
}

function openViewer(images) {
  frames = images;
  showFrame(0);
}

document.querySelectorAll("[data-plan-image]").forEach((button) => {
  button.addEventListener("click", () => openViewer([[button.dataset.planImage, button.dataset.planTitle]]));
});
document.querySelectorAll("[data-gallery]").forEach((button) => {
  button.addEventListener("click", () => openViewer(galleries[button.dataset.gallery]));
});

function changeFrame(step) {
  const next = requestedFrame + step;
  if (next < 0 || next >= frames.length) return;
  showFrame(next, step);
}

stepButtons.forEach((button) => {
  button.addEventListener("click", () => changeFrame(Number(button.dataset.viewerStep)));
});
imageDialog.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    changeFrame(event.key === "ArrowRight" ? 1 : -1);
  }
});
imageDialog.addEventListener("cancel", () => frameRequest++);

for (const dialog of [infoDialog, imageDialog]) {
  const close = () => {
    if (dialog === imageDialog) frameRequest++;
    dialog.close();
  };
  dialog.querySelector("[data-close]").addEventListener("click", close);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
}

const mapPoints = [...document.querySelectorAll("[data-map-point]")];
const mapChoices = [...document.querySelectorAll("[data-map-choice]")];
const mapLines = Object.fromEntries(
  [...document.querySelectorAll("[data-map-line]")].map((line) => [line.dataset.mapLine, line]),
);
const mapActiveLine = document.querySelector(".map-active-line");
const mapTitle = document.querySelector("#map-selection-title");
const mapDetail = document.querySelector("#map-selection-detail");
const pointDescriptions = {
  home: ["Квартал «Беринг»", "Прибрежная улица · первая линия Оби"],
  metro: ["Метро «Площадь Гарина-Михайловского»", "Станция Дзержинской линии"],
  station: ["Вокзал «Новосибирск-Главный»", "Железнодорожный вокзал"],
  theater: ["Театр «Красный факел»", "Улица Ленина, 19"],
  center: ["Площадь Ленина", "Центр Новосибирска"],
};

let selectedMapPoint = "home";
let mapAnimation;

function selectMapPoint(key) {
  if (key === selectedMapPoint) return;
  selectedMapPoint = key;
  const [title, detail] = pointDescriptions[key];
  mapTitle.textContent = title;
  mapDetail.textContent = detail;

  for (const point of mapPoints) {
    const selected = point.dataset.mapPoint === key;
    point.classList.toggle("is-active", selected);
    point.setAttribute("aria-pressed", String(selected));
  }
  mapChoices.forEach((choice) => choice.setAttribute("aria-pressed", String(choice.dataset.mapChoice === key)));

  mapAnimation?.cancel();
  const connection = mapLines[key];
  if (!connection) {
    mapActiveLine.removeAttribute("d");
    return;
  }
  mapActiveLine.setAttribute("d", connection.getAttribute("d"));
  if (!reducedMotion.matches && mapActiveLine.animate) {
    mapAnimation = mapActiveLine.animate(
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: 650, easing: "cubic-bezier(.25,.68,.4,1)" },
    );
  }
}

for (const button of [...mapPoints, ...mapChoices]) {
  button.addEventListener("click", () => selectMapPoint(button.dataset.mapPoint || button.dataset.mapChoice));
}

mapChoices.forEach((button, index) => {
  button.addEventListener("keydown", (event) => {
    const last = mapChoices.length - 1;
    const next = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    mapChoices[next].focus();
    selectMapPoint(mapChoices[next].dataset.mapChoice);
  });
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) mapAnimation?.cancel();
});

const tourForm = document.querySelector("#tour-form");
const tourName = tourForm.elements.namedItem("name");
const tourPhone = tourForm.elements.namedItem("phone");
const tourResult = tourForm.querySelector(".tour-result");

tourName.addEventListener("input", () => {
  tourName.setCustomValidity(tourName.value && !tourName.value.trim() ? "Введите имя." : "");
});

function formatTourPhone() {
  const original = tourPhone.value;
  let digits = original.replace(/\D/g, "");
  if (original.startsWith("+7") || (/^[78]/.test(digits) && (digits.length === 1 || digits.length === 11))) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);
  const area = digits.slice(0, 3);
  const first = digits.slice(3, 6);
  const middle = digits.slice(6, 8);
  const last = digits.slice(8, 10);
  let formatted = original === "7" || original === "8" ? "+7 " : "";
  if (area) formatted = "+7 (" + area;
  if (first) formatted += ") " + first;
  if (middle) formatted += "-" + middle;
  if (last) formatted += "-" + last;
  tourPhone.value = formatted;
  tourPhone.setCustomValidity(digits.length === 10 || !tourPhone.value ? "" : "Введите номер телефона полностью.");
}

tourPhone.addEventListener("input", formatTourPhone);
tourForm.addEventListener("input", () => {
  tourResult.hidden = true;
});
tourForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formatTourPhone();
  if (!tourForm.reportValidity()) return;
  tourResult.hidden = false;
  tourResult.textContent = "Данные заполнены. Отправка заявки будет доступна после подключения формы.";
});

const hero = document.querySelector(".hero");
const sticky = document.querySelector(".sticky-cta");
let pastHero = false;
let finalVisible = false;

function updateSticky() {
  const showSticky = mobile.matches && pastHero && !finalVisible;
  sticky.classList.toggle("is-visible", showSticky);
  sticky.setAttribute("aria-hidden", String(!showSticky));
  sticky.inert = !showSticky;
}

if ("IntersectionObserver" in window) {
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === hero) pastHero = entry.boundingClientRect.bottom <= 0;
      if (entry.target === tourForm) finalVisible = entry.isIntersecting || entry.boundingClientRect.bottom <= 0;
    }
    updateSticky();
  });
  visibility.observe(hero);
  visibility.observe(tourForm);
  mobile.addEventListener("change", updateSticky);

}
