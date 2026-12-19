const DB_KEY = "miy-tysk-bp-v1";
const $ = id => document.getElementById(id);
let entries = load();

function load(){try{return JSON.parse(localStorage.getItem(DB_KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(DB_KEY,JSON.stringify(entries))}
function pad(n){return String(n).padStart(2,"0")}
function localDate(){const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
function escapeHTML(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("date").value=localDate();$("time").value=`${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;

$("entryForm").addEventListener("submit",e=>{
 e.preventDefault();
 const item={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),date:$("date").value,time:$("time").value,sys:Number($("sys").value),dia:Number($("dia").value),pulse:$("pulse").value?Number($("pulse").value):null,notes:$("notes").value.trim()};
 if(item.sys<50||item.sys>260||item.dia<30||item.dia>160){$("formMessage").textContent="Перевір, будь ласка, введені значення.";return}
 entries.push(item);entries.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));persist();render();
 $("entryForm").reset();$("date").value=localDate();$("time").value=`${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
 $("formMessage").textContent="Запис збережено на цьому пристрої.";
});
function render(){
 $("count").textContent=`${entries.length} ${entries.length===1?"запис":entries.length<5?"записи":"записів"}`;
 $("records").innerHTML=entries.length?entries.map(x=>`<article class="record"><div><div class="record-date">${escapeHTML(x.date)} · ${escapeHTML(x.time)}</div><div class="record-value">${x.sys}/${x.dia} <small>мм рт. ст.</small></div>${x.notes?`<div class="record-note">${escapeHTML(x.notes)}</div>`:""}</div><div class="record-side">${x.pulse?`<div class="pulse">♥ ${x.pulse} уд/хв</div>`:""}<button class="delete" data-delete="${escapeHTML(x.id)}">Видалити</button></div></article>`).join(""):'<p class="empty">Поки що записів немає. Додай перше вимірювання вище.</p>';
 updateWeekly();
}
$("records").addEventListener("click",e=>{const id=e.target.dataset.delete;if(!id)return;if(confirm("Видалити цей запис?")){entries=entries.filter(x=>x.id!==id);persist();render()}});
function weeklyWindow(){
 if(!entries.length)return null;
 const sorted=[...entries].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const first=new Date(sorted[0].date+"T00:00:00");const today=new Date(localDate()+"T00:00:00");
 const days=Math.floor((today-first)/86400000)+1;const period=Math.floor((days-1)/7);
 const start=new Date(first);start.setDate(start.getDate()+period*7);const end=new Date(start);end.setDate(end.getDate()+6);
 const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 return {start:iso(start),end:iso(end),period,days,ready:days>=7};
}
function updateWeekly(){
 const w=weeklyWindow();
 if(!w){$("weeklyStatus").textContent="Додай перше вимірювання, щоб почати відлік 7 днів.";return}
 const count=entries.filter(x=>x.date>=w.start&&x.date<=w.end).length;
 $("weeklyStatus").textContent=w.ready?`Тижневий період ${w.start} — ${w.end}: є ${count} запис(ів). Можеш створити підсумковий запит.`:`Відлік розпочато. У цьому періоді ${count} запис(ів). Запит стане доступним після 7 днів від першого запису.`;
}
function buildPrompt(){
 const w=weeklyWindow();if(!w)return "";
 const data=entries.filter(x=>x.date>=w.start&&x.date<=w.end).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 return `Допоможи мені обережно проаналізувати щоденник артеріального тиску за тиждень під час вагітності (28-й тиждень на момент створення щоденника; поточний термін може бути більшим).

Період: ${w.start} — ${w.end}
Записи (дата, час, тиск SYS/DIA мм рт. ст., пульс, нотатки):
${data.length?data.map(x=>`${x.date} ${x.time}: ${x.sys}/${x.dia}; пульс: ${x.pulse??"не записаний"}; самопочуття: ${x.notes||"не зазначено"}`).join("\n"):"За цей період записів немає."}

Прошу:
1. Підсумувати тенденції та діапазон показників, не ставлячи діагноз.
2. Звернути увагу на повторні підвищені значення або незвичні зміни.
3. Пояснити, які записи варто обговорити з моїм акушером-гінекологом.
4. Запропонувати простий і безпечний спосіб вести щоденник наступного тижня.
5. Не робити висновків про прееклампсію лише за цими даними та нагадати, коли потрібна термінова медична допомога.

Врахуй, що я вагітна. Якщо даних недостатньо, прямо скажи про це. Не рекомендуй ліки чи зміну доз без лікаря.`;
}
$("makePrompt").addEventListener("click",()=>{const w=weeklyWindow();if(!w){$("weeklyStatus").textContent="Спочатку додай вимірювання.";return}if(!w.ready){$("weeklyStatus").textContent="Ще не минуло 7 днів від першого запису. Можеш усе одно створити проміжний запит, якщо хочеш.";}$("prompt").value=buildPrompt();$("copyPrompt").disabled=!$("prompt").value;});
$("copyPrompt").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("prompt").value);$("weeklyStatus").textContent="Запит скопійовано. Встав його в чат ChatGPT."}catch{$("prompt").select();document.execCommand("copy");$("weeklyStatus").textContent="Спробувала скопіювати запит. Якщо не вийшло — виділи текст вручну."}});
$("export").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({format:"bp-diary-v1",exportedAt:new Date().toISOString(),entries},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`shchodennyk-tysku-${localDate()}.json`;a.click();URL.revokeObjectURL(a.href);$("backupMessage").textContent="Резервну копію завантажено."});
$("importFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const parsed=JSON.parse(await f.text());const incoming=Array.isArray(parsed)?parsed:parsed.entries;if(!Array.isArray(incoming)||incoming.some(x=>!x.date||!x.time||!Number.isFinite(Number(x.sys))||!Number.isFinite(Number(x.dia))))throw Error("format");if(!confirm(`Імпортувати ${incoming.length} запис(ів)? Вони будуть об’єднані з поточними.`))return;const map=new Map(entries.map(x=>[x.id,x]));incoming.forEach((x,i)=>map.set(x.id||`import-${i}-${x.date}-${x.time}`,{...x,id:x.id||`import-${i}-${x.date}-${x.time}`}));entries=[...map.values()].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));persist();render();$("backupMessage").textContent="Дані успішно імпортовано."}catch{$("backupMessage").textContent="Не вдалося прочитати файл. Обери резервну копію JSON, створену цим сайтом."}e.target.value=""});
render();
if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
