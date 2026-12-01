const STORAGE_KEY = "grafik-prosty-data-v1";
const API_URL_KEY = "grafik-prosty-api-url";
let localSaveError = "";
let settingsSaveError = "";
let connectionStatus = "Połączenie nie zostało jeszcze sprawdzone.";
let remoteSaveQueue = Promise.resolve();
let syncBase = null;
let syncEpoch = 0;
let lastBackup = null;

const initialState = {
  employees: [
    { id: crypto.randomUUID(), name: "Anna Kowalska", position: "Restauracja", rate: 32, norm: 168 },
    { id: crypto.randomUUID(), name: "Marek Nowak", position: "Kino", rate: 35, norm: 168 },
    { id: crypto.randomUUID(), name: "Julia Zielinska", position: "Restauracja", rate: 30, norm: 168 }
  ],
  shifts: [],
  schedules: [],
  restaurantSales: [],
  salesReports: []
};

let activeDepartment = "Restauracja";
let state = loadState();
const params = new URLSearchParams(location.search);
let role = params.get("role") || "manager";
if (role === "boss") role = "owner";
if (!["input", "owner", "manager"].includes(role)) role = "manager";
let configuredApiUrl = validApiUrl(params.get("api")) || validApiUrl(readBrowserStorage("localStorage", API_URL_KEY)) || validApiUrl(readBrowserStorage("sessionStorage", API_URL_KEY)) || "";

const roleNames = {
  input: "Tryb wpisywania godzin",
  owner: "Tryb wlasciciela",
  manager: "Tryb managera"
};

const viewTitles = {
  today: "Dzisiaj",
  entry: "Wpisy godzin",
  schedule: "Grafik",
  dashboard: "Dashboard",
  owner: "Panel szefa",
  rates: "Stawki",
  analysis: "Analiza",
  sharing: "Linki dostepu",
  settings: "Ustawienia"
};

const DAY_NAMES_SHORT = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];
const DAY_NAMES_FULL = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
const MONTH_NAMES = ["Styczeń","Luty","Marzec","Kwiecień","Maj","Czerwiec","Lipiec","Sierpień","Wrzesień","Październik","Listopad","Grudzień"];
const DEPARTMENTS = ["Restauracja", "Kino"];

const els = {
  roleLabel: document.querySelector("#roleLabel"),
  periodMonth: document.querySelector("#periodMonth"),
  viewTitle: document.querySelector("#viewTitle"),
  navItems: [...document.querySelectorAll(".nav-item")],
  views: [...document.querySelectorAll(".view")],
  todayDateLabel: document.querySelector("#todayDateLabel"),
  todayEmailBtn: document.querySelector("#todayEmailBtn"),
  todayPlannedCount: document.querySelector("#todayPlannedCount"),
  todayActualCount: document.querySelector("#todayActualCount"),
  todayTotalHours: document.querySelector("#todayTotalHours"),
  todayTotalPayroll: document.querySelector("#todayTotalPayroll"),
  todayDepartmentSummary: document.querySelector("#todayDepartmentSummary"),
  todayAlerts: document.querySelector("#todayAlerts"),
  todayPlannedList: document.querySelector("#todayPlannedList"),
  todayActualList: document.querySelector("#todayActualList"),
  shiftForm: document.querySelector("#shiftForm"),
  shiftFormTitle: document.querySelector("#shiftFormTitle"),
  shiftEditId: document.querySelector("#shiftEditId"),
  shiftDepartmentTabs: document.querySelector("#shiftDepartmentTabs"),
  shiftEmployee: document.querySelector("#shiftEmployee"),
  quickEmployeeName: document.querySelector("#quickEmployeeName"),
  quickAddEmployeeBtn: document.querySelector("#quickAddEmployeeBtn"),
  massEntryMode: document.querySelector("#massEntryMode"),
  shiftDate: document.querySelector("#shiftDate"),
  shiftStart: document.querySelector("#shiftStart"),
  shiftEnd: document.querySelector("#shiftEnd"),
  shiftNote: document.querySelector("#shiftNote"),
  shiftSubmitBtn: document.querySelector("#shiftSubmitBtn"),
  cancelShiftEditBtn: document.querySelector("#cancelShiftEditBtn"),
  shiftEmployeeFilter: document.querySelector("#shiftEmployeeFilter"),
  shiftList: document.querySelector("#shiftList"),
  scheduleForm: document.querySelector("#scheduleForm"),
  scheduleEmployee: document.querySelector("#scheduleEmployee"),
  scheduleDate: document.querySelector("#scheduleDate"),
  scheduleStart: document.querySelector("#scheduleStart"),
  scheduleNote: document.querySelector("#scheduleNote"),
  scheduleFrom: document.querySelector("#scheduleFrom"),
  scheduleTo: document.querySelector("#scheduleTo"),
  scheduleCalendar: document.querySelector("#scheduleCalendar"),
  scheduleMatrix: document.querySelector("#scheduleMatrix"),
  printScheduleBtn: document.querySelector("#printScheduleBtn"),
  dashboardFrom: document.querySelector("#dashboardFrom"),
  dashboardTo: document.querySelector("#dashboardTo"),
  dashboardQuickRange: document.querySelector("#dashboardQuickRange"),
  dashboardDepartmentFilter: document.querySelector("#dashboardDepartmentFilter"),
  dashboardSearch: document.querySelector("#dashboardSearch"),
  dailySummary: document.querySelector("#dailySummary"),
  totalHours: document.querySelector("#totalHours"),
  dashboardTotalPayroll: document.querySelector("#dashboardTotalPayroll"),
  totalPayroll: document.querySelector("#totalPayroll"),
  daysWithStaff: document.querySelector("#daysWithStaff"),
  costPerDay: document.querySelector("#costPerDay"),
  avgHoursPerDay: document.querySelector("#avgHoursPerDay"),
  activeEmployees: document.querySelector("#activeEmployees"),
  financeChart: document.querySelector("#financeChart"),
  employeeForm: document.querySelector("#employeeForm"),
  employeeId: document.querySelector("#employeeId"),
  employeeName: document.querySelector("#employeeName"),
  employeePosition: document.querySelector("#employeePosition"),
  employeeRate: document.querySelector("#employeeRate"),
  employeeNorm: document.querySelector("#employeeNorm"),
  resetEmployeeForm: document.querySelector("#resetEmployeeForm"),
  employeeList: document.querySelector("#employeeList"),
  analysisSort: document.querySelector("#analysisSort"),
  analysisList: document.querySelector("#analysisList"),
  exportJsonBtn: document.querySelector("#exportJsonBtn"),
  exportCsvBtn: document.querySelector("#exportCsvBtn"),
  reportCsvBtn: document.querySelector("#reportCsvBtn, [data-archived-id='reportCsvBtn']"),
  analysisReportBtn: document.querySelector("#analysisReportBtn, [data-archived-id='analysisReportBtn']"),
  reportRange: document.querySelector("#reportRange, [data-archived-id='reportRange']"),
  reportDate: document.querySelector("#reportDate, [data-archived-id='reportDate']"),
  syncBtn: document.querySelector("#syncBtn"),
  importJsonInput: document.querySelector("#importJsonInput"),
  importCsvInput: document.querySelector("#importCsvInput"),
  importRestaurantSalesInput: document.querySelector("#importRestaurantSalesInput"),
  restaurantGross: document.querySelector("#restaurantGross"),
  restaurantNet: document.querySelector("#restaurantNet"),
  restaurantLaborShare: document.querySelector("#restaurantLaborShare"),
  restaurantAfterPayroll: document.querySelector("#restaurantAfterPayroll"),
  restaurantSectionSummary: document.querySelector("#restaurantSectionSummary"),
  restaurantTopArticles: document.querySelector("#restaurantTopArticles"),
  settingsForm: document.querySelector("#settingsForm"),
  apiUrl: document.querySelector("#apiUrl"),
  loadRemoteBtn: document.querySelector("#loadRemoteBtn"),
  saveRemoteBtn: document.querySelector("#saveRemoteBtn"),
  toast: document.querySelector("#toast")
};

boot();

async function boot() {
  els.roleLabel.textContent = roleNames[role];
  els.periodMonth.value = currentMonth();
  els.shiftDate.value = today();
  els.scheduleDate.value = today();
  const [rangeStart, rangeEnd] = getMonthBounds(today());
  els.scheduleFrom.value = rangeStart;
  els.scheduleTo.value = rangeEnd;
  els.dashboardFrom.value = rangeStart;
  els.dashboardTo.value = rangeEnd;
  els.reportDate.value = today();
  els.apiUrl.value = configuredApiUrl;
  if (configuredApiUrl) persistApiUrl(configuredApiUrl);
  renderStorageHealth();
  applyRole();
  bindEvents();
  if (getApiUrl()) {
    const loaded = await loadRemote({ silent: true, render: false });
    if (loaded) showToast("Polaczono z Google Sheets");
  }
  renderAll();
}

function bindEvents() {
  els.navItems.forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });

  els.periodMonth.addEventListener("change", renderAll);
  els.scheduleFrom.addEventListener("change", renderSchedule);
  els.scheduleTo.addEventListener("change", renderSchedule);
  els.dashboardFrom.addEventListener("change", renderDashboard);
  els.dashboardTo.addEventListener("change", renderDashboard);
  els.dashboardQuickRange.addEventListener("change", applyDashboardQuickRange);
  els.dashboardDepartmentFilter?.addEventListener("change", renderDashboard);
  els.dashboardSearch.addEventListener("input", renderDashboard);
  els.analysisSort.addEventListener("change", renderAnalysis);
  els.quickAddEmployeeBtn?.addEventListener("click", quickAddEmployee);
  els.todayEmailBtn?.addEventListener("click", openTodayEmail);
  els.shiftEmployeeFilter?.addEventListener("change", renderShiftList);

  els.shiftForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!els.shiftEmployee.value) {
      showToast("Najpierw wybierz albo dodaj pracownika");
      return;
    }
    const selectedEmployeeId = els.shiftEmployee.value;
    const isMassEntry = Boolean(els.massEntryMode?.checked);
    const nextDate = isMassEntry ? addDays(els.shiftDate.value, 1) : els.shiftDate.value;
    const editId = els.shiftEditId.value;
    const shift = {
      id: editId || crypto.randomUUID(),
      employeeId: selectedEmployeeId,
      date: els.shiftDate.value,
      start: els.shiftStart.value,
      end: els.shiftEnd.value,
      breakMinutes: 0,
      type: "regular",
      multiplier: 1,
      note: els.shiftNote.value.trim()
    };
    const index = state.shifts.findIndex((item) => item.id === editId);
    if (index >= 0) state.shifts[index] = shift;
    else state.shifts.push(shift);
    saveState();
    els.periodMonth.value = shift.date.slice(0, 7);
    els.shiftNote.value = "";
    if (editId) resetShiftForm();
    renderAll();
    els.shiftEmployee.value = selectedEmployeeId;
    if (isMassEntry && !editId) els.shiftDate.value = nextDate;
    showToast(editId ? "Wpis zaktualizowany" : "Zmiana zapisana");
    autoSaveRemote();
  });

  els.scheduleForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const plannedShift = {
      id: crypto.randomUUID(),
      employeeId: els.scheduleEmployee.value,
      date: els.scheduleDate.value,
      start: els.scheduleStart.value,
      end: "",
      note: els.scheduleNote.value.trim()
    };
    state.schedules.push(plannedShift);
    saveState();
    els.scheduleNote.value = "";
    renderAll();
    showToast("Dodano do grafiku");
    autoSaveRemote();
  });

  els.employeeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const payload = {
      id: els.employeeId.value || crypto.randomUUID(),
      name: els.employeeName.value.trim(),
      position: normalizeDepartment(els.employeePosition.value),
      rate: Number(els.employeeRate.value || 0),
      norm: Number(els.employeeNorm.value || 0)
    };
    const index = state.employees.findIndex((employee) => employee.id === payload.id);
    if (index >= 0) state.employees[index] = payload;
    else state.employees.push(payload);
    saveState();
    resetEmployeeForm();
    renderAll();
    showToast("Pracownik zapisany");
    autoSaveRemote();
  });

  els.shiftDepartmentTabs?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-department]");
    if (!button) return;
    activeDepartment = button.dataset.department;
    renderEmployeeOptions();
    renderDepartmentTabs();
  });

  els.resetEmployeeForm.addEventListener("click", resetEmployeeForm);
  els.exportJsonBtn.addEventListener("click", exportJson);
  els.exportCsvBtn.addEventListener("click", exportCsv);
  els.reportCsvBtn.addEventListener("click", exportAccountingReport);
  els.analysisReportBtn?.addEventListener("click", exportAnalysisReport);
  els.printScheduleBtn.addEventListener("click", printSchedule);
  els.syncBtn.addEventListener("click", syncRemote);
  els.importJsonInput.addEventListener("change", importJson);
  els.importCsvInput.addEventListener("change", importCsv);
  els.importRestaurantSalesInput?.addEventListener("change", importRestaurantSalesCsv);
  els.settingsForm.addEventListener("submit", saveSettings);
  els.loadRemoteBtn.addEventListener("click", loadRemote);
  els.saveRemoteBtn.addEventListener("click", saveRemote);
  document.querySelector("#checkConnectionBtn")?.addEventListener("click", checkConnection);
  document.querySelector("#copyRecoveryLinkBtn")?.addEventListener("click", copyRecoveryLink);
  document.querySelector("#disconnectApiBtn")?.addEventListener("click", disconnectApi);
  window.addEventListener("beforeunload", (event) => {
    if (!localSaveError) return;
    event.preventDefault();
    event.returnValue = "";
  });
  els.cancelShiftEditBtn.addEventListener("click", resetShiftForm);

  document.querySelectorAll(".copy-link").forEach((button) => {
    button.addEventListener("click", async () => {
      const text = document.querySelector(`#${button.dataset.link}`).textContent;
      await navigator.clipboard.writeText(text);
      showToast("Link skopiowany");
    });
  });
}

