const STORAGE_KEY = "grafik-prosty-data-v1";
const API_URL_KEY = "grafik-prosty-api-url";

const initialState = {
  employees: [
    { id: crypto.randomUUID(), name: "Anna Kowalska", position: "Biuro", rate: 32, norm: 168 },
    { id: crypto.randomUUID(), name: "Marek Nowak", position: "Magazyn", rate: 35, norm: 168 },
    { id: crypto.randomUUID(), name: "Julia Zielinska", position: "Produkcja", rate: 30, norm: 168 }
  ],
  shifts: [],
  schedules: []
};

let state = loadState();
let calendarMode = "both"; // "planned" | "actual" | "both"
let currentRevenue = 0;
const params = new URLSearchParams(location.search);
let role = params.get("role") || "manager";
if (role === "boss") role = "owner";
if (!["input", "owner", "manager"].includes(role)) role = "manager";
if (params.get("api")) localStorage.setItem(API_URL_KEY, params.get("api"));

const roleNames = {
  input: "Tryb wpisywania godzin",
  owner: "Tryb wlasciciela",
  manager: "Tryb managera"
};

const viewTitles = {
  entry: "Wpisy godzin",
  schedule: "Grafik",
  dashboard: "Dashboard",
  rates: "Stawki",
  analysis: "Analiza",
  sharing: "Linki dostepu",
  settings: "Ustawienia"
};

const DAY_NAMES_SHORT = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];
const DAY_NAMES_FULL = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
const MONTH_NAMES = ["Styczeń","Luty","Marzec","Kwiecień","Maj","Czerwiec","Lipiec","Sierpień","Wrzesień","Październik","Listopad","Grudzień"];

const els = {
  roleLabel: document.querySelector("#roleLabel"),
  periodMonth: document.querySelector("#periodMonth"),
  viewTitle: document.querySelector("#viewTitle"),
  navItems: [...document.querySelectorAll(".nav-item")],
  views: [...document.querySelectorAll(".view")],
  shiftForm: document.querySelector("#shiftForm"),
  shiftEmployee: document.querySelector("#shiftEmployee"),
  shiftDate: document.querySelector("#shiftDate"),
  shiftStart: document.querySelector("#shiftStart"),
  shiftEnd: document.querySelector("#shiftEnd"),
  shiftNote: document.querySelector("#shiftNote"),
  shiftList: document.querySelector("#shiftList"),
  scheduleForm: document.querySelector("#scheduleForm"),
  scheduleEmployee: document.querySelector("#scheduleEmployee"),
  scheduleDate: document.querySelector("#scheduleDate"),
  scheduleStart: document.querySelector("#scheduleStart"),
  scheduleEnd: document.querySelector("#scheduleEnd"),
  scheduleNote: document.querySelector("#scheduleNote"),
  scheduleFrom: document.querySelector("#scheduleFrom"),
  scheduleTo: document.querySelector("#scheduleTo"),
  scheduleCalendar: document.querySelector("#scheduleCalendar"),
  printScheduleBtn: document.querySelector("#printScheduleBtn"),
  dashboardFrom: document.querySelector("#dashboardFrom"),
  dashboardTo: document.querySelector("#dashboardTo"),
  dashboardQuickRange: document.querySelector("#dashboardQuickRange"),
  dashboardSearch: document.querySelector("#dashboardSearch"),
  dailySummary: document.querySelector("#dailySummary"),
  totalHours: document.querySelector("#totalHours"),
  totalPayroll: document.querySelector("#totalPayroll"),
  laborCostPct: document.querySelector("#laborCostPct"),
  laborCostHint: document.querySelector("#laborCostHint"),
  totalOvertime: document.querySelector("#totalOvertime"),
  daysWithStaff: document.querySelector("#daysWithStaff"),
  costPerDay: document.querySelector("#costPerDay"),
  revenueInput: document.querySelector("#revenueInput"),
  revenueApplyBtn: document.querySelector("#revenueApplyBtn"),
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
  reportCsvBtn: document.querySelector("#reportCsvBtn"),
  reportRange: document.querySelector("#reportRange"),
  reportDate: document.querySelector("#reportDate"),
  syncBtn: document.querySelector("#syncBtn"),
  importJsonInput: document.querySelector("#importJsonInput"),
  settingsForm: document.querySelector("#settingsForm"),
  apiUrl: document.querySelector("#apiUrl"),
  loadRemoteBtn: document.querySelector("#loadRemoteBtn"),
  saveRemoteBtn: document.querySelector("#saveRemoteBtn"),
  toast: document.querySelector("#toast")
};

