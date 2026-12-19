/* Thời khóa biểu - Trường TH Lê Quý Đôn. Xem AGENTS.md để biết cấu trúc. */
(function () {
  'use strict';
  const R = window.TKBRules;
  const API = (window.TKB_CONFIG && window.TKB_CONFIG.API_URL || '').trim();
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } },
    sget(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    sset(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } },
  };

  const todayThu = (() => { const d = new Date().getDay(); return d >= 1 && d <= 5 ? d + 1 : 0; })();
  const pref = store.get('tkb-pref', {});
  const S = {
    db: null, ix: null, issues: [], issueCells: {},
    mode: pref.mode || 'lop', lop: pref.lop || '1A', gv: pref.gv || '', khoi: pref.khoi || 1,
    day: todayThu || 2, user: store.sget('tkb-user'), edit: false,
    dirty: new Set(), undo: [], swapFrom: null, forceSave: false, cellKey: null,
  };

  /* ---------- tiện ích ---------- */
  function subjClass(mon) {
    const m = (mon || '').toLowerCase();
    if (m === 'tiếng việt') return 'tv';
    if (m === 'toán') return 'toan';
    if (m === 'tiếng anh') return 'ta';
    if (m === 'khoa học' || m === 'tnxh') return 'kh';
    if (m === 'lsđl') return 'ls';
    if (m === 'âm nhạc' || m === 'mĩ thuật') return 'nt';
    if (m === 'gdtc') return 'td';
    if (m === 'tin học' || m === 'công nghệ') return 'tin';
    if (m === 'hđtn' || m === 'shdc') return 'hd';
    if (m === 'đạo đức') return 'dd';
    return 'tc';
  }
  const monLabel = mon => (mon === 'SHDC' ? 'Chào cờ (SHDC)' : mon);
  function gvName(id) {
    if (!id) return '';
    if (id === 'GVCN') return 'GVCN';
    const t = S.ix.gv[id]; return t ? t.name : id;
  }
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), ms || 3200);
  }
  function fmtDate(v, withTime) {
    if (!v) return '';
    const str = String(v);
    if (!/GMT|\d{4}-\d{2}-\d{2}T/.test(str)) return str;
    const d = new Date(str.replace(/\s*\(.*\)$/, ''));
    if (isNaN(d)) return str;
    const p = n => String(n).padStart(2, '0');
    const day = `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
    return withTime && (d.getHours() || d.getMinutes()) ? `${day} ${p(d.getHours())}:${p(d.getMinutes())}` : day;
  }
  function savePref() { store.set('tkb-pref', { mode: S.mode, lop: S.lop, gv: S.gv, khoi: S.khoi }); }

  /* ---------- dữ liệu ---------- */
  async function api(action, payload) {
    if (!API) throw new Error('Chưa cấu hình địa chỉ máy chủ dữ liệu (config.js).');
    let res;
    if (action === 'data') {
      res = await fetch(API + '?action=data&t=' + Date.now());
    } else {
      res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action }, payload || {})) });
    }
    if (!res.ok) throw new Error('Máy chủ dữ liệu trả lỗi ' + res.status + '.');
    const j = await res.json();
    if (j.error) throw new Error(j.error);
    return j;
  }

  function normalize(db) {
    db.tkb = db.tkb.filter(r => r.mon).map(r => ({ lop: String(r.lop), thu: +r.thu, buoi: r.buoi, tiet: +r.tiet, mon: String(r.mon), gv: String(r.gv) }));
    db.quota.forEach(q => (q.n = +q.n));
    db.classes.forEach(c => (c.grade = +c.grade));
    db.teachers.forEach(t => (t.group = +t.group));
    db.config = db.config || { thu5: [] };
    if (typeof db.config.thu5 === 'string') db.config.thu5 = db.config.thu5.split(/[,\s]+/).filter(Boolean);
    return db;
  }

  function setDB(db) {
    S.db = normalize(db);
    reindex();
    if (!S.ix.cls[S.lop]) S.lop = S.db.classes[0].id;
    if (!S.gv) S.gv = S.db.teachers[0] ? S.db.teachers[0].id : '';
    const m = S.db.meta || {};
    $('#term').textContent = 'Thời khóa biểu ' + (m.term || '').replace(/^H/, 'h') + (m.from_date ? ', áp dụng từ ' + fmtDate(m.from_date) : '');
    $('#updated').textContent = m.updated ? 'Cập nhật: ' + fmtDate(m.updated, true) : '';
    renderAll();
  }
  function reindex() {
    S.ix = R.index(S.db);
    S.issues = R.check(S.db);
    S.issueCells = {};
    S.issues.forEach(i => i.cells.forEach(k => { if (S.issueCells[k] !== 'loi') S.issueCells[k] = i.level; }));
  }

  async function load() {
    const cached = API ? store.get('tkb-cache', null) : null;
    if (cached) setDB(cached);
    try {
      let db;
      if (API) db = await api('data');
      if (API && db.classes && db.classes.length) $('#source').textContent = 'Dữ liệu: Google Sheet của trường';
      else {
        const r = await fetch('data/seed.json?t=' + Date.now()); db = await r.json();
        $('#source').textContent = 'Dữ liệu mẫu (chưa kết nối Google Sheet)';
      }
      if (API) store.set('tkb-cache', db);
      if (!S.dirty.size) setDB(JSON.parse(JSON.stringify(db)));
    } catch (e) {
      if (!cached) $('#main').innerHTML = `<div class="loading">Không mở được thời khóa biểu. ${esc(e.message)} Hãy tải lại trang.</div>`;
      else toast('Đang xem bản lưu trên máy. ' + e.message, 5000);
    }
  }

  /* ---------- bộ chọn ---------- */
  function teacherOptions() {
    const list = S.db.teachers.map(t => ({ id: t.id, name: t.name, sub: t.subject }));
    S.db.classes.forEach(c => list.push({ id: 'GVCN:' + c.id, name: c.gvcn, sub: 'GVCN ' + c.id }));
    return list;
  }
  function renderChoices() {
    document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
    const el = $('#choices');
    if (S.mode === 'lop') {
      let h = '';
      for (let g = 1; g <= 5; g++) {
        h += `<div class="row-k"><span class="k">Khối ${g}</span>` +
          S.db.classes.filter(c => c.grade === g).map(c => `<button class="chip" type="button" data-lop="${c.id}" aria-pressed="${c.id === S.lop}">${c.id}</button>`).join('') + '</div>';
      }
      el.innerHTML = h;
    } else if (S.mode === 'khoi') {
      el.innerHTML = '<div class="row-k">' + [1, 2, 3, 4, 5].map(g => `<button class="chip" type="button" data-khoi="${g}" aria-pressed="${g === S.khoi}">Khối ${g}</button>`).join('') + '</div>';
    } else {
      const q = (el.querySelector('.search') || {}).value || '';
      el.innerHTML = `<input class="search" type="search" placeholder="Gõ tên giáo viên hoặc môn" value="${esc(q)}" aria-label="Tìm giáo viên"><div class="tlist" id="tlist"></div>`;
      fillTeachers(q);
      el.querySelector('.search').addEventListener('input', e => fillTeachers(e.target.value));
    }
  }
  function fold(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(); }
  function fillTeachers(q) {
    const f = fold(q);
    $('#tlist').innerHTML = teacherOptions().filter(t => !f || fold(t.name + ' ' + t.sub).includes(f))
      .map(t => `<button class="chip" type="button" data-gv="${esc(t.id)}" aria-pressed="${t.id === S.gv}" title="${esc(t.sub)}">${esc(t.name)} <span style="font-weight:400;color:var(--chi-mo)">${esc(t.sub)}</span></button>`).join('');
  }

  /* ---------- hiển thị ---------- */
  function renderAll() { renderChoices(); renderMain(); renderAdmin(); }

  function cellKeyCls(k) {
    const c = [];
    if (S.dirty.has(k)) c.push('dirty');
    if (S.issueCells[k] === 'loi') c.push('bad'); else if (S.issueCells[k] === 'luuy' && S.user) c.push('warn');
    if (S.swapFrom === k) c.push('sel');
    return c.join(' ');
  }
  function canEdit(lop) {
    if (!S.user || !S.edit) return false;
    if (S.user.role === 'admin') return true;
    const c = S.ix.cls[lop]; return c && +S.user.khoi === c.grade;
  }

  const ROWS = [['S', 1], ['S', 2], ['S', 3], ['S', 4], ['S', 5], ['C', 1], ['C', 2], ['C', 3]];

  function weekTable(getCell) {
    let h = '<div class="week-wrap"><table class="week"><thead><tr><th class="bh" aria-label="Buổi"></th><th class="tn">Tiết</th>';
    R.DAYS.forEach(d => (h += `<th class="${d === todayThu ? 'today' : ''}">Thứ ${d}</th>`));
    h += '</tr></thead><tbody>';
    ROWS.forEach(([b, t], i) => {
      h += `<tr class="${i === 5 ? 'split' : ''}">`;
      if (i === 0) h += '<th class="bh" rowspan="5">Sáng</th>';
      if (i === 5) h += '<th class="bh" rowspan="3">Chiều</th>';
      h += `<td class="tn">${t}</td>`;
      R.DAYS.forEach(d => {
        if (b === 'C' && (d === 4 || d === 6)) {
          if (t === 1) h += `<td class="cell note" rowspan="3"><span class="in">${d === 4 ? 'Sinh hoạt chuyên môn' : 'Nghỉ'}</span></td>`;
          return;
        }
        h += getCell(d, b, t);
      });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  function classCell(lop, d, b, t) {
    const c = S.ix.cls[lop];
    const k = R.key(lop, d, b, t);
    if (!R.exists(c, d, b, t, S.db.config)) return '<td class="cell none" aria-label="Không học"></td>';
    const r = S.ix.grid[k];
    const ed = canEdit(lop) ? ' edit' : '';
    const attrs = `data-k="${k}"${ed ? ' tabindex="0" role="button"' : ''}`;
    if (!r) return `<td class="cell${ed} ${cellKeyCls(k)}" ${attrs}><span class="in"></span></td>`;
    const sub = r.gv === 'GVCN' ? '' : gvName(r.gv);
    return `<td class="cell${ed} ${cellKeyCls(k)}" ${attrs}><span class="in" data-c="${subjClass(r.mon)}"><span class="m">${esc(monLabel(r.mon))}</span>${sub ? `<span class="s">${esc(sub)}</span>` : ''}</span></td>`;
  }

  function teacherRows() {
    return S.db.tkb.filter(r => R.teacherId(r) === S.gv);
  }
  function teacherCell(rowsBySlot, d, b, t) {
    if (b === 'S' && t === 5 && d !== 4 && d !== 6 && d !== 5) return '<td class="cell none"></td>';
    const rs = rowsBySlot[`${d}|${b}|${t}`] || [];
    if (!rs.length) return '<td class="cell"><span class="in"></span></td>';
    const r = rs[0];
    const site = S.db.sites[S.ix.cls[r.lop].site];
    const bad = rs.length > 1 ? ' bad' : '';
    return `<td class="cell${bad}"><span class="in" data-c="${subjClass(r.mon)}"><span class="m">${esc(rs.map(x => x.lop).join(', '))}</span><span class="s">${esc(monLabel(r.mon))}, ${esc(site)}</span></span></td>`;
  }

  function daysBar(mobileOnly) {
    return `<div class="days${mobileOnly ? ' mobile-only' : ''}" role="tablist">` + R.DAYS.map(d =>
      `<button type="button" role="tab" data-day="${d}" aria-selected="${d === S.day}" class="${d === todayThu ? 'today' : ''}">Thứ ${d}</button>`).join('') + '</div>';
  }

  function dayList(items) {
    // items: [{b, t, html, empty}]
    let h = '<div class="day">';
    ['S', 'C'].forEach(b => {
      const xs = items.filter(i => i.b === b);
      if (!xs.length) return;
      h += `<h3>${b === 'S' ? 'Buổi sáng' : 'Buổi chiều'}</h3><ol>` + xs.map(i =>
        `<li class="${i.empty ? 'empty' : ''}"${i.k ? ` data-k="${i.k}"` : ''}><span class="tn">${i.t}</span>${i.html}</li>`).join('') + '</ol>';
    });
    if (!items.length) h += '<h3>Không có tiết nào</h3>';
    return h + '</div>';
  }

  function renderMain() {
    const main = $('#main');
    if (!S.db) return;
    let h = '';
    if (S.mode === 'lop') {
      const c = S.ix.cls[S.lop];
      h += `<div class="title"><h1>Lớp ${esc(c.id)}</h1><p>GVCN ${esc(c.gvcn)}, ${esc(S.db.sites[c.site])}</p></div>`;
      h += daysBar(true);
      h += weekTable((d, b, t) => classCell(c.id, d, b, t));
      const items = [];
      ['S', 'C'].forEach(b => {
        const m = R.maxTiet(c, S.day, b, S.db.config);
        for (let t = 1; t <= m; t++) {
          const k = R.key(c.id, S.day, b, t); const r = S.ix.grid[k];
          items.push(r ? { b, t, k, html: `<span class="in" data-c="${subjClass(r.mon)}"><span class="m">${esc(monLabel(r.mon))}</span><span class="s">${r.gv === 'GVCN' ? 'GVCN ' + esc(c.gvcn) : esc(gvName(r.gv))}</span></span>` }
            : { b, t, k, empty: true, html: '<span class="in"><span class="m">Không có tiết</span></span>' });
        }
      });
      h += dayList(items);
    } else if (S.mode === 'gv') {
      const opt = teacherOptions().find(t => t.id === S.gv) || teacherOptions()[0];
      S.gv = opt.id;
      const rows = teacherRows();
      const by = {}; rows.forEach(r => (by[`${r.thu}|${r.buoi}|${r.tiet}`] = (by[`${r.thu}|${r.buoi}|${r.tiet}`] || []).concat(r)));
      const freeB = R.BUOI.filter(([d, b]) => !rows.some(r => r.thu === d && r.buoi === b)).map(([d, b]) => R.buoiName(d, b));
      h += `<div class="title"><h1>${esc(opt.name)}</h1><p>${esc(opt.sub)}, ${rows.length} tiết/tuần${freeB.length ? ', nghỉ ' + freeB.join(', ') : ''}</p></div>`;
      h += daysBar(true);
      h += weekTable((d, b, t) => teacherCell(by, d, b, t));
      const items = rows.filter(r => r.thu === S.day).sort((a, b) => (a.buoi === b.buoi ? a.tiet - b.tiet : a.buoi === 'S' ? -1 : 1))
        .map(r => ({ b: r.buoi, t: r.tiet, html: `<span class="in" data-c="${subjClass(r.mon)}"><span class="m">Lớp ${esc(r.lop)}</span><span class="s">${esc(monLabel(r.mon))}, ${esc(S.db.sites[S.ix.cls[r.lop].site])}</span></span>` }));
      h += dayList(items);
    } else {
      const cl = S.db.classes.filter(c => c.grade === S.khoi);
      h += `<div class="title"><h1>Khối ${S.khoi}, thứ ${S.day}</h1><p>${cl.length} lớp. Chọn ngày bên dưới để xem cả khối.</p></div>`;
      h += daysBar(false);
      h += '<div class="grade"><table class="week"><thead><tr><th class="bh"></th><th class="tn">Tiết</th>' + cl.map(c => `<th>${c.id}</th>`).join('') + '</tr></thead><tbody>';
      const rows = S.day === 4 || S.day === 6 ? ROWS.slice(0, 5) : ROWS;
      rows.forEach(([b, t], i) => {
        h += `<tr class="${i === 5 ? 'split' : ''}">`;
        if (i === 0) h += '<th class="bh" rowspan="5">Sáng</th>';
        if (i === 5) h += '<th class="bh" rowspan="3">Chiều</th>';
        h += `<td class="tn">${t}</td>` + cl.map(c => classCell(c.id, S.day, b, t)).join('') + '</tr>';
      });
      h += '</tbody></table></div>';
    }
    main.innerHTML = h;
  }

  /* ---------- quản trị ---------- */
  function renderAdmin() {
    document.body.classList.toggle('admin', !!S.user);
    $('#btnLogin').hidden = !!S.user;
    if (!S.user) return;
    $('#who').innerHTML = `<b>${esc(S.user.name)}</b>, ${S.user.role === 'admin' ? 'quản trị toàn trường' : 'tổ trưởng khối ' + esc(S.user.khoi)}`;
    $('#btnEdit').textContent = S.edit ? 'Tắt sửa' : 'Bật sửa';
    $('#btnEdit').setAttribute('aria-pressed', String(S.edit));
    const nl = S.issues.filter(i => i.level === 'loi').length, nw = S.issues.length - nl;
    $('#nIssues').textContent = `(${nl} lỗi, ${nw} lưu ý)`;
    $('#nDirty').textContent = S.dirty.size ? `(${S.dirty.size})` : '';
    $('#btnSave').disabled = !S.dirty.size;
    $('#btnUndo').disabled = !S.undo.length;
    if ($('#issues').classList.contains('open')) renderIssues();
  }
  function renderIssues() {
    const mine = S.user && S.user.role !== 'admin'
      ? S.issues.filter(i => !i.lop || (S.ix.cls[i.lop] && S.ix.cls[i.lop].grade === +S.user.khoi)) : S.issues;
    const el = $('#issues');
    if (!mine.length) { el.innerHTML = '<h4>Không có lỗi hay lưu ý nào.</h4>'; return; }
    el.innerHTML = `<h4>${mine.filter(i => i.level === 'loi').length} lỗi phải sửa, ${mine.filter(i => i.level === 'luuy').length} lưu ý</h4><ul>` +
      mine.slice(0, 300).map((i, n) => `<li class="${i.level}" data-i="${S.issues.indexOf(i)}">${esc(i.msg)}</li>`).join('') + '</ul>';
  }
  function banner(msg) { const b = $('#banner'); b.textContent = msg || ''; b.classList.toggle('show', !!msg); }

  function setRow(k, row) {
    const [lop, thu, buoi, tiet] = k.split('|');
    S.db.tkb = S.db.tkb.filter(r => R.key(r.lop, r.thu, r.buoi, r.tiet) !== k);
    if (row) S.db.tkb.push({ lop, thu: +thu, buoi, tiet: +tiet, mon: row.mon, gv: row.gv });
    S.dirty.add(k);
  }
  function apply(changes) { // [{k,row}]
    S.undo.push(changes.map(c => ({ k: c.k, row: S.ix.grid[c.k] ? { mon: S.ix.grid[c.k].mon, gv: S.ix.grid[c.k].gv } : null })));
    changes.forEach(c => setRow(c.k, c.row));
    S.forceSave = false; banner('');
    reindex(); renderMain(); renderAdmin();
  }

  function openCell(k) {
    const [lop, thu, buoi, tiet] = k.split('|');
    if (S.swapFrom) {
      const a = S.swapFrom; S.swapFrom = null; banner('');
      if (a === k) { renderMain(); return; }
      if (a.split('|')[0] !== lop) { toast('Chỉ đổi chỗ hai tiết trong cùng một lớp.'); renderMain(); return; }
      const ra = S.ix.grid[a], rb = S.ix.grid[k];
      apply([{ k: a, row: rb ? { mon: rb.mon, gv: rb.gv } : null }, { k, row: ra ? { mon: ra.mon, gv: ra.gv } : null }]);
      toast('Đã đổi chỗ hai tiết. Nhớ bấm Lưu thay đổi.');
      return;
    }
    S.cellKey = k;
    const cur = S.ix.grid[k];
    $('#cellTitle').textContent = `Lớp ${lop}, tiết ${tiet} ${R.buoiName(+thu, buoi)}`;
    $('#cellNow').textContent = cur ? `Đang là: ${monLabel(cur.mon)}${cur.gv !== 'GVCN' ? ' (' + gvName(cur.gv) + ')' : ' (GVCN)'}` : 'Đang để trống';
    const count = {};
    S.db.tkb.forEach(r => { if (r.lop === lop) count[r.mon + '|' + r.gv] = (count[r.mon + '|' + r.gv] || 0) + 1; });
    const busy = {};
    S.db.tkb.forEach(r => { if (r.thu === +thu && r.buoi === buoi && r.tiet === +tiet && r.lop !== lop) busy[R.teacherId(r)] = r.lop; });
    const opts = S.db.quota.filter(q => q.lop === lop).map(q => {
      const have = count[q.mon + '|' + q.gv] || 0;
      const isCur = cur && cur.mon === q.mon && cur.gv === q.gv;
      const tid = q.gv === 'GVCN' ? 'GVCN:' + lop : q.gv;
      return { q, left: q.n - have, isCur, busy: busy[tid] };
    }).sort((a, b) => (b.left > 0) - (a.left > 0) || b.left - a.left);
    $('#cellOpts').innerHTML = opts.map((o, i) => {
      const who = o.q.gv === 'GVCN' ? 'GVCN' : gvName(o.q.gv);
      const note = o.busy ? `<span class="s busy">${esc(who)} đang dạy lớp ${esc(o.busy)} cùng tiết này</span>` : `<span class="s">${esc(who)}</span>`;
      return `<li><button type="button" data-i="${i}" data-c="${subjClass(o.q.mon)}"${o.isCur ? ' disabled' : ''}><span class="m">${esc(monLabel(o.q.mon))}</span><span class="r">${o.isCur ? 'đang chọn' : o.left > 0 ? 'còn ' + o.left + ' tiết' : 'đủ tiết'}</span>${note}</button></li>`;
    }).join('');
    $('#cellOpts').onclick = e => {
      const b = e.target.closest('button[data-i]'); if (!b) return;
      const o = opts[+b.dataset.i];
      $('#dlgCell').close();
      apply([{ k, row: { mon: o.q.mon, gv: o.q.gv } }]);
    };
    $('#dlgCell').showModal();
  }

  async function save() {
    const nl = S.issues.filter(i => i.level === 'loi').length;
    if (nl && !S.forceSave) {
      S.forceSave = true;
      banner(`Còn ${nl} lỗi (mở Kiểm tra để xem). Bấm Lưu thay đổi lần nữa nếu vẫn muốn lưu tạm.`);
      return;
    }
    const changes = [...S.dirty].map(k => {
      const [lop, thu, buoi, tiet] = k.split('|'); const r = S.ix.grid[k];
      return { lop, thu: +thu, buoi, tiet: +tiet, mon: r ? r.mon : '', gv: r ? r.gv : '' };
    });
    $('#btnSave').disabled = true; $('#btnSave').firstChild.textContent = 'Đang lưu… ';
    try {
      const j = await api('save', { token: S.user.token, changes });
      S.dirty.clear(); S.undo = []; S.forceSave = false; banner('');
      toast(`Đã lưu ${j.saved} ô.`);
      store.set('tkb-cache', null);
      if (j.data) setDB(j.data); else { reindex(); renderAll(); }
    } catch (e) {
      if (/phiên|đăng nhập/i.test(e.message)) logout(true);
      banner('Chưa lưu được: ' + e.message);
    } finally {
      $('#btnSave').firstChild.textContent = 'Lưu thay đổi ';
      renderAdmin();
    }
  }

  function logout(expired) {
    if (S.user && API && !expired) api('logout', { token: S.user.token }).catch(() => {});
    S.user = null; S.edit = false; store.sset('tkb-user', null);
    if (expired) toast('Phiên đăng nhập đã hết, hãy đăng nhập lại. Các thay đổi chưa lưu vẫn còn trên màn hình.', 6000);
    renderAll();
  }

  /* ---------- sự kiện ---------- */
  function bind() {
    $('.modes').addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]'); if (!b) return;
      S.mode = b.dataset.mode; savePref(); renderChoices(); renderMain();
    });
    $('#choices').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.lop) S.lop = b.dataset.lop;
      if (b.dataset.khoi) S.khoi = +b.dataset.khoi;
      if (b.dataset.gv) S.gv = b.dataset.gv;
      savePref();
      document.querySelectorAll('#choices .chip').forEach(c => c.setAttribute('aria-pressed', String(c === b)));
      $('#picker').classList.add('folded');
      renderMain();
    });
    $('#togglePick').addEventListener('click', () => $('#picker').classList.toggle('folded'));
    if (matchMedia('(max-width: 719px)').matches) $('#picker').classList.add('folded');

    $('#main').addEventListener('click', e => {
      const d = e.target.closest('button[data-day]');
      if (d) { S.day = +d.dataset.day; renderMain(); return; }
      const c = e.target.closest('[data-k]');
      if (c && canEdit(c.dataset.k.split('|')[0])) openCell(c.dataset.k);
    });
    $('#main').addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.cell.edit')) { e.preventDefault(); openCell(e.target.dataset.k); }
    });
    // vuốt để đổi ngày trên điện thoại
    let sx = null;
    $('#main').addEventListener('touchstart', e => (sx = e.touches[0].clientX), { passive: true });
    $('#main').addEventListener('touchend', e => {
      if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) < 60 || S.mode === 'khoi') return;
      S.day = Math.min(6, Math.max(2, S.day + (dx < 0 ? 1 : -1))); renderMain();
    });

    $('#btnPrint').addEventListener('click', () => window.print());
    $('#btnLogin').addEventListener('click', () => {
      if (!API) { toast('Web đang dùng dữ liệu mẫu, chưa kết nối Google Sheet nên chưa đăng nhập được.', 5000); return; }
      $('#lgErr').textContent = ''; $('#dlgLogin').showModal();
    });
    $('#formLogin').addEventListener('submit', async e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      e.preventDefault();
      $('#lgErr').textContent = 'Đang kiểm tra…';
      try {
        const j = await api('login', { user: $('#lgUser').value.trim(), pass: $('#lgPass').value });
        S.user = j; store.sset('tkb-user', j);
        $('#lgPass').value = ''; $('#dlgLogin').close();
        toast(`Xin chào ${j.name}.`); renderAll();
      } catch (err) { $('#lgErr').textContent = err.message; }
    });
    $('#btnLogout').addEventListener('click', () => {
      if (S.dirty.size) { banner('Còn thay đổi chưa lưu. Hãy Lưu thay đổi hoặc Hoàn tác trước khi đăng xuất.'); return; }
      logout(false);
    });
    $('#btnEdit').addEventListener('click', () => {
      S.edit = !S.edit; S.swapFrom = null; banner(S.edit ? 'Bấm vào một tiết để đổi môn, để trống, hoặc đổi chỗ với tiết khác.' : '');
      renderMain(); renderAdmin();
    });
    $('#btnCheck').addEventListener('click', () => { $('#issues').classList.toggle('open'); renderIssues(); });
    $('#issues').addEventListener('click', e => {
      const li = e.target.closest('li[data-i]'); if (!li) return;
      const i = S.issues[+li.dataset.i];
      if (i.lop) { S.mode = 'lop'; S.lop = i.lop; renderChoices(); renderMain(); $('#main').scrollIntoView({ behavior: 'smooth' }); }
    });
    $('#btnUndo').addEventListener('click', () => {
      const last = S.undo.pop(); if (!last) return;
      last.forEach(c => setRow(c.k, c.row));
      S.undo.length || (S.dirty.clear());
      reindex(); renderMain(); renderAdmin();
    });
    $('#btnSave').addEventListener('click', save);
    $('#cellClose').addEventListener('click', () => $('#dlgCell').close());
    $('#cellClear').addEventListener('click', () => { $('#dlgCell').close(); apply([{ k: S.cellKey, row: null }]); });
    $('#cellSwap').addEventListener('click', () => {
      $('#dlgCell').close(); S.swapFrom = S.cellKey; renderMain();
      banner('Bấm vào tiết muốn đổi chỗ (cùng lớp). Bấm lại chính tiết này để hủy.');
    });
    $('#btnPw').addEventListener('click', () => { $('#pwErr').textContent = ''; $('#dlgPw').showModal(); });
    $('#formPw').addEventListener('submit', async e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      e.preventDefault();
      try {
        await api('password', { token: S.user.token, old: $('#pwOld').value, new: $('#pwNew').value });
        $('#pwOld').value = $('#pwNew').value = ''; $('#dlgPw').close(); toast('Đã đổi mật khẩu.');
      } catch (err) { $('#pwErr').textContent = err.message; }
    });
    $('#btnLog').addEventListener('click', async () => {
      $('#logList').innerHTML = '<li>Đang tải…</li>'; $('#dlgLog').showModal();
      try {
        const j = await api('log', { token: S.user.token });
        $('#logList').innerHTML = j.rows.length ? j.rows.map(r => `<li><b>${esc(r.time)}</b> ${esc(r.user)}: ${esc(r.detail)}</li>`).join('') : '<li>Chưa có lần sửa nào.</li>';
      } catch (err) { $('#logList').innerHTML = `<li>${esc(err.message)}</li>`; }
    });
    $('#logClose').addEventListener('click', () => $('#dlgLog').close());
    window.addEventListener('beforeunload', e => { if (S.dirty.size) { e.preventDefault(); e.returnValue = ''; } });
  }

  bind();
  load();
})();