function applyRole() {
  document.querySelectorAll(".manager-only").forEach((el) => {
    el.classList.toggle("is-hidden", role !== "manager");
  });
  document.querySelectorAll(".manager-tools").forEach((el) => {
    el.classList.toggle("is-hidden", role === "input");
  });
  document.querySelectorAll(".finance-visible").forEach((el) => {
    el.classList.toggle("is-hidden", !canViewFinancials());
  });
  document.querySelectorAll(".finance-visible-option").forEach((el) => {
    el.hidden = !canViewFinancials();
  });

  els.navItems.forEach((item) => {
    const allowed = item.dataset.roles.split(",");
    item.classList.toggle("is-hidden", !allowed.includes(role));
  });

  const firstAllowed = els.navItems.find((item) => !item.classList.contains("is-hidden"));
  showView(role === "owner" ? "owner" : (firstAllowed?.dataset.view || "dashboard"));
}

function canViewFinancials() {
  return role === "manager" || role === "owner";
}

function showView(viewId) {
  const navItem = els.navItems.find((item) => item.dataset.view === viewId);
  if (navItem?.classList.contains("is-hidden")) {
    const firstAllowed = els.navItems.find((item) => !item.classList.contains("is-hidden"));
    viewId = firstAllowed?.dataset.view || "entry";
  }
  els.navItems.forEach((item) => item.classList.toggle("active", item.dataset.view === viewId));
  els.views.forEach((view) => view.classList.toggle("active", view.id === viewId));
  const actions = document.querySelector(".topbar-actions");
  if (viewId === "owner") document.getElementById("ownerTools").append(actions);
  else document.getElementById("topTools").after(actions);
  els.viewTitle.textContent = viewTitles[viewId] || "Grafik";
}

function renderAll() {
  renderToday();
  renderDepartmentTabs();
  renderEmployeeOptions();
  renderShiftFilterOptions();
  renderScheduleEmployeeOptions();
  renderShiftList();
  renderSchedule();
  renderEmployees();
  renderDashboard();
  renderAnalysis();
  renderLinks();
  if (typeof renderOwnerDashboard === "function") renderOwnerDashboard();
}

function renderScheduleEmployeeOptions() {
  els.scheduleEmployee.innerHTML = state.employees
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pl"))
    .map((employee) => `<option value="${employee.id}">${escapeHtml(employee.name)}</option>`)
    .join("");
}

function renderEmployeeOptions() {
  const selected = els.shiftEmployee.value;
  const employees = state.employees
    .slice()
    .filter((employee) => employeeDepartment(employee) === activeDepartment)
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
  els.shiftEmployee.innerHTML = employees
    .map((employee) => `<option value="${employee.id}">${escapeHtml(employee.name)}</option>`)
    .join("");
  if (!employees.length) {
    els.shiftEmployee.innerHTML = `<option value="">Dodaj pierwszego pracownika</option>`;
  } else if (employees.some((employee) => employee.id === selected)) {
    els.shiftEmployee.value = selected;
  }
}

function renderDepartmentTabs() {
  if (!els.shiftDepartmentTabs) return;
  els.shiftDepartmentTabs.innerHTML = DEPARTMENTS
    .map((department) => {
      const count = state.employees.filter((employee) => employeeDepartment(employee) === department).length;
      const active = department === activeDepartment ? " active" : "";
      return `<button class="department-tab${active}" type="button" data-department="${department}">${department} <span>${count}</span></button>`;
    })
    .join("");
}

function quickAddEmployee() {
  const name = els.quickEmployeeName.value.trim();
  if (!name) {
    showToast("Wpisz imie i nazwisko pracownika");
    return;
  }
  const existing = state.employees.find((employee) => employee.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    activeDepartment = employeeDepartment(existing);
    renderDepartmentTabs();
    renderEmployeeOptions();
    els.shiftEmployee.value = existing.id;
    els.quickEmployeeName.value = "";
    showToast("Pracownik juz istnieje");
    return;
  }

  const employee = {
    id: crypto.randomUUID(),
    name,
    position: activeDepartment,
    rate: 0,
    norm: 168
  };
  state.employees.push(employee);
  saveState();
  renderAll();
  els.shiftEmployee.value = employee.id;
  els.quickEmployeeName.value = "";
  showToast(`Dodano pracownika: ${name}`);
  autoSaveRemote();
}

function renderToday() {
  if (!els.todayDateLabel) return;
  const data = getTodayData();
  els.todayDateLabel.textContent = `Dzisiaj - ${formatDate(data.date)}`;
  els.todayPlannedCount.textContent = String(data.planned.length);
  els.todayActualCount.textContent = String(data.actual.length);
  els.todayTotalHours.textContent = `${round2(data.totalHours)} h`;
  els.todayTotalPayroll.textContent = money(data.totalCost);

  els.todayDepartmentSummary.innerHTML = DEPARTMENTS
    .map((department) => {
      const item = data.departments[department];
      return `
        <article class="today-row">
          <div>
            <strong>${department}</strong>
            <div class="meta">${item.planned} zaplanowanych | ${item.actual} wpisanych</div>
          </div>
          <div class="today-row-values">
            <span>${round2(item.hours)} h</span>
            ${canViewFinancials() ? `<strong>${money(item.cost)}</strong>` : ""}
          </div>
        </article>
      `;
    })
    .join("");

  els.todayAlerts.innerHTML = data.alerts.length
    ? data.alerts.map((alert) => `<article class="today-alert">${escapeHtml(alert)}</article>`).join("")
    : `<p class="meta">Na ten moment wszystko wyglada spokojnie.</p>`;

  els.todayPlannedList.innerHTML = data.planned.length
    ? data.planned.map(renderTodayPlannedItem).join("")
    : `<p class="meta">Brak osob w grafiku na dzisiaj.</p>`;

  els.todayActualList.innerHTML = data.actual.length
    ? data.actual.map(renderTodayActualItem).join("")
    : `<p class="meta">Brak wpisanych godzin na dzisiaj.</p>`;
}

function getTodayData() {
  const date = today();
  const planned = state.schedules
    .filter((shift) => shift.date === date)
    .sort((a, b) => `${shiftDepartment(a)}${a.start}${employeeName(a.employeeId)}`.localeCompare(`${shiftDepartment(b)}${b.start}${employeeName(b.employeeId)}`, "pl"));
  const actual = state.shifts
    .filter((shift) => shift.date === date)
    .sort((a, b) => `${shiftDepartment(a)}${a.start}${employeeName(a.employeeId)}`.localeCompare(`${shiftDepartment(b)}${b.start}${employeeName(b.employeeId)}`, "pl"));
  const departments = Object.fromEntries(DEPARTMENTS.map((department) => {
    const departmentPlanned = planned.filter((shift) => shiftDepartment(shift) === department);
    const departmentActual = actual.filter((shift) => shiftDepartment(shift) === department);
    return [department, {
      planned: departmentPlanned.length,
      actual: departmentActual.length,
      hours: departmentActual.reduce((sum, shift) => sum + calculatePaidHours(shift), 0),
      cost: departmentActual.reduce((sum, shift) => {
        const employee = findEmployee(shift.employeeId);
        return sum + calculatePaidHours(shift) * Number(employee?.rate || 0);
      }, 0)
    }];
  }));
  const totalHours = actual.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
  const totalCost = actual.reduce((sum, shift) => {
    const employee = findEmployee(shift.employeeId);
    return sum + calculatePaidHours(shift) * Number(employee?.rate || 0);
  }, 0);
  const actualIds = new Set(actual.map((shift) => shift.employeeId));
  const plannedIds = new Set(planned.map((shift) => shift.employeeId));
  const alerts = [];

  planned
    .filter((shift) => !actualIds.has(shift.employeeId))
    .forEach((shift) => alerts.push(`Brak wpisanych godzin: ${employeeName(shift.employeeId)} (${shiftDepartment(shift)}, plan ${shift.start})`));

  actual
    .filter((shift) => !plannedIds.has(shift.employeeId))
    .forEach((shift) => alerts.push(`Wpis poza grafikiem: ${employeeName(shift.employeeId)} (${shiftDepartment(shift)}, ${shift.start}-${shift.end})`));

  actual.forEach((shift) => {
    const employee = findEmployee(shift.employeeId);
    if (!Number(employee?.rate || 0)) alerts.push(`Brak stawki: ${employee?.name || "Nieznany pracownik"}`);
  });

  return { date, planned, actual, departments, totalHours, totalCost, alerts };
}

function renderTodayPlannedItem(shift) {
  const employee = findEmployee(shift.employeeId);
  return `
    <article class="today-row">
      <div>
        <strong>${escapeHtml(employee?.name || "Usuniety pracownik")}</strong>
        <div class="meta">${escapeHtml(shiftDepartment(shift))}${shift.note ? ` | ${escapeHtml(shift.note)}` : ""}</div>
      </div>
      <span class="schedule-time">${shift.start}</span>
    </article>
  `;
}

function renderTodayActualItem(shift) {
  const employee = findEmployee(shift.employeeId);
  const hours = calculatePaidHours(shift);
  const cost = hours * Number(employee?.rate || 0);
  return `
    <article class="today-row">
      <div>
        <strong>${escapeHtml(employee?.name || "Usuniety pracownik")}</strong>
        <div class="meta">${escapeHtml(shiftDepartment(shift))} | ${shift.start}-${shift.end}</div>
      </div>
      <div class="today-row-values">
        <span>${round2(hours)} h</span>
        ${canViewFinancials() ? `<strong>${money(cost)}</strong>` : ""}
      </div>
    </article>
  `;
}

function openTodayEmail() {
  const data = getTodayData();
  const subject = `Grafik Kino Gornik - podsumowanie ${formatDate(data.date)}`;
  const body = buildTodayEmailBody(data);
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function buildTodayEmailBody(data) {
  const lines = [
    `Grafik Kino Gornik - ${formatDate(data.date)}`,
    "",
    `Zaplanowane osoby: ${data.planned.length}`,
    `Wpisane zmiany: ${data.actual.length}`,
    `Godziny dzisiaj: ${round2(data.totalHours)} h`,
    `Koszt dzisiaj: ${money(data.totalCost)}`,
    "",
    "Dzialy:"
  ];
  DEPARTMENTS.forEach((department) => {
    const item = data.departments[department];
    lines.push(`- ${department}: plan ${item.planned}, wpisy ${item.actual}, godziny ${round2(item.hours)} h, koszt ${money(item.cost)}`);
  });
  lines.push("", "Zaplanowani:");
  if (data.planned.length) {
    data.planned.forEach((shift) => lines.push(`- ${employeeName(shift.employeeId)} | ${shiftDepartment(shift)} | ${shift.start}`));
  } else {
    lines.push("- brak");
  }
  lines.push("", "Wpisane godziny:");
  if (data.actual.length) {
    data.actual.forEach((shift) => lines.push(`- ${employeeName(shift.employeeId)} | ${shiftDepartment(shift)} | ${shift.start}-${shift.end} | ${round2(calculatePaidHours(shift))} h`));
  } else {
    lines.push("- brak");
  }
  lines.push("", "Kontrola:");
  if (data.alerts.length) data.alerts.forEach((alert) => lines.push(`- ${alert}`));
  else lines.push("- bez uwag");
  return lines.join("\n");
}

function renderShiftList() {
  const employeeFilter = els.shiftEmployeeFilter?.value || "";
  const shifts = getPeriodShifts()
    .filter((shift) => !employeeFilter || shift.employeeId === employeeFilter)
    .sort((a, b) => `${b.date}${b.start}`.localeCompare(`${a.date}${a.start}`));
  if (!shifts.length) {
    els.shiftList.innerHTML = employeeFilter
      ? `<p class="meta">Ten pracownik nie ma wpisanych dni pracy w tym miesiacu.</p>`
      : `<p class="meta">Brak wpisow w tym miesiacu.</p>`;
    return;
  }

  const daysCount = new Set(shifts.map((shift) => shift.date)).size;
  const totalHours = shifts.reduce((sum, shift) => sum + calculateHours(shift), 0);
  const summary = employeeFilter
    ? `<div class="list-summary"><strong>${daysCount} dni pracy</strong><span>${shifts.length} wpisow | ${round2(totalHours)} h</span></div>`
    : "";

  els.shiftList.innerHTML = summary + shifts
    .map((shift) => {
      const employee = findEmployee(shift.employeeId);
      const hours = calculateHours(shift);
      return `
        <article class="row-card">
          <div class="row-card-head">
            <div>
              <strong>${escapeHtml(employee?.name || "Usuniety pracownik")}</strong>
            <div class="meta">${formatDate(shift.date)} | ${shift.start}-${shift.end} | ${hours.toFixed(1)} h</div>
            </div>
            <div class="row-actions">
              <button class="small-button" type="button" title="Edytuj" onclick="editShift('${shift.id}')">Edytuj</button>
              <button class="small-button danger" type="button" title="Usun" onclick="deleteShift('${shift.id}')">Usun</button>
            </div>
          </div>
          ${shift.note ? `<div class="meta">${escapeHtml(shift.note)}</div>` : ""}
        </article>
      `;
    })
    .join("");
}

function renderShiftFilterOptions() {
  if (!els.shiftEmployeeFilter) return;
  const selected = els.shiftEmployeeFilter.value;
  els.shiftEmployeeFilter.innerHTML = [
    `<option value="">Wszyscy pracownicy</option>`,
    ...state.employees
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "pl"))
      .map((employee) => `<option value="${employee.id}">${escapeHtml(employee.name)}</option>`)
  ].join("");
  if (state.employees.some((employee) => employee.id === selected)) {
    els.shiftEmployeeFilter.value = selected;
  }
}

function renderEmployees() {
  if (!state.employees.length) {
    els.employeeList.innerHTML = `<p class="meta">Dodaj pierwszego pracownika.</p>`;
    return;
  }

  els.employeeList.innerHTML = state.employees
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pl"))
    .map((employee) => `
      <article class="row-card">
        <div class="row-card-head">
          <div>
            <strong>${escapeHtml(employee.name)}</strong>
            <div class="meta">${escapeHtml(employeeDepartment(employee))} | ${money(employee.rate)}/h | norma ${employee.norm || 0} h</div>
          </div>
          <div class="row-actions">
            <button class="small-button" type="button" title="Edytuj" onclick="editEmployee('${employee.id}')">Edytuj</button>
            <button class="small-button danger" type="button" title="Usun" onclick="deleteEmployee('${employee.id}')">Usun</button>
          </div>
        </div>
      </article>
    `)
    .join("");
}

// ── SCHEDULE: full calendar grid ──────────────────────────────────────────