boot();

function boot() {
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
  els.apiUrl.value = localStorage.getItem(API_URL_KEY) || "";
  applyRole();
  bindEvents();
  seedDemoShifts();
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
  els.dashboardSearch.addEventListener("input", renderDashboard);
  els.analysisSort.addEventListener("change", renderAnalysis);

  els.shiftForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const shift = {
      id: crypto.randomUUID(),
      employeeId: els.shiftEmployee.value,
      date: els.shiftDate.value,
      start: els.shiftStart.value,
      end: els.shiftEnd.value,
      breakMinutes: 0,
      type: "regular",
      multiplier: 1,
      note: els.shiftNote.value.trim()
    };
    state.shifts.push(shift);
    saveState();
    els.shiftNote.value = "";
    renderAll();
    showToast("Zmiana zapisana");
    autoSaveRemote();
  });

  els.scheduleForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const plannedShift = {
      id: crypto.randomUUID(),
      employeeId: els.scheduleEmployee.value,
      date: els.scheduleDate.value,
      start: els.scheduleStart.value,
      end: els.scheduleEnd.value,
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
      position: els.employeePosition.value.trim(),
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

  els.resetEmployeeForm.addEventListener("click", resetEmployeeForm);
  els.exportJsonBtn.addEventListener("click", exportJson);
  els.exportCsvBtn.addEventListener("click", exportCsv);
  els.reportCsvBtn.addEventListener("click", exportAccountingReport);
  els.printScheduleBtn.addEventListener("click", printSchedule);
  els.syncBtn.addEventListener("click", syncRemote);
  els.importJsonInput.addEventListener("change", importJson);
  els.settingsForm.addEventListener("submit", saveSettings);
  els.loadRemoteBtn.addEventListener("click", loadRemote);
  els.saveRemoteBtn.addEventListener("click", saveRemote);

  // Revenue input for labor cost %
  if (els.revenueApplyBtn) {
    els.revenueApplyBtn.addEventListener("click", () => {
      currentRevenue = Number(els.revenueInput.value || 0);
      renderDashboard();
      showToast("Przeliczono wskaźnik kosztów");
    });
  }

  // Calendar mode toggle
  document.querySelectorAll(".cal-mode-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cal-mode-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      calendarMode = btn.dataset.mode;
      renderSchedule();
    });
  });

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
  showView(firstAllowed?.dataset.view || "dashboard");
}

function canViewFinancials() {
  return role === "manager" || role === "owner";
}

function showView(viewId) {
  els.navItems.forEach((item) => item.classList.toggle("active", item.dataset.view === viewId));
  els.views.forEach((view) => view.classList.toggle("active", view.id === viewId));
  els.viewTitle.textContent = viewTitles[viewId] || "Grafik";
}

function renderAll() {
  renderEmployeeOptions();
  renderScheduleEmployeeOptions();
  renderShiftList();
  renderSchedule();
  renderEmployees();
  renderDashboard();
  renderAnalysis();
  renderLinks();
}

function renderScheduleEmployeeOptions() {
  els.scheduleEmployee.innerHTML = state.employees
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pl"))
    .map((employee) => `<option value="${employee.id}">${escapeHtml(employee.name)}</option>`)
    .join("");
}

