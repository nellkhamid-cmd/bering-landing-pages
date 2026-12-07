const mobile = matchMedia("(max-width: 749px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const infoDialog = document.querySelector("#info-dialog");
const storyDialog = document.querySelector("#story-dialog");
document.querySelector(".story-more").addEventListener("click", () => storyDialog.showModal());
// При деплое подключите стандартный счётчик Метрики. Если счётчиков
// несколько, укажите нужный в window.BERING_METRIKA_ID при инициализации.
const pendingGoals = new Set();
const recordedGoals = new Set();
function flushGoals() {
  if (!pendingGoals.size || typeof window.ym !== "function") return;
  const counters = window.Ya?.Metrika2?.counters?.() ?? window.Ya?.Metrika?.counters?.() ?? [];
  const id = window.BERING_METRIKA_ID || (counters.length === 1 && counters[0].id);
  if (!id) return;
  for (const goal of pendingGoals) {
    window.ym(id, "reachGoal", goal);
    pendingGoals.delete(goal);
  }
}
function reachGoalOnce(goal) {
  if (recordedGoals.has(goal)) return;
  recordedGoals.add(goal);
  pendingGoals.add(goal);
  flushGoals();
}
window.addEventListener("load", flushGoals);
document.addEventListener("yacounterinited", flushGoals);
window.addEventListener("pagehide", flushGoals);

const quizDialog = document.querySelector("#quiz-dialog");
const quizFrame = quizDialog.querySelector("iframe");
const quizGoals = new Set(["marquiz_step1", "marquiz_step2", "marquiz_step3", "marquiz_filled", "marquiz_sent"]);
window.addEventListener("message", (event) => {
  if (event.origin !== "https://mrqz.me" || event.source !== quizFrame.contentWindow) return;
  const data = event.data;
  if (data?.type === "bering:marquiz" && quizGoals.has(data.goal)) reachGoalOnce(data.goal);
});
document.querySelectorAll("a[data-quiz]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !quizDialog.showModal) return;
    event.preventDefault();
    if (!quizFrame.hasAttribute("src")) quizFrame.src = link.href;
    quizDialog.showModal();
  });
});
document.querySelectorAll('[data-info="privacy"]').forEach((button) => {
  button.addEventListener("click", () => {
    infoDialog.showModal();
    infoDialog.scrollTop = 0;
  });
});

const planTabs = document.querySelector(".plan-tabs");
const roomTabs = [...planTabs.querySelectorAll("[role='tab']")];
const planPanels = roomTabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
function selectPlan(index, focus = false) {
  roomTabs.forEach((tab, position) => {
    const selected = position === index;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    planPanels[position].hidden = !selected;
  });
  if (focus) roomTabs[index].focus();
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

infoDialog.querySelector("[data-close]").addEventListener("click", () => infoDialog.close());
document.querySelectorAll(".dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

const districtMap = document.querySelector(".district-map");
const mapPoints = [...districtMap.querySelectorAll("[data-map-point]")];
const mapChoices = [...document.querySelectorAll("[data-map-choice]")];
const mapLines = Object.fromEntries(
  [...document.querySelectorAll("[data-map-line]")].map((line) => [line.dataset.mapLine, line]),
);
const mapActiveLine = document.querySelector(".map-active-line");
const mapPulse = districtMap.querySelector(".map-pulse");
const mapSelectionCopy = document.querySelector(".map-selection-copy");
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
let mapEffects = [];

if ("IntersectionObserver" in window) {
  const mapVisibility = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .32) return;
    districtMap.classList.add("is-revealed");
    mapVisibility.disconnect();
  }, { threshold: .32 });
  districtMap.classList.add("has-entry-motion");
  mapVisibility.observe(districtMap);
}

function stopMapEffects() {
  mapEffects.forEach((effect) => effect.cancel());
  mapEffects = [];
}