function renderSchedule() {
  const from = els.scheduleFrom.value;
  const to = els.scheduleTo.value;
  if (!from || !to) {
    els.scheduleCalendar.innerHTML = `<p class="meta">Ustaw zakres dat.</p>`;
    els.scheduleMatrix.innerHTML = "";
    return;
  }

  const fromDate = new Date(`${from}T00:00:00`);
  const toDate = new Date(`${to}T00:00:00`);
  renderScheduleCalendar(fromDate, toDate);
  renderScheduleMatrix(fromDate, toDate);
}

function renderScheduleCalendar(fromDate, toDate) {
  const start = toDateInputValue(fromDate);
  const end = toDateInputValue(toDate);
  const days = getDatesBetween(start, end);
  const grouped = groupScheduleByDate(state.schedules.filter((shift) => shift.date >= start && shift.date <= end));
  const todayStr = today();

  let html = `<div class="cal-grid">`;
  DAY_NAMES_SHORT.forEach((dayName) => {
    html += `<div class="cal-header-cell">${dayName}</div>`;
  });
  html += `</div>`;

  let weekOpen = false;
  const firstDay = new Date(`${start}T00:00:00`).getDay();
  const leadingEmpty = firstDay === 0 ? 6 : firstDay - 1;

  html += `<div class="cal-week-row">`;
  weekOpen = true;
  for (let i = 0; i < leadingEmpty; i++) html += `<div class="cal-cell cal-empty"></div>`;

  days.forEach((dateStr, index) => {
    const date = new Date(`${dateStr}T00:00:00`);
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isToday = dateStr === todayStr;
    const shifts = grouped.get(dateStr) || [];
    let cls = "cal-cell";
    if (isWeekend) cls += " cal-weekend";
    if (isToday) cls += " cal-today";
    if (shifts.length) cls += " cal-has-shifts";

    html += `<div class="${cls}" onclick="toggleCalDay('${dateStr}')" data-date="${dateStr}">`;
    html += `<span class="cal-day-num">${date.getDate()}</span>`;
    if (shifts.length) {
      html += `<span class="cal-summary-pill">${shifts.length} os.</span>`;
      shifts.slice(0, 3).forEach((shift) => {
        const employee = findEmployee(shift.employeeId);
        const name = employee ? employee.name.split(" ")[0] : "?";
        html += `<span class="cal-shift-pill">${escapeHtml(name)} <span class="pill-time">${shift.start}</span></span>`;
      });
      if (shifts.length > 3) html += `<span class="cal-more">+${shifts.length - 3} wiecej</span>`;
    }
    html += `</div>`;

    const visualIndex = leadingEmpty + index + 1;
    if (visualIndex % 7 === 0 && index < days.length - 1) {
      html += `</div><div class="cal-week-row">`;
    }
  });

  const trailing = (7 - ((leadingEmpty + days.length) % 7)) % 7;
  for (let i = 0; i < trailing; i++) html += `<div class="cal-cell cal-empty"></div>`;
  if (weekOpen) html += `</div>`;

  days.forEach((dateStr) => {
    html += `<div id="calday-${dateStr}" class="cal-day-detail is-hidden">${renderCalDayDetail(dateStr, grouped.get(dateStr) || [])}</div>`;
  });

  els.scheduleCalendar.innerHTML = `<p class="eyebrow" style="margin-bottom:10px">Kalendarz przyjsc</p>` + html;
}

function renderCalDayDetail(dateStr, shifts) {
  if (!shifts.length) return `<p class="meta">Brak zaplanowanych przyjsc na ten dzien.</p>`;
  const rows = shifts
    .slice()
    .sort((a, b) => `${a.start}${employeeName(a.employeeId)}`.localeCompare(`${b.start}${employeeName(b.employeeId)}`, "pl"))
    .map((shift) => {
      const employee = findEmployee(shift.employeeId);
      const deleteBtn = role === "manager"
        ? `<button class="small-button danger" onclick="event.stopPropagation();deleteSchedule('${shift.id}')">x</button>`
        : "";
      return `<div class="cal-detail-row">
        <strong>${escapeHtml(employee?.name || "?")}</strong>
        <span class="meta">${escapeHtml(employee?.position || "")}</span>
        <span class="schedule-time">${shift.start}</span>
        ${deleteBtn}
        ${shift.note ? `<span class="meta" style="grid-column:1/-1">${escapeHtml(shift.note)}</span>` : ""}
      </div>`;
    })
    .join("");
  return `<div class="cal-detail-section"><p class="eyebrow" style="margin:0 0 6px">${formatDate(dateStr)}</p>${rows}</div>`;
}

function renderScheduleMatrix(fromDate, toDate) {
  const [start, end] = getMonthBounds(toDateInputValue(fromDate));
  const days = getDatesBetween(start, end);
  const groupedByEmployee = groupScheduleByEmployee(state.schedules.filter((shift) => shift.date >= start && shift.date <= end));
  const employees = state.employees.slice().sort((a, b) => a.name.localeCompare(b.name, "pl"));

  if (!days.length || !employees.length) {
    els.scheduleMatrix.innerHTML = "";
    return;
  }

  const headerCells = days.map((dateStr) => {
    const date = new Date(`${dateStr}T00:00:00`);
    const shortDay = DAY_NAMES_SHORT[(date.getDay() + 6) % 7];
    return `<th><span>${date.getDate()}</span><small>${shortDay}</small></th>`;
  }).join("");

  const rows = employees.map((employee) => {
    const employeeShifts = groupedByEmployee.get(employee.id) || new Map();
    const cells = days.map((dateStr) => {
      const times = employeeShifts.get(dateStr) || [];
      return `<td>${times.map((shift) => `<span class="matrix-time">${shift.start}</span>`).join("")}</td>`;
    }).join("");
    return `<tr><th class="matrix-employee">${escapeHtml(employee.name)}<small>${escapeHtml(employee.position || "")}</small></th>${cells}</tr>`;
  }).join("");

  els.scheduleMatrix.innerHTML = `
    <div class="matrix-header">
      <div>
        <p class="eyebrow">Wydruk dla pracownikow</p>
        <h2>Grafik miesieczny</h2>
      </div>
      <span>${formatDate(start)} - ${formatDate(end)}</span>
    </div>
    <div class="schedule-matrix-wrap">
      <table class="schedule-matrix-table">
        <thead><tr><th class="matrix-employee">Pracownik</th>${headerCells}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function groupScheduleByDate(shifts) {
  const grouped = new Map();
  shifts.forEach((shift) => {
    if (!grouped.has(shift.date)) grouped.set(shift.date, []);
    grouped.get(shift.date).push(shift);
  });
  grouped.forEach((items) => items.sort((a, b) => `${a.start}${employeeName(a.employeeId)}`.localeCompare(`${b.start}${employeeName(b.employeeId)}`, "pl")));
  return grouped;
}

function groupScheduleByEmployee(shifts) {
  const grouped = new Map();
  shifts.forEach((shift) => {
    if (!grouped.has(shift.employeeId)) grouped.set(shift.employeeId, new Map());
    const employeeMap = grouped.get(shift.employeeId);
    if (!employeeMap.has(shift.date)) employeeMap.set(shift.date, []);
    employeeMap.get(shift.date).push(shift);
  });
  grouped.forEach((employeeMap) => employeeMap.forEach((items) => items.sort((a, b) => a.start.localeCompare(b.start))));
  return grouped;
}

function employeeName(employeeId) {
  return findEmployee(employeeId)?.name || "";
}

function employeeDepartment(employee) {
  return normalizeDepartment(employee?.position || "");
}

function shiftDepartment(shift) {
  return employeeDepartment(findEmployee(shift.employeeId));
}

function normalizeDepartment(value) {
  const text = String(value || "").trim().toLowerCase();
  if (text.includes("kino")) return "Kino";
  return "Restauracja";
}

function getDatesBetween(start, end) {
  const days = [];
  const cursor = new Date(`${start}T00:00:00`);
  const last = new Date(`${end}T00:00:00`);
  while (cursor <= last) {
    days.push(toDateInputValue(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function renderDashboard() {
  const search = els.dashboardSearch.value.toLowerCase().trim();
  const rangeShifts = getDashboardShifts();
  const summaries = getSummaries(rangeShifts);
  const rangeDays = getDailySummaries(rangeShifts);
  const days = rangeDays.filter((day) => {
    if (!search) return true;
    return day.date.includes(search) || day.items.some((item) => item.employee.name.toLowerCase().includes(search));
  });

  const totalHours = summaries.reduce((sum, item) => sum + item.hours, 0);
  const totalPayroll = summaries.reduce((sum, item) => sum + item.cost, 0);
  const daysWithStaff = rangeDays.filter(d => d.employeesCount > 0).length;
  const avgHoursPerDay = daysWithStaff > 0 ? totalHours / daysWithStaff : 0;
  const activeEmpCount = summaries.filter(s => s.hours > 0).length;

  if (els.totalHours) els.totalHours.textContent = totalHours.toFixed(1);
  if (els.dashboardTotalPayroll) els.dashboardTotalPayroll.textContent = money(totalPayroll);
  if (els.daysWithStaff) els.daysWithStaff.textContent = String(daysWithStaff);
  if (els.avgHoursPerDay) els.avgHoursPerDay.textContent = avgHoursPerDay.toFixed(1) + " h";
  if (els.activeEmployees) els.activeEmployees.textContent = String(activeEmpCount);

  els.dailySummary.innerHTML = days.length
    ? days.sort((a,b) => a.date.localeCompare(b.date)).map(renderDayCard).join("")
    : `<p class="meta">Brak wpisów dla wybranego działu, zakresu dat i wyszukiwania.</p>`;

  renderFinanceChart(days);
}

function renderDayCard(day) {
  const dateObj = new Date(`${day.date}T00:00:00`);
  const dayNum = dateObj.getDate();
  const dayName = DAY_NAMES_SHORT[(dateObj.getDay() + 6) % 7];
  const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;

  const employeeRows = day.items.map(item => `
    <div class="dash-emp-row">
      <span class="dash-emp-name">${escapeHtml(item.employee.name)}</span>
      <span class="dash-emp-pos">${escapeHtml(item.employee.position || "")}</span>
      <span class="dash-emp-time">${item.shift.start}–${item.shift.end}</span>
      <span class="dash-emp-hours">${item.hours.toFixed(1)} h</span>
      ${canViewFinancials() ? `<span class="dash-emp-cost">${money(item.cost)}</span>` : ""}
    </div>
  `).join("");

  return `
    <article class="dash-day-card${isWeekend ? " dash-day-weekend" : ""}" onclick="toggleDayDetails('${day.date}')" style="cursor:pointer">
      <div class="dash-day-header">
        <div class="dash-day-date">
          <span class="dash-day-num">${dayNum}</span>
          <span class="dash-day-name">${dayName}</span>
        </div>
        <div class="dash-day-meta">
          <span class="dash-badge">${day.hours.toFixed(1)} h</span>
          ${canViewFinancials() ? `<span class="dash-badge dash-badge-green">${money(day.cost)}</span>` : ""}
          <span class="dash-badge dash-badge-gray">${day.employeesCount} os.</span>
        </div>
        <span class="dash-day-arrow" id="arrow-${day.date}">▸</span>
      </div>
      <div id="day-${day.date}" class="dash-emp-list is-hidden">
        <div class="dash-emp-list-header">
          <span>Pracownik</span>
          <span>Dział</span>
          <span>Godziny</span>
          <span>Przepracowane</span>
          ${canViewFinancials() ? `<span>Koszt</span>` : ""}
        </div>
        ${employeeRows}
      </div>
    </article>
  `;
}

function toggleDayDetails(date) {
  const list = document.querySelector(`#day-${date}`);
  const arrow = document.querySelector(`#arrow-${date}`);
  if (!list) return;
  const wasHidden = list.classList.contains("is-hidden");
  list.classList.toggle("is-hidden");
  if (arrow) arrow.textContent = wasHidden ? "▾" : "▸";
}

function renderRestaurantSalesDashboard(sales) {
  if (!els.restaurantSectionSummary || !els.restaurantTopArticles) return;
  if (!sales.length) {
    const empty = `<p class="meta">Brak zaimportowanej sprzedaży restauracji dla wybranego zakresu.</p>`;
    els.restaurantSectionSummary.innerHTML = empty;
    els.restaurantTopArticles.innerHTML = empty;
    return;
  }

  const sectionRows = groupRestaurantSales(sales, "section")
    .sort((a, b) => b.gross - a.gross)
    .map((item) => renderRestaurantSummaryRow(item.name, item.quantity, item.net, item.gross))
    .join("");

  const topArticleRows = groupRestaurantSales(sales, "article")
    .sort((a, b) => b.gross - a.gross)
    .slice(0, 8)
    .map((item) => renderRestaurantSummaryRow(item.name, item.quantity, item.net, item.gross, item.section))
    .join("");

  els.restaurantSectionSummary.innerHTML = sectionRows || `<p class="meta">Brak sekcji w raporcie.</p>`;
  els.restaurantTopArticles.innerHTML = topArticleRows || `<p class="meta">Brak artykułów w raporcie.</p>`;
}

function renderRestaurantSummaryRow(name, quantity, net, gross, meta = "") {
  return `
    <div class="restaurant-row">
      <div>
        <strong>${escapeHtml(name || "Bez nazwy")}</strong>
        ${meta ? `<span>${escapeHtml(meta)}</span>` : ""}
      </div>
      <span>${round2(quantity)}</span>
      <span>${money(net)}</span>
      <span>${money(gross)}</span>
    </div>
  `;
}

function summarizeRestaurantSales(sales) {
  return sales.reduce((summary, sale) => {
    summary.quantity += Number(sale.quantity || 0);
    summary.net += Number(sale.net || 0);
    summary.gross += Number(sale.gross || 0);
    summary.vat += Number(sale.vat || 0);
    return summary;
  }, { quantity: 0, net: 0, gross: 0, vat: 0 });
}

function groupRestaurantSales(sales, key) {
  const grouped = new Map();
  sales.forEach((sale) => {
    const name = sale[key] || "Bez nazwy";
    const mapKey = key === "article" ? `${sale.section || ""}|${name}` : name;
    if (!grouped.has(mapKey)) {
      grouped.set(mapKey, { name, section: sale.section || "", quantity: 0, net: 0, gross: 0, vat: 0 });
    }
    const item = grouped.get(mapKey);
    item.quantity += Number(sale.quantity || 0);
    item.net += Number(sale.net || 0);
    item.gross += Number(sale.gross || 0);
    item.vat += Number(sale.vat || 0);
  });
  return [...grouped.values()];
}