function renderEmployeeOptions() {
  els.shiftEmployee.innerHTML = state.employees
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "pl"))
    .map((employee) => `<option value="${employee.id}">${escapeHtml(employee.name)}</option>`)
    .join("");
}

function renderShiftList() {
  const shifts = getPeriodShifts().sort((a, b) => `${b.date}${b.start}`.localeCompare(`${a.date}${a.start}`));
  if (!shifts.length) {
    els.shiftList.innerHTML = `<p class="meta">Brak wpisow w tym miesiacu.</p>`;
    return;
  }

  els.shiftList.innerHTML = shifts
    .map((shift) => {
      const employee = findEmployee(shift.employeeId);
      const hours = calculateHours(shift);
      return `
        <article class="row-card">
          <div class="row-card-head">
            <div>
              <strong>${escapeHtml(employee?.name || "Usuniety pracownik")}</strong>
              <div class="meta">${formatDate(shift.date)} · ${shift.start}–${shift.end} · ${hours.toFixed(1)} h</div>
            </div>
            <div class="row-actions">
              <button class="small-button danger" type="button" title="Usun" onclick="deleteShift('${shift.id}')">✕</button>
            </div>
          </div>
          ${shift.note ? `<div class="meta">${escapeHtml(shift.note)}</div>` : ""}
        </article>
      `;
    })
    .join("");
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
            <div class="meta">${escapeHtml(employee.position || "Bez dzialu")} · ${money(employee.rate)}/h · norma ${employee.norm || 0} h</div>
          </div>
          <div class="row-actions">
            <button class="small-button" type="button" title="Edytuj" onclick="editEmployee('${employee.id}')">✎</button>
            <button class="small-button danger" type="button" title="Usun" onclick="deleteEmployee('${employee.id}')">✕</button>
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
    return;
  }

  const fromDate = new Date(`${from}T00:00:00`);
  const toDate = new Date(`${to}T00:00:00`);

  // If range is within one month, show full month calendar; otherwise list
  const diffDays = Math.round((toDate - fromDate) / 86400000);

  if (diffDays <= 37) {
    renderScheduleCalendar(fromDate, toDate);
  } else {
    renderScheduleList();
  }
}

