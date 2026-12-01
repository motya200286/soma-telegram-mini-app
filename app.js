const STORAGE_KEY = "soma-demo-booking";

const services = [
  { id: "restore", name: "Восстановление", description: "Мягкая работа с мышцами и дыханием", duration: "60 мин", price: 3200 },
  { id: "balance", name: "Баланс тела", description: "Глубокий массаж для перезагрузки", duration: "90 мин", price: 4600 },
  { id: "anti-stress", name: "Антистресс", description: "Точечная терапия для спокойствия", duration: "45 мин", price: 2700 },
];

const masters = [
  { id: "alina", name: "Алина М.", initials: "АМ", specialty: "Мягкая терапия" },
  { id: "ilya", name: "Илья Р.", initials: "ИР", specialty: "Спортивный массаж" },
  { id: "nika", name: "Ника С.", initials: "НС", specialty: "Lomi lomi" },
];

const timeSlots = ["10:00", "11:30", "13:00", "15:30", "17:00", "19:00"];
const busySlots = ["13:00"];
const dates = Array.from({ length: 7 }, (_, index) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + index + 1);
  return date;
});

const formatMoney = (value) => `${value.toLocaleString("ru-RU")} ₽`;
const isoDate = (date) => date.toISOString().slice(0, 10);
const dateFromIso = (value) => new Date(`${value}T12:00:00`);
const dateLabel = (date) => new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "short" }).format(date).replace(".", "");
const longDateLabel = (value) => new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(dateFromIso(value));
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);

const storedBooking = (() => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch { return null; }
})();

const state = {
  screen: "home",
  step: 1,
  serviceId: storedBooking?.serviceId || services[0].id,
  masterId: storedBooking?.masterId || masters[0].id,
  date: storedBooking?.date || isoDate(dates[0]),
  time: storedBooking?.time || "11:30",
  clientName: storedBooking?.clientName || "",
};

const app = document.querySelector("#app");
const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.MainButton?.hide();
  tg.BackButton?.onClick(() => {
    if (state.screen === "booking" && state.step > 1) { state.step -= 1; render(); }
    else if (state.screen !== "home") { state.screen = "home"; render(); }
  });
}

function selectedService() { return services.find((item) => item.id === state.serviceId) || services[0]; }
function selectedMaster() { return masters.find((item) => item.id === state.masterId) || masters[0]; }

function topbar() {
  return `<header class="topbar"><a class="brand" href="#" data-action="home" aria-label="На главную SOMA"><span class="brand-mark">so</span><span class="brand-name">SOMA</span></a><span class="status-pill"><i class="status-dot"></i>запись онлайн</span></header>`;
}

function homeView() {
  const service = selectedService();
  return `${topbar()}
    <section class="hero">
      <div class="hero-content">
        <p class="eyebrow">пространство тишины</p>
        <h1>Тело помнит,<br />как отдыхать.</h1>
        <p>Выберите свой ритм. Мы позаботимся о том, чтобы вы вернулись к себе.</p>
      </div>
      <div class="hero-orbit" aria-hidden="true">✦</div>
    </section>
    <div class="stats-strip" aria-label="Преимущества SOMA">
      <div class="stat"><strong>7</strong><span>лет заботы</span></div>
      <div class="stat"><strong>4.9</strong><span>рейтинг гостей</span></div>
      <div class="stat"><strong>∞</strong><span>спокойствия</span></div>
    </div>
    <section class="section">
      <div class="section-heading"><h2>Выберите состояние</h2><span>01 / 02</span></div>
      <div class="service-list">${services.map((item) => `<button class="service-card ${item.id === service.id ? "selected" : ""}" data-service="${item.id}">
        <span><h3>${item.name}</h3><p>${item.description}</p></span>
        <span class="service-meta"><span class="service-price">${formatMoney(item.price)}</span><span class="service-duration">${item.duration}</span><span class="card-arrow">↗</span></span>
      </button>`).join("")}</div>
    </section>
    <section class="section">
      <div class="section-heading"><h2>Ваши проводники</h2><span>02 / 02</span></div>
      <div class="master-row">${masters.map((item) => `<button class="master-card ${item.id === state.masterId ? "selected" : ""}" data-master="${item.id}">
        <span class="master-avatar">${item.initials}</span><h3>${item.name}</h3><p>${item.specialty}</p>
      </button>`).join("")}</div>
    </section>
    <nav class="bottom-nav" aria-label="Действия">
      <span class="nav-copy"><strong>${service.name}</strong>${service.duration} · ${formatMoney(service.price)}</span>
      <button class="primary-button" data-action="start-booking">Записаться <span>→</span></button>
    </nav>`;
}

function bookingHeader() {
  return `<header class="booking-header"><button class="back-button" data-action="back" aria-label="Назад">‹</button><div class="booking-title"><h1>Новая запись</h1><p>Несколько спокойных шагов до встречи</p></div></header>
    <div class="stepper" aria-label="Шаг ${state.step} из 3"><span class="step-dot ${state.step >= 1 ? "active" : ""}"></span><span class="step-dot ${state.step >= 2 ? "active" : ""}"></span><span class="step-dot ${state.step >= 3 ? "active" : ""}"></span><span class="step-label">шаг ${state.step} из 3</span></div>`;
}

