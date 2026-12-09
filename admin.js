const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('adminToken') || '';
let timer;

async function api(path, method = 'GET') {
  const res = await fetch('/api/admin/' + path, { method, headers: { 'x-admin-token': token } });
  if (res.status === 401) throw new Error('Wrong admin token.');
  return res.json();
}

async function refresh() {
  try {
    const list = await api('reservations');
    $('login').hidden = true; $('err').textContent = '';
    const box = $('list'); box.replaceChildren();
    if (!list.length) return (box.textContent = 'No reservations yet.');
    list.forEach((r) => {
      const row = document.createElement('div'); row.className = 'row';
      const info = document.createElement('div');
      info.textContent = `${r.date} ${r.time} · ${r.size} guests · ${r.name} · ${r.email}${r.phone ? ' · ' + r.phone : ''}${r.note ? ' · ' + r.note : ''}`;
      const acts = document.createElement('div'); acts.className = 'acts';
      const ok = r.status === 'confirmed';
      const c = document.createElement('button'); c.className = 'btn alt'; c.textContent = ok ? 'Confirmed' : 'Confirm'; c.disabled = ok;
      c.onclick = async () => {
        c.disabled = true;
        const out = await api(`reservations/${r.id}/confirm`, 'POST');
        if (out.notifyErrors?.length) alert('Confirmed, but a notification failed:\n' + out.notifyErrors.join('\n'));
        refresh();
      };
      const d = document.createElement('button'); d.className = 'btn alt'; d.textContent = 'Remove';
      d.onclick = async () => { if (confirm('Remove this reservation?')) { await api('reservations/' + r.id, 'DELETE'); refresh(); } };
      acts.append(c, d); row.append(info, acts); box.append(row);
    });
    clearInterval(timer); timer = setInterval(refresh, 15000);
  } catch (e) {
    $('login').hidden = false; $('err').textContent = e.message; sessionStorage.removeItem('adminToken');
  }
}
$('login').onsubmit = (e) => { e.preventDefault(); token = $('token').value; sessionStorage.setItem('adminToken', token); refresh(); };
if (token) refresh();