function renderScheduleCalendar(fromDate, toDate) {
  const year = fromDate.getFullYear();
  const month = fromDate.getMonth();
  const lastDay = new Date(year, month + 1, 0);
  const todayStr = today();
  const start = toDateInputValue(fromDate);
  const end = toDateInputValue(toDate);

  // Build maps for planned (schedules) and actual (shifts)
  const plannedMap = new Map();
  const actualMap = new Map();

  if (calendarMode === "planned" || calendarMode === "both") {
    state.schedules
      .filter(s => s.date >= start && s.date <= end)
      .forEach(s => {
        if (!plannedMap.has(s.date)) plannedMap.set(s.date, []);
        plannedMap.get(s.date).push({ ...s, _type: "planned" });
      });
  }

  if (calendarMode === "actual" || calendarMode === "both") {
    state.shifts
      .filter(s => s.date >= start && s.date <= end)
      .forEach(s => {
        if (!actualMap.has(s.date)) actualMap.set(s.date, []);
        actualMap.get(s.date).push({ ...s, _type: "actual" });
      });
  }

  // Start week on Monday
  let startDow = new Date(year, month, 1).getDay();
  startDow = startDow === 0 ? 6 : startDow - 1;

  let html = `<div class="cal-grid">`;
  DAY_NAMES_SHORT.forEach(d => {
    html += `<div class="cal-header-cell">${d}</div>`;
  });

  // Empty cells before first day
  for (let i = 0; i < startDow; i++) {
    html += `<div class="cal-cell cal-empty"></div>`;
  }

  for (let d = 1; d <= lastDay.getDate(); d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = new Date(year, month, d).getDay();
    const isWeekend = dow === 0 || dow === 6;
    const isToday = dateStr === todayStr;
    const planned = plannedMap.get(dateStr) || [];
    const actual = actualMap.get(dateStr) || [];
    const allItems = [...planned, ...actual];

    let cls = "cal-cell";
    if (isWeekend) cls += " cal-weekend";
    if (isToday) cls += " cal-today";

    html += `<div class="${cls}" onclick="toggleCalDay('${dateStr}')" style="cursor:pointer">`;
    html += `<span class="cal-day-num">${d}</span>`;

    // Show summary: count of workers
    if (allItems.length > 0) {
      const uniqueWorkers = new Set(allItems.map(s => s.employeeId)).size;
      html += `<span class="cal-summary-pill">${uniqueWorkers} os.</span>`;

      // Show first 2 names
      const seen = new Set();
      let shown = 0;
      for (const s of allItems) {
        if (seen.has(s.employeeId) || shown >= 2) continue;
        seen.add(s.employeeId);
        shown++;
        const emp = findEmployee(s.employeeId);
        const name = emp ? emp.name.split(" ")[0] : "?";
        const pillCls = s._type === "actual" ? "cal-shift-pill cal-shift-actual" : "cal-shift-pill";
        html += `<span class="${pillCls}">${escapeHtml(name)} <span class="pill-time">${s.start}–${s.end}</span></span>`;
      }
      if (allItems.length > 2) {
        const remaining = new Set(allItems.slice(2).map(s => s.employeeId)).size;
        if (remaining > 0) html += `<span class="cal-more">+${remaining} więcej</span>`;
      }
    }

    html += `</div>`;

    // Expandable day detail row (hidden by default, spans full width via JS)
    html += `<div id="calday-${dateStr}" class="cal-day-detail is-hidden" style="grid-column:1/-1">`;
    html += renderCalDayDetail(dateStr, planned, actual);
    html += `</div>`;
  }

  // Fill remaining
  const totalCells = startDow + lastDay.getDate();
  const remainder = totalCells % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i++) {
      html += `<div class="cal-cell cal-empty"></div>`;
    }
  }
  html += `</div>`;

  const label = `${MONTH_NAMES[month]} ${year}`;
  els.scheduleCalendar.innerHTML = `<p class="eyebrow" style="margin-bottom:10px">${label}</p>` + html;
}

function renderCalDayDetail(dateStr, planned, actual) {
  const sections = [];

  if (planned.length) {
    const rows = planned.map(s => {
      const emp = findEmployee(s.employeeId);
      const deleteBtn = role === "manager"
        ? `<button class="small-button danger" onclick="event.stopPropagation();deleteSchedule('${s.id}')">✕</button>` : "";
      return `<div class="cal-detail-row">
        <strong>${escapeHtml(emp?.name || "?")}</strong>
        <span class="meta">${escapeHtml(emp?.position || "")}</span>
        <span class="schedule-time">${s.start}–${s.end}</span>
        ${deleteBtn}
        ${s.note ? `<span class="meta" style="grid-column:1/-1">${escapeHtml(s.note)}</span>` : ""}
      </div>`;
    }).join("");
    sections.push(`<div class="cal-detail-section"><p class="eyebrow" style="margin:0 0 6px">Planowane</p>${rows}</div>`);
  }

  if (actual.length) {
    const rows = actual.map(s => {
      const emp = findEmployee(s.employeeId);
      const hours = calculateHours(s);
      const deleteBtn = role === "manager"
        ? `<button class="small-button danger" onclick="event.stopPropagation();deleteShift('${s.id}')">✕</button>` : "";
      return `<div class="cal-detail-row">
        <strong>${escapeHtml(emp?.name || "?")}</strong>
        <span class="meta">${escapeHtml(emp?.position || "")}</span>
        <span class="schedule-time">${s.start}–${s.end} · ${hours.toFixed(1)} h</span>
        ${deleteBtn}
        ${s.note ? `<span class="meta" style="grid-column:1/-1">${escapeHtml(s.note)}</span>` : ""}
      </div>`;
    }).join("");
    sections.push(`<div class="cal-detail-section"><p class="eyebrow" style="margin:0 0 6px">Rzeczywiste wpisy</p>${rows}</div>`);
  }

  if (!sections.length) return `<p class="meta">Brak wpisów na ten dzień.</p>`;
  return sections.join("");
}