function stepOne() {
  return `${bookingHeader()}<section class="booking-block"><h2>Что выбираем?</h2><p>Можно изменить выбор в любой момент.</p><div class="option-list">${services.map((item) => `<button class="option-row ${item.id === state.serviceId ? "selected" : ""}" data-service="${item.id}"><span class="option-main"><strong>${item.name}</strong><span>${item.duration} · ${item.description}</span></span><span class="option-price">${formatMoney(item.price)}</span><span class="check">✓</span></button>`).join("")}</div></section>
    <section class="booking-block"><h2>Кто будет рядом?</h2><div class="option-list">${masters.map((item) => `<button class="option-row ${item.id === state.masterId ? "selected" : ""}" data-master="${item.id}"><span class="master-avatar">${item.initials}</span><span class="option-main"><strong>${item.name}</strong><span>${item.specialty}</span></span><span class="check">✓</span></button>`).join("")}</div></section>
    <div class="action-row"><button class="primary-button" data-action="next">Выбрать время <span>→</span></button></div>`;
}

function stepTwo() {
  return `${bookingHeader()}<section class="booking-block"><h2>Когда вам удобно?</h2><p>Показываем свободные окна на ближайшие дни.</p><div class="date-grid">${dates.map((date) => `<button class="date-option ${isoDate(date) === state.date ? "selected" : ""}" data-date="${isoDate(date)}"><small>${dateLabel(date).split(" ")[0]}</small><strong>${date.getDate()}</strong></button>`).join("")}</div></section>
    <section class="booking-block"><h2>Свободное время</h2><div class="time-grid">${timeSlots.map((time) => `<button class="time-option ${time === state.time ? "selected" : ""} ${busySlots.includes(time) ? "busy" : ""}" data-time="${time}" ${busySlots.includes(time) ? "disabled" : ""}>${time}</button>`).join("")}</div></section>
    <div class="action-row"><button class="secondary-button" data-action="back">Назад</button><button class="primary-button" data-action="next">Проверить запись <span>→</span></button></div>`;
}

function stepThree() {
  const service = selectedService();
  const master = selectedMaster();
  return `${bookingHeader()}<section class="booking-block"><h2>Проверьте детали</h2><p>Осталось оставить имя — и место за вами.</p><div class="summary-card"><p class="summary-kicker">ваш ритуал</p><div class="summary-line"><span>Услуга</span><strong>${service.name}</strong></div><div class="summary-line"><span>Специалист</span><strong>${master.name}</strong></div><div class="summary-line"><span>Дата</span><strong>${capitalize(longDateLabel(state.date))}</strong></div><div class="summary-line"><span>Время</span><strong>${state.time}</strong></div><div class="summary-total"><span>К оплате в салоне</span><strong>${formatMoney(service.price)}</strong></div></div><label class="field-label" for="client-name">Как к вам обращаться?</label><input class="text-input" id="client-name" type="text" maxlength="40" placeholder="Ваше имя" value="${state.clientName}" /></section><div class="action-row"><button class="secondary-button" data-action="back">Назад</button><button class="primary-button" data-action="confirm">Подтвердить <span>✓</span></button></div>`;
}

function successView() {
  const booking = storedBooking || { ...state };
  const service = services.find((item) => item.id === booking.serviceId) || selectedService();
  const master = masters.find((item) => item.id === booking.masterId) || selectedMaster();
  return `<section class="success-screen"><div class="success-icon">✓</div><h1>Место за вами</h1><p>Ждём вас в SOMA. За день до визита мы напомним о встрече.</p><div class="success-details"><div><span>Услуга</span><strong>${service.name}</strong></div><div><span>Специалист</span><strong>${master.name}</strong></div><div><span>Дата и время</span><strong>${capitalize(longDateLabel(booking.date))}, ${booking.time}</strong></div></div><div class="success-actions"><button class="primary-button" data-action="share">Поделиться записью <span>↗</span></button><button class="secondary-button" data-action="home">Вернуться на главную</button></div></section>`;
}

function render() {
  app.className = `app-shell ${state.screen === "booking" ? "booking-mode" : ""}`;
  if (state.screen === "home") app.innerHTML = homeView();
  if (state.screen === "booking") app.innerHTML = state.step === 1 ? stepOne() : state.step === 2 ? stepTwo() : stepThree();
  if (state.screen === "success") app.innerHTML = successView();
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-service]").forEach((button) => button.addEventListener("click", () => { state.serviceId = button.dataset.service; render(); }));
  document.querySelectorAll("[data-master]").forEach((button) => button.addEventListener("click", () => { state.masterId = button.dataset.master; render(); }));
  document.querySelectorAll("[data-date]").forEach((button) => button.addEventListener("click", () => { state.date = button.dataset.date; render(); }));
  document.querySelectorAll("[data-time]").forEach((button) => button.addEventListener("click", () => { state.time = button.dataset.time; render(); }));
  document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => handleAction(button.dataset.action)));
  const input = document.querySelector("#client-name");
  if (input) input.addEventListener("input", (event) => { state.clientName = event.target.value; });
}

function handleAction(action) {
  if (action === "home") { state.screen = "home"; state.step = 1; render(); return; }
  if (action === "start-booking") { state.screen = "booking"; state.step = 1; render(); return; }
  if (action === "back") { if (state.step > 1) state.step -= 1; else state.screen = "home"; render(); return; }
  if (action === "next") { if (state.step < 3) state.step += 1; render(); return; }
  if (action === "confirm") {
    const input = document.querySelector("#client-name");
    state.clientName = input?.value.trim() || "Гость";
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state }));
    state.screen = "success";
    render();
    return;
  }
  if (action === "share") {
    const text = `Моя запись в SOMA: ${capitalize(longDateLabel(state.date))}, ${state.time}.`;
    if (navigator.share) navigator.share({ title: "Запись в SOMA", text }).catch(() => {});
    else if (tg?.showPopup) tg.showPopup({ title: "Запись сохранена", message: text, buttons: [{ type: "ok" }] });
    else alert(text);
  }
}

render();