function selectMapPoint(key) {
  if (key === selectedMapPoint) return;
  selectedMapPoint = key;
  const [title, detail] = pointDescriptions[key];
  mapTitle.textContent = title;
  mapDetail.textContent = detail;

  let destination;
  for (const point of mapPoints) {
    const selected = point.dataset.mapPoint === key;
    point.classList.toggle("is-active", selected);
    point.setAttribute("aria-pressed", String(selected));
    if (selected) destination = point;
  }
  mapChoices.forEach((choice) => choice.setAttribute("aria-pressed", String(choice.dataset.mapChoice === key)));

  stopMapEffects();
  const connection = mapLines[key];
  if (connection) mapActiveLine.setAttribute("d", connection.getAttribute("d"));
  else mapActiveLine.removeAttribute("d");
  if (reducedMotion.matches || !mapPulse.animate) return;

  mapPulse.style.setProperty("--pin-x", destination.style.getPropertyValue("--pin-x"));
  mapPulse.style.setProperty("--pin-y", destination.style.getPropertyValue("--pin-y"));
  const routeDuration = 760;
  const ease = "cubic-bezier(.25,.68,.4,1)";
  mapEffects.push(
    mapSelectionCopy.animate(
      [{ transform: "translateY(5px)", opacity: .72 }, { transform: "translateY(0)", opacity: 1 }],
      { duration: 340, easing: ease },
    ),
    mapPulse.animate(
      [{ scale: .62, opacity: 0 }, { scale: .83, opacity: .8, offset: .19 }, { scale: 2.1, opacity: 0 }],
      { delay: connection ? 320 : 0, duration: 650, easing: ease },
    ),
  );
  if (connection) {
    mapEffects.push(mapActiveLine.animate(
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: routeDuration, easing: ease },
    ));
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
  if (reducedMotion.matches) stopMapEffects();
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
function trackTourFields() {
  if (tourName.value.trim() && /^7[0-9]{10}$/.test(tourPhone.value.replace(/\D/g, ""))) {
    reachGoalOnce("tour_filled");
  }
}
// Вызвать только после подтверждения приёма заявки сервером:
// tourForm.dispatchEvent(new Event("tour:success"));
tourForm.addEventListener("tour:success", () => reachGoalOnce("tour_sent"));
tourForm.addEventListener("change", trackTourFields);
tourForm.addEventListener("input", () => {
  trackTourFields();
  tourResult.hidden = true;
});
tourForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formatTourPhone();
  trackTourFields();
  if (!tourForm.reportValidity()) return;
  tourResult.hidden = false;
  tourResult.scrollIntoView({ block: "nearest", behavior: reducedMotion.matches ? "instant" : "smooth" });
});

const hero = document.querySelector(".hero");
const main = document.querySelector("#main");
const journeyLine = main.querySelector(".journey-line");

