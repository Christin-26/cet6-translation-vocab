/* ============================================================
   CET-6 翻译高频词库 · 交互脚本
   ============================================================ */
(function () {
  'use strict';

  var D = window.CET6 || {};
  var UNITS = D.units || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };

  /* ---------------- 主题 ---------------- */
  var THEMES = [
    { g: "浅色", list: [
      ["paper", "素纸", "#f7f5f0", "#925952"],
      ["ink", "墨白", "#f7f7f6", "#4a4a52"],
      ["jade", "青瓷", "#f3f6f4", "#477160"],
      ["mint", "薄荷", "#f1f8f4", "#3e735f"],
      ["sage", "苔绿", "#f4f7f1", "#5d7053"],
      ["sky", "天青", "#f3f7fb", "#4d6d8f"],
      ["mist", "雾蓝", "#f4f6f8", "#5b6a7a"],
      ["lavender", "薰衣草", "#f7f5fb", "#725ea0"],
      ["mauve", "藕荷", "#faf5f7", "#816275"],
      ["pink", "樱粉", "#fcf6f7", "#9b536e"],
      ["dousha", "豆沙", "#fbf5f3", "#8e5b4c"],
      ["cream", "奶棕", "#faf6f0", "#7d614c"],
      ["oat", "燕麦", "#f9f7f1", "#746a52"],
      ["lemon", "柠檬", "#fcfaf0", "#7a6b3c"],
      ["clay", "陶土", "#faf4ef", "#8c5e49"]
    ]},,
    { g: "深色", list: [
      ["dusk", "暮色", "#211e1b", "#c08a63"],
      ["midnight", "深蓝", "#171d28", "#7fa3c4"],
      ["graphite", "石墨", "#1b1b1c", "#a8a29a"],
      ["forest", "墨绿", "#16201c", "#7fa08a"]
    ]},,
    { g: "柔和撞色", list: [
      ["pop", "波普", "#fbf7ea", "#9c5252"],
      ["vapor", "蒸汽", "#1e1830", "#c98aa8"],
      ["neon", "霓虹", "#14161a", "#a8c46a"]
    ]}
  ];

  function buildThemePanel() {
    var panel = $('#themePanel');
    if (!panel) return;
    var html = '';
    THEMES.forEach(function (grp) {
      html += '<div class="tp-group">' + grp.g + '</div><div class="tp-grid">';
      grp.list.forEach(function (t) {
        html += '<button data-theme="' + t[0] + '"><i class="sw" style="background:linear-gradient(135deg,' +
          t[2] + ' 50%,' + t[3] + ' 50%)"></i>' + t[1] + '</button>';
      });
      html += '</div>';
    });
    panel.innerHTML = html;
  }

  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('cet6.theme', t); } catch (e) {}
    $$('.tp-grid button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-theme') === t);
    });
  }

  function initTheme() {
    buildThemePanel();
    var saved = null;
    try { saved = localStorage.getItem('cet6.theme'); } catch (e) {}
    if (!saved) {
      saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'midnight' : 'paper';
    }
    applyTheme(saved);

    var btn = $('#themeBtn');
    var panel = $('#themePanel');
    if (btn && panel) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        panel.classList.toggle('open');
      });
      document.addEventListener('click', function () { panel.classList.remove('open'); });
      panel.addEventListener('click', function (e) {
        e.stopPropagation();
        var b = e.target.closest('.tp-grid button');
        if (!b) return;
        applyTheme(b.getAttribute('data-theme'));
        panel.classList.remove('open');
      });
    }
  }

  /* ---------------- 已掌握 ---------------- */
  var DONE_KEY = 'cet6.done.v3';
  var done = {};
  try { done = JSON.parse(localStorage.getItem(DONE_KEY) || '{}') || {}; } catch (e) { done = {}; }
  function saveDone() {
    try { localStorage.setItem(DONE_KEY, JSON.stringify(done)); } catch (e) {}
  }
  function kOf(it) { return it[0] + '|' + it[1]; }

  /* ---------------- 收藏与笔记 ---------------- */
  var FAV_KEY = 'cet6.favs.v1';
  var NOTE_KEY = 'cet6.notes.v1';
  var MEMO_KEY = 'cet6.memo.v1';
  var favs = {}, notes = {};
  try { favs = JSON.parse(localStorage.getItem(FAV_KEY) || '{}') || {}; } catch (e) {}
  try { notes = JSON.parse(localStorage.getItem(NOTE_KEY) || '{}') || {}; } catch (e) {}
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) {} }
  function saveNotes() { try { localStorage.setItem(NOTE_KEY, JSON.stringify(notes)); } catch (e) {} }
  function countFavs() { return Object.keys(favs).filter(function (k) { return favs[k]; }).length; }
  function countNotes() { return Object.keys(notes).filter(function (k) { return notes[k] && notes[k].trim(); }).length; }

  /* 全量索引：key -> {it, unit} */
  var INDEX = {};
  UNITS.forEach(function (u) {
    u.groups.forEach(function (g) {
      g.items.forEach(function (it) { INDEX[kOf(it)] = { it: it, u: u }; });
    });
  });

  /* ---------------- 拆分解析 ---------------- */
  /* it[4] = [["词","释义"], ...]，只收录多词词组里的难点词 */
  function brkHTML(it, compact) {
    var bk = it[4] || [];
    if (!bk.length) return '';
    return '<div class="brk' + (compact ? ' compact' : '') + '">' +
      bk.map(function (b) {
        return '<span class="bp"><b>' + esc(b[0]) + '</b>' + esc(b[1]) + '</span>';
      }).join('') + '</div>';
  }

  /* ---------------- 渲染：词卡 ---------------- */
  function cardHTML(it) {
    var cn = it[0], en = it[1], ex = it[2] || '', yr = it[3] || '';
    var k = kOf(it);
    var fav = !!favs[k];
    var nt = (notes[k] || '').trim();
    var cls = 'card' + (done[k] ? ' done' : '') + (fav ? ' fav' : '') + (nt ? ' hasnote' : '');
    return '<article class="' + cls + '" data-k="' + esc(k) + '"' +
      ' data-t="' + esc((cn + ' ' + en + ' ' + ex).toLowerCase()) + '">' +
      '<div class="r1"><span class="cn">' + esc(cn) + '</span>' +
      (yr ? '<span class="yr">' + esc(yr) + '</span>' : '') +
      '<span class="tools">' +
        '<button class="ct' + (fav ? ' on' : '') + '" data-act="fav" title="收藏">' +
          (fav ? '★' : '☆') + '</button>' +
        '<button class="ct' + (nt ? ' on' : '') + '" data-act="note" title="笔记">✎</button>' +
      '</span></div>' +
      '<div class="en">' + esc(en) + '</div>' +
      (ex ? '<div class="ex">' + esc(ex) + '</div>' : '') +
      brkHTML(it, true) +
      (nt ? '<div class="note-line clip">' + esc(nt) + '</div>' : '') +
      '</article>';
  }

  function refreshCard(k) {
    var fav = !!favs[k];
    var nt = (notes[k] || '').trim();
    $$('.card').forEach(function (el) {
      if (el.getAttribute('data-k') !== k) return;
      el.classList.toggle('fav', fav);
      el.classList.toggle('hasnote', !!nt);
      var fb = el.querySelector('.ct[data-act="fav"]');
      if (fb) { fb.classList.toggle('on', fav); fb.textContent = fav ? '★' : '☆'; }
      var nb = el.querySelector('.ct[data-act="note"]');
      if (nb) nb.classList.toggle('on', !!nt);
      var line = el.querySelector('.note-line');
      if (nt) {
        if (!line) {
          line = document.createElement('div');
          line.className = 'note-line clip';
          el.appendChild(line);
        }
        line.textContent = nt;
      } else if (line) {
        line.parentNode.removeChild(line);
      }
    });
  }

  function bindCards(root) {
    $$('.card', root).forEach(function (el) {
      el.addEventListener('click', function (e) {
        var tool = e.target.closest('.ct');
        if (tool) {
          e.stopPropagation();
          var k = el.getAttribute('data-k');
          var rec = INDEX[k];
          if (!rec) return;
          if (tool.getAttribute('data-act') === 'fav') {
            if (favs[k]) delete favs[k]; else favs[k] = 1;
            saveFavs(); refreshCard(k);
          } else {
            openNote(k, rec.it[0], rec.it[1]);
          }
          return;
        }
        var key = el.getAttribute('data-k');
        if (done[key]) { delete done[key]; el.classList.remove('done'); }
        else { done[key] = 1; el.classList.add('done'); }
        saveDone();
        if (document.body.classList.contains('quiz')) el.classList.toggle('reveal');
        updateProgress();
      });
    });
  }

  function updateProgress() {
    var box = $('#progress');
    if (!box) return;
    var total = parseInt(box.getAttribute('data-total') || '0', 10);
    if (!total) return;
    var n = 0;
    $$('.card').forEach(function (el) { if (el.classList.contains('done')) n++; });
    box.textContent = '已掌握 ' + n + ' / ' + total;
  }

  /* ---------------- 笔记编辑器 ---------------- */
  function openNote(k, cn, en, onClose) {
    var m = $('#modal');
    if (!m) return;
    m.innerHTML = '<div class="qbox">' +
      '<div class="qhead"><span class="t">笔记</span>' +
        '<button class="x" id="ntClose" aria-label="关闭">×</button></div>' +
      '<div class="qbody">' +
        '<div style="font-size:19px;font-weight:700;font-family:var(--font-serif);line-height:1.4">' +
          esc(cn) + '</div>' +
        '<div style="font-size:13px;color:var(--teal);margin-top:4px">' + esc(en) + '</div>' +
        '<textarea class="nta" id="ntTa" placeholder="记点什么：易错点、固定搭配、联想记忆、自己造个句子…"></textarea>' +
        '<div class="nta-foot"><span id="ntLen">0 字</span><span>⌘ / Ctrl + Enter 保存</span></div>' +
        '<div class="qact">' +
          '<button class="btn" id="ntDel">删除</button>' +
          '<button class="btn primary" id="ntSave">保存</button>' +
        '</div>' +
      '</div></div>';
    m.classList.add('open');
    document.body.style.overflow = 'hidden';

    var ta = $('#ntTa');
    ta.value = notes[k] || '';
    function len() { $('#ntLen').textContent = ta.value.length + ' 字'; }
    len();
    ta.focus();
    ta.addEventListener('input', len);
    ta.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); doSave(); }
    });

    function close() {
      m.classList.remove('open');
      document.body.style.overflow = '';
      if (typeof onClose === 'function') onClose();
    }
    function doSave() {
      var v = ta.value.trim();
      if (v) notes[k] = v; else delete notes[k];
      saveNotes(); refreshCard(k); close();
      if ($('#mine')) renderMine();
    }
    function doDel() {
      delete notes[k];
      saveNotes(); refreshCard(k); close();
      if ($('#mine')) renderMine();
    }
    $('#ntClose').onclick = close;
    $('#ntSave').onclick = doSave;
    $('#ntDel').onclick = doDel;
  }

  /* ---------------- 我的（收藏 / 笔记） ---------------- */
  var mineTab = 'fav';

  function renderMine() {
    var host = $('#mine');
    if (!host) return;

    var favKeys = Object.keys(favs).filter(function (k) { return favs[k] && INDEX[k]; });
    var noteKeys = Object.keys(notes).filter(function (k) {
      return notes[k] && notes[k].trim() && INDEX[k];
    });
    var doneN = Object.keys(done).filter(function (k) { return done[k]; }).length;
    var totalAll = Object.keys(INDEX).length;

    function row(k, mode) {
      var rec = INDEX[k], it = rec.it;
      var nt = (notes[k] || '').trim();
      return '<div class="mitem" data-k="' + esc(k) + '">' +
        '<div class="body">' +
          '<div class="cn">' + esc(it[0]) + '</div>' +
          '<div class="en">' + esc(it[1]) + '</div>' +
          (mode === 'note' && nt ? '<div class="nt">' + esc(nt) + '</div>' : '') +
          '<div class="from">单元 ' + rec.u.no + ' · ' + esc(rec.u.title) + '</div>' +
        '</div>' +
        '<div class="acts">' +
          '<button data-do="note" title="编辑笔记">✎</button>' +
          (mode === 'note'
            ? '<button data-do="delnote" title="删除笔记">✕</button>'
            : '<button data-do="unfav" title="取消收藏">★</button>') +
        '</div>' +
      '</div>';
    }

    /* 工具条常驻：空的时候置灰，让用户知道有这两个功能 */
    var favTools = '<div class="mtools">' +
      (favKeys.length
        ? '<button class="btn primary" id="favQuiz">拼写测试 · ' + favKeys.length + ' 词</button>' +
          '<a class="btn" href="drill.html?favs=1">逐个刷收藏 →</a>'
        : '<button class="btn primary" id="favQuiz" disabled>拼写测试</button>' +
          '<span class="btn" aria-disabled="true" style="opacity:.5;cursor:default">逐个刷收藏</span>') +
      '</div>';
    var noteTools = '<div class="mtools">' +
      (noteKeys.length
        ? '<a class="btn" href="drill.html?notes=1">逐个刷有笔记的词 →</a>'
        : '<span class="btn" aria-disabled="true" style="opacity:.5;cursor:default">对照笔记刷词</span>') +
      '</div>';

    var favHTML = favTools + (favKeys.length
      ? '<div class="mlist">' + favKeys.map(function (k) { return row(k, 'fav'); }).join('') + '</div>'
      : '<div class="empty"><b>还没有收藏</b>在词条卡片右上角点 ☆ 就能收藏，方便集中复习。</div>');

    var noteHTML = noteTools + (noteKeys.length
      ? '<div class="mlist">' + noteKeys.map(function (k) { return row(k, 'note'); }).join('') + '</div>'
      : '<div class="empty"><b>还没有笔记</b>在词条卡片上点 ✎，写下易错点、搭配或自己造的句子。</div>');

    var memo = '';
    try { memo = localStorage.getItem(MEMO_KEY) || ''; } catch (e) {}

    host.innerHTML =
      '<div class="mystat">' +
        '<div><b>' + doneN + '</b><span>已掌握 / ' + totalAll + '</span></div>' +
        '<div><b>' + favKeys.length + '</b><span>收藏词条</span></div>' +
        '<div><b>' + noteKeys.length + '</b><span>条笔记</span></div>' +
      '</div>' +
      '<div class="tabs">' +
        '<button class="tab' + (mineTab === 'fav' ? ' on' : '') + '" data-tab="fav">收藏夹' +
          '<span class="c">' + favKeys.length + '</span></button>' +
        '<button class="tab' + (mineTab === 'note' ? ' on' : '') + '" data-tab="note">笔记本' +
          '<span class="c">' + noteKeys.length + '</span></button>' +
        '<button class="tab' + (mineTab === 'memo' ? ' on' : '') + '" data-tab="memo">随手记</button>' +
      '</div>' +
      '<div id="paneFav"' + (mineTab === 'fav' ? '' : ' style="display:none"') + '>' + favHTML + '</div>' +
      '<div id="paneNote"' + (mineTab === 'note' ? '' : ' style="display:none"') + '>' + noteHTML + '</div>' +
      '<div id="paneMemo"' + (mineTab === 'memo' ? '' : ' style="display:none"') + '>' +
        '<textarea class="memo" id="memoBox" placeholder="随手记：今天错的题、刚学的搭配、想背的句子…">' +
          esc(memo) + '</textarea>' +
        '<div class="memo-tip" id="memoTip">输入后自动保存到本机</div>' +
      '</div>';

    /* 标签切换 */
    $$('.tab', host).forEach(function (t) {
      t.onclick = function () {
        mineTab = t.getAttribute('data-tab');
        $$('.tab', host).forEach(function (x) { x.classList.toggle('on', x === t); });
        ['fav', 'note', 'memo'].forEach(function (n) {
          var p = $('#pane' + n.charAt(0).toUpperCase() + n.slice(1));
          if (p) p.style.display = (n === mineTab) ? '' : 'none';
        });
      };
    });

    /* 收藏夹拼写测试 */
    var fq = $('#favQuiz');
    if (fq) {
      fq.onclick = function () {
        startQuiz(favKeys.map(function (k) { return INDEX[k].it; }), '收藏夹 · 拼写');
      };
    }

    /* 列表操作 */
    $$('.mitem', host).forEach(function (el) {
      var k = el.getAttribute('data-k');
      $$('.acts button', el).forEach(function (b) {
        b.onclick = function () {
          var act = b.getAttribute('data-do');
          if (act === 'note') { openNote(k, INDEX[k].it[0], INDEX[k].it[1]); return; }
          if (act === 'unfav') { delete favs[k]; saveFavs(); }
          if (act === 'delnote') { delete notes[k]; saveNotes(); }
          renderMine();
        };
      });
    });

    /* 随手记 */
    var mb = $('#memoBox');
    if (mb) {
      var timer = null;
      mb.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          try { localStorage.setItem(MEMO_KEY, mb.value); } catch (e) {}
          var tip = $('#memoTip');
          if (tip) { tip.textContent = '已保存 · ' + mb.value.length + ' 字'; }
        }, 400);
      });
    }
  }

  /* ---------------- 单元页 ---------------- */
  function renderUnit(unit) {
    var host = $('#app');
    if (!host || !unit) return;
    var total = 0, html = '';
    unit.groups.forEach(function (g, gi) {
      total += g.items.length;
      html += '<div class="grp" id="g' + gi + '"><div class="grp-h">' +
        '<h3>' + esc(g.name) + '</h3><span class="n">' + g.items.length + ' 条</span>' +
        '<button class="gq" data-g="' + gi + '">测这组</button>' +
        '<a class="gq drill" href="drill.html?unit=' + esc(unit.id) + '&g=' + gi + '">刷这组</a>' +
        '</div>' +
        '<div class="cards">' + g.items.map(function (it) { return cardHTML(it); }).join('') + '</div></div>';
    });
    host.innerHTML = html;
    bindCards(host);

    var box = $('#progress');
    if (box) { box.setAttribute('data-total', total); updateProgress(); }

    /* 整单元测试 */
    var all = [];
    unit.groups.forEach(function (g) { all = all.concat(g.items); });
    var ub = $('#unitQuiz');
    if (ub) ub.addEventListener('click', function () { startQuiz(pick(all, 20), unit.title); });

    /* 分组测试 */
    $$('.gq', host).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var g = unit.groups[parseInt(b.getAttribute('data-g'), 10)];
        startQuiz(pick(g.items, 20), g.name);
      });
    });

    /* 单元内搜索 */
    var q = $('#q');
    if (q) {
      q.addEventListener('input', function () {
        var kw = q.value.trim().toLowerCase();
        $$('.card', host).forEach(function (el) {
          el.style.display = (!kw || el.getAttribute('data-t').indexOf(kw) > -1) ? '' : 'none';
        });
        $$('.grp', host).forEach(function (g) {
          var vis = $$('.card', g).some(function (el) { return el.style.display !== 'none'; });
          g.style.display = vis ? '' : 'none';
        });
      });
    }

    /* 自测模式 */
    var qb = $('#quizMode');
    if (qb) {
      qb.addEventListener('click', function () {
        document.body.classList.toggle('quiz');
        qb.classList.toggle('primary');
      });
    }
  }

  function pick(arr, n) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return n && a.length > n ? a.slice(0, n) : a;
  }

  /* ---------------- 拼写测试 ---------------- */
  var Q = null;

  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[.,;:!?"\u201c\u201d]/g, '')
      .replace(/[()\[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function answerSet(en) {
    var set = {};
    function add(v) { var n = norm(v); if (n) set[n] = 1; }
    var parts = en.split(/\s+\/\s+|\s*;\s*/);
    parts.forEach(function (p) {
      add(p);
      add(p.replace(/\([^)]*\)/g, ''));
    });
    add(en);
    add(en.replace(/\([^)]*\)/g, ''));
    if (parts.length === 1 && en.indexOf(', ') > -1) {
      en.split(/,\s+/).forEach(add);
    }
    return Object.keys(set);
  }

  function startQuiz(items, name) {
    if (!items || !items.length) return;
    /* res[i] = { ok: null 未答 / true 对 / false 错, val: 上次输入 }
       计分全部从 res 现算，重拼与回退都不会重复计数 */
    Q = {
      list: items, i: 0, name: name || '拼写测试',
      res: items.map(function () { return { ok: null, val: '' }; })
    };
    var m = $('#modal');
    if (m) m.classList.add('open');
    document.body.style.overflow = 'hidden';
    renderQ();
  }

  function closeQuiz() {
    var m = $('#modal');
    if (m) m.classList.remove('open');
    document.body.style.overflow = '';
    Q = null;
  }

  function qStats() {
    var right = 0, wrong = [];
    Q.res.forEach(function (r, i) {
      if (r.ok === true) right++;
      else if (r.ok === false) wrong.push(Q.list[i]);
    });
    return { right: right, wrong: wrong };
  }

  function renderQ() {
    var m = $('#modal');
    if (!m || !Q) return;
    if (Q.i >= Q.list.length) { renderResult(); return; }
    if (Q.i < 0) Q.i = 0;

    var it = Q.list[Q.i], r = Q.res[Q.i];
    var answered = Q.res.filter(function (x) { return x.ok !== null; }).length;
    var pct = (answered / Q.list.length * 100).toFixed(0);
    var last = Q.i + 1 >= Q.list.length;

    var fbHTML = '', mainBtn = '';
    var inpCls = 'qinput', inpDis = '';
    if (r.ok === true) {
      inpCls += ' right'; inpDis = ' disabled';
      fbHTML = '<span class="ok">✓ 正确</span>';
      mainBtn = '<button class="btn primary" id="qNext">' + (last ? '看结果' : '下一题 →') + '</button>';
    } else if (r.ok === false) {
      inpCls += ' wrong'; inpDis = ' disabled';
      fbHTML = '<span class="no">✗ 再试一次</span><br><code>正确答案：' + esc(it[1]) + '</code>';
      mainBtn = '<button class="btn primary" id="qRetry">↻ 重新拼写</button>' +
                '<button class="btn" id="qNext">' + (last ? '看结果' : '下一题 →') + '</button>';
    } else {
      fbHTML = '<span class="qfbidle">想不起拼写可以先看例句提示</span>';
      mainBtn = '<button class="btn primary" id="qOk">提交</button>';
    }

    m.innerHTML =
      '<div class="qbox">' +
        '<div class="qhead">' +
          (Q.i > 0 ? '<button class="qprev" id="qPrev" aria-label="上一题">←</button>' : '<span class="qprev-ph"></span>') +
          '<span class="t">' + esc(Q.name) + '</span>' +
          '<span class="p">' + (Q.i + 1) + ' / ' + Q.list.length + '</span>' +
          '<button class="x" id="qClose" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="qbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="qbody">' +
          '<div class="qcn">' + esc(it[0]) + '</div>' +
          '<div class="qhint" id="qHint"></div>' +
          '<input class="' + inpCls + '" id="qIn" value="' + esc(r.val) + '"' + inpDis +
            ' autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="输入英文…">' +
          '<div class="qfb" id="qFb">' + fbHTML + '</div>' +
          '<div class="qact' + (mainBtn.indexOf('id="qRetry"') > -1 ? ' multi' : '') + '">' +
            (r.ok === null ? '<button class="btn ghost" id="qHintBtn">看提示</button>' : '') +
            mainBtn +
          '</div>' +
        '</div>' +
      '</div>';

    $('#qClose').onclick = closeQuiz;
    var pv = $('#qPrev');
    if (pv) pv.onclick = prevQ;
    var hb = $('#qHintBtn');
    if (hb) hb.onclick = function () {
      $('#qHint').textContent = it[2] ? it[2] : '（这条没有例句）';
    };
    var okb = $('#qOk');
    if (okb) okb.onclick = submitQ;
    var nb = $('#qNext');
    if (nb) nb.onclick = nextQ;
    var rb = $('#qRetry');
    if (rb) rb.onclick = retryQ;

    var inp = $('#qIn');
    if (!inp.disabled) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); submitQ(); }
      });
    } else if (nb) {
      nb.focus();
    }
  }

  function submitQ() {
    if (!Q) return;
    var r = Q.res[Q.i];
    if (r.ok !== null) return;
    var it = Q.list[Q.i];
    var val = $('#qIn').value.trim();
    r.val = val;
    r.ok = answerSet(it[1]).indexOf(norm(val)) > -1;
    renderQ();
  }

  /* 重新拼写：清掉本题判定，原输入保留供修改 */
  function retryQ() {
    if (!Q) return;
    Q.res[Q.i].ok = null;
    renderQ();
  }

  function nextQ() {
    if (!Q) return;
    Q.i++;
    renderQ();
  }

  function prevQ() {
    if (!Q) return;
    Q.i--;
    renderQ();
  }

  function renderResult() {
    var m = $('#modal');
    if (!m || !Q) return;
    var total = Q.list.length;
    var st = qStats();
    var right = st.right, wrong = st.wrong;
    var unanswered = total - right - wrong.length;
    var rate = Math.round(right / total * 100);
    var msg = rate >= 90 ? '这一组基本稳了，可以进下一组。'
      : rate >= 70 ? '大部分记住了，错的这几条抄一遍。'
      : rate >= 50 ? '一半左右，建议再过一遍卡片再来。'
      : '先回卡片读两遍，别硬背。';

    var wrongHTML = '';
    if (wrong.length || unanswered) {
      wrongHTML = '<div class="qwrong">' +
        wrong.map(function (it) {
          return '<div class="it"><b>' + esc(it[0]) + '</b><span>' + esc(it[1]) + '</span></div>';
        }).join('') +
        (unanswered ? '<div class="it"><b>未作答 ' + unanswered + ' 题</b><span>可回上一题补答</span></div>' : '') +
        '</div>';
    }

    m.innerHTML =
      '<div class="qbox"><div class="qdone">' +
        '<div class="score">' + right + '<small> / ' + total + '</small></div>' +
        '<div class="msg">' + msg + '</div>' +
        wrongHTML +
        '<div class="qact">' +
          (wrong.length ? '<button class="btn primary" id="qAgain">只练错题</button>' : '') +
          '<button class="btn" id="qRestart">再来一组</button>' +
          '<button class="btn ghost" id="qEnd">关闭</button>' +
        '</div>' +
      '</div></div>';

    $('#qEnd').onclick = closeQuiz;
    $('#qRestart').onclick = function () {
      startQuiz(pick(Q.list, 20), Q.name);
    };
    if ($('#qAgain')) {
      $('#qAgain').onclick = function () {
        var w = wrong.slice();
        startQuiz(w, Q.name + ' · 错题');
      };
    }
  }

  /* ---------------- 首页 ---------------- */
  function renderIndex() {
    var box = $('#idx');
    if (!box) return;
    var total = 0;
    var cards = UNITS.map(function (u) {
      var n = 0;
      u.groups.forEach(function (g) { n += g.items.length; });
      total += n;
      var isAff = u.id === 'affairs', isFolk = u.id === 'folk';
      var href = isAff ? 'affairs.html' : (isFolk ? 'folkways.html' : 'unit-' + u.no + '.html');
      var nm = isAff ? '时政热点专题' : (isFolk ? '传统民俗专题' : u.title);
      var ct = isAff ? ((D.affairsTopics || []).length) + ' 个热点 · '
        : (isFolk ? ((D.folkTopics || []).length) + ' 个专题 · ' : n + ' 条 · ');
      return '<a href="' + href + '"><div class="num">' + u.no + '</div>' +
        '<div class="nm">' + esc(nm) + '</div>' +
        '<div class="ct">' + ct + esc(u.en) + '</div>' +
        '<span class="pg">进入 →</span></a>';
    });
    var tools = [
      ['verbs', '10', '高级动词升级表', (D.verbs || []).length + ' 组'],
      ['patterns', '11', '万能句式', '23 句'],
      ['forecast', '12', '12 月预测专题', '9 个方向'],
      ['plan', '13', '真题年表与计划', '2013—2026'],
      ['quiz', '14', '跨单元混合测验', '随机抽题 · 可选范围'],
      ['drill', '15', '逐个刷词', '一次一个 · 先想再翻'],
      ['exam', '16', '历年真题汇总', ((D.exams || []).length) + ' 套 · 可直接练习'],
      ['mine', '★', '我的收藏与笔记', '收藏夹 · 笔记本']
    ];
    cards = cards.concat(tools.map(function (t) {
      return '<a href="' + t[0] + '.html"><div class="num">' + t[1] + '</div>' +
        '<div class="nm">' + t[2] + '</div><div class="ct">' + t[3] + '</div>' +
        '<span class="pg">进入 →</span></a>';
    }));
    box.innerHTML = cards.join('');

    var mAll = $('#mAll');
    if (mAll) mAll.textContent = total;

    /* 全局搜索 */
    var input = $('#q');
    var out = $('#results');
    if (input && out) {
      var flat = [];
      UNITS.forEach(function (u) {
        u.groups.forEach(function (g) {
          g.items.forEach(function (it) {
            /* s：搜索索引，含单元名与分组名，这样搜「非遗」「科技」也能命中整类 */
            flat.push({
              u: u.no, t: u.title, it: it,
              s: (u.title + ' ' + g.name + ' ' + it[0] + ' ' + it[1] + ' ' + (it[2] || '')).toLowerCase()
            });
          });
        });
      });
      input.addEventListener('input', function () {
        var kw = input.value.trim().toLowerCase();
        if (!kw) { out.innerHTML = ''; return; }
        var hit = flat.filter(function (o) { return o.s.indexOf(kw) > -1; });
        var show = hit.slice(0, 60);
        out.innerHTML = show.map(function (o) {
          return '<div class="res"><span class="u">' + o.u + '</span>' +
            '<span class="c">' + esc(o.it[0]) + '</span>' +
            '<span class="e">' + esc(o.it[1]) + '</span></div>';
        }).join('') + (hit.length > 60
          ? '<div class="more">还有 ' + (hit.length - 60) + ' 条，缩小关键词看看</div>' : '')
          || '<div class="more">没有匹配的词条</div>';
      });
    }
  }

  /* ---------------- 动词页 ---------------- */
  function renderVerbs() {
    var tb = $('#vtBody');
    if (tb) {
      tb.innerHTML = (D.verbs || []).map(function (v) {
        return '<tr><td>' + esc(v[0]) + '</td><td>' + esc(v[1]) + '</td><td>' + esc(v[2]) + '</td></tr>';
      }).join('');
    }

    /* 按主体分类 */
    var vg = $('#vgBox');
    if (vg) {
      vg.innerHTML = (D.verbGroups || []).map(function (g) {
        return '<div class="vgrp">' +
          '<div class="vgrp-h"><h3>' + esc(g.name) + '</h3>' +
            '<span class="ven">' + esc(g.en) + '</span>' +
            '<span class="n">' + g.items.length + ' 条</span></div>' +
          '<p class="vdesc">' + esc(g.desc) + '</p>' +
          '<table class="vt"><thead><tr><th>中文</th><th>英文搭配</th><th>例句</th></tr></thead><tbody>' +
            g.items.map(function (v) {
              return '<tr><td class="cn">' + esc(v[0]) + '</td>' +
                '<td class="en">' + esc(v[1]) + '</td>' +
                '<td class="ex">' + esc(v[2]) + '</td></tr>';
            }).join('') +
          '</tbody></table></div>';
      }).join('');
    }
  }

  /* ---------------- 句式页 ---------------- */
  function renderPatterns() {
    var host = $('#app');
    if (!host) return;
    host.innerHTML = (D.sentences || []).map(function (g, gi) {
      return '<div class="grp"><div class="grp-h"><h3>' + esc(g.name) + '</h3>' +
        '<span class="n">' + g.items.length + ' 条</span></div><div class="cards">' +
        g.items.map(function (it) {
          return '<article class="card"><div class="r1"><span class="cn">' + esc(it[0]) +
            '</span></div><div class="en">' + esc(it[1]) + '</div></article>';
        }).join('') + '</div></div>';
    }).join('');
  }

  /* ---------------- 预测页 ---------------- */
  function renderForecast() {
    var box = $('#tpBox');
    if (!box) return;
    box.innerHTML = (D.topics || []).map(function (t) {
      return '<div class="tp"><span class="tag ' + (t.hot ? '' : 'g') + '">' + esc(t.tag) + '</span>' +
        '<h4 class="serif">' + esc(t.title) + '</h4><p>' + esc(t.desc) + '</p>' +
        '<div class="kw">' + t.kw.map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('') +
        '</div></div>';
    }).join('');
  }

  /* ---------------- 年表与计划页 ---------------- */
  function renderPlan() {
    var tl = $('#tlBox');
    if (tl) {
      tl.innerHTML = (D.timeline || []).map(function (t) {
        return '<div class="tl-i"><b>' + esc(t[0]) + '</b>' + esc(t[1]) +
          '　<span>' + esc(t[2]) + '</span></div>';
      }).join('');
    }
    var pl = $('#planBox');
    if (pl) {
      pl.innerHTML = (D.plan || []).map(function (p) {
        return '<div class="day"><b>' + esc(p[0]) + '</b><strong>' + esc(p[1]) +
          '</strong><p>' + esc(p[2]) + '</p></div>';
      }).join('');
    }
  }

  /* ---------------- 混合测验页 ---------------- */
  function renderQuizPage() {
    var chips = $('#unitChips');
    if (!chips) return;

    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('cet6.mixsel') || 'null'); } catch (e) {}
    var sel = {};
    UNITS.forEach(function (u) { sel[u.id] = saved ? !!saved[u.id] : true; });

    var count = 20;
    var countBox = $('#countChips');

    function draw() {
      chips.innerHTML = UNITS.map(function (u) {
        var n = u.groups.reduce(function (a, g) { return a + g.items.length; }, 0);
        return '<button class="chip' + (sel[u.id] ? ' on' : '') + '" data-id="' + u.id + '">' +
          esc(u.title) + '<b>' + n + '</b></button>';
      }).join('');

      var units = UNITS.filter(function (u) { return sel[u.id]; });
      var total = units.reduce(function (a, u) {
        return a + u.groups.reduce(function (b, g) { return b + g.items.length; }, 0);
      }, 0);
      var n = count ? Math.min(count, total) : total;

      var info = $('#setupInfo');
      if (info) {
        info.textContent = units.length
          ? '已选 ' + units.length + ' 个单元 · 共 ' + total + ' 条 · 本次抽取 ' + n + ' 题'
          : '至少选择一个单元';
      }
      var sb = $('#startMixed');
      if (sb) sb.disabled = !units.length;
    }

    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b || !b.getAttribute('data-id')) return;
      var id = b.getAttribute('data-id');
      sel[id] = !sel[id];
      draw();
    });

    if ($('#selAll')) $('#selAll').onclick = function () {
      UNITS.forEach(function (u) { sel[u.id] = true; }); draw();
    };
    if ($('#selNone')) $('#selNone').onclick = function () {
      UNITS.forEach(function (u) { sel[u.id] = false; }); draw();
    };

    if (countBox) {
      countBox.addEventListener('click', function (e) {
        var b = e.target.closest('.chip');
        if (!b) return;
        count = parseInt(b.getAttribute('data-n'), 10);
        $$('.chip', countBox).forEach(function (x) { x.classList.toggle('on', x === b); });
        draw();
      });
    }

    var start = $('#startMixed');
    if (start) {
      start.onclick = function () {
        var units = UNITS.filter(function (u) { return sel[u.id]; });
        if (!units.length) return;
        try { localStorage.setItem('cet6.mixsel', JSON.stringify(sel)); } catch (e) {}
        var all = [];
        units.forEach(function (u) {
          u.groups.forEach(function (g) { all = all.concat(g.items); });
        });
        var n = count ? Math.min(count, all.length) : all.length;
        startQuiz(pick(all, n), '混合测验 · ' + units.length + ' 个单元');
      };
    }

    draw();
  }

  /* ---------------- 刷词页 ---------------- */
  function qs() {
    var q = {};
    try {
      (location.search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
        if (!kv) return;
        var p = kv.split('=');
        q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
      });
    } catch (e) {}
    return q;
  }

  function buildDrill() {
    var q = qs();
    var list = [], title = '刷词', sub = '', key = 'all';

    if (q.favs) {
      key = 'favs';
      Object.keys(favs).forEach(function (k) {
        if (favs[k] && INDEX[k]) list.push({ it: INDEX[k].it, u: INDEX[k].u, g: '' });
      });
      title = '刷收藏';
      sub = '收藏夹 · ' + list.length + ' 条';
    } else if (q.notes) {
      key = 'notes';
      Object.keys(notes).forEach(function (k) {
        if (notes[k] && notes[k].trim() && INDEX[k]) list.push({ it: INDEX[k].it, u: INDEX[k].u, g: '' });
      });
      title = '刷笔记';
      sub = '笔记本 · ' + list.length + ' 条';
    } else if (q.unit) {
      var u = UNITS.filter(function (x) { return x.id === q.unit; })[0];
      if (u) {
        key = 'u:' + u.id;
        if (q.g !== undefined && q.g !== '') {
          var gi = parseInt(q.g, 10);
          var g = u.groups[gi];
          if (g) {
            key += ':g' + gi;
            g.items.forEach(function (it) { list.push({ it: it, u: u, g: g.name }); });
            title = g.name;
            sub = u.title + ' · ' + list.length + ' 条';
          }
        } else {
          u.groups.forEach(function (gg) {
            gg.items.forEach(function (it) { list.push({ it: it, u: u, g: gg.name }); });
          });
          title = u.title;
          sub = '单元 ' + u.no + ' · ' + u.groups.length + ' 组 · ' + list.length + ' 条';
        }
      }
    } else {
      /* 没带参数：全库兜底 */
      key = 'all';
      UNITS.forEach(function (u) {
        u.groups.forEach(function (g) {
          g.items.forEach(function (it) { list.push({ it: it, u: u, g: g.name }); });
        });
      });
      title = '全库刷词';
      sub = '9 个单元 · ' + list.length + ' 条 · 建议按单元刷更有针对性';
    }
    return { list: list, title: title, sub: sub, key: key };
  }

  function renderDrill() {
    var host = $('#drill');
    if (!host) return;
    var src = buildDrill();

    if (!src.list.length) {
      host.innerHTML = '<div class="empty"><b>这里还没有词条</b>' +
        '收藏夹是空的，或者这个单元还没内容。先回目录挑一个单元。</div>';
      return;
    }

    var sbt = $('#dSub');
    if (sbt) sbt.textContent = src.sub;
    try { document.title = src.title + ' · 逐个刷词 · CET-6 翻译词库'; } catch (e) {}

    var POS_KEY = 'cet6.drill.pos.' + src.key;
    var list = src.list;
    var order = list.map(function (x, i) { return i; });
    var pos = 0, flipped = false, onlyTodo = false;

    try {
      var saved = parseInt(localStorage.getItem(POS_KEY) || '0', 10);
      if (saved > 0 && saved < order.length) pos = saved;
    } catch (e) {}

    function savePos() { try { localStorage.setItem(POS_KEY, String(pos)); } catch (e) {} }
    function cur() { return list[order[pos]]; }

    function rebuildOrder() {
      var keepKey = order[pos] !== undefined ? list[order[pos]].it[0] + '|' + list[order[pos]].it[1] : null;
      order = [];
      list.forEach(function (x, i) {
        if (onlyTodo && done[kOf(x.it)]) return;
        order.push(i);
      });
      if (!order.length) { onlyTodo = false; order = list.map(function (x, i) { return i; }); }
      pos = 0;
      if (keepKey) {
        var f = order.filter(function (i) { return list[i].it[0] + '|' + list[i].it[1] === keepKey; })[0];
        if (f !== undefined) pos = order.indexOf(f);
      }
    }

    function doneCount() {
      var n = 0;
      list.forEach(function (x) { if (done[kOf(x.it)]) n++; });
      return n;
    }

    function draw() {
      var c = cur();
      if (!c) return;
      var it = c.it;
      var k = kOf(it);
      var fav = !!favs[k];
      var dn = !!done[k];
      var nt = (notes[k] || '').trim();
      var pct = Math.round((pos + 1) / order.length * 100);

      host.innerHTML =
        '<div class="dprog"><i style="width:' + pct + '%"></i></div>' +
        '<div class="dbar">' +
          '<span class="dn"><b>' + (pos + 1) + '</b> / ' + order.length + '</span>' +
          '<span class="ds">已掌握 ' + doneCount() + ' / ' + list.length + '</span>' +
        '</div>' +
        '<article class="dcard' + (dn ? ' done' : '') + '">' +
          '<div class="dcard-h">' +
            '<span class="dtag">' + esc(c.u.no ? '单元 ' + c.u.no : '收藏') +
              (c.g ? ' · ' + esc(c.g) : '') + '</span>' +
            (it[3] ? '<span class="dyr">' + esc(it[3]) + '</span>' : '') +
          '</div>' +
          '<div class="dcn">' + esc(it[0]) + '</div>' +
          '<div class="dreveal' + (flipped ? ' on' : '') + '">' +
            '<div class="den">' + esc(it[1]) + '</div>' +
            (it[2] ? '<div class="dex">' + esc(it[2]) + '</div>' : '') +
            brkHTML(it) +
            (nt ? '<div class="dnote">✎ ' + esc(nt) + '</div>' : '') +
          '</div>' +
          (flipped ? '' : '<div class="dmask" id="dMask">先想一下，再点「显示答案」</div>') +
        '</article>' +
        '<div class="dact">' +
          '<button class="btn" id="dPrev"' + (pos === 0 ? ' disabled' : '') + '>← 上一个</button>' +
          '<button class="btn primary" id="dFlip">' + (flipped ? '遮住答案' : '显示答案') + '</button>' +
          '<button class="btn" id="dNext"' + (pos >= order.length - 1 ? ' disabled' : '') + '>下一个 →</button>' +
        '</div>' +
        '<div class="dtools">' +
          '<button class="dbtn' + (fav ? ' on' : '') + '" id="dFav">' + (fav ? '★ 已收藏' : '☆ 收藏') + '</button>' +
          '<button class="dbtn' + (nt ? ' on' : '') + '" id="dNote">✎ 笔记</button>' +
          '<button class="dbtn' + (dn ? ' on' : '') + '" id="dDone">' + (dn ? '✓ 已掌握' : '标记已掌握') + '</button>' +
          '<button class="dbtn' + (onlyTodo ? ' on' : '') + '" id="dTodo">只看未掌握</button>' +
          '<button class="dbtn" id="dShuffle">随机顺序</button>' +
        '</div>' +
        '<div class="dtip">键盘：← → 切换 · 空格 显示答案 · Enter 标记已掌握 · F 收藏 · N 笔记</div>';

      var mask = $('#dMask');
      if (mask) mask.onclick = function () { flipped = true; draw(); };
      $('#dPrev').onclick = function () { go(-1); };
      $('#dNext').onclick = function () { go(1); };
      $('#dFlip').onclick = function () { flipped = !flipped; draw(); };
      $('#dFav').onclick = function () {
        if (favs[k]) delete favs[k]; else favs[k] = 1;
        saveFavs(); draw();
      };
      $('#dNote').onclick = function () { openNote(k, it[0], it[1], draw); };
      $('#dDone').onclick = function () {
        if (done[k]) delete done[k]; else done[k] = 1;
        saveDone(); draw();
      };
      $('#dTodo').onclick = function () { onlyTodo = !onlyTodo; rebuildOrder(); flipped = false; draw(); };
      $('#dShuffle').onclick = function () {
        for (var i = order.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = order[i]; order[i] = order[j]; order[j] = t;
        }
        pos = 0; flipped = false; savePos(); draw();
      };
    }

    function go(step) {
      var n = pos + step;
      if (n < 0 || n >= order.length) return;
      pos = n; flipped = false; savePos(); draw();
    }

    document.addEventListener('keydown', function (e) {
      if ($('#modal') && $('#modal').classList.contains('open')) return;
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); flipped = !flipped; draw(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var k = kOf(cur().it);
        if (done[k]) delete done[k]; else done[k] = 1;
        saveDone(); go(1);
      } else if (e.key === 'f' || e.key === 'F') {
        var k2 = kOf(cur().it);
        if (favs[k2]) delete favs[k2]; else favs[k2] = 1;
        saveFavs(); draw();
      } else if (e.key === 'n' || e.key === 'N') {
        var c = cur();
        openNote(kOf(c.it), c.it[0], c.it[1], draw);
      }
    });

    draw();
  }

  /* ---------------- 历年真题汇总 ---------------- */
  var EX = D.exams || [];
  var EXKEY = 'cet6.examDone.v1';
  function exDone() {
    try { return JSON.parse(localStorage.getItem(EXKEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveExDone(o) { try { localStorage.setItem(EXKEY, JSON.stringify(o)); } catch (e) {} }

  function renderExam() {
    var box = $('#examList');
    if (!box) return;
    var years = [], cats = [];
    EX.forEach(function (e) {
      if (years.indexOf(e.year) < 0) years.push(e.year);
      if (cats.indexOf(e.cat) < 0) cats.push(e.cat);
    });
    var f = $('#examFilter');
    if (f) {
      f.innerHTML = '<select id="exYear"><option value="">全部年份</option>' +
        years.map(function (y) { return '<option value="' + esc(y) + '">' + esc(y) + '</option>'; }).join('') +
        '</select><select id="exCat"><option value="">全部主题</option>' +
        cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') +
        '</select><input id="exKw" placeholder="搜索主题或关键词…" autocomplete="off">';
    }
    function draw() {
      var done = exDone();
      var yEl = $('#exYear'), cEl = $('#exCat'), kEl = $('#exKw');
      var yv = yEl ? yEl.value : '', cv = cEl ? cEl.value : '';
      var kw = kEl ? kEl.value.trim().toLowerCase() : '';
      var list = EX.filter(function (e) {
        if (yv && e.year !== yv) return false;
        if (cv && e.cat !== cv) return false;
        if (kw && (e.topic + ' ' + e.cat + ' ' + e.zh).toLowerCase().indexOf(kw) < 0) return false;
        return true;
      });
      box.innerHTML = list.map(function (e) {
        var st = done[e.id]
          ? '<span class="ex-state ok">已练 ' + esc(done[e.id]) + '</span>'
          : '<span class="ex-state">未练</span>';
        return '<div class="exam-card" data-id="' + esc(e.id) + '">' +
          '<div class="exam-head"><span class="ex-year">' + esc(e.year) + '</span>' +
          '<span class="ex-set">' + esc(e.set) + '</span>' + st + '</div>' +
          '<h3>' + esc(e.topic) + '</h3>' +
          '<div class="exam-meta">' + esc(e.cat) + ' · ' + e.points.length + ' 个关键表达</div>' +
          '<p class="exam-zh">' + esc(e.zh) + '</p>' +
          '<div class="exam-acts"><button class="btn primary ex-practice">开始练习</button>' +
          '<button class="btn ex-reveal">查看参考译文</button></div>' +
          '<div class="exam-answer" hidden><div class="exam-en">' + esc(e.en) + '</div>' +
          '<ul class="exam-points">' + e.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
          '</div>';
      }).join('') || '<div class="empty"><b>没有匹配的真题</b>换个年份或关键词试试。</div>';
      var p = $('#examProgress');
      if (p) p.textContent = '已练 ' + Object.keys(done).length + ' / ' + EX.length;
    }
    [['exYear', 'change'], ['exCat', 'change'], ['exKw', 'input']].forEach(function (pair) {
      var el = $('#' + pair[0]);
      if (el) el.addEventListener(pair[1], draw);
    });
    box.addEventListener('click', function (ev) {
      var card = ev.target.closest ? ev.target.closest('.exam-card') : null;
      if (!card) return;
      var e = EX.filter(function (x) { return x.id === card.getAttribute('data-id'); })[0];
      if (!e) return;
      if (ev.target.classList.contains('ex-reveal')) {
        var a = $('.exam-answer', card);
        if (a) { a.hidden = !a.hidden; ev.target.textContent = a.hidden ? '查看参考译文' : '收起译文'; }
      } else if (ev.target.classList.contains('ex-practice')) {
        openExam(e, draw);
      }
    });
    var r = $('#examRandom');
    if (r) r.onclick = function () { openExam(EX[Math.floor(Math.random() * EX.length)], draw); };
    var idx = $('#examIndex'), disc = $('#examDisclaimer');
    if (idx) {
      idx.innerHTML = '<h2 class="exam-index-t">历年翻译主题索引（2013—2026）</h2>' +
        '<div class="exam-index">' + (D.examIndex || []).map(function (x) {
          return '<div class="ei-row"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>';
        }).join('') + '</div>';
    }
    if (disc) disc.textContent = D.examNote || '';
    draw();
  }

  function openExam(e, after) {
    var m = $('#modal');
    if (!m) return;
    var done = exDone();
    m.innerHTML = '<div class="mq"><button class="mq-x" id="exClose">×</button>' +
      '<div class="ex-year">' + esc(e.year) + ' · ' + esc(e.set) + '</div>' +
      '<h2>' + esc(e.topic) + '</h2><p class="ex-prompt">' + esc(e.zh) + '</p>' +
      '<textarea id="exText" class="ex-area" placeholder="在这里写下你的英文译文…"></textarea>' +
      '<div class="ex-btns"><button class="btn primary" id="exSubmit">提交并对照</button>' +
      '<button class="btn" id="exPeek">直接看译文</button></div>' +
      '<div id="exResult" class="ex-result" hidden></div></div>';
    m.classList.add('open');
    document.body.style.overflow = 'hidden';
    function close() {
      m.classList.remove('open'); document.body.style.overflow = '';
      if (after) after();
    }
    $('#exClose').onclick = close;
    function result() {
      var r = $('#exResult');
      if (!r) return;
      var txt = $('#exText') ? $('#exText').value : '';
      r.innerHTML = '<div class="ex-ans-t">参考译文（本站编写，非官方答案）</div>' +
        '<div class="exam-en">' + esc(e.en) + '</div>' +
        '<div class="ex-ans-t">关键表达</div><ul class="exam-points">' +
        e.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        '<div class="ex-rate">自评：<button class="btn" data-r="满意">满意</button>' +
        '<button class="btn" data-r="一般">一般</button><button class="btn" data-r="待改进">待改进</button></div>' +
        '<div class="ex-tip">' + (txt.trim() ? '你的译文已保留在输入框，可逐句对照修改。' : '建议先自己写一遍再看译文。') + '</div>';
      r.hidden = false;
      $$('[data-r]', r).forEach(function (b) {
        b.onclick = function () {
          var rating = b.getAttribute('data-r');
          done[e.id] = rating; saveExDone(done);
          b.parentNode.innerHTML = '<span class="ex-state ok">已记录：' + esc(rating) + '</span>';
        };
      });
    }
    $('#exSubmit').onclick = result;
    $('#exPeek').onclick = result;
  }

  /* ---------------- 时政热点专题 ---------------- */
  var AFF = D.affairsTopics || [];
  var AFFUNIT = UNITS.filter(function (u) { return u.id === 'affairs'; })[0];

  function affCount(t) {
    if (!AFFUNIT) return 0;
    var g = AFFUNIT.groups.filter(function (x) { return x.name === t.group; })[0];
    return g ? g.items.length : 0;
  }

  function renderAffairs() {
    var box = $('#affairsList');
    if (!box) return;
    box.innerHTML = '<div class="affairs-grid">' + AFF.map(function (t) {
      return '<a class="affairs-card" href="topic.html?t=' + encodeURIComponent(t.id) + '">' +
        '<div class="af-top"><span class="af-no">' + esc(t.no) + '</span>' +
        '<span class="af-tag">' + esc(t.tag) + '</span></div>' +
        '<h3>' + esc(t.title) + '</h3><div class="af-en">' + esc(t.en) + '</div>' +
        '<p>' + esc(t.desc) + '</p>' +
        '<div class="af-meta"><span>' + esc(t.year) + '</span><span>' + affCount(t) + ' 条核心词</span></div>' +
        '<div class="af-bg">' + esc(t.bg[0]) + '</div>' +
        '<span class="af-go">进入专题 →</span></a>';
    }).join('') + '</div>';
    var r = $('#topicRandom');
    if (r) r.onclick = function () {
      var t = AFF[Math.floor(Math.random() * AFF.length)];
      if (t) location.href = 'topic.html?t=' + encodeURIComponent(t.id);
    };
  }

  function renderTopic() {
    var t = null, id = '';
    try { id = new URLSearchParams(location.search).get('t') || ''; } catch (e) {}
    t = AFF.filter(function (x) { return x.id === id; })[0] || AFF[0];
    if (!t || !AFFUNIT) return;
    try { document.title = t.title + ' · 时政热点专题 · CET-6 翻译词库'; } catch (e) {}

    var gi = -1;
    AFFUNIT.groups.forEach(function (g, i) { if (g.name === t.group) gi = i; });
    var g = AFFUNIT.groups[gi];
    if (!g) return;

    var noEl = $('#tpNo'), tiEl = $('#tpTitle'), enEl = $('#tpEn'), deEl = $('#tpDesc');
    if (noEl) noEl.textContent = '热点 ' + t.no;
    if (tiEl) tiEl.textContent = t.title;
    if (enEl) enEl.textContent = t.en;
    if (deEl) deEl.textContent = t.desc;

    var acts = $('#tpActs');
    if (acts) {
      acts.innerHTML = '<a class="btn primary" href="drill.html?unit=affairs&g=' + gi + '">逐个刷词 ' + g.items.length + ' 条</a>' +
        '<button class="btn" id="tpQuiz">拼写测试 · 随机 20</button>' +
        '<button class="btn" id="tpMask">遮住英文自测</button>' +
        '<a class="btn" href="affairs.html">全部热点专题 →</a>' +
        '<span class="btn ghost" id="progress" data-total="0">已掌握 0 / 0</span>';
    }

    var bg = $('#topicBg');
    if (bg) {
      bg.innerHTML = '<div class="tp-box"><h2>背景速览</h2><ol class="tp-bg">' +
        t.bg.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') +
        '</ol><div class="tp-src">表述依据：' + esc(t.src) + '</div></div>';
    }

    var words = $('#topicWords');
    if (words) {
      words.innerHTML = '<h2 class="tp-h">核心词条 <span>' + g.items.length + ' 条</span></h2>' +
        '<div class="cards" id="tpCards">' + g.items.map(function (it) { return cardHTML(it); }).join('') + '</div>';
      bindCards($('#tpCards'));
    }

    var ex = $('#topicExams');
    if (ex) {
      ex.innerHTML = '<h2 class="tp-h">真题线索</h2><div class="tp-exams">' +
        t.exams.map(function (x) { return '<a href="exam.html">' + esc(x) + '</a>'; }).join('') +
        '</div><p class="tp-tip">点开后到真题汇总页按年份筛选练习。</p>';
    }

    var box = $('#progress');
    if (box) { box.setAttribute('data-total', g.items.length); updateProgress(); }
    var qb = $('#tpQuiz');
    if (qb) qb.onclick = function () { startQuiz(pick(g.items, 20), t.title); };
    var mb = $('#tpMask');
    if (mb) mb.onclick = function () {
      document.body.classList.toggle('quiz');
      mb.classList.toggle('primary');
    };
  }

  /* ---------------- 传统民俗专题 ---------------- */
  var FOLK = D.folkTopics || [];
  var FOLKUNIT = UNITS.filter(function (u) { return u.id === 'folk'; })[0];

  /* 按中文名在全库找词条，用于把已有相关词关联进专题 */
  function findByCN(cn) {
    var hit = null;
    UNITS.forEach(function (u) {
      u.groups.forEach(function (g) {
        g.items.forEach(function (it) { if (it[0] === cn && !hit) hit = it; });
      });
    });
    return hit;
  }
  function folkItems(t) {
    var list = [], seen = {};
    if (FOLKUNIT && t.group) {
      var g = FOLKUNIT.groups.filter(function (x) { return x.name === t.group; })[0];
      if (g) g.items.forEach(function (it) { if (!seen[it[0]]) { seen[it[0]] = 1; list.push(it); } });
    }
    (t.linked || []).forEach(function (cn) {
      var it = findByCN(cn);
      if (it && !seen[cn]) { seen[cn] = 1; list.push(it); }
    });
    return list;
  }
  function folkGI(t) {
    var gi = -1;
    if (FOLKUNIT) FOLKUNIT.groups.forEach(function (g, i) { if (g.name === t.group) gi = i; });
    return gi;
  }

  function renderFolkways() {
    var box = $('#folkList');
    if (!box) return;
    box.innerHTML = '<div class="affairs-grid">' + FOLK.map(function (t) {
      return '<a class="affairs-card" href="folktopic.html?t=' + encodeURIComponent(t.id) + '">' +
        '<div class="af-top"><span class="af-no">' + esc(t.no) + '</span>' +
        '<span class="af-tag">' + esc(t.tag) + '</span></div>' +
        '<h3>' + esc(t.title) + '</h3><div class="af-en">' + esc(t.en) + '</div>' +
        '<p>' + esc(t.desc) + '</p>' +
        '<div class="af-meta"><span>' + esc(t.year) + '</span><span>' + folkItems(t).length + ' 条词条</span></div>' +
        '<div class="af-bg">' + esc(t.bg[0]) + '</div>' +
        '<span class="af-go">进入专题 →</span></a>';
    }).join('') + '</div>';
    var r = $('#folkRandom');
    if (r) r.onclick = function () {
      var t = FOLK[Math.floor(Math.random() * FOLK.length)];
      if (t) location.href = 'folktopic.html?t=' + encodeURIComponent(t.id);
    };
  }

  function renderFolktopic() {
    var t = null, id = '';
    try { id = new URLSearchParams(location.search).get('t') || ''; } catch (e) {}
    t = FOLK.filter(function (x) { return x.id === id; })[0] || FOLK[0];
    if (!t || !FOLKUNIT) return;
    try { document.title = t.title + ' · 传统民俗专题 · CET-6 翻译词库'; } catch (e) {}

    var items = folkItems(t), gi = folkGI(t);
    var noEl = $('#tpNo'), tiEl = $('#tpTitle'), enEl = $('#tpEn'), deEl = $('#tpDesc');
    if (noEl) noEl.textContent = '民俗 ' + t.no;
    if (tiEl) tiEl.textContent = t.title;
    if (enEl) enEl.textContent = t.en;
    if (deEl) deEl.textContent = t.desc;

    var acts = $('#tpActs');
    if (acts) {
      var g = FOLKUNIT.groups[gi];
      acts.innerHTML = (g && gi >= 0 ? '<a class="btn primary" href="drill.html?unit=folk&g=' + gi + '">逐个刷词 ' + g.items.length + ' 条</a>' : '') +
        '<button class="btn" id="tpQuiz">拼写测试 · 随机 20</button>' +
        '<button class="btn" id="tpMask">遮住英文自测</button>' +
        '<a class="btn" href="folkways.html">全部民俗专题 →</a>' +
        '<span class="btn ghost" id="progress" data-total="0">已掌握 0 / 0</span>';
    }

    var bg = $('#topicBg');
    if (bg) {
      bg.innerHTML = '<div class="tp-box"><h2>民俗速览</h2><ol class="tp-bg">' +
        t.bg.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') +
        '</ol><div class="tp-src">表述依据：' + esc(t.src) + '</div></div>';
    }

    var words = $('#topicWords');
    if (words) {
      words.innerHTML = '<h2 class="tp-h">核心词条 <span>' + items.length + ' 条（含已有相关词）</span></h2>' +
        '<div class="cards" id="tpCards">' + items.map(function (it) { return cardHTML(it); }).join('') + '</div>';
      bindCards($('#tpCards'));
    }

    var ex = $('#topicExams');
    if (ex) {
      ex.innerHTML = '<h2 class="tp-h">真题线索</h2><div class="tp-exams">' +
        t.exams.map(function (x) { return '<a href="exam.html">' + esc(x) + '</a>'; }).join('') +
        '</div><p class="tp-tip">点开后到真题汇总页按年份筛选练习。</p>';
    }

    var box = $('#progress');
    if (box) { box.setAttribute('data-total', items.length); updateProgress(); }
    var qb = $('#tpQuiz');
    if (qb) qb.onclick = function () { startQuiz(pick(items, 20), t.title); };
    var mb = $('#tpMask');
    if (mb) mb.onclick = function () {
      document.body.classList.toggle('quiz');
      mb.classList.toggle('primary');
    };
  }

  /* ---------------- 返回上一页 ----------------
     从站内跳进来的，退回上一页；直接打开或站外来的，回目录。 */
  function initBack() {
    $$('a.back[data-back]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var ref = '';
        try { ref = document.referrer || ''; } catch (err) {}
        var sameSite = false;
        if (ref) {
          try { sameSite = new URL(ref, location.href).origin === location.origin; } catch (err) {}
        }
        if (sameSite) {
          e.preventDefault();
          window.history.back();
        }
      });
    });
  }

  /* ---------------- 返回顶部 ---------------- */
  function initTop() {
    var b = $('#totop');
    if (!b) return;
    b.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('scroll', function () {
      b.classList.toggle('show', window.scrollY > 600);
    }, { passive: true });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    initTheme();
    initBack();
    initTop();
    var page = document.body.getAttribute('data-page');
    var unitId = document.body.getAttribute('data-unit');

    if (page === 'index') renderIndex();
    if (page === 'unit') {
      var u = UNITS.filter(function (x) { return x.id === unitId; })[0];
      renderUnit(u);
    }
    if (page === 'verbs') renderVerbs();
    if (page === 'patterns') renderPatterns();
    if (page === 'forecast') renderForecast();
    if (page === 'plan') renderPlan();
    if (page === 'quiz') renderQuizPage();
    if (page === 'mine') renderMine();
    if (page === 'drill') renderDrill();
    if (page === 'exam') renderExam();
    if (page === 'affairs') renderAffairs();
    if (page === 'topic') renderTopic();
    if (page === 'folkways') renderFolkways();
    if (page === 'folktopic') renderFolktopic();

    /* ESC 关闭弹窗 */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('#modal') && $('#modal').classList.contains('open')) closeQuiz();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
