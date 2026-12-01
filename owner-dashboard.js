let ownerDepartment = 'all';
let ownerDay = '';
let ownerMode = 'day';

let ownerTouched = false;
let ownerPending = null;
let ownerImportGeneration = 0;
const ownerEl = id => document.getElementById(id);

function resetOwnerImport() {
  ownerImportGeneration++; ownerPending = null;
  ownerEl('ownerCommitImport').hidden = true;
  ownerEl('ownerImportPreview').textContent = '';
}
async function readOwnerFiles() {
  resetOwnerImport();
  const generation = ownerImportGeneration;
  const department = ownerEl('ownerImportDepartment').value;
  const files = Array.from(ownerEl('ownerImportFiles').files);
  const preview=ownerEl('ownerImportPreview'), button=ownerEl('ownerReadFiles');
  if (!department || !files.length) { preview.textContent='Wybierz dział i co najmniej jeden plik CSV.'; return; }
  button.disabled=true;
  try {
    const records=[]; let verified=0;
    for (const file of files) {
      if (!/\.csv$/i.test(file.name)) throw Error('Obsługiwane są pliki CSV.');
      try { const parsed=SalesReport.parse(decodeTextFile(await file.arrayBuffer()), department, file.name); records.push(...parsed.records); if(parsed.verified)verified++; }
      catch(error) { throw Error(file.name+': '+error.message); }
    }
    if(generation!==ownerImportGeneration)return;
    const result=SalesReport.merge(state.salesReports || [], records);
    const unique=SalesReport.merge([],records).records;
    const dates=unique.map(r=>r.date).sort();
    ownerPending={records,generation,base:JSON.stringify(state.salesReports||[])};
    preview.textContent=`${department}: ${files.length} plików, ${unique.length} dokumentów, ${new Set(dates).size} dni (${dates[0]} – ${dates.at(-1)}). Netto: ${money(unique.reduce((s,r)=>s+r.net,0)/100)}; brutto: ${money(unique.reduce((s,r)=>s+r.gross,0)/100)}. Nowe: ${result.added}, aktualizacje: ${result.updated}, pominięte duplikaty: ${result.skipped}. Zweryfikowane sumy końcowe: ${verified}/${files.length}.`;
    ownerEl('ownerCommitImport').textContent=result.updated?'Zapisz import i zastąp zmienione dokumenty':'Zapisz import';
    ownerEl('ownerCommitImport').hidden=!(result.added||result.updated);
  } catch(error) { if(generation===ownerImportGeneration)preview.textContent='Nie zapisano danych. '+error.message; }
  finally {button.disabled=false;}
}
async function commitOwnerImport() {
  if(!ownerPending)return;
  try {
    if(ownerPending.base!==JSON.stringify(state.salesReports||[])) {
      resetOwnerImport();
      ownerEl('ownerImportPreview').textContent='Dane zmieniły się od czasu podglądu. Kliknij „Sprawdź pliki” ponownie.';
      return;
    }
    const result=SalesReport.merge(state.salesReports||[],ownerPending.records);
    state.salesReports=result.records;
    ownerEl('ownerMonth').value=ownerPending.records.map(r=>r.date).sort().at(-1).slice(0,7);
    ownerDepartment=ownerPending.records[0].department; ownerDay=ownerPending.records.map(r=>r.date).sort().at(-1); ownerMode='day'; ownerTouched=true;
    const saved=saveState();
    ownerPending=null;ownerEl('ownerCommitImport').hidden=true;
    renderAll();
    const connected = Boolean(getApiUrl());
    const confirmed = connected && await saveRemote();
    ownerEl('ownerImportPreview').textContent=`${confirmed?'Zapisano raport w Google Sheets.':saved?(connected?'Import zapisany lokalnie. Brak potwierdzenia z arkusza. Sprawdź stan synchronizacji.':'Import zapisany tylko na tym urządzeniu.'):'Dane są w pamięci otwartej strony, ale zapis lokalny nie powiódł się — pobierz eksport JSON.'} Nowe: ${result.added}; zaktualizowane: ${result.updated}; pominięte: ${result.skipped}.`;
  }catch(error){ownerEl('ownerImportPreview').textContent=error.message;}
}
ownerEl('openSalesReports').addEventListener('click',()=>{showView('owner');ownerEl('ownerImportPanel').open=true;ownerEl('ownerImportDepartment').scrollIntoView({block:'center',behavior:'smooth'});});
ownerEl('ownerDate').addEventListener('change',e=>{if(ownerDateValid(e.target.value)){ownerDay=e.target.value;ownerTouched=true;}renderOwnerDashboard();});
ownerEl('ownerMonth').addEventListener('change',e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)&&ownerDateValid(e.target.value+'-01')){ownerDay=e.target.value+'-01';ownerTouched=true;}renderOwnerDashboard();});
ownerEl('ownerDepartments').addEventListener('click',e=>{const b=e.target.closest('[data-dept]');if(b){ownerDepartment=b.dataset.dept;ownerTouched=true;renderOwnerDashboard();}});
ownerEl('ownerModes').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b){ownerMode=b.dataset.mode;ownerTouched=true;renderOwnerDashboard();}});
ownerEl('ownerDayDrill').addEventListener('submit',event=>{
  event.preventDefault();
  const date=ownerEl('ownerDrillDate').value;
  if(!ownerDateValid(date) || date.slice(0,7)!==ownerDay.slice(0,7))return;
  ownerDay=date;
  ownerMode='day';
  ownerTouched=true;
  renderOwnerDashboard();
  ownerEl('ownerCalendar').querySelector('[aria-pressed="true"]')?.focus();
});
function selectOwnerDay(e){
  const b=e.target.closest('[data-date]');if(!b)return;
  ownerDay=b.dataset.date;
  ownerTouched=true;renderOwnerDashboard();
}
ownerEl('ownerCalendar').addEventListener('click',selectOwnerDay);
ownerEl('ownerDetails').addEventListener('click',e=>{
  if(role!=='manager')return;
  const button=e.target.closest('button');
  if(button?.dataset.rate)editEmployee(button.dataset.rate);
  if(button?.dataset.shift)editShift(button.dataset.shift);
});
function stepOwnerDate(step){
  if(ownerMode==='day')ownerDay=addDays(ownerDay,step);
  else {const d=new Date(ownerDay+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()+step);ownerDay=toDateInputValue(d);}
  ownerTouched=true;renderOwnerDashboard();
}
ownerEl('ownerPrevious').addEventListener('click',()=>stepOwnerDate(-1));
ownerEl('ownerNext').addEventListener('click',()=>stepOwnerDate(1));
ownerEl('ownerReadFiles').addEventListener('click',readOwnerFiles);
ownerEl('ownerCommitImport').addEventListener('click',commitOwnerImport);
ownerEl('ownerImportDepartment').addEventListener('change',resetOwnerImport);
ownerEl('ownerImportFiles').addEventListener('change',resetOwnerImport);
renderOwnerDashboard();