function renderFinanceChart(days) {
  if (!els.financeChart) return;
  const ascendingDays = days.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (!ascendingDays.length) {
    els.financeChart.innerHTML = `<p class="meta" style="padding:16px 0">Brak danych do wykresu.</p>`;
    return;
  }

  const maxHours = Math.max(...ascendingDays.map(d => d.hours), 1);
  const W = 700, H = 160, PAD_L = 36, PAD_B = 22, PAD_T = 10, PAD_R = 8;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_B - PAD_T;
  const n = ascendingDays.length;
  const slotW = chartW / n;
  const barW = Math.max(4, Math.floor(slotW * 0.72));

  let bars = "";
  ascendingDays.forEach((day, i) => {
    const x = PAD_L + i * slotW + (slotW - barW) / 2;
    const hH = Math.max(2, (day.hours / maxHours) * chartH);
    const hY = PAD_T + chartH - hH;
    const label = day.date.slice(8, 10);
    const labelX = x + barW / 2;
    const isWeekend = [0,6].includes(new Date(`${day.date}T00:00:00`).getDay());

    bars += `<rect class="chart-bar-h${isWeekend ? " chart-bar-weekend" : ""}" x="${x.toFixed(1)}" y="${hY.toFixed(1)}" width="${barW}" height="${hH.toFixed(1)}" rx="3"
      data-tip="${formatDate(day.date)}: ${day.hours.toFixed(1)} h · ${day.employeesCount} os."/>`;

    if (n <= 35) {
      bars += `<text x="${labelX.toFixed(1)}" y="${H - 5}" text-anchor="middle" class="chart-label">${label}</text>`;
    }
  });

  // Gridlines (3 lines)
  let grid = "";
  for (let i = 0; i <= 3; i++) {
    const y = PAD_T + (chartH / 3) * i;
    const val = ((3 - i) / 3 * maxHours).toFixed(0);
    grid += `<line x1="${PAD_L}" y1="${y.toFixed(1)}" x2="${W - PAD_R}" y2="${y.toFixed(1)}" class="chart-grid"/>`;
    grid += `<text x="${(PAD_L - 4).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis">${val}</text>`;
  }

  els.financeChart.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" class="chart-svg" style="width:100%;overflow:visible">
      ${grid}
      ${bars}
      <line x1="${PAD_L}" y1="${PAD_T}" x2="${PAD_L}" y2="${PAD_T + chartH}" class="chart-axis-line"/>
      <line x1="${PAD_L}" y1="${PAD_T + chartH}" x2="${W - PAD_R}" y2="${PAD_T + chartH}" class="chart-axis-line"/>
    </svg>
  `;

  els.financeChart.querySelectorAll("[data-tip]").forEach(el => {
    el.addEventListener("mouseenter", e => {
      const tip = document.createElement("div");
      tip.className = "chart-tooltip";
      tip.textContent = e.target.dataset.tip;
      document.body.appendChild(tip);
      const r = e.target.getBoundingClientRect();
      tip.style.left = `${r.left + r.width / 2 - tip.offsetWidth / 2}px`;
      tip.style.top = `${r.top - tip.offsetHeight - 6 + window.scrollY}px`;
      e.target._tip = tip;
    });
    el.addEventListener("mouseleave", e => { e.target._tip?.remove(); });
  });
}

// ── ANALYSIS ─────────────────────────────────────────────────────────────

function renderAnalysis() {
  const summaries = getSummaries();
  const sort = els.analysisSort.value;
  summaries.sort((a, b) => {
    if (sort === "nameAsc") return a.employee.name.localeCompare(b.employee.name, "pl");
    if (sort === "costDesc") return b.cost - a.cost;
    if (sort === "overtimeDesc") return b.overtime - a.overtime;
    return b.hours - a.hours;
  });

  if (!summaries.length) {
    els.analysisList.innerHTML = `<p class="meta">Brak danych.</p>`;
    renderRestaurantAnalysis();
    return;
  }

  els.analysisList.innerHTML = summaries
    .map((item) => {
      const norm = item.employee.norm || 0;
      const percent = norm ? Math.min((item.hours / norm) * 100, 140) : 0;
      const isOver = item.hours > norm && norm > 0;
      const isDone = item.hours >= norm && norm > 0;
      const normPct = norm ? Math.round((item.hours / norm) * 100) : 0;

      let badge = "";
      let badgeCls = "";
      if (!norm) {
        badge = "Brak normy";
        badgeCls = "badge-low";
      } else if (isOver) {
        badge = `+${item.overtime.toFixed(1)} h nadgodzin`;
        badgeCls = "badge-over";
      } else if (isDone) {
        badge = "Norma wykonana";
        badgeCls = "badge-ok";
      } else {
        badge = `${(norm - item.hours).toFixed(1)} h do normy`;
        badgeCls = "badge-low";
      }

      return `
        <article class="analysis-card">
          <div class="analysis-card-head">
            <div>
              <strong style="font-size:1rem">${escapeHtml(item.employee.name)}</strong>
              <div class="meta" style="margin-top:2px">${escapeHtml(item.employee.position || "Bez stanowiska")}</div>
            </div>
            <span class="analysis-badge ${badgeCls}">${badge}</span>
          </div>
          <div class="analysis-stats">
            <div class="analysis-stat">
              <span>Godziny</span>
              <strong class="${isOver ? 'over' : ''}">${item.hours.toFixed(1)} h</strong>
            </div>
            <div class="analysis-stat">
              <span>Norma</span>
              <strong>${norm || "–"} h</strong>
            </div>
            <div class="analysis-stat">
              <span>Wypełnienie</span>
              <strong class="${isOver ? 'over' : isDone ? 'ok' : ''}">${norm ? normPct + "%" : "–"}</strong>
            </div>
            <div class="analysis-stat">
              <span>Dni pracy</span>
              <strong>${item.days}</strong>
            </div>
            ${canViewFinancials() ? `
            <div class="analysis-stat">
              <span>Stawka</span>
              <strong>${money(item.employee.rate)}/h</strong>
            </div>
            <div class="analysis-stat">
              <span>Koszt całkowity</span>
              <strong>${money(item.cost)}</strong>
            </div>
            ` : ""}
          </div>
          <div class="progress">
            <span style="width:${percent}%" class="${isOver ? 'over' : ''}"></span>
          </div>
        </article>
      `;
    })
    .join("");

  renderRestaurantAnalysis();
}

function renderRestaurantAnalysis() {
  const [start, end] = getMonthBounds(`${els.periodMonth.value || currentMonth()}-01`);
  const restaurantShifts = state.shifts.filter((shift) =>
    shift.date >= start &&
    shift.date <= end &&
    shiftDepartment(shift) === "Restauracja"
  );
  const restaurantPayroll = restaurantShifts.reduce((sum, shift) => {
    const employee = findEmployee(shift.employeeId);
    return sum + calculatePaidHours(shift) * Number(employee?.rate || 0);
  }, 0);
  const restaurantSales = getRestaurantSalesForRange(start, end);
  const restaurantSummary = summarizeRestaurantSales(restaurantSales);
  const restaurantLaborShare = restaurantSummary.gross ? (restaurantPayroll / restaurantSummary.gross) * 100 : 0;
  const restaurantAfterPayroll = restaurantSummary.gross - restaurantPayroll;

  if (els.totalPayroll) els.totalPayroll.textContent = money(restaurantPayroll);
  if (els.restaurantGross) els.restaurantGross.textContent = money(restaurantSummary.gross);
  if (els.restaurantNet) els.restaurantNet.textContent = money(restaurantSummary.net);
  if (els.restaurantLaborShare) els.restaurantLaborShare.textContent = restaurantLaborShare.toFixed(1) + "%";
  if (els.restaurantAfterPayroll) els.restaurantAfterPayroll.textContent = money(restaurantAfterPayroll);
  renderRestaurantSalesDashboard(restaurantSales);
}

// ── Links ────────────────────────────────────────────────────────────────

function renderLinks() {
  const base = location.href.split(/[?#]/)[0];
  const api = getApiUrl();
  const apiPart = api ? `&api=${encodeURIComponent(api)}` : "";
  document.querySelector("#inputLink").textContent = `${base}?role=input${apiPart}`;
  document.querySelector("#bossLink").textContent = `${base}?role=owner${apiPart}`;
  document.querySelector("#managerLink").textContent = `${base}?role=manager${apiPart}`;
}

// ── Data helpers ─────────────────────────────────────────────────────────

function getSummaries(shifts = getPeriodShifts()) {
  return state.employees.map((employee) => {
    const employeeShifts = shifts.filter((shift) => shift.employeeId === employee.id);
    const hours = employeeShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
    const days = new Set(employeeShifts.map((shift) => shift.date)).size;
    const overtime = Math.max(0, hours - Number(employee.norm || 0));
    return {
      employee,
      hours,
      days,
      overtime,
      cost: hours * Number(employee.rate || 0)
    };
  });
}

function getDailySummaries(shifts = getPeriodShifts()) {
  const grouped = new Map();
  shifts.forEach((shift) => {
    const employee = findEmployee(shift.employeeId) || { name: "Usuniety pracownik", rate: 0, position: "" };
    const hours = calculatePaidHours(shift);
    const item = { shift, employee, hours, cost: hours * Number(employee.rate || 0) };
    if (!grouped.has(shift.date)) grouped.set(shift.date, []);
    grouped.get(shift.date).push(item);
  });

  return [...grouped.entries()]
    .map(([date, items]) => ({
      date,
      items: items.sort((a, b) => a.employee.name.localeCompare(b.employee.name, "pl")),
      hours: items.reduce((sum, item) => sum + item.hours, 0),
      cost: items.reduce((sum, item) => sum + item.cost, 0),
      employeesCount: new Set(items.map((item) => item.shift.employeeId)).size
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function getDashboardShifts() {
  const start = els.dashboardFrom.value || `${currentMonth()}-01`;
  const end = els.dashboardTo.value || today();
  return state.shifts.filter((shift) =>
    shift.date >= start &&
    shift.date <= end &&
    matchesDashboardDepartment(shift)
  );
}

function getRestaurantSalesForRange(start, end) {
  return state.restaurantSales.filter((sale) => saleMatchesRange(sale, start, end));
}

function saleMatchesRange(sale, start, end) {
  const saleStart = sale.dateFrom || sale.date;
  const saleEnd = sale.dateTo || sale.date;
  return saleStart <= end && saleEnd >= start;
}

function matchesDashboardDepartment(shift) {
  const filter = els.dashboardDepartmentFilter?.querySelector("input:checked")?.value || "all";
  if (filter === "all") return true;
  const department = shiftDepartment(shift).toLowerCase();
  return filter === "kino" ? department === "kino" : department === "restauracja";
}

function applyDashboardQuickRange() {
  const todayValue = today();
  if (els.dashboardQuickRange.value === "today") {
    els.dashboardFrom.value = todayValue;
    els.dashboardTo.value = todayValue;
  } else if (els.dashboardQuickRange.value === "week") {
    const [start, end] = getWeekBounds(todayValue);
    els.dashboardFrom.value = start;
    els.dashboardTo.value = end;
  } else if (els.dashboardQuickRange.value === "quarter") {
    const end = new Date(`${todayValue}T00:00:00`);
    const start = new Date(end);
    start.setMonth(start.getMonth() - 2);
    start.setDate(1);
    els.dashboardFrom.value = toDateInputValue(start);
    els.dashboardTo.value = toDateInputValue(end);
  } else {
    const [start, end] = getMonthBounds(todayValue);
    els.dashboardFrom.value = start;
    els.dashboardTo.value = end;
  }
  renderDashboard();
}

function getWeekBounds(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`);
  const day = date.getDay() || 7;
  const start = new Date(date);
  start.setDate(date.getDate() - day + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return [toDateInputValue(start), toDateInputValue(end)];
}

function getMonthBounds(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`);
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return [toDateInputValue(start), toDateInputValue(end)];
}

function getPeriodShifts() {
  const period = els.periodMonth.value;
  return state.shifts.filter((shift) => shift.date.startsWith(period));
}

function calculateHours(shift) {
  const [startH, startM] = shift.start.split(":").map(Number);
  const [endH, endM] = shift.end.split(":").map(Number);
  let start = startH * 60 + startM;
  let end = endH * 60 + endM;
  if (end <= start) end += 24 * 60;
  return Math.max(0, (end - start - Number(shift.breakMinutes || 0)) / 60);
}

function calculatePaidHours(shift) {
  return calculateHours(shift) * Number(shift.multiplier || 1);
}

function editEmployee(id) {
  const employee = findEmployee(id);
  if (!employee) return;
  els.employeeId.value = employee.id;
  els.employeeName.value = employee.name;
  els.employeePosition.value = employeeDepartment(employee);
  els.employeeRate.value = employee.rate || 0;
  els.employeeNorm.value = employee.norm || 0;
  showView("rates");
}

function deleteEmployee(id) {
  if (!confirm("Usunac pracownika? Wpisy godzin zostana w historii, ale bez aktywnego przypisania.")) return;
  state.employees = state.employees.filter((employee) => employee.id !== id);
  saveState();
  renderAll();
  autoSaveRemote();
}

function deleteShift(id) {
  state.shifts = state.shifts.filter((shift) => shift.id !== id);
  saveState();
  renderAll();
  showToast("Zmiana usunieta");
  autoSaveRemote();
}

function editShift(id) {
  const shift = state.shifts.find((item) => item.id === id);
  if (!shift) return;
  const employee = findEmployee(shift.employeeId);
  if (employee) activeDepartment = employeeDepartment(employee);

  els.shiftEditId.value = shift.id;
  els.shiftDate.value = shift.date;
  els.shiftStart.value = shift.start;
  els.shiftEnd.value = shift.end;
  els.shiftNote.value = shift.note || "";
  els.massEntryMode.checked = false;
  renderDepartmentTabs();
  renderEmployeeOptions();
  els.shiftEmployee.value = shift.employeeId;
  els.shiftFormTitle.textContent = "Edytuj wpis godzin";
  els.shiftSubmitBtn.textContent = "Zapisz zmiany";
  els.cancelShiftEditBtn.classList.remove("is-hidden");
  showView("entry");
  els.shiftForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetShiftForm() {
  els.shiftEditId.value = "";
  els.shiftFormTitle.textContent = "Dodaj wpis godzin";
  els.shiftSubmitBtn.textContent = "Zapisz zmianę";
  els.cancelShiftEditBtn.classList.add("is-hidden");
}

function deleteSchedule(id) {
  state.schedules = state.schedules.filter((shift) => shift.id !== id);
  saveState();
  renderAll();
  showToast("Usunieto z grafiku");
  autoSaveRemote();
}

function printSchedule() {
  window.print();
}

function resetEmployeeForm() {
  els.employeeForm.reset();
  els.employeeId.value = "";
  els.employeePosition.value = "Restauracja";
  els.employeeRate.value = 0;
  els.employeeNorm.value = 168;
}

function exportJson() {
  download(`grafik-${els.periodMonth.value}.json`, JSON.stringify(state, null, 2), "application/json");
}

function exportCsv() {
  const rows = [["Pracownik", "Data", "Start", "Koniec", "Godziny", "Notatka"]];
  getPeriodShifts().forEach((shift) => {
    const employee = findEmployee(shift.employeeId);
    rows.push([
      employee?.name || "",
      shift.date,
      shift.start,
      shift.end,
      calculatePaidHours(shift).toFixed(2),
      shift.note || ""
    ]);
  });
  const csv = rows.map((row) => row.map(csvCell).join(";")).join("\n");
  download(`grafik-${els.periodMonth.value}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
}