function renderScheduleList() {
  const planned = getScheduleRangeItems();
  const days = groupScheduleByDay(planned);
  els.scheduleCalendar.innerHTML = days.length
    ? days.map(renderScheduleDay).join("")
    : `<p class="meta">Brak zaplanowanych zmian w tym zakresie.</p>`;
}

function renderScheduleDay(day) {
  const totalHours = day.items.reduce((sum, item) => sum + item.hours, 0);
  return `
    <article class="schedule-day">
      <div class="row-card-head">
        <div>
          <strong>${formatDate(day.date)}</strong>
          <div class="meta">${day.items.length} osób · ${totalHours.toFixed(1)} h planu</div>
        </div>
      </div>
      <div class="schedule-workers">
        ${day.items
          .map((item) => `
            <div class="schedule-worker">
              <div>
                <strong>${escapeHtml(item.employee.name)}</strong>
                <span>${escapeHtml(item.employee.position || "-")}</span>
              </div>
              <div class="schedule-time">${item.shift.start}–${item.shift.end}</div>
              ${role === "manager" ? `<button class="small-button danger" type="button" title="Usun" onclick="deleteSchedule('${item.shift.id}')">✕</button>` : ""}
              ${item.shift.note ? `<div class="meta schedule-note">${escapeHtml(item.shift.note)}</div>` : ""}
            </div>
          `)
          .join("")}
      </div>
    </article>
  `;
}

// ── DASHBOARD ────────────────────────────────────────────────────────────

function renderDashboard() {
  const search = els.dashboardSearch.value.toLowerCase().trim();
  const rangeShifts = getDashboardShifts();
  const summaries = getSummaries(rangeShifts);
  const days = getDailySummaries(rangeShifts).filter((day) => {
    if (!search) return true;
    return day.date.includes(search) || day.items.some((item) => item.employee.name.toLowerCase().includes(search));
  });

  const totalHours = summaries.reduce((sum, item) => sum + item.hours, 0);
  const totalPayroll = summaries.reduce((sum, item) => sum + item.cost, 0);
  const totalOvertime = summaries.reduce((sum, item) => sum + item.overtime, 0);
  const daysWithStaff = days.filter(d => d.employeesCount > 0).length;
  const costPerDay = daysWithStaff > 0 ? totalPayroll / daysWithStaff : 0;

  els.totalHours.textContent = totalHours.toFixed(1);
  if (els.totalPayroll) els.totalPayroll.textContent = money(totalPayroll);
  if (els.totalOvertime) els.totalOvertime.textContent = totalOvertime.toFixed(1) + " h";
  if (els.daysWithStaff) els.daysWithStaff.textContent = String(daysWithStaff);
  if (els.costPerDay) els.costPerDay.textContent = money(costPerDay);

  // Labor cost % — only if revenue entered
  if (els.laborCostPct) {
    if (currentRevenue > 0) {
      const pct = (totalPayroll / currentRevenue) * 100;
      els.laborCostPct.textContent = pct.toFixed(1) + "%";
      els.laborCostPct.style.color = pct > 35 ? "var(--danger)" : pct > 28 ? "var(--warn)" : "var(--mint)";
      if (els.laborCostHint) els.laborCostHint.textContent = pct > 35 ? "⚠ Zbyt wysoki (>35%)" : pct > 28 ? "Uważaj (>28%)" : "✓ W normie";
    } else {
      els.laborCostPct.textContent = "—";
      if (els.laborCostHint) els.laborCostHint.textContent = "Wpisz przychód poniżej";
    }
  }

  els.dailySummary.innerHTML = days.length
    ? days.map(renderDayCard).join("")
    : `<p class="meta">Brak wpisow dla wybranego zakresu.</p>`;

  renderFinanceChart(days);
}