function drawLandingRoute() {
  const bounds = main.getBoundingClientRect();
  const width = bounds.width;
  const topOf = (selector) => main.querySelector(selector).getBoundingClientRect().top - bounds.top;
  const boxOf = (selector) => main.querySelector(selector).getBoundingClientRect();
  const photo = boxOf(".hero-visual");
  const startY = photo.top - bounds.top + photo.height * .83;
  const district = topOf("#district");
  const quiz = topOf("#selection");
  const plans = topOf("#plans");
  const location = topOf("#location");
  const final = topOf(".final");
  const stack = main.querySelector(".advantage-stack");
  const margin = stack.getBoundingClientRect().left - bounds.left;
  const cardGap = parseFloat(getComputedStyle(stack).rowGap);
  const cardTurn = topOf(".advantage-stack") + stack.firstElementChild.offsetHeight * 2 + cardGap * 1.5;
  const left = margin * .48;
  const right = width - left;
  const turn = Math.min(80, (topOf(".advantage-stack") - district) * .72);
  const planGap = mobile.matches ? right :
    (boxOf(".plans-copy").right + boxOf(".plan-showcase").left) / 2 - bounds.left;
  const form = boxOf(".final-copy");
  const endX = mobile.matches ? width * .21 : form.left - bounds.left - 12;
  const endY = form.top - bounds.top + (mobile.matches ? -12 : Math.min(110, form.height * .24));
  const launchX = photo.left - bounds.left + photo.width * .55;

  // A single pen stroke. The broad turns sit in the section padding, and
  // the long passages use the card margins and the gap beside the plans.
  const curves = [
    `M ${launchX} ${startY}`,
    `C ${width * .86} ${startY + turn}, ${right} ${startY - turn}, ${right} ${district}`,
    `C ${right} ${district + turn}, ${width * .73} ${district + turn}, ${width * .53} ${district + turn * .60}`,
    `S ${left} ${district + turn * .14}, ${left} ${district + turn * 1.6}`,
    `C ${margin * .08} ${district + (cardTurn - district) * .57}, ${left} ${cardTurn - turn}, ${left} ${cardTurn - 20}`,
    `C ${left} ${cardTurn + 12}, ${width * .25} ${cardTurn + 5}, ${width * .49} ${cardTurn}`,
    `S ${right} ${cardTurn - 12}, ${right} ${cardTurn + 22}`,
    `C ${right} ${cardTurn + turn * 2}, ${width - margin * .18} ${quiz - turn * 4}, ${right} ${quiz - turn}`,
    `C ${right - margin * .38} ${quiz + turn}, ${right} ${plans - turn * 2}, ${right} ${plans - turn * 1.35}`,
    `C ${right} ${plans - turn * .25}, ${width * .50} ${plans + turn * .48}, ${width * .37} ${plans - turn * .1}`,
    `C ${width * .26} ${plans - turn * .6}, ${width * .32} ${plans - turn}, ${width * .39} ${plans - turn * .55}`,
    `S ${planGap} ${plans + turn * .32}, ${planGap} ${plans + turn * 1.5}`,
    `C ${planGap} ${plans + (location - plans) * .42}, ${planGap - margin * .25} ${location - turn * 2}, ${planGap} ${location - turn * 1.3}`,
    `C ${planGap} ${location - turn * .18}, ${left} ${location - turn * .48}, ${left} ${location + turn}`,
    `C ${margin * .12} ${location + (final - location) * .45}, ${left} ${final - turn * 1.7}, ${left} ${final - turn * 1.1}`,
    `C ${left} ${final - turn * .15}, ${width * .25} ${final - turn * .2}, ${width * .4} ${final + turn * .22}`,
    `C ${width * .20} ${final + turn * .70}, ${Math.max(left, endX - width * .15)} ${endY - turn}, ${endX} ${endY}`,
  ];
  journeyLine.setAttribute("d", curves.join(" "));
}

drawLandingRoute();
if ("ResizeObserver" in window) {
  const routeSize = new ResizeObserver(drawLandingRoute);
  main.querySelectorAll(":scope > section").forEach((section) => routeSize.observe(section));
} else {
  window.addEventListener("resize", drawLandingRoute);
}
document.fonts.ready.then(drawLandingRoute);

const sticky = document.querySelector(".sticky-cta");
const stackMotion = matchMedia("(min-height: 600px) and (prefers-reduced-motion: no-preference)");
const advantageCards = [...document.querySelectorAll(".advantage-card")];
let stackFrame = 0;

function updateAdvantageStack() {
  stackFrame = 0;
  if (!stackMotion.matches) return;

  const viewport = document.documentElement.clientHeight;
  const progress = advantageCards.slice(1).map((card) => {
    const arrival = parseFloat(getComputedStyle(card).top);
    const distance = card.getBoundingClientRect().top - arrival;
    const range = Math.min(270, Math.max(1, viewport - arrival));
    return Math.min(1, Math.max(0, 1 - distance / range));
  });
  progress.forEach((position, index) => {
    const style = advantageCards[index].style;
    const next = position.toFixed(3);
    if (style.getPropertyValue("--stack-progress") !== next) style.setProperty("--stack-progress", next);
  });
}

function scheduleStackUpdate() {
  if (!stackFrame && stackMotion.matches) stackFrame = requestAnimationFrame(updateAdvantageStack);
}

if ("ResizeObserver" in window) {
  const stackSize = new ResizeObserver((entries) => {
    entries.forEach(({ target }) => {
      target.style.setProperty("--stack-card-height", `${target.offsetHeight}px`);
    });
    scheduleStackUpdate();
  });
  advantageCards.forEach((card) => stackSize.observe(card));
}

window.addEventListener("scroll", scheduleStackUpdate, { passive: true });
window.addEventListener("resize", scheduleStackUpdate);
stackMotion.addEventListener("change", scheduleStackUpdate);
document.fonts.ready.then(scheduleStackUpdate);
scheduleStackUpdate();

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
