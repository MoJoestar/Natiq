const $ = s => document.querySelector(s);
let wins = {};

function pos() {
  const w = screen.availWidth, h = screen.availHeight;
  const l = screen.availLeft || 0, t = screen.availTop || 0, hw = w >> 1;
  return {
    customer: [l, t, hw, h],
    employee: [l + hw, t, w - hw, h]
  };
}

function openRole(r) {
  const [l, t, w, h] = pos()[r];
  const x = window.open(
    `${r}.html?code=${A.code}`,
    `sb-${r}-${A.code}`,
    `popup=yes,left=${l},top=${t},width=${w},height=${h}`
  );
  if (x) wins[r] = x;
  return x;
}

function activate(code, fresh) {
  A.code = code;
  A.join('main');
  sessionStorage.setItem('mainCode', code);
  $('#code').style.display = '';
  $('#ac').textContent = code;
  $('#active').style.display = '';
  $('#start').style.display = 'none';
  $('#joinCard').style.display = 'none';

  if (fresh) {
    const r = JSON.parse(localStorage.getItem('recent') || '[]').filter(c => c !== code);
    r.unshift(code);
    localStorage.setItem('recent', JSON.stringify(r.slice(0, 8)));
    const ok = ['customer', 'employee'].map(openRole).every(Boolean);
    if (!ok) alert(L.t('start.alert'));
  }
}

$('#create').onclick = () => activate(A.newCode(), true);

$('#join').onclick = () => {
  const c = $('#joinCode').value.trim().toUpperCase();
  if (c.length === 6) {
    A.code = c;
    activate(c, false);
  }
};

document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openRole(b.dataset.open));

$('#end').onclick = () => {
  A.ch.postMessage({ t: 'end' });
  Object.values(wins).forEach(w => {
    try { w.close(); } catch (e) {}
  });
  sessionStorage.removeItem('mainCode');
  location.reload();
};

const m = sessionStorage.getItem('mainCode');
if (m) activate(m, false);

JSON.parse(localStorage.getItem('recent') || '[]').forEach(c => {
  const s = document.createElement('span');
  s.className = 'chip';
  s.dir = 'ltr';
  s.textContent = c;
  s.onclick = () => { $('#joinCode').value = c; };
  $('#recent').append(s);
});

async function test(c, txt) {
  try {
    const s = await navigator.mediaDevices.getUserMedia(c);
    s.getTracks().forEach(t => t.stop());
    $('#chk').textContent = L.t('chk.ok', { x: txt });
  } catch (e) {
    $('#chk').textContent = L.t('chk.fail', { x: txt, e: e.name });
  }
}

$('#tcam').onclick = () => test({ video: true }, L.t('chk.n.cam'));
$('#tmic').onclick = () => test({ audio: true }, L.t('chk.n.mic'));

// Optional tile pictures: put assets/tiles/start.jpg, join.jpg, recent.jpg (jpg, jpeg, png or webp). No file = plain color.
document.querySelectorAll('.tile[data-img]').forEach(t => {
  const ext = ['jpg', 'jpeg', 'png', 'webp'], name = t.dataset.img;
  const tryExt = i => {
    if (i >= ext.length) return;
    const url = 'assets/tiles/' + name + '.' + ext[i], im = new Image();
    im.onload = () => { t.style.backgroundImage = 'url(' + url + ')'; t.classList.add('has-img'); };
    im.onerror = () => tryExt(i + 1);
    im.src = url;
  };
  tryExt(0);
});
