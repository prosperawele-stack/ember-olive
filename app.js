const MENU = {
  Starters: [['Charred Flatbread', 'Garlic oil, za\u2019atar, whipped feta', 9], ['Grilled Halloumi', 'Honey, thyme, lemon', 11], ['Smoky Aubergine', 'Tahini, pomegranate, mint', 10]],
  Mains: [['Wood-Fired Sea Bream', 'Fennel, olives, blistered tomato', 26], ['Lamb Shoulder', 'Harissa, herbed couscous', 28], ['Wild Mushroom Orzo', 'Parmesan, thyme, brown butter', 21]],
  Desserts: [['Olive Oil Cake', 'Orange blossom cream', 9], ['Baklava', 'Pistachio, warm honey', 8], ['Chocolate Tahini Tart', 'Sea salt', 10]],
};
const $ = (id) => document.getElementById(id);
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

// ---- menu ----
function showMenu(cat) {
  $('tabs').replaceChildren(...Object.keys(MENU).map((c) => {
    const b = make('button', c, 'tab'); b.setAttribute('aria-pressed', c === cat); b.onclick = () => showMenu(c); return b;
  }));
  $('items').replaceChildren(...MENU[cat].map(([n, d, p]) => {
    const row = make('div', null, 'item'), left = make('div');
    left.append(make('h3', n), make('p', d)); row.append(left, make('div', '$' + p, 'price')); return row;
  }));
}
showMenu('Starters');

// ---- form setup ----
['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'].forEach((t) => $('time').append(new Option(t, t)));
for (let i = 1; i <= 10; i++) $('size').append(new Option(i + (i === 1 ? ' guest' : ' guests'), i));
$('size').value = '2';
$('date').min = new Date().toISOString().slice(0, 10);

// ---- submit to the backend ----
$('form').onsubmit = async (e) => {
  e.preventDefault();
  $('go').disabled = true; $('msg').className = 'msg'; $('msg').textContent = 'Sending\u2026';
  const body = Object.fromEntries(['name', 'email', 'phone', 'size', 'date', 'time', 'note'].map((k) => [k, $(k).value]));
  try {
    const res = await fetch('/api/reservations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    localStorage.setItem('booking', JSON.stringify(data));
    $('form').reset(); $('size').value = '2';
    $('msg').textContent = 'Request sent. You\u2019ll get an email once it\u2019s confirmed.';
    checkStatus();
  } catch (err) {
    $('msg').className = 'msg err'; $('msg').textContent = err.message || 'Could not send. Please call us.';
  }
  $('go').disabled = false;
};

// ---- guest status check (polls every 10s) ----
async function checkStatus() {
  const saved = JSON.parse(localStorage.getItem('booking') || 'null');
  if (!saved) return;
  try {
    const res = await fetch(`/api/reservations/${saved.id}?code=${saved.code}`);
    if (!res.ok) return localStorage.removeItem('booking');
    const r = await res.json(), ok = r.status === 'confirmed', box = $('status');
    box.hidden = false; box.className = 'status' + (ok ? ' ok' : '');
    box.textContent = `${r.date} at ${r.time}, party of ${r.size}: ` + (ok ? 'Confirmed. See you then!' : 'Pending. We\u2019ll confirm soon.');
  } catch { /* offline: try again next tick */ }
}
checkStatus(); setInterval(checkStatus, 10000);