function renderDayCard(day) {
  const dateObj = new Date(`${day.date}T00:00:00`);
  const dayNum = dateObj.getDate();
  const dayName = DAY_NAMES_SHORT[(dateObj.getDay() + 6) % 7];

  const employeeChips = day.items
    .slice(0, 4)
    .map(item => `<span class="chip chip-gray">${escapeHtml(item.employee.name.split(" ")[0])}</span>`)
    .join("");

  const moreChip = day.items.length > 4
    ? `<span class="chip chip-gray">+${day.items.length - 4}</span>` : "";

  return `
    <div class="day-card-row">
      <div class="day-card-date">
        <div class="day-num">${dayNum}</div>
        <div class="day-name">${dayName}</div>
      </div>
      <div class="day-card-info">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <strong style="font-size:0.95rem">${formatDate(day.date)}</strong>
          <span class="chip">${day.hours.toFixed(1)} h</span>
          ${canViewFinancials() ? `<span class="chip chip-green">${money(day.cost)}</span>` : ""}
          <span class="chip chip-gray">${day.employeesCount} osób</span>
        </div>
        <div class="day-card-chips">${employeeChips}${moreChip}</div>
      </div>
      <button class="small-button" type="button" title="Pokaz szczegoly" onclick="toggleDayDetails('${day.date}')">▾</button>
    </div>
    <div id="day-${day.date}" class="detail-table is-hidden">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pracownik</th>
              <th>Stanowisko</th>
              <th>Start</th>
              <th>Koniec</th>
              <th>Godziny</th>
              <th class="finance-visible ${!canViewFinancials() ? "is-hidden" : ""}">Stawka</th>
              <th class="finance-visible ${!canViewFinancials() ? "is-hidden" : ""}">Koszt</th>
              <th>Notatka</th>
            </tr>
          </thead>
          <tbody>
            ${day.items
              .map((item) => `
                <tr>
                  <td>${escapeHtml(item.employee.name)}</td>
                  <td>${escapeHtml(item.employee.position || "-")}</td>
                  <td>${item.shift.start}</td>
                  <td>${item.shift.end}</td>
                  <td>${item.hours.toFixed(2)}</td>
                  <td class="finance-visible ${!canViewFinancials() ? "is-hidden" : ""}">${money(item.employee.rate)}/h</td>
                  <td class="finance-visible ${!canViewFinancials() ? "is-hidden" : ""}">${money(item.cost)}</td>
                  <td>${escapeHtml(item.shift.note || "")}</td>
                </tr>
              `)
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function toggleDayDetails(date) {
  document.querySelector(`#day-${date}`)?.classList.toggle("is-hidden");
}

function renderFinanceChart(days) {
  if (!els.financeChart) return;
  if (!days.length) {
    els.financeChart.innerHTML = `<p class="meta">Brak danych do wykresu.</p>`;
    return;
  }
  const ascendingDays = days.slice().sort((a, b) => a.date.localeCompare(b.date));
  const maxHours = Math.max(...ascendingDays.map((day) => day.hours), 1);
  const maxCost = Math.max(...ascendingDays.map((day) => day.cost), 1);
  els.financeChart.innerHTML = ascendingDays
    .map((day) => {
      const hoursHeight = Math.max(6, (day.hours / maxHours) * 100);
      const costHeight = Math.max(6, (day.cost / maxCost) * 100);
      return `
        <div class="chart-day" title="${formatDate(day.date)} · ${day.hours.toFixed(1)} h · ${money(day.cost)}">
          <div class="chart-bars">
            <span class="chart-bar hours" style="height:${hoursHeight}%"></span>
            ${canViewFinancials() ? `<span class="chart-bar cost" style="height:${costHeight}%"></span>` : ""}
          </div>
          <small>${day.date.slice(8, 10)}</small>
        </div>
      `;
    })
    .join("");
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
}

// ── Links ─────────────────────────────────────────────────────────────────

