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
    ['paper', '素纸'], ['ink', '墨白'], ['jade', '青瓷'],
    ['dusk', '暮色'], ['midnight', '深蓝']
  ];

  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('cet6.theme', t); } catch (e) {}
    $$('.themepanel button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-theme') === t);
    });
  }

  function initTheme() {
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
      panel.addEventListener('click', function (e) { e.stopPropagation(); });
    }
    $$('.themepanel button').forEach(function (b) {
      b.addEventListener('click', function () {
        applyTheme(b.getAttribute('data-theme'));
        if (panel) panel.classList.remove('open');
      });
    });
  }

  /* ---------------- 已掌握 ---------------- */
  var DONE_KEY = 'cet6.done.v3';
  var done = {};
  try { done = JSON.parse(localStorage.getItem(DONE_KEY) || '{}') || {}; } catch (e) { done = {}; }
  function saveDone() {
    try { localStorage.setItem(DONE_KEY, JSON.stringify(done)); } catch (e) {}
  }
  function kOf(it) { return it[0] + '|' + it[1]; }

  /* ---------------- 渲染：词卡 ---------------- */
  function cardHTML(it, unitId) {
    var cn = it[0], en = it[1], ex = it[2] || '', yr = it[3] || '';
    var k = kOf(it);
    return '<article class="card' + (done[k] ? ' done' : '') + '" data-k="' + esc(k) + '"' +
      ' data-t="' + esc((cn + ' ' + en + ' ' + ex).toLowerCase()) + '">' +
      '<div class="r1"><span class="cn">' + esc(cn) + '</span>' +
      (yr ? '<span class="yr">' + esc(yr) + '</span>' : '') + '</div>' +
      '<div class="en">' + esc(en) + '</div>' +
      (ex ? '<div class="ex">' + esc(ex) + '</div>' : '') +
      '</article>';
  }

  function bindCards(root) {
    $$('.card', root).forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.getAttribute('data-k');
        if (done[k]) { delete done[k]; el.classList.remove('done'); }
        else { done[k] = 1; el.classList.add('done'); }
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

  /* ---------------- 单元页 ---------------- */
  function renderUnit(unit) {
    var host = $('#app');
    if (!host || !unit) return;
    var total = 0, html = '';
    unit.groups.forEach(function (g, gi) {
      total += g.items.length;
      html += '<div class="grp" id="g' + gi + '"><div class="grp-h">' +
        '<h3>' + esc(g.name) + '</h3><span class="n">' + g.items.length + ' 条</span>' +
        '<button class="gq" data-g="' + gi + '">测这组</button></div>' +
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
    Q = { list: items, i: 0, right: 0, wrong: [], name: name || '拼写测试', answered: false };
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

  function renderQ() {
    var m = $('#modal');
    if (!m || !Q) return;
    if (Q.i >= Q.list.length) { renderResult(); return; }
    var it = Q.list[Q.i];
    var pct = (Q.i / Q.list.length * 100).toFixed(0);
    m.innerHTML =
      '<div class="qbox">' +
        '<div class="qhead">' +
          '<span class="t">' + esc(Q.name) + '</span>' +
          '<span class="p">' + (Q.i + 1) + ' / ' + Q.list.length + '</span>' +
          '<button class="x" id="qClose" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="qbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="qbody">' +
          '<div class="qcn">' + esc(it[0]) + '</div>' +
          '<div class="qhint" id="qHint"></div>' +
          '<input class="qinput" id="qIn" autocomplete="off" autocorrect="off" ' +
            'autocapitalize="off" spellcheck="false" placeholder="输入英文…">' +
          '<div class="qfb" id="qFb"></div>' +
          '<div class="qact">' +
            '<button class="btn ghost" id="qHintBtn">看提示</button>' +
            '<button class="btn primary" id="qOk">提交</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    Q.answered = false;
    var inp = $('#qIn');
    inp.focus();
    $('#qClose').onclick = closeQuiz;
    $('#qHintBtn').onclick = function () {
      $('#qHint').textContent = it[2] ? it[2] : '（这条没有例句）';
    };
    $('#qOk').onclick = submitQ;
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (Q.answered) nextQ(); else submitQ();
      }
    });
  }

  function submitQ() {
    if (!Q || Q.answered) return;
    var it = Q.list[Q.i];
    var val = $('#qIn').value.trim();
    var ok = answerSet(it[1]).indexOf(norm(val)) > -1;
    var inp = $('#qIn'), fb = $('#qFb');
    Q.answered = true;

    if (ok) {
      Q.right++;
      inp.classList.add('right');
      inp.disabled = true;
      fb.innerHTML = '<span class="ok">✓ 正确</span>';
    } else {
      Q.wrong.push(it);
      inp.classList.add('wrong');
      inp.disabled = true;
      fb.innerHTML = '<span class="no">✗ 正确答案</span><br><code>' + esc(it[1]) + '</code>';
    }
    var b = $('#qOk');
    b.textContent = (Q.i + 1 >= Q.list.length) ? '看结果' : '下一题';
    b.onclick = nextQ;
    b.focus();
  }

  function nextQ() {
    if (!Q) return;
    Q.i++;
    renderQ();
  }

  function renderResult() {
    var m = $('#modal');
    if (!m || !Q) return;
    var total = Q.list.length;
    var rate = Math.round(Q.right / total * 100);
    var msg = rate >= 90 ? '这一组基本稳了，可以进下一组。'
      : rate >= 70 ? '大部分记住了，错的这几条抄一遍。'
      : rate >= 50 ? '一半左右，建议再过一遍卡片再来。'
      : '先回卡片读两遍，别硬背。';

    var wrongHTML = '';
    if (Q.wrong.length) {
      wrongHTML = '<div class="qwrong">' + Q.wrong.map(function (it) {
        return '<div class="it"><b>' + esc(it[0]) + '</b><span>' + esc(it[1]) + '</span></div>';
      }).join('') + '</div>';
    }

    m.innerHTML =
      '<div class="qbox"><div class="qdone">' +
        '<div class="score">' + Q.right + '<small> / ' + total + '</small></div>' +
        '<div class="msg">' + msg + '</div>' +
        wrongHTML +
        '<div class="qact">' +
          (Q.wrong.length ? '<button class="btn primary" id="qAgain">只练错题</button>' : '') +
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
        var w = Q.wrong.slice();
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
      return '<a href="unit-' + u.no + '.html"><div class="num">' + u.no + '</div>' +
        '<div class="nm">' + esc(u.title) + '</div>' +
        '<div class="ct">' + n + ' 条 · ' + esc(u.en) + '</div>' +
        '<span class="pg">进入 →</span></a>';
    });
    var tools = [
      ['verbs', '10', '高级动词升级表', (D.verbs || []).length + ' 组'],
      ['patterns', '11', '万能句式', '23 句'],
      ['forecast', '12', '12 月预测专题', '9 个方向'],
      ['plan', '13', '真题年表与计划', '2013—2026'],
      ['quiz', '14', '跨单元混合测验', '随机抽题 · 可选范围']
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
            flat.push({ u: u.no, t: u.title, it: it });
          });
        });
      });
      input.addEventListener('input', function () {
        var kw = input.value.trim().toLowerCase();
        if (!kw) { out.innerHTML = ''; return; }
        var hit = flat.filter(function (o) {
          return (o.it[0] + ' ' + o.it[1] + ' ' + (o.it[2] || '')).toLowerCase().indexOf(kw) > -1;
        });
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
    if (!tb) return;
    tb.innerHTML = (D.verbs || []).map(function (v) {
      return '<tr><td>' + esc(v[0]) + '</td><td>' + esc(v[1]) + '</td><td>' + esc(v[2]) + '</td></tr>';
    }).join('');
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
