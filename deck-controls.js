/* 播放控制：控制列、講者視窗、頁面總覽、自動播放。只在現場播放時出現，不影響 PDF 匯出。 */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (q.has('still') || q.has('video') || q.has('bare')) return;
  const deck = window.__beatdeck;
  const list = deck.list();
  const pages = []; // { start, end, title, chapter }
  list.forEach((b, i) => {
    if (b.step > 1) { pages[pages.length - 1].end = i; return; }
    pages.push({ start: i, end: i, chapter: b.chapter });
  });
  const TITLES = ['封面', '雙邊需求', '13 站路線', '四個核心價值', '遊戲故事', '10 道關', '12/6 出發', '6 位玩家', '相思炭窯', '山上豆花', '樟山寺', '晨曦茶坊', '全部走完', '魯冰花關卡', '5 個目標對照', '店家合作率', '三題滿分 5.0', '868 個讚', '450 元值不值', '一張票的成本', '每月幾人打平', '未來展望', '結尾 QR code'];
  const pageOf = (i) => pages.findIndex((p) => i >= p.start && i <= p.end);
  const secs = (b) => { const c = (b.say.match(/[\u3400-\u9fff]/g) || []).length; const w = (b.say.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9.]+/g) || []).length; return Math.max(2.5, c / 3.6 + w / 2.5); };

  const css = document.createElement('style');
  css.textContent = `
#hud{display:none!important}
#wq-bar{position:fixed;left:50%;bottom:16px;transform:translate(-50%,16px);display:flex;gap:4px;align-items:center;padding:6px;border-radius:14px;background:rgba(14,26,22,.92);color:#fff;font:500 15px/1 "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:90;white-space:nowrap}
#wq-bar.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
#wq-bar button{font:inherit;color:inherit;background:none;border:0;border-radius:9px;min-height:40px;padding:0 13px;cursor:pointer}
#wq-bar button:hover{background:rgba(255,255,255,.14)}
#wq-bar button:focus-visible,#wq-all button:focus-visible{outline:3px solid #F6C453;outline-offset:-3px}
#wq-bar button.act{background:#F6C453;color:#16392F}
#wq-pos{padding:0 12px;font-variant-numeric:tabular-nums;color:#F6C453}
#wq-all,#wq-help{position:fixed;inset:0;background:rgba(14,26,22,.96);color:#fff;z-index:85;display:none;overflow:auto;padding:36px clamp(16px,5vw,72px) 96px;font:500 16px/1.5 "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif}
#wq-all.on,#wq-help.on{display:block}
#wq-all h2,#wq-help h2{font-size:24px;margin:0 0 18px}
#wq-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
#wq-grid button{font:inherit;text-align:left;color:#fff;background:rgba(255,255,255,.08);border:0;border-radius:10px;padding:12px 14px;cursor:pointer}
#wq-grid button:hover{background:rgba(255,255,255,.18)}
#wq-grid button.cur{background:#F6C453;color:#16392F}
#wq-grid b{margin-right:10px;font-variant-numeric:tabular-nums}
#wq-help dl{display:grid;grid-template-columns:max-content 1fr;gap:10px 28px;margin:0}
#wq-help dt{font-weight:700;color:#F6C453}#wq-help dd{margin:0}
body.wq-idle{cursor:none}`;
  document.head.appendChild(css);

  const el = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
  const bar = el('div', 'wq-bar', `
    <button data-a="prev">← 上一步</button><span id="wq-pos"></span><button data-a="next">下一步 →</button>
    <button data-a="replay">重播動畫</button><button data-a="auto">自動播放</button><button data-a="all">全部頁面</button>
    <button data-a="present">講者視窗</button><button data-a="full">全螢幕</button><button data-a="help">按鍵</button>`);
  const all = el('div', 'wq-all', '<h2>全部頁面</h2><div id="wq-grid"></div>');
  const help = el('div', 'wq-help', `<h2>按鍵</h2><dl>
    <dt>→　空白鍵　點畫面右側</dt><dd>下一步</dd><dt>←　點畫面左側</dt><dd>上一步</dd>
    <dt>Shift + → / ←</dt><dd>直接跳到下一頁／上一頁</dd><dt>數字 + Enter</dt><dd>跳到那一頁，例如 14 Enter</dd>
    <dt>R</dt><dd>重播這一步的動畫</dd><dt>A</dt><dd>自動播放／停止</dd><dt>G</dt><dd>全部頁面</dd>
    <dt>P</dt><dd>講者視窗：講稿、下一句、計時器</dd><dt>F</dt><dd>全螢幕</dd><dt>B</dt><dd>黑畫面</dd><dt>Esc</dt><dd>關閉這個視窗</dd></dl>`);
  const pos = document.getElementById('wq-pos');
  const grid = document.getElementById('wq-grid');
  pages.forEach((p, i) => { const b = document.createElement('button'); b.innerHTML = `<b>${i + 1}</b>${TITLES[i] || ''}`; b.onclick = () => { go(p.start); all.classList.remove('on'); }; grid.appendChild(b); });

  const go = (i) => { if (i >= 0 && i < list.length) { deck.goTo(i); sync(); } };
  const next = () => go(deck.current() + 1);
  const prev = () => go(deck.current() - 1);
  const jump = (d) => { const p = pageOf(deck.current()) + d; if (pages[p]) go(pages[p].start); };

  let auto = null;
  const stopAuto = () => { clearTimeout(auto); auto = null; bar.querySelector('[data-a=auto]').classList.remove('act'); bar.querySelector('[data-a=auto]').textContent = '自動播放'; };
  const plan = () => { clearTimeout(auto); const i = deck.current(); if (i >= list.length - 1) { stopAuto(); return; } auto = setTimeout(next, secs(list[i]) * 1000); };
  const toggleAuto = () => { if (auto) { stopAuto(); return; } const b = bar.querySelector('[data-a=auto]'); b.classList.add('act'); b.textContent = '停止自動播放'; plan(); };

  let win = null; let t0 = null;
  const present = () => {
    if (win && !win.closed) { win.focus(); return; }
    win = window.open('', 'wq-presenter', 'width=900,height=720');
    if (!win) { alert('瀏覽器擋住了講者視窗，請在網址列右側允許彈出視窗後再試一次。'); return; }
    win.document.open();
    win.document.write(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>講者視窗</title><style>
body{margin:0;background:#0E1A16;color:#fff;font:500 18px/1.6 "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;min-height:100vh;display:flex;flex-direction:column}
header{display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;padding:16px 24px;background:#16392F}
#t{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;margin-left:auto}#p{font-size:20px;color:#F6C453}
main{flex:1;padding:28px 24px;overflow:auto}#s{font-size:34px;line-height:1.6;font-weight:700}#n{margin-top:24px;color:#F6C453}#x{margin-top:28px;color:#A9BDB4;border-top:1px solid #2C4A40;padding-top:18px}
footer{display:flex;gap:10px;padding:16px 24px}button{font:inherit;color:#fff;background:#24493D;border:0;border-radius:10px;min-height:48px;padding:0 20px;cursor:pointer}#nx{flex:1;background:#F6C453;color:#16392F;font-weight:700}
</style></head><body><header><span id="p"></span><span id="t">00:00</span><button id="rt">重新計時</button></header><main><div id="s"></div><div id="n"></div><div id="x"></div></main><footer><button id="pv">← 上一步</button><button id="nx">下一步 →</button></footer></body></html>`);
    win.document.close();
    const g = (id) => win.document.getElementById(id);
    g('pv').onclick = prev; g('nx').onclick = next; g('rt').onclick = () => { t0 = Date.now(); };
    win.document.addEventListener('keydown', (e) => {
      if (['ArrowRight', ' ', 'PageDown', 'Enter', 'ArrowDown'].includes(e.key)) { e.preventDefault(); if (!e.repeat) next(); }
      else if (['ArrowLeft', 'PageUp', 'ArrowUp', 'Backspace'].includes(e.key)) { e.preventDefault(); if (!e.repeat) prev(); }
    });
    t0 = t0 || Date.now(); sync(true);
  };

  let last = -1;
  function sync(force) {
    const i = deck.current(); if (i < 0) return;
    if (i !== last || force) {
      const b = list[i]; const p = pageOf(i);
      const where = `第 ${p + 1} / ${pages.length} 頁` + (b.steps > 1 ? `・第 ${b.step} / ${b.steps} 步` : '');
      pos.textContent = where;
      [...grid.children].forEach((c, k) => c.classList.toggle('cur', k === p));
      if (win && !win.closed) {
        const g = (id) => win.document.getElementById(id);
        g('p').textContent = where; g('s').textContent = b.say; g('n').textContent = b.note ? `備註：${b.note}` : '';
        g('x').textContent = list[i + 1] ? `下一句：${list[i + 1].say}` : '最後一頁';
      }
      if (auto && i !== last) plan();
      last = i;
    }
    if (win && !win.closed && t0) { const s = Math.floor((Date.now() - t0) / 1000); win.document.getElementById('t').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  }
  setInterval(sync, 200);

  const acts = { prev, next, replay: () => deck.replay(), auto: toggleAuto, all: () => { help.classList.remove('on'); all.classList.toggle('on'); }, help: () => { all.classList.remove('on'); help.classList.toggle('on'); }, present,
    full: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } };
  bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; acts[b.dataset.a](); b.blur(); });

  let digits = ''; let dt = null;
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key; let used = true;
    if (/^\d$/.test(k)) { digits += k; clearTimeout(dt); dt = setTimeout(() => { digits = ''; }, 2500); }
    else if (k === 'Enter' && digits) { const p = pages[Number(digits) - 1]; digits = ''; if (p) go(p.start); }
    else if (k === 'Enter' && e.target.closest && e.target.closest('#wq-bar,#wq-all')) { e.stopImmediatePropagation(); return; }
    else if (e.shiftKey && k === 'ArrowRight') jump(1);
    else if (e.shiftKey && k === 'ArrowLeft') jump(-1);
    else if (/^r$/i.test(k)) acts.replay();
    else if (/^a$/i.test(k)) toggleAuto();
    else if (/^g$/i.test(k)) acts.all();
    else if (/^p$/i.test(k)) present();
    else if (k === '?' || k === '/') acts.help();
    else if (k === 'Escape') { all.classList.remove('on'); help.classList.remove('on'); }
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  let idle = null;
  const wake = () => { bar.classList.add('on'); document.body.classList.remove('wq-idle'); clearTimeout(idle); idle = setTimeout(() => { if (!bar.matches(':hover')) { bar.classList.remove('on'); document.body.classList.add('wq-idle'); } }, 2500); };
  window.addEventListener('mousemove', wake); wake();
})();