function renderLinks() {
  const base = `${location.origin}${location.pathname}`;
  const api = getApiUrl();
  const apiPart = api ? `&api=${encodeURIComponent(api)}` : "";
  document.querySelector("#inputLink").textContent = `${base}?role=input${apiPart}`;
  document.querySelector("#bossLink").textContent = `${base}?role=owner${apiPart}`;
  document.querySelector("#managerLink").textContent = `${base}?role=manager${apiPart}`;
}

// ── Data helpers ──────────────────────────────────────────────────────────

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

function getReportShifts() {
  const range = els.reportRange.value;
  const date = els.reportDate.value || today();
  if (range === "day") return state.shifts.filter((shift) => shift.date === date);
  if (range === "week") {
    const [start, end] = getWeekBounds(date);
    return state.shifts.filter((shift) => shift.date >= start && shift.date <= end);
  }
  const month = date.slice(0, 7);
  return state.shifts.filter((shift) => shift.date.startsWith(month));
}

function getDashboardShifts() {
  const start = els.dashboardFrom.value || `${currentMonth()}-01`;
  const end = els.dashboardTo.value || today();
  return state.shifts.filter((shift) => shift.date >= start && shift.date <= end);
}

function getScheduleRangeItems() {
  const start = els.scheduleFrom.value || `${currentMonth()}-01`;
  const end = els.scheduleTo.value || today();
  return state.schedules.filter((shift) => shift.date >= start && shift.date <= end);
}