function exportAccountingReport() {
  if (!window.XLSX) {
    showToast("Brak biblioteki Excel. Sprawdz polaczenie z internetem.");
    return;
  }

  const context = getReportContext();
  const shifts = context.shifts;
  const range = els.reportRange.value;
  const date = els.reportDate.value || today();
  const employeeRows = state.employees
    .map((employee) => {
      const employeeShifts = shifts.filter((shift) => shift.employeeId === employee.id);
      const hours = employeeShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
      return { employee, hours, cost: hours * Number(employee.rate || 0) };
    })
    .filter((item) => item.hours > 0)
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name, "pl"));

  const dailyRows = getDailySummaries(shifts).sort((a, b) => a.date.localeCompare(b.date));
  const totalHours = round2(employeeRows.reduce((sum, item) => sum + item.hours, 0));
  const totalCost = round2(employeeRows.reduce((sum, item) => sum + item.cost, 0));
  const daysWithStaff = dailyRows.filter((day) => day.employeesCount > 0).length;
  const busiestDay = dailyRows.reduce((best, day) => (!best || day.hours > best.hours ? day : best), null);
  const departmentRows = DEPARTMENTS.map((department) => {
    const departmentShifts = shifts.filter((shift) => shiftDepartment(shift) === department);
    const departmentDailyRows = getDailySummaries(departmentShifts);
    const hours = departmentShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
    const cost = departmentShifts.reduce((sum, shift) => {
      const employee = findEmployee(shift.employeeId);
      return sum + calculatePaidHours(shift) * Number(employee?.rate || 0);
    }, 0);
    return [
      department,
      round2(hours),
      round2(cost),
      new Set(departmentShifts.map((shift) => shift.employeeId)).size,
      departmentDailyRows.filter((day) => day.employeesCount > 0).length
    ];
  });

  const summaryRows = [
    ["Raport dla ksiegowosci"],
    ["Zakres", rangeLabel(range)],
    ["Okres", `${formatDate(context.start)} - ${formatDate(context.end)}`],
    ["Wygenerowano", new Date().toLocaleString("pl-PL")],
    [],
    [range === "month" ? "Podsumowanie miesiaca" : "Podsumowanie okresu"],
    ["Lacznie godzin", totalHours],
    ["Laczne wydatki na wyplaty", totalCost],
    ["Dni z praca", daysWithStaff],
    ["Dzien z najwieksza iloscia godzin", busiestDay ? formatDate(busiestDay.date) : ""],
    ["Godziny w tym dniu", busiestDay ? round2(busiestDay.hours) : 0],
    [],
    ["Podsumowanie dzialow"],
    ["Dzial", "Godziny", "Wydatki na wyplaty", "Pracownicy", "Dni z praca"],
    ...departmentRows,
    [],
    ["Podsumowanie pracownikow"],
    ["Pracownik", "Dzial", "Godziny", "Stawka (zl/h)", "Zarobki (zl)"],
    ...employeeRows.map((item) => [
      item.employee.name,
      employeeDepartment(item.employee),
      round2(item.hours),
      round2(Number(item.employee.rate || 0)),
      round2(item.cost)
    ]),
    ["Suma", "", totalHours, "", totalCost]
  ];

  const workbook = XLSX.utils.book_new();
  appendReportSheet(workbook, "Podsumowanie", summaryRows);
  DEPARTMENTS.forEach((department) => {
    appendReportSheet(workbook, department, buildDepartmentReportRows(department, shifts));
  });
  XLSX.writeFile(workbook, `raport-ksiegowosc-${range}-${date}.xlsx`);
  showToast("Raport Excel wygenerowany");
}

function buildDepartmentReportRows(department, shifts) {
  const departmentShifts = shifts.filter((shift) => shiftDepartment(shift) === department);
  const employeeRows = state.employees
    .filter((employee) => employeeDepartment(employee) === department)
    .map((employee) => {
      const employeeShifts = departmentShifts.filter((shift) => shift.employeeId === employee.id);
      const hours = employeeShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
      return { employee, hours, cost: hours * Number(employee.rate || 0) };
    })
    .filter((item) => item.hours > 0)
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name, "pl"));
  const totalHours = round2(employeeRows.reduce((sum, item) => sum + item.hours, 0));
  const totalCost = round2(employeeRows.reduce((sum, item) => sum + item.cost, 0));
  const rows = [
    [department],
    ["Lacznie godzin", totalHours],
    ["Laczne wydatki na wyplaty", totalCost],
    [],
    ["Podsumowanie pracownikow"],
    ["Pracownik", "Godziny", "Stawka (zl/h)", "Zarobki (zl)"],
    ...employeeRows.map((item) => [
      item.employee.name,
      round2(item.hours),
      round2(Number(item.employee.rate || 0)),
      round2(item.cost)
    ]),
    ["Suma", totalHours, "", totalCost],
    [],
    ["Harmonogram"],
    ["Data", "Pracownik", "Start", "Koniec", "Godziny", "Stawka (zl/h)", "Zarobki (zl)", "Notatka"]
  ];

  getDailySummaries(departmentShifts)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((day) => {
      day.items.forEach((item) => {
        rows.push([
          formatDate(item.shift.date),
          item.employee.name,
          item.shift.start,
          item.shift.end,
          round2(item.hours),
          round2(Number(item.employee.rate || 0)),
          round2(item.cost),
          item.shift.note || ""
        ]);
      });
    });
  return rows;
}

function exportAnalysisReport() {
  if (!window.XLSX) {
    showToast("Brak biblioteki Excel. Sprawdz polaczenie z internetem.");
    return;
  }

  const context = getReportContext();
  const shifts = context.shifts;
  if (!shifts.length) {
    showToast("Brak danych do raportu analitycznego");
    return;
  }

  const workbook = XLSX.utils.book_new();
  appendReportSheet(workbook, "Podsumowanie", buildAnalysisSummaryRows(context));
  appendReportSheet(workbook, "Tygodnie", buildWeeklyAnalysisRows(context));
  appendReportSheet(workbook, "Dni tygodnia", buildWeekdayAnalysisRows(context));
  appendReportSheet(workbook, "Pracownicy", buildEmployeeAnalysisRows(context));
  appendReportSheet(workbook, "Koszt dni", buildEmployeeWeekdayCostRows(context));
  appendReportSheet(workbook, "Wnioski", buildInsightRows(context));

  XLSX.writeFile(workbook, `raport-analiza-${context.range}-${context.date}.xlsx`);
  showToast("Raport analityczny Excel wygenerowany");
}

function buildAnalysisSummaryRows(context) {
  const shifts = context.shifts;
  const dailyRows = getDailySummaries(shifts).sort((a, b) => a.date.localeCompare(b.date));
  const totalHours = shifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
  const totalCost = shifts.reduce((sum, shift) => {
    const employee = findEmployee(shift.employeeId);
    return sum + calculatePaidHours(shift) * Number(employee?.rate || 0);
  }, 0);
  const daysWithWork = dailyRows.filter((day) => day.hours > 0).length;
  const activeEmployees = new Set(shifts.map((shift) => shift.employeeId)).size;
  const averageDailyHours = daysWithWork ? totalHours / daysWithWork : 0;
  const averageDailyCost = daysWithWork ? totalCost / daysWithWork : 0;
  const averageEmployeeHours = activeEmployees ? totalHours / activeEmployees : 0;
  const averageEmployeeCost = activeEmployees ? totalCost / activeEmployees : 0;

  return [
    ["Raport analityczny"],
    ["Okres", `${formatDate(context.start)} - ${formatDate(context.end)}`],
    ["Zakres", rangeLabel(context.range)],
    ["Wygenerowano", new Date().toLocaleString("pl-PL")],
    [],
    ["Metryka", "Wartosc"],
    ["Lacznie godzin", round2(totalHours)],
    ["Laczny koszt pracownikow", round2(totalCost)],
    ["Dni z praca", daysWithWork],
    ["Aktywni pracownicy", activeEmployees],
    ["Srednio godzin na dzien pracy", round2(averageDailyHours)],
    ["Sredni koszt dnia pracy", round2(averageDailyCost)],
    ["Srednio godzin na pracownika", round2(averageEmployeeHours)],
    ["Sredni koszt na pracownika", round2(averageEmployeeCost)]
  ];
}

function buildWeeklyAnalysisRows(context) {
  const weeks = groupShiftsByPeriodWeek(context);
  const rows = [
    ["Tydzien", "Daty", "Godziny", "Srednio godzin / dzien pracy", "Koszt pracownikow", "Sredni koszt / dzien pracy", "Aktywni pracownicy", "Dni z praca"]
  ];

  weeks.forEach((week) => {
    rows.push([
      `Tydzien ${week.index}`,
      `${formatDate(week.start)} - ${formatDate(week.end)}`,
      round2(week.hours),
      round2(week.daysWithWork ? week.hours / week.daysWithWork : 0),
      round2(week.cost),
      round2(week.daysWithWork ? week.cost / week.daysWithWork : 0),
      week.employeeIds.size,
      week.daysWithWork
    ]);
  });

  return rows;
}

function buildWeekdayAnalysisRows(context) {
  const stats = getWeekdayStats(context.shifts);
  return [
    ["Dzien tygodnia", "Dni z praca", "Godziny", "Srednio godzin", "Koszt pracownikow", "Sredni koszt dnia", "Srednia liczba pracownikow"],
    ...stats.map((item) => [
      item.name,
      item.daysWithWork,
      round2(item.hours),
      round2(item.daysWithWork ? item.hours / item.daysWithWork : 0),
      round2(item.cost),
      round2(item.daysWithWork ? item.cost / item.daysWithWork : 0),
      round2(item.daysWithWork ? item.employeeDayTotal / item.daysWithWork : 0)
    ])
  ];
}

function buildEmployeeAnalysisRows(context) {
  const weekCount = groupShiftsByPeriodWeek(context).length;
  const weekHeaders = Array.from({ length: Math.max(weekCount, 4) }, (_, index) => `Tydz ${index + 1} godz.`);
  const rows = [
    ["Pracownik", "Dzial", "Godziny razem", "Koszt razem", "Srednio godzin / tydzien", "Sredni koszt / tydzien", ...weekHeaders]
  ];

  state.employees
    .map((employee) => {
      const employeeShifts = context.shifts.filter((shift) => shift.employeeId === employee.id);
      const weeklyHours = Array.from({ length: weekHeaders.length }, () => 0);
      employeeShifts.forEach((shift) => {
        const weekIndex = getPeriodWeekIndex(shift.date, context.start) - 1;
        weeklyHours[weekIndex] += calculatePaidHours(shift);
      });
      const hours = weeklyHours.reduce((sum, value) => sum + value, 0);
      const cost = hours * Number(employee.rate || 0);
      return { employee, hours, cost, weeklyHours };
    })
    .filter((item) => item.hours > 0)
    .sort((a, b) => b.hours - a.hours)
    .forEach((item) => {
      rows.push([
        item.employee.name,
        employeeDepartment(item.employee),
        round2(item.hours),
        round2(item.cost),
        round2(item.hours / Math.max(weekCount, 1)),
        round2(item.cost / Math.max(weekCount, 1)),
        ...item.weeklyHours.map(round2)
      ]);
    });

  return rows;
}

function buildEmployeeWeekdayCostRows(context) {
  const weekdayNames = ["Pon", "Wt", "Sr", "Czw", "Pt", "Sob", "Nd"];
  const rows = [
    [
      "Pracownik",
      "Dzial",
      "Stawka",
      ...weekdayNames.flatMap((day) => [`${day} sr. godz.`, `${day} sr. koszt`])
    ]
  ];

  state.employees
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pl"))
    .forEach((employee) => {
      const employeeShifts = context.shifts.filter((shift) => shift.employeeId === employee.id);
      if (!employeeShifts.length) return;
      const values = [];
      weekdayNames.forEach((_, weekdayIndex) => {
        const dayShifts = employeeShifts.filter((shift) => getWeekdayIndex(shift.date) === weekdayIndex);
        const dayDates = new Set(dayShifts.map((shift) => shift.date)).size;
        const hours = dayShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
        const cost = hours * Number(employee.rate || 0);
        values.push(round2(dayDates ? hours / dayDates : 0), round2(dayDates ? cost / dayDates : 0));
      });
      rows.push([
        employee.name,
        employeeDepartment(employee),
        round2(Number(employee.rate || 0)),
        ...values
      ]);
    });

  return rows;
}

