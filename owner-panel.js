// Monetary values are integer grosz. An absent report or shift is not a zero.
function ownerTotals(department, start, end) {
  const reports = (state.salesReports || []).filter(r => r.department === department && r.date >= start && r.date <= end);
  const shifts = state.shifts.filter(s => s.date >= start && s.date <= end && shiftDepartment(s) === department);
  const dates = new Set(reports.map(r => r.date)), shiftDates = new Set(shifts.map(s => s.date));
  const unrated = shifts.filter(s => !Number.isFinite(Number(findEmployee(s.employeeId)?.rate)) || Number(findEmployee(s.employeeId)?.rate) <= 0);
  const missingRates = unrated.length > 0;
  const cost = shifts.reduce((sum,s) => sum + Math.round(calculatePaidHours(s) * Number(findEmployee(s.employeeId)?.rate || 0) * 100), 0);
  const missingHours = [...dates].filter(d => !shiftDates.has(d));
  const missingReports = [...shiftDates].filter(d => !dates.has(d));
  return { department, reports, shifts, dates, shiftDates, unrated, missingRates, missingHours, missingReports, cost,
    ready: reports.length > 0 && shifts.length > 0 && !missingRates && !missingHours.length && !missingReports.length,
    gross: reports.reduce((s,r)=>s+r.gross,0), net: reports.reduce((s,r)=>s+r.net,0),
    receipts: reports.reduce((s,r)=>s+r.receipts,0), hours: shifts.reduce((s,r)=>s+calculateHours(r),0),
    people: new Set(shifts.map(s=>s.employeeId)).size };
}
function ownerCombined(totals) {
  const matching = totals.every(t=>t.dates.size===totals[0].dates.size && [...t.dates].every(d=>totals[0].dates.has(d)));
  return { gross:totals.reduce((s,t)=>s+t.gross,0), cost:totals.reduce((s,t)=>s+t.cost,0), receipts:totals.reduce((s,t)=>s+t.receipts,0),
    anySales:totals.some(t=>t.reports.length), anyHours:totals.some(t=>t.shifts.length), ready:matching&&totals.every(t=>t.ready),
    salesReady:matching&&totals.every(t=>t.reports.length), costReady:totals.every(t=>t.shifts.length&&!t.missingRates&&!t.missingHours.length) };
}
function ownerDepartments() { return ownerDepartment==='all'?['Kino','Restauracja']:[ownerDepartment]; }
function ownerLatestDate() { return (state.salesReports||[]).map(r=>r.date).sort().at(-1)||today(); }
function ownerDateValid(value) { return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(new Date(value+'T12:00:00').getTime())&&toDateInputValue(new Date(value+'T12:00:00'))===value; }
function ownerMissingLabel(t) {
  const parts=[];
  if(!t.reports.length)parts.push('Brak raportu');
  if(!t.shifts.length)parts.push('Brak godzin');
  else if(t.missingHours.length)parts.push(`Brak godzin: ${t.missingHours.length} dni`);
  if(t.missingRates)parts.push('Brak stawki: '+[...new Set(t.unrated.map(s=>findEmployee(s.employeeId)?.name || 'usunięty pracownik'))].join(', '));
  if(t.missingReports.length)parts.push(`Godziny bez sprzedaży: ${t.missingReports.length} dni`);
  return parts.join(' · ')||`${t.dates.size} dni z raportem · godziny wpisane`;
}
function renderOwnerDashboard() {
  if(typeof ownerMode==='undefined'||!ownerEl('ownerDate'))return;
  if(!ownerTouched||!ownerDay)ownerDay=ownerLatestDate();
  const month=ownerDay.slice(0,7), [first,last]=getMonthBounds(month+'-01');
  
  const [start,end]=ownerMode==='day'?[ownerDay,ownerDay]:[first,last];
  const deps=ownerDepartments(), totals=deps.map(d=>ownerTotals(d,start,end)),a=ownerCombined(totals);
  ownerEl('ownerDate').value=ownerDay;ownerEl('ownerMonth').value=month;
  ownerEl('ownerDateLabel').hidden=ownerMode!=='day';ownerEl('ownerMonthLabel').hidden=ownerMode!=='month';
  const metricsPanel=ownerEl('ownerMetrics');
  metricsPanel.setAttribute('data-theme',ownerMode==='month'?ownerDepartment:'day');
  ownerEl('ownerDayDrill').hidden=ownerMode!=='month';
  const drillDate=ownerEl('ownerDrillDate');
  if(drillDate.min!==first || ownerMode==='day')drillDate.value=ownerDay;
  drillDate.min=first;
  drillDate.max=last;
  ownerEl('ownerCalendarPanel').hidden=ownerMode!=='day';
  ownerEl('ownerModes').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===ownerMode)));
  ownerEl('ownerDepartments').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dept===ownerDepartment)));
  ['Previous','Next'].forEach((suffix,i)=>ownerEl('owner'+suffix).setAttribute('aria-label',`${i?'Następny':'Poprzedni'} ${ownerMode==='day'?'dzień':'miesiąc'}`));
  ownerEl('ownerPeriod').textContent=new Date(ownerDay+'T12:00:00').toLocaleDateString('pl-PL',ownerMode==='day'?{weekday:'long',day:'numeric',month:'long',year:'numeric'}:{month:'long',year:'numeric'});
  ownerEl('ownerDataStatus').textContent=a.ready?'Dane wczytane · sprawdź kompletność godzin':totals.map(t=>`${t.department}: ${ownerMissingLabel(t)}`).join(' | ');
  const f=ownerFigures(totals,a);
  const partial=f.partial?'Wstępnie · z dostępnych danych':'';
  const metrics=[
    ['Sprzedaż brutto',a.anySales?money(a.gross/100):'—','Według raportów sprzedaży'],
    ['Koszt pracowników',f.hasCost?money(a.cost/100):'—',a.costReady?'Według wpisanych godzin':'Według dostępnych godzin i stawek'],
    ['Po kosztach pracy',f.remaining,partial || 'Sprzedaż brutto minus koszt pracy'],
    ['Udział kosztu pracy',f.share,partial || 'Łączny koszt ÷ łączna sprzedaż brutto']
  ];
  ownerEl('ownerMetrics').innerHTML=metrics.map(([label,value,note])=>`<article class="metric"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`).join('');
  ownerEl('ownerDetails').innerHTML=totals.map(t=>{
    const names=new Map(t.unrated.map(s=>[s.employeeId,findEmployee(s.employeeId)]));
    const corrections=[];
    if(role==='manager'){
      for(const [id,e] of names)if(e)corrections.push(`<button class="ghost-button" data-rate="${escapeHtml(id)}">Uzupełnij stawkę · ${escapeHtml(e.name)}</button>`);
      if(ownerMode==='day')for(const s of t.shifts)corrections.push(`<button class="ghost-button" data-shift="${escapeHtml(s.id)}">${escapeHtml(findEmployee(s.employeeId)?.name || 'Wpis godzin')} · ${escapeHtml(s.start)}–${escapeHtml(s.end)}</button>`);
    }
    const breakdown = deps.length > 1 ? `<p>Sprzedaż brutto · ${t.reports.length?money(t.gross/100):'—'} &nbsp; Koszt pracy · ${t.shifts.length>t.unrated.length?money(t.cost/100):'—'}</p>` : '';
    return `<section class="owner-summary"><h3>${escapeHtml(t.department)}</h3>${breakdown}<p>${t.hours.toLocaleString('pl-PL',{maximumFractionDigits:2})} godz. · ${t.reports.length?t.receipts.toLocaleString('pl-PL')+' rachunków':'brak raportów'} · dni z raportem: ${t.dates.size}${t.receipts?` · średni rachunek: ${money(t.gross/t.receipts/100)}`:''}</p>${corrections.length?'<details><summary>Korekty stawek i godzin</summary><div>'+corrections.join('')+'</div></details>':''}</section>`;
  }).join('');
  if(ownerMode!=='day')return;
  const offset=(new Date(first+'T12:00:00').getDay()+6)%7;
  ownerEl('ownerCalendar').innerHTML=DAY_NAMES_SHORT.map(d=>`<span class="owner-weekday">${d}</span>`).join('')+'<span></span>'.repeat(offset)+getDatesBetween(first,last).map(date=>{
    const parts=deps.map(d=>ownerTotals(d,date,date)), v=ownerCombined(parts), fig=ownerFigures(parts,v);
    const hasData=v.anySales||v.anyHours;
    const label=fig.remaining!=='—'?fig.remaining:v.anySales?'Sprzedaż':v.anyHours?'Godziny':'—';
    const status=v.ready?(v.gross<v.cost?'loss':'gain'):hasData?'incomplete':'';
    return `<button type="button" class="owner-day ${status}" data-date="${date}" aria-pressed="${date===ownerDay}" aria-label="${date}, ${v.ready?'po kosztach pracy':hasData?'dane częściowe':'brak danych'}, ${label}"><span>${Number(date.slice(-2))}</span><small>${fig.partial?'≈ ':''}${label}</small></button>`;
  }).join('');
}
function ownerFigures(totals,a) {
  const hasCost=totals.some(t=>t.shifts.length>t.unrated.length);
  const comparable=hasCost && a.anySales;
  return {hasCost,partial:comparable&&!a.ready,
    remaining:comparable?money((a.gross-a.cost)/100):'—',
    share:comparable&&a.gross>0?(a.cost/a.gross).toLocaleString('pl-PL',{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1}):'—'};
}