function groupScheduleByDay(plannedShifts) {
  const grouped = new Map();
  plannedShifts.forEach((shift) => {
    const employee = findEmployee(shift.employeeId) || { name: "Usuniety pracownik", position: "" };
    const item = {
      shift,
      employee,
      hours: calculateHours({ ...shift, breakMinutes: 0, multiplier: 1 })
    };
    if (!grouped.has(shift.date)) grouped.set(shift.date, []);
    grouped.get(shift.date).push(item);
  });
  return [...grouped.entries()]
    .map(([date, items]) => ({
      date,
      items: items.sort((a, b) => `${a.shift.start}${a.employee.name}`.localeCompare(`${b.shift.start}${b.employee.name}`, "pl"))
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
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
  els.employeePosition.value = employee.position || "";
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
  const shifts = getReportShifts();
  const range = els.reportRange.value;
  const date = els.reportDate.value || today();
  const rows = [
    ["Raport", rangeLabel(range), date],
    [],
    ["Podsumowanie pracownikow"],
    ["Pracownik", "Stanowisko", "Godziny", "Stawka", "Zarobki"]
  ];

  const employeeRows = state.employees
    .map((employee) => {
      const employeeShifts = shifts.filter((shift) => shift.employeeId === employee.id);
      const hours = employeeShifts.reduce((sum, shift) => sum + calculatePaidHours(shift), 0);
      return { employee, hours, cost: hours * Number(employee.rate || 0) };
    })
    .filter((item) => item.hours > 0)
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name, "pl"));

  employeeRows.forEach((item) => {
    rows.push([
      item.employee.name,
      item.employee.position || "",
      item.hours.toFixed(2),
      Number(item.employee.rate || 0).toFixed(2),
      item.cost.toFixed(2)
    ]);
  });

  rows.push([]);
  rows.push(["Suma", "", employeeRows.reduce((sum, item) => sum + item.hours, 0).toFixed(2), "", employeeRows.reduce((sum, item) => sum + item.cost, 0).toFixed(2)]);
  rows.push([]);
  rows.push(["Szczegoly dzienne"]);
  rows.push(["Data", "Pracownik", "Stanowisko", "Start", "Koniec", "Godziny", "Stawka", "Zarobki", "Notatka"]);

  getDailySummaries(shifts)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((day) => {
      day.items.forEach((item) => {
        rows.push([
          item.shift.date,
          item.employee.name,
          item.employee.position || "",
          item.shift.start,
          item.shift.end,
          item.hours.toFixed(2),
          Number(item.employee.rate || 0).toFixed(2),
          item.cost.toFixed(2),
          item.shift.note || ""
        ]);
      });
    });

  const csv = rows.map((row) => row.map(csvCell).join(";")).join("\n");
  download(`raport-ksiegowosc-${range}-${date}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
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

function saveSettings(event) {
  event.preventDefault();
  localStorage.setItem(API_URL_KEY, els.apiUrl.value.trim());
  renderLinks();
  showToast("Ustawienia zapisane");
}

async function syncRemote() {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    showToast("Najpierw wklej link API w Ustawieniach");
    showView("settings");
    return;
  }
  await loadRemote();
  await saveRemote();
}

async function loadRemote() {
  const apiUrl = getApiUrl();
  if (!apiUrl) { showToast("Brak linku API"); return; }
  try {
    const data = await jsonp(apiUrl);
    if (!Array.isArray(data.employees) || !Array.isArray(data.shifts)) throw new Error("Nieprawidlowe dane");
    state = normalizeState(data);
    saveState();
    renderAll();
    showToast("Pobrano dane z arkusza");
  } catch {
    showToast("Nie udalo sie pobrac danych");
  }
}

async function saveRemote() {
  const apiUrl = getApiUrl();
  if (!apiUrl) { showToast("Brak linku API"); return; }
  try {
    await fetch(apiUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(state)
    });
    showToast("Wyslano do arkusza");
  } catch {
    showToast("Nie udalo sie zapisac w arkuszu");
  }
}

function autoSaveRemote() {
  if (!getApiUrl()) return;
  saveRemote();
}

function getApiUrl() {
  return (els.apiUrl.value || localStorage.getItem(API_URL_KEY) || "").trim();
}

function jsonp(url) {
  return new Promise((resolve, reject) => {
    const callback = `grafikCallback${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const script = document.createElement("script");
    const separator = url.includes("?") ? "&" : "?";
    script.src = `${url}${separator}callback=${callback}`;
    script.onerror = () => { cleanup(); reject(new Error("JSONP error")); };
    window[callback] = (data) => { cleanup(); resolve(data); };
    function cleanup() { delete window[callback]; script.remove(); }
    document.body.appendChild(script);
  });
}

function seedDemoShifts() {
  if (state.shifts.length || !state.employees.length) return;
  const [year, month] = currentMonth().split("-");
  state.shifts = state.employees.flatMap((employee, index) => [
    {
      id: crypto.randomUUID(),
      employeeId: employee.id,
      date: `${year}-${month}-0${index + 1}`,
      start: "08:00",
      end: "16:00",
      breakMinutes: 0,
      type: "regular",
      multiplier: 1,
      note: ""
    },
    {
      id: crypto.randomUUID(),
      employeeId: employee.id,
      date: `${year}-${month}-1${index + 1}`,
      start: "10:00",
      end: "18:00",
      breakMinutes: 0,
      type: "regular",
      multiplier: 1,
      note: ""
    }
  ]);
  saveState();
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return normalizeState(structuredClone(initialState));
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(structuredClone(initialState));
  }
}

function normalizeState(data) {
  return {
    employees: Array.isArray(data.employees) ? data.employees : [],
    shifts: Array.isArray(data.shifts) ? data.shifts : [],
    schedules: Array.isArray(data.schedules) ? data.schedules : []
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
  return date.toISOString().slice(0, 10);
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
window.deleteShift = deleteShift;
window.deleteSchedule = deleteSchedule;
window.toggleDayDetails = toggleDayDetails;
window.toggleCalDay = function(dateStr) {
  const el = document.querySelector(`#calday-${dateStr}`);
  if (!el) return;
  const isHidden = el.classList.contains("is-hidden");
  // Close all others
  document.querySelectorAll(".cal-day-detail").forEach(d => d.classList.add("is-hidden"));
  if (isHidden) el.classList.remove("is-hidden");
};