function buildInsightRows(context) {
  const weeks = groupShiftsByPeriodWeek(context);
  const weekdays = getWeekdayStats(context.shifts);
  const employeeRows = state.employees
    .map((employee) => {
      const employeeShifts = context.shifts.filter((shift) => shift.employeeId === employee.id);
      const hours = employeeShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
      return { employee, hours, cost: hours * Number(employee.rate || 0) };
    })
    .filter((item) => item.hours > 0);

  const busiestWeek = weeks.reduce((best, week) => (!best || week.hours > best.hours ? week : best), null);
  const highestCostWeekday = weekdays.reduce((best, day) => (!best || day.cost > best.cost ? day : best), null);
  const busiestWeekday = weekdays.reduce((best, day) => (!best || day.hours > best.hours ? day : best), null);
  const topEmployee = employeeRows.reduce((best, item) => (!best || item.hours > best.hours ? item : best), null);
  const topCostEmployee = employeeRows.reduce((best, item) => (!best || item.cost > best.cost ? item : best), null);
  const weekend = weekdays[5].hours + weekdays[6].hours;
  const totalHours = weekdays.reduce((sum, day) => sum + day.hours, 0);

  return [
    ["Wnioski"],
    ["Najbardziej obciazony tydzien", busiestWeek ? `Tydzien ${busiestWeek.index}: ${round2(busiestWeek.hours)} h, koszt ${round2(busiestWeek.cost)} zl` : ""],
    ["Dzien tygodnia z najwieksza liczba godzin", busiestWeekday ? `${busiestWeekday.name}: ${round2(busiestWeekday.hours)} h` : ""],
    ["Dzien tygodnia z najwyzszym kosztem", highestCostWeekday ? `${highestCostWeekday.name}: ${round2(highestCostWeekday.cost)} zl` : ""],
    ["Pracownik z najwieksza liczba godzin", topEmployee ? `${topEmployee.employee.name}: ${round2(topEmployee.hours)} h` : ""],
    ["Pracownik z najwyzszym kosztem", topCostEmployee ? `${topCostEmployee.employee.name}: ${round2(topCostEmployee.cost)} zl` : ""],
    ["Udzial weekendow w godzinach", totalHours ? `${round2((weekend / totalHours) * 100)}%` : "0%"],
    [],
    ["Sugestie do sprawdzenia"],
    ["1", "Porownaj koszt dni tygodnia z przychodem z tych dni, jesli masz takie dane."],
    ["2", "Sprawdz pracownikow z wysokim kosztem i niska liczba dni - czesto sa to drozsze, krotkie zmiany."],
    ["3", "Jesli jeden tydzien mocno odstaje, warto sprawdzic wydarzenia, urlopy albo braki w grafiku."],
    ["4", "Soboty i niedziele pokazuj osobno przy planowaniu, bo potrafia mocno zmienic sredni koszt tygodnia."]
  ];
}

function groupShiftsByPeriodWeek(context) {
  const weekCount = Math.max(1, getPeriodWeekIndex(context.end, context.start));
  const weeks = Array.from({ length: weekCount }, (_, index) => {
    const start = addDays(context.start, index * 7);
    const end = addDays(start, 6) > context.end ? context.end : addDays(start, 6);
    return {
      index: index + 1,
      start,
      end,
      hours: 0,
      cost: 0,
      employeeIds: new Set(),
      workDates: new Set()
    };
  });

  context.shifts.forEach((shift) => {
    const week = weeks[getPeriodWeekIndex(shift.date, context.start) - 1];
    if (!week) return;
    const employee = findEmployee(shift.employeeId);
    const hours = calculatePaidHours(shift);
    week.hours += hours;
    week.cost += hours * Number(employee?.rate || 0);
    week.employeeIds.add(shift.employeeId);
    week.workDates.add(shift.date);
  });

  return weeks.map((week) => ({
    ...week,
    daysWithWork: week.workDates.size
  }));
}

function getWeekdayStats(shifts) {
  const stats = ["Poniedzialek", "Wtorek", "Sroda", "Czwartek", "Piatek", "Sobota", "Niedziela"]
    .map((name) => ({
      name,
      hours: 0,
      cost: 0,
      workDates: new Set(),
      employeeDates: new Set(),
      employeeDayTotal: 0,
      daysWithWork: 0
    }));

  shifts.forEach((shift) => {
    const employee = findEmployee(shift.employeeId);
    const hours = calculatePaidHours(shift);
    const item = stats[getWeekdayIndex(shift.date)];
    item.hours += hours;
    item.cost += hours * Number(employee?.rate || 0);
    item.workDates.add(shift.date);
    item.employeeDates.add(`${shift.date}|${shift.employeeId}`);
  });

  stats.forEach((item) => {
    item.daysWithWork = item.workDates.size;
    item.employeeDayTotal = item.employeeDates.size;
  });

  return stats;
}

function getPeriodWeekIndex(dateValue, startDateValue) {
  const start = new Date(`${startDateValue}T00:00:00`);
  const date = new Date(`${dateValue}T00:00:00`);
  const diffDays = Math.max(0, Math.floor((date - start) / (24 * 60 * 60 * 1000)));
  return Math.floor(diffDays / 7) + 1;
}

function getReportContext() {
  const range = els.reportRange.value;
  const date = els.reportDate.value || today();
  if (range === "day") {
    return {
      range,
      date,
      start: date,
      end: date,
      shifts: state.shifts.filter((shift) => shift.date === date)
    };
  }
  if (range === "week") {
    const [start, end] = getWeekBounds(date);
    return {
      range,
      date,
      start,
      end,
      shifts: state.shifts.filter((shift) => shift.date >= start && shift.date <= end)
    };
  }
  const [start, end] = getMonthBounds(date);
  return {
    range,
    date,
    start,
    end,
    shifts: state.shifts.filter((shift) => shift.date >= start && shift.date <= end)
  };
}

function appendReportSheet(workbook, name, rows) {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = getColumnWidths(rows);
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

function getColumnWidths(rows) {
  const widths = [];
  rows.forEach((row) => {
    row.forEach((cell, index) => {
      const length = String(cell ?? "").length;
      widths[index] = Math.max(widths[index] || 10, Math.min(Math.max(length + 2, 10), 34));
    });
  });
  return widths.map((width) => ({ wch: width }));
}

function weekdayName(dateValue) {
  return ["Poniedzialek", "Wtorek", "Sroda", "Czwartek", "Piatek", "Sobota", "Niedziela"][getWeekdayIndex(dateValue)];
}

function getWeekdayIndex(dateValue) {
  const day = new Date(`${dateValue}T00:00:00`).getDay();
  return day === 0 ? 6 : day - 1;
}

function round2(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}

function plNum(value) {
  return String(Number(value || 0).toFixed(2)).replace(".", ",");
}

function importJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.employees) || !Array.isArray(data.shifts)) throw new Error("Nieprawidlowy format");
      state = normalizeState(data);
      saveState();
      renderAll();
      showToast("Dane zaimportowane");
      autoSaveRemote();
    } catch {
      showToast("Nie udalo sie zaimportowac pliku");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function importCsv(event) {
  const file = event.target.files[0];
  if (!file) return;
  const extension = file.name.split(".").pop().toLowerCase();
  if (["xlsx", "xls"].includes(extension)) {
    importExcelWorkbook(file, event.target);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const rows = parseDelimitedText(reader.result);
      importRows(rows);
    } catch (error) {
      showToast(error.message || "Nie udalo sie zaimportowac CSV");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file, "utf-8");
}

function importRestaurantSalesCsv(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const rows = parseDelimitedText(decodeTextFile(reader.result));
      importRestaurantSalesRows(rows, file.name);
    } catch (error) {
      showToast(error.message || "Nie udalo sie zaimportowac sprzedazy");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function decodeTextFile(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch (error) {
    return new TextDecoder("windows-1250").decode(buffer);
  }
}

function importRestaurantSalesRows(rows, sourceName = "") {
  if (rows.length < 2) throw new Error("Pusty plik sprzedazy");
  const table = findRestaurantSalesTable(rows);
  const reportRange = inferRestaurantReportRange(rows, sourceName);
  if (!table) {
    const categorySales = parseRestaurantCategorySalesRows(rows, sourceName, reportRange);
    if (!categorySales.length) {
      throw new Error("Brak kolumn: data, sekcja/grupa, artykul, ilosc, netto lub brutto");
    }
    importRestaurantSalesRecords(categorySales);
    return;
  }

  const sales = [];
  const { indexes, dataRows } = table;
  const fallbackDate = reportRange.date;

  dataRows.forEach((row) => {
    const date = normalizeDateCell(row[indexes.date]) || fallbackDate;
    const section = cleanCell(row[indexes.section]) || "Bez sekcji";
    const article = cleanCell(row[indexes.article]) || "Bez nazwy";
    const quantity = indexes.quantity >= 0 ? normalizeNumberCell(row[indexes.quantity]) : 0;
    const net = indexes.net >= 0 ? normalizeNumberCell(row[indexes.net]) : null;
    const gross = indexes.gross >= 0 ? normalizeNumberCell(row[indexes.gross]) : null;
    const vat = indexes.vat >= 0 ? normalizeNumberCell(row[indexes.vat]) : null;

    if (!date || (!section && !article) || (net === null && gross === null)) {
      return;
    }

    sales.push({
      id: crypto.randomUUID(),
      source: "Restauracja POS",
      importSource: sourceName,
      date,
      dateFrom: reportRange.start || date,
      dateTo: reportRange.end || date,
      section,
      article,
      quantity: Number(quantity || 0),
      net: Number(net ?? 0),
      gross: Number(gross ?? net ?? 0),
      vat: Number(vat ?? ((gross ?? 0) - (net ?? 0)))
    });
  });

  importRestaurantSalesRecords(sales);
}

function importRestaurantSalesRecords(sales) {
  let imported = 0;
  let skipped = 0;

  sales.forEach((sale) => {
    const duplicate = state.restaurantSales.some((item) =>
      item.date === sale.date &&
      (item.dateFrom || item.date) === (sale.dateFrom || sale.date) &&
      (item.dateTo || item.date) === (sale.dateTo || sale.date) &&
      item.section.toLowerCase() === sale.section.toLowerCase() &&
      item.article.toLowerCase() === sale.article.toLowerCase() &&
      Number(item.quantity || 0) === sale.quantity &&
      Number(item.net || 0) === sale.net &&
      Number(item.gross || 0) === sale.gross
    );

    if (duplicate) {
      skipped++;
      return;
    }

    state.restaurantSales.push(sale);
    imported++;
  });

  if (!imported) throw new Error("Brak nowych pozycji sprzedazy w pliku");
  saveState();
  renderAll();
  showToast(skipped ? `Zaimportowano ${imported} pozycji, pominieto ${skipped}` : `Zaimportowano ${imported} pozycji sprzedazy`);
  autoSaveRemote();
}

function parseRestaurantCategorySalesRows(rows, sourceName, reportRange) {
  const headerRowIndex = rows.findIndex((row) => {
    const headers = (row || []).map(normalizeHeader);
    return findHeaderLike(headers, ["artykul", "nazwa artykulu"]) >= 0 &&
      findHeaderLike(headers, ["ilosc", "szt", "qty"]) >= 0 &&
      (findHeaderLike(headers, ["netto", "wartosc netto"]) >= 0 || findHeaderLike(headers, ["brutto", "wartosc brutto"]) >= 0);
  });
  if (headerRowIndex < 0) return [];

  const headers = rows[headerRowIndex].map(normalizeHeader);
  const indexes = {
    article: findHeaderLike(headers, ["artykul", "nazwa artykulu"]),
    quantity: findHeaderLike(headers, ["ilosc", "szt", "qty"]),
    net: findHeaderLike(headers, ["netto", "wartosc netto", "sprzedaz netto"]),
    gross: findHeaderLike(headers, ["brutto", "wartosc brutto", "sprzedaz brutto"]),
    vat: findHeaderLike(headers, ["vat", "podatek", "kwota vat"])
  };

  const sales = [];
  let currentSection = "";
  rows.slice(headerRowIndex + 1).forEach((row) => {
    const articleCell = cleanCell(row[indexes.article]);
    const nextCell = cleanCell(row[indexes.article + 1]);
    const quantity = indexes.quantity >= 0 ? normalizeNumberCell(row[indexes.quantity]) : null;
    const net = indexes.net >= 0 ? normalizeNumberCell(row[indexes.net]) : null;
    const gross = indexes.gross >= 0 ? normalizeNumberCell(row[indexes.gross]) : null;
    const vat = indexes.vat >= 0 ? normalizeNumberCell(row[indexes.vat]) : null;

    if (/^\d+$/.test(articleCell) && nextCell && net === null && gross === null) {
      currentSection = nextCell;
      return;
    }

    if (!articleCell || /^razem\b/i.test(articleCell) || !currentSection || (net === null && gross === null)) {
      return;
    }

    sales.push({
      id: crypto.randomUUID(),
      source: "Restauracja POS",
      importSource: sourceName,
      date: reportRange.date,
      dateFrom: reportRange.start || reportRange.date,
      dateTo: reportRange.end || reportRange.date,
      section: currentSection,
      article: articleCell,
      quantity: Number(quantity || 0),
      net: Number(net ?? 0),
      gross: Number(gross ?? net ?? 0),
      vat: Number(vat ?? ((gross ?? 0) - (net ?? 0)))
    });
  });

  return sales;
}

function inferRestaurantReportRange(rows, sourceName = "") {
  const text = rows.flat().map(cleanCell).join(" ");
  const rangeMatch = text.match(/od dnia\s+(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})\s+do dnia\s+(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})/i);
  const start = rangeMatch ? normalizeDateCell(rangeMatch[1]) : "";
  const end = rangeMatch ? normalizeDateCell(rangeMatch[2]) : "";
  const fallback = inferDateFromFileName(sourceName) || end || start || today();
  return {
    start: start || fallback,
    end: end || fallback,
    date: end || start || fallback
  };
}

