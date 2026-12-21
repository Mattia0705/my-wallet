const KEY = "my_wallet_v1";

let data;
try {
  data = JSON.parse(localStorage.getItem(KEY)) || null;
} catch {
  data = null;
}
if (!data || !Array.isArray(data.entries)) {
  data = { initial: 0, goal: 50, entries: [] };
}

const $ = id => document.getElementById(id);
const money = n => Number(n).toLocaleString("it-IT", {
  style:"currency", currency:"EUR"
});

function totals() {
  let income = 0, expenses = 0, savings = 0;
  data.entries.forEach(e => {
    if(e.type==="income") income += e.amount;
    if(e.type==="expense") expenses += e.amount;
    if(e.type==="save") savings += e.amount;
    if(e.type==="withdraw") savings -= e.amount;
  });
  return {
    income, expenses, savings,
    balance: data.initial + income - expenses - savings
  };
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(data));
  render();
}

function render() {
  const t = totals();
  $("balance").textContent = money(t.balance);
  $("income").textContent = money(t.income);
  $("expenses").textContent = money(t.expenses);
  $("savings").textContent = money(t.savings);
  $("goal").value = data.goal;

  const pct = Math.max(0, Math.min(100, t.savings/data.goal*100));
  $("progress").style.width = pct + "%";
  $("percent").textContent = Math.round(pct) + "%";
  $("goalText").textContent = money(t.savings)+" di "+money(data.goal);

  const now = new Date();
  const monthly = data.entries.filter(e => {
    const d = new Date(e.date);
    return d.getMonth()===now.getMonth() &&
      d.getFullYear()===now.getFullYear();
  });
  const sum = type => monthly.filter(e=>e.type===type)
    .reduce((s,e)=>s+e.amount,0);

  $("monthIncome").textContent = money(sum("income"));
  $("monthExpense").textContent = money(sum("expense"));
  $("monthSaving").textContent = money(sum("save")-sum("withdraw"));

  const history = $("history");
  history.replaceChildren();
  if(!data.entries.length) {
    history.textContent = "Ancora nessun movimento.";
    history.className = "empty";
    return;
  }
  history.className = "";
  const labels = {
    income:"Entrata", expense:"Spesa",
    save:"Risparmio", withdraw:"Prelievo risparmi"
  };
  [...data.entries].reverse().forEach(e => {
    const row = document.createElement("div");
    row.className = "entry";
    const left = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = e.description;
    const date = document.createElement("small");
    date.textContent = labels[e.type]+" · "+
      new Date(e.date).toLocaleDateString("it-IT");
    left.append(title,date);
    const right = document.createElement("div");
    const value = document.createElement("strong");
    value.textContent =
      (e.type==="income"||e.type==="withdraw"?"+":"-")+money(e.amount);
    value.className =
      e.type==="income"||e.type==="withdraw"?"green":"red";
    const remove = document.createElement("button");
    remove.textContent = "Elimina";
    remove.addEventListener("click",()=>{
      if(confirm("Eliminare questo movimento?")) {
        data.entries = data.entries.filter(x=>x.id!==e.id);
        persist();
      }
    });
    right.append(value,document.createElement("br"),remove);
    row.append(left,right);
    history.append(row);
  });
}

$("initialBtn").addEventListener("click",()=>{
  const value = prompt("Saldo reale della carta (€):",data.initial);
  if(value!==null && value.trim()!=="" &&
     Number.isFinite(Number(value)) && Number(value)>=0) {
    data.initial = Number(value);
    persist();
  }
});

$("goal").addEventListener("change",()=>{
  const value = Number($("goal").value);
  if(value>0 && Number.isFinite(value)) {
    data.goal = value;
    persist();
  } else {
    $("goal").value = data.goal;
  }
});

$("movementForm").addEventListener("submit",event=>{
  event.preventDefault();
  const amount = Number($("amount").value);
  const type = $("type").value;
  const description = $("description").value.trim();
  const t = totals();

  if(!Number.isFinite(amount)||amount<=0) {
    alert("Inserisci un importo valido."); return;
  }
  if((type==="expense"||type==="save") && amount>t.balance) {
    alert("Saldo della carta insufficiente."); return;
  }
  if(type==="withdraw" && amount>t.savings) {
    alert("Risparmi insufficienti."); return;
  }

  data.entries.push({
    id: crypto.randomUUID(),
    amount, type,
    description: description || ({
      income:"Entrata",expense:"Spesa",
      save:"Risparmio",withdraw:"Prelievo"
    })[type],
    date:new Date().toISOString()
  });
  $("movementForm").reset();
  persist();
});

$("exportBtn").addEventListener("click",()=>{
  const rows = [["Data","Tipo","Descrizione","Importo"]];
  data.entries.forEach(e=>rows.push([
    new Date(e.date).toLocaleDateString("it-IT"),
    e.type,e.description,e.amount
  ]));
  const csv = "\uFEFF"+rows.map(r=>r.map(v=>
    '"'+String(v).replace(/"/g,'""')+'"').join(";")).join("\n");
  const url = URL.createObjectURL(
    new Blob([csv],{type:"text/csv;charset=utf-8"})
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "MyWallet-registro.csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

render();

if ("serviceWorker" in navigator && location.protocol==="https:") {
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("./sw.js").catch(()=>{});
  });
}