function findRestaurantSalesTable(rows) {
  const maxHeaderRows = Math.min(rows.length, 30);
  for (let rowIndex = 0; rowIndex < maxHeaderRows; rowIndex++) {
    const headers = (rows[rowIndex] || []).map(normalizeHeader);
    const indexes = {
      date: findHeaderLike(headers, ["data", "dzien", "date", "data sprzedazy"]),
      section: findHeaderLike(headers, ["sekcja", "grupa", "kategoria", "dzial", "grupa artykulow", "grupa towarowa"]),
      article: findHeaderLike(headers, ["artykul", "nazwa", "produkt", "towar", "pozycja", "nazwa artykulu"]),
      quantity: findHeaderLike(headers, ["ilosc", "szt", "qty", "quantity", "sprzedano"]),
      net: findHeaderLike(headers, ["netto", "wartosc netto", "sprzedaz netto"]),
      gross: findHeaderLike(headers, ["brutto", "wartosc brutto", "sprzedaz brutto"]),
      vat: findHeaderLike(headers, ["vat", "podatek", "kwota vat"])
    };
    if (indexes.section >= 0 && indexes.article >= 0 && (indexes.net >= 0 || indexes.gross >= 0)) {
      return {
        indexes,
        dataRows: rows.slice(rowIndex + 1)
      };
    }
  }
  return null;
}

function importExcelWorkbook(file, input) {
  if (!window.XLSX) {
    showToast("Brak biblioteki Excel. Zapisz plik jako CSV.");
    input.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const workbook = XLSX.read(reader.result, { type: "array", cellDates: true });
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" });
        if (findImportTable(rows)) {
          importRows(rows, sheetName);
          return;
        }
      }
      throw new Error("Nie znaleziono arkusza z kolumnami Pracownik, Data, Start, Koniec");
    } catch (error) {
      showToast(error.message || "Nie udalo sie zaimportowac Excela");
    } finally {
      input.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function importRows(rows, sourceName = "") {
  if (rows.length < 2) throw new Error("Pusty plik");
  const table = findImportTable(rows);
  if (!table) {
    throw new Error("Brak wymaganych kolumn");
  }
  const { indexes, dataRows } = table;

  let imported = 0;
  let skipped = 0;
  dataRows.forEach((row) => {
    const employeeNameValue = cleanCell(row[indexes.employee]);
    const date = normalizeDateCell(row[indexes.date]);
    const start = normalizeTimeCell(row[indexes.start]);
    const end = normalizeTimeCell(row[indexes.end]);
    const rate = indexes.rate >= 0 ? normalizeNumberCell(row[indexes.rate]) : null;
    if (!employeeNameValue || !date || !start || !end) {
      if (row.some((value) => cleanCell(value))) skipped++;
      return;
    }
    const employee = findOrCreateEmployee(employeeNameValue, rate);
    const duplicate = state.shifts.some((shift) =>
      shift.employeeId === employee.id &&
      shift.date === date &&
      shift.start === start &&
      shift.end === end
    );
    if (duplicate) {
      skipped++;
      return;
    }
    state.shifts.push({
      id: crypto.randomUUID(),
      employeeId: employee.id,
      date,
      start,
      end,
      breakMinutes: 0,
      type: "regular",
      multiplier: 1,
      note: indexes.note >= 0 ? cleanCell(row[indexes.note]) : ""
    });
    imported++;
  });

  if (!imported) throw new Error(`Brak poprawnych wierszy. Sprawdz format daty i godzin.`);
  saveState();
  renderAll();
  const sourceLabel = sourceName ? ` z ${sourceName}` : "";
  showToast(skipped ? `Zaimportowano ${imported}${sourceLabel}, pominieto ${skipped}` : `Zaimportowano ${imported} wpisow${sourceLabel}`);
  autoSaveRemote();
}

function findImportTable(rows) {
  const maxHeaderRows = Math.min(rows.length, 25);
  for (let rowIndex = 0; rowIndex < maxHeaderRows; rowIndex++) {
    const headers = (rows[rowIndex] || []).map(normalizeHeader);
    const indexes = {
      employee: findHeaderIndex(headers, ["pracownik", "imie i nazwisko", "nazwisko", "employee"]),
      rate: findHeaderIndex(headers, ["stawka", "stawka godzinowa", "rate"]),
      date: findHeaderIndex(headers, ["data", "date", "dzien"]),
      start: findHeaderIndex(headers, ["start", "od", "przyjscie", "godzina przyjscia"]),
      end: findHeaderIndex(headers, ["koniec", "do", "end", "wyjscie"]),
      note: findHeaderIndex(headers, ["notatka", "uwagi", "note"])
    };
    if (indexes.employee >= 0 && indexes.date >= 0 && indexes.start >= 0 && indexes.end >= 0) {
      return {
        indexes,
        dataRows: rows.slice(rowIndex + 1)
      };
    }
  }
  return null;
}

function parseDelimitedText(text) {
  const delimiter = detectDelimiter(text);
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  const normalized = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];
    const next = normalized[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" && !inQuotes) {
      row.push(cell);
      if (row.some((value) => cleanCell(value))) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some((value) => cleanCell(value))) rows.push(row);
  return rows;
}

function detectDelimiter(text) {
  const firstLine = String(text || "").split(/\r?\n/)[0] || "";
  const semicolons = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;
  if (tabs > semicolons && tabs > commas) return "\t";
  return semicolons >= commas ? ";" : ",";
}

function normalizeHeader(value) {
  return cleanCell(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function findHeaderIndex(headers, names) {
  return headers.findIndex((header) => names.includes(header));
}

function findHeaderLike(headers, names) {
  return headers.findIndex((header) =>
    names.some((name) => header === name || header.includes(name) || name.includes(header))
  );
}

function cleanCell(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function normalizeNumberCell(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = cleanCell(value).replace(/\s/g, "").replace(",", ".");
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function normalizeDateCell(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return toDateInputValue(value);
  }
  if (typeof value === "number") {
    const date = excelSerialToDate(value);
    if (date) return toDateInputValue(date);
  }
  const text = cleanCell(value);
  if (!text) return "";
  if (/^\d{4}-\d{1,2}-\d{1,2}T/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) return toDateInputValue(date);
  }
  if (/^\d+([,.]\d+)?$/.test(text)) {
    const date = excelSerialToDate(Number(text.replace(",", ".")));
    if (date) return toDateInputValue(date);
  }
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  const plMatch = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (plMatch) {
    const year = plMatch[3].length === 2 ? `20${plMatch[3]}` : plMatch[3];
    return `${year}-${plMatch[2].padStart(2, "0")}-${plMatch[1].padStart(2, "0")}`;
  }
  return "";
}

function normalizeTimeCell(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
  }
  if (typeof value === "number") {
    const fraction = value >= 1 ? value % 1 : value;
    return fractionDayToTime(fraction);
  }
  const text = cleanCell(value).replace(".", ":");
  if (!text) return "";
  if (/^\d{4}-\d{1,2}-\d{1,2}T/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) {
      return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }
  }
  if (/^0?[,.]\d+$/.test(text)) {
    return fractionDayToTime(Number(text.replace(",", ".")));
  }
  const match = text.match(/^(\d{1,2})(?::(\d{1,2}))?(?::\d{1,2})?$/);
  if (!match) return "";
  const hours = Number(match[1]);
  const minutes = Number(match[2] || 0);
  if (hours > 23 || minutes > 59) return "";
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function inferDateFromFileName(fileName) {
  const text = String(fileName || "");
  const isoMatch = text.match(/(20\d{2})[-_.](\d{1,2})[-_.](\d{1,2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  const plMatch = text.match(/(\d{1,2})[-_.](\d{1,2})[-_.](20\d{2})/);
  if (plMatch) return `${plMatch[3]}-${plMatch[2].padStart(2, "0")}-${plMatch[1].padStart(2, "0")}`;
  return "";
}

function excelSerialToDate(serial) {
  if (!Number.isFinite(serial) || serial < 1) return null;
  const utcDays = Math.floor(serial - 25569);
  return new Date(utcDays * 86400 * 1000);
}

function fractionDayToTime(value) {
  if (!Number.isFinite(value) || value < 0 || value >= 1) return "";
  const totalMinutes = Math.round(value * 24 * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function findOrCreateEmployee(name, rate = null) {
  const normalizedName = name.toLowerCase();
  let employee = state.employees.find((item) => item.name.toLowerCase() === normalizedName);
  if (!employee) {
    employee = {
      id: crypto.randomUUID(),
      name,
      position: activeDepartment,
      rate: rate || 0,
      norm: 168
    };
    state.employees.push(employee);
  } else if (!Number(employee.rate || 0) && rate) {
    employee.rate = rate;
  }
  return employee;
}

function saveSettings(event) {
  event.preventDefault();
  const url = validApiUrl(els.apiUrl.value);
  if (!url) {
    els.apiUrl.value = configuredApiUrl;
    showToast("Wklej poprawny link Google Apps Script zakończony /exec. Do odłączenia służy osobny przycisk.");
    return;
  }
  configuredApiUrl = url;
  persistApiUrl(url);
  connectionStatus = "Adres zapisany. Sprawdź połączenie z arkuszem.";
  renderLinks();
  renderStorageHealth();
  showToast(settingsSaveError || "Ustawienia zapisane. Zachowaj też link przywracający połączenie.");
}

function readBrowserStorage(kind, key) {
  try { return window[kind].getItem(key) || ""; } catch { return ""; }
}

function validApiUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:" && url.hostname === "script.google.com" &&
      /^\/macros\/s\/[^/]+\/exec$/.test(url.pathname) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

function persistApiUrl(url) {
  settingsSaveError = "";
  try { localStorage.setItem(API_URL_KEY, url); }
  catch { settingsSaveError = "Nie można trwale zapisać ustawień. Zachowaj link przywracający połączenie."; }
  try { sessionStorage.setItem(API_URL_KEY, url); } catch { /* URL remains available in this tab. */ }
  try {
    const current = new URL(location.href);
    current.searchParams.set("api", url);
    history.replaceState(null, "", current.href);
  } catch { /* The recovery link can still be copied, including for local files. */ }
}

async function copyRecoveryLink() {
  if (!configuredApiUrl) { showToast("Najpierw zapisz poprawny link API."); return; }
  const url = new URL(location.href);
  url.searchParams.set("api", configuredApiUrl);
  url.searchParams.set("role", role);
  try {
    await navigator.clipboard.writeText(url.href);
    showToast("Skopiowano link. Zapisz go w zakładkach lub w bezpiecznej notatce.");
  } catch { window.prompt("Skopiuj link przywracający połączenie:", url.href); }
}

function disconnectApi() {
  if (!confirm("Odłączyć Google Sheets? Dane godzin pozostaną w aplikacji i arkuszu.")) return;
  try {
    localStorage.removeItem(API_URL_KEY);
    sessionStorage.removeItem(API_URL_KEY);
    const url = new URL(location.href);
    url.searchParams.delete("api");
    history.replaceState(null, "", url.href);
  } catch {
    showToast("Nie można usunąć ustawień połączenia. Sprawdź uprawnienia przeglądarki.");
    return;
  }
  configuredApiUrl = "";
  els.apiUrl.value = "";
  settingsSaveError = "";
  connectionStatus = "";
  renderLinks();
  renderStorageHealth();
}

async function checkConnection() {
  const url = getApiUrl();
  if (!url) { showToast("Najpierw zapisz link API."); return; }
  connectionStatus = "Sprawdzanie połączenia…";
  renderStorageHealth();
  try {
    const data = await jsonp(url);
    if (!Array.isArray(data.employees) || !Array.isArray(data.shifts)) throw new Error("Nieprawidłowa odpowiedź");
    if (url !== getApiUrl()) return;
    lastBackup = data.backup;
    connectionStatus = "Połączenie działa — odczyt arkusza potwierdzony. Test nie zmienia danych.";
  } catch {
    if (url !== getApiUrl()) return;
    connectionStatus = "Brak odpowiedzi arkusza. Adres zachowany; sprawdź internet i dostęp do wdrożenia Google.";
  }
  renderStorageHealth();
}

function renderStorageHealth() {
  const element = document.querySelector("#storageHealth");
  if (!element) return;
  // Estimate UTF-16 storage usage; browsers differ in quota accounting.
  let bytes = 0;
  let readable = true;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      bytes += 2 * (key.length + (localStorage.getItem(key) || "").length);
    }
  } catch { readable = false; }
  const mib = bytes / (1024 * 1024);
  const warning = mib >= 4;
  const usage = readable ? `Pamięć lokalna: około ${mib.toFixed(2)} MiB. Punkt odniesienia: 5 MiB (limit zależy od przeglądarki).` : "Przeglądarka blokuje dostęp do pamięci lokalnej.";
  const status = configuredApiUrl ? connectionStatus : "Google Sheets nie jest podłączony — dane są przechowywane tylko w tej przeglądarce.";
  const backup = role === "manager" && configuredApiUrl && lastBackup ? `Ostatnia kopia Drive: ${lastBackup.stamp.replace("_", " ")} (${Number(lastBackup.bytes).toLocaleString("pl-PL")} B).` : "";
  element.textContent = [usage, backup, warning ? "Mało miejsca — wyeksportuj kopię danych i sprawdź zapis w arkuszu." : "", localSaveError, settingsSaveError, status].filter(Boolean).join(" ");
  element.classList.toggle("storage-warning", warning || !readable || Boolean(localSaveError || settingsSaveError));
}

async function syncRemote() {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    showToast("Najpierw wklej link API w Ustawieniach");
    showView("settings");
    return;
  }
  if (hasAnyData(state)) {
    await saveRemote();
  } else {
    await loadRemote();
  }
}

async function loadRemote(options = {}) {
  const { silent = false, render = true } = options;
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    if (!silent) showToast("Brak linku API");
    return false;
  }
  try {
    const localSnapshot = JSON.stringify(state);
    const data = await jsonp(apiUrl);
    if (apiUrl !== getApiUrl() || JSON.stringify(state) !== localSnapshot) {
      connectionStatus = "Pominięto pobranie: dane lub połączenie zmieniły się w trakcie odczytu.";
      renderStorageHealth();
      return false;
    }
    if (!Array.isArray(data.employees) || !Array.isArray(data.shifts)) throw new Error("Nieprawidlowe dane");
    if (data.syncVersion !== 3) throw Error("Zaktualizuj wdrożenie Google Apps Script.");
    lastBackup = data.backup;
    const raw = remoteTables(data);
    if (syncBase?.url === apiUrl && recordChanges(syncBase.raw, state).length) {
      if (silent) {
        connectionStatus = "Lokalne zmiany czekają na synchronizację.";
        renderStorageHealth();
        return await saveRemote();
      }
      if (!confirm("Pobranie zastąpi lokalne, niewysłane zmiany. Możesz najpierw wyeksportować JSON. Pobrać dane?")) return false;
    }
    if (silent && hasStoredState() && hasAnyData(state) && !hasAnyData(data)) {
      syncBase = {url:apiUrl, raw};
      saveState();
      return false;
    }
    syncEpoch++;
    syncBase = {url:apiUrl, raw};
    state = normalizeState(data);
    connectionStatus = "Połączenie działa. Pobrano dane z arkusza.";
    saveState();
    if (render) renderAll();
    if (!silent) showToast("Pobrano dane z arkusza");
    return true;
  } catch {
    connectionStatus = "Nie udało się odczytać arkusza. Adres API zachowany; sprawdź internet i dostęp do wdrożenia Google.";
    renderStorageHealth();
    if (!silent) showToast("Nie udalo sie pobrac danych");
    return false;
  }
}

function saveRemote() {
  const apiUrl = getApiUrl();
  if (!apiUrl) { showToast("Brak linku API"); return Promise.resolve(false); }
  const snapshot = structuredClone(state);
  const epoch = syncEpoch;
  remoteSaveQueue = remoteSaveQueue.then(async () => {
    if (apiUrl !== getApiUrl()) return false;
    connectionStatus = "Zapisywanie w Google Sheets…";
    renderStorageHealth();
    try {
      if (epoch !== syncEpoch) return false;
      await postToGoogleScript(apiUrl, snapshot, epoch);
      if (apiUrl !== getApiUrl()) return false;
      connectionStatus = `Zapis w arkuszu potwierdzony: ${new Date().toLocaleString("pl-PL")}.`;
      showToast("Zapisano w arkuszu");
      return true;
    } catch (error) {
      connectionStatus = "Nie potwierdzono zapisu. " + (error.message || "Sprawdź połączenie.") + " Lokalne dane możesz wyeksportować do JSON.";
      showToast(connectionStatus);
      return false;
    } finally { renderStorageHealth(); }
  });
  return remoteSaveQueue;
}

function remoteTables(data) {
  return Object.fromEntries(Object.keys(initialState).map(table => [table, data[table] || []]));
}

function rowKey(table, row) {
  return table === "salesReports" ? SalesReport.key(row) : row.id;
}

function recordChanges(raw, snapshot) {
  const changes = [];
  const normalized = normalizeState(raw);
  for (const table of Object.keys(initialState)) {
    const index = rows => new Map(rows.map(row => [rowKey(table,row),row]));
    const original = index(raw[table]);
    const before = index(normalized[table]);
    const after = index(normalizeTableRows(table,snapshot[table]));
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      if (JSON.stringify(before.get(key)) !== JSON.stringify(after.get(key)))
        changes.push({table,key,before:original.get(key) || null,after:after.get(key) || null});
    }
  }
  return changes;
}

function normalizeTableRows(table, rows) {
  return normalizeState({[table]:rows})[table];
}

async function postToGoogleScript(url, snapshot, epoch) {
  let raw = syncBase?.url === url ? syncBase.raw : null;
  if (!raw) {
    const data = await jsonp(url);
    if (data.syncVersion !== 3) throw Error("Zaktualizuj wdrożenie Google Apps Script.");
    if (hasAnyData(data)) throw Error("Najpierw pobierz dane z arkusza. Zabezpiecz lokalne wpisy eksportem JSON.");
    raw = remoteTables(data);
  }
  if (epoch !== syncEpoch || url !== getApiUrl()) throw Error("Zmieniono połączenie lub pobrano nowsze dane.");
  const changes = recordChanges(raw,snapshot);
  if (!changes.length) return;
  const id = crypto.randomUUID();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    await fetch(url, {method:"POST", mode:"no-cors", signal:controller.signal,
      body:new URLSearchParams({payload:JSON.stringify({version:3,id,changes})})});
  } finally { clearTimeout(timeout); }
  const receiptUrl = new URL(url);
  receiptUrl.searchParams.set("receipt",id);
  const result = await jsonp(receiptUrl.href);
  if (!result?.ok) throw Error(result?.message || "Brak potwierdzenia z arkusza. Ponów synchronizację.");
  if (url !== getApiUrl() || epoch !== syncEpoch) throw Error("Odświeżono dane w czasie zapisu.");
  const next = {...raw};
  for (const table of Object.keys(raw)) {
    const updates = changes.filter(c=>c.table===table);
    if (!updates.length) continue;
    const rows = new Map(raw[table].map(row=>[rowKey(table,row),row]));
    for (const c of updates) {
      if (c.after===null) rows.delete(c.key);
      else rows.set(c.key,c.after);
    }
    next[table] = Array.from(rows.values());
  }
  syncBase = {url, raw:next};
  saveState();
}
function autoSaveRemote() {
  if (!getApiUrl()) return;
  saveRemote();
}

function getApiUrl() {
  return configuredApiUrl;
}

function jsonp(url) {
  return new Promise((resolve, reject) => {
    const callback = `grafikCallback${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const script = document.createElement("script");
    const timeout = setTimeout(() => { cleanup(); reject(new Error("Przekroczono czas odczytu arkusza")); }, 20000);
    const separator = url.includes("?") ? "&" : "?";
    script.src = `${url}${separator}callback=${callback}&_=${Date.now()}`;
    script.onerror = () => { cleanup(); reject(new Error("JSONP error")); };
    window[callback] = (data) => { cleanup(); resolve(data); };
    function cleanup() { clearTimeout(timeout); delete window[callback]; script.remove(); }
    try { document.body.appendChild(script); }
    catch (error) { cleanup(); reject(error); }
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hasAnyData(data) {
  return Boolean(data) && (
    (Array.isArray(data.employees) && data.employees.length > 0) ||
    (Array.isArray(data.shifts) && data.shifts.length > 0) ||
    (Array.isArray(data.schedules) && data.schedules.length > 0) ||
    (Array.isArray(data.restaurantSales) && data.restaurantSales.length > 0) ||
    (Array.isArray(data.salesReports) && data.salesReports.length > 0)
  );
}

function hasStoredState() {
  return Boolean(readBrowserStorage("localStorage", STORAGE_KEY));
}

function statesMatch(left, right) {
  try {
    return JSON.stringify(normalizeState(left)) === JSON.stringify(normalizeState(right));
  } catch {
    return false;
  }
}

function seedDemoShifts() {
  const [year, month] = currentMonth().split("-");
  const days = ["02","03","04","05","06","09","10","11","12","13","16","17","18","19","20"];
  const starts = ["07:00","08:00","10:00","12:00","14:00","07:00","09:00","08:00","10:00","07:00","08:00","10:00","07:00","09:00","08:00"];
  const ends   = ["15:00","16:00","18:00","20:00","22:00","15:00","17:00","16:00","18:00","15:00","16:00","18:00","15:00","17:00","16:00"];

  if (!state.shifts.length && state.employees.length) {
    state.shifts = state.employees.flatMap((employee, empIdx) =>
      [0,1,2,3].map(i => {
        const dayIdx = (empIdx * 4 + i) % days.length;
        return {
          id: crypto.randomUUID(),
          employeeId: employee.id,
          date: `${year}-${month}-${days[dayIdx]}`,
          start: starts[dayIdx],
          end: ends[dayIdx],
          breakMinutes: 30,
          type: "regular",
          multiplier: 1,
          note: ""
        };
      })
    );
  }

  if (!state.schedules.length && state.employees.length) {
    state.schedules = state.employees.flatMap((employee, empIdx) =>
      [0,1,2,3,4].map(i => {
        const dayIdx = (empIdx * 5 + i) % days.length;
        return {
          id: crypto.randomUUID(),
          employeeId: employee.id,
          date: `${year}-${month}-${days[dayIdx]}`,
          start: starts[dayIdx],
          end: ends[dayIdx],
          note: ""
        };
      })
    );
  }

  saveState();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeState(structuredClone(initialState));
    const saved = JSON.parse(raw);
    syncBase = unpackSyncBase(saved);
    return normalizeState(saved);
  } catch {
    localSaveError = "Nie można odczytać lokalnych danych. Nie zastępuj ich nowymi wpisami; sprawdź ustawienia pamięci, pobierz arkusz lub przywróć eksport JSON.";
    return normalizeState({ employees: [], shifts: [], schedules: [], restaurantSales: [] });
  }
}

function normalizeState(data) {
  return {
    employees: Array.isArray(data.employees) ? data.employees.map(normalizeEmployeeRecord).filter(Boolean) : [],
    shifts: Array.isArray(data.shifts) ? data.shifts.map(normalizeShiftRecord).filter(Boolean) : [],
    schedules: Array.isArray(data.schedules) ? data.schedules.map(normalizeScheduleRecord).filter(Boolean) : [],
    restaurantSales: Array.isArray(data.restaurantSales) ? data.restaurantSales.map(normalizeRestaurantSaleRecord).filter(Boolean) : [],
    salesReports: Array.isArray(data.salesReports) ? data.salesReports.filter(r => r && ["Kino", "Restauracja"].includes(r.department) && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && ["net", "vat", "gross", "reportedCost", "receipts"].every(k => Number.isSafeInteger(r[k]))) : []
  };
}

function normalizeEmployeeRecord(employee) {
  if (!employee || typeof employee !== "object") return null;
  return {
    ...employee,
    id: employee.id || crypto.randomUUID(),
    name: employee.name || "Bez nazwy",
    position: normalizeDepartment(employee.position),
    rate: Number(employee.rate || 0),
    norm: Number(employee.norm || 168)
  };
}

function normalizeShiftRecord(shift) {
  if (!shift || typeof shift !== "object") return null;
  return {
    ...shift,
    id: shift.id || crypto.randomUUID(),
    date: normalizeDateCell(shift.date) || shift.date || "",
    start: normalizeTimeCell(shift.start) || shift.start || "",
    end: normalizeTimeCell(shift.end) || shift.end || "",
    breakMinutes: Number(shift.breakMinutes || 0),
    type: shift.type || "regular",
    multiplier: Number(shift.multiplier || 1),
    note: shift.note || ""
  };
}

function normalizeScheduleRecord(schedule) {
  if (!schedule || typeof schedule !== "object") return null;
  return {
    ...schedule,
    id: schedule.id || crypto.randomUUID(),
    date: normalizeDateCell(schedule.date) || schedule.date || "",
    start: normalizeTimeCell(schedule.start) || schedule.start || "",
    end: schedule.end ? normalizeTimeCell(schedule.end) || schedule.end : "",
    note: schedule.note || ""
  };
}

function normalizeRestaurantSaleRecord(sale) {
  if (!sale || typeof sale !== "object") return null;
  const date = normalizeDateCell(sale.date) || sale.date || "";
  if (!date) return null;
  return {
    ...sale,
    id: sale.id || crypto.randomUUID(),
    source: sale.source || "Restauracja POS",
    importSource: sale.importSource || "",
    date,
    dateFrom: normalizeDateCell(sale.dateFrom) || sale.dateFrom || date,
    dateTo: normalizeDateCell(sale.dateTo) || sale.dateTo || date,
    section: cleanCell(sale.section) || "Bez sekcji",
    article: cleanCell(sale.article) || "Bez nazwy",
    quantity: Number(sale.quantity || 0),
    net: Number(sale.net || 0),
    gross: Number(sale.gross || 0),
    vat: Number(sale.vat || 0)
  };
}

function packSyncBase() {
  if (!syncBase) return null;
  const before = {};
  for (const table of Object.keys(initialState)) {
    const local = new Map(state[table].map(row => [rowKey(table,row),row]));
    const original = new Map(syncBase.raw[table].map(row => [rowKey(table,row),row]));
    before[table] = [];
    for (const key of new Set([...original.keys(), ...local.keys()])) {
      if (JSON.stringify(original.get(key)) !== JSON.stringify(local.get(key)))
        before[table].push([key,original.get(key) || null]);
    }
  }
  return {url:syncBase.url,before};
}

function unpackSyncBase(saved) {
  if (!saved._sync) return null;
  const raw = {};
  for (const table of Object.keys(initialState)) {
    const rows = new Map((saved[table] || []).map(row=>[rowKey(table,row),row]));
    for (const [key,original] of saved._sync.before[table]) {
      if (original===null) rows.delete(key);
      else rows.set(key,original);
    }
    raw[table] = Array.from(rows.values());
  }
  return {url:saved._sync.url,raw};
}
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, _sync: packSyncBase() }));
    localSaveError = "";
    renderStorageHealth();
    return true;
  } catch {
    localSaveError = "UWAGA: ostatnich zmian nie zapisano lokalnie (brak miejsca lub blokada pamięci). Nie zamykaj strony: wyeksportuj dane albo potwierdź zapis w Google Sheets.";
    renderStorageHealth();
    showToast("Błąd zapisu lokalnego — nie zamykaj strony, zabezpiecz dane.");
    return false;
  }
}

function findEmployee(id) {
  return state.employees.find((employee) => employee.id === id);
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateValue, days) {
  const date = new Date(`${dateValue}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toDateInputValue(date);
}

function rangeLabel(range) {
  if (range === "day") return "Dzien";
  if (range === "week") return "Tydzien";
  return "Miesiac";
}

function formatDate(value) {
  return new Intl.DateTimeFormat("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(new Date(value));
}

function money(value) {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN"
  }).format(Number(value || 0));
}

function csvCell(value) {
  const text = String(value ?? "").replaceAll('"', '""');
  return `"${text}"`;
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  setTimeout(() => els.toast.classList.remove("show"), 2200);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

window.editEmployee = editEmployee;
window.deleteEmployee = deleteEmployee;
window.editShift = editShift;
window.deleteShift = deleteShift;
window.deleteSchedule = deleteSchedule;
window.toggleDayDetails = toggleDayDetails;
window.toggleCalDay = function(dateStr) {
  const el = document.querySelector(`#calday-${dateStr}`);
  if (!el) return;
  const isHidden = el.classList.contains("is-hidden");
  // Close all others
  document.querySelectorAll(".cal-day-detail").forEach(d => d.classList.add("is-hidden"));
  document.querySelectorAll(".cal-cell.cal-selected").forEach(c => c.classList.remove("cal-selected"));
  if (isHidden) {
    el.classList.remove("is-hidden");
    const cell = document.querySelector(`.cal-cell[data-date="${dateStr}"]`);
    if (cell) cell.classList.add("cal-selected");
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
};
