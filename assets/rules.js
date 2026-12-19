/* Quy tắc kiểm tra thời khóa biểu — dùng chung cho trang xem và trang quản trị.
   Mọi thông báo bằng tiếng Việt, nói rõ chuyện gì và ở đâu. */
(function (global) {
  'use strict';

  const DAYS = [2, 3, 4, 5, 6];
  const BUOI = [[2, 'S'], [2, 'C'], [3, 'S'], [3, 'C'], [4, 'S'], [5, 'S'], [5, 'C'], [6, 'S']];
  // Chiều được phép di chuyển trong một buổi (điểm dạy trước -> điểm dạy sau)
  const MOVES = {
    1: { 'P>C': 1, 'P>L': 1, 'L>C': 1 },
    2: { 'C>P': 1, 'C>L': 1, 'L>P': 1 },
  };

  const key = (lop, thu, buoi, tiet) => `${lop}|${thu}|${buoi}|${tiet}`;
  const buoiName = (thu, buoi) => `${buoi === 'S' ? 'sáng' : 'chiều'} thứ ${thu}`;

  function maxTiet(cls, thu, buoi, cfg) {
    if (buoi === 'C') return (thu === 4 || thu === 6) ? 0 : 3;
    if (thu === 4 || thu === 6) return 5;
    if (thu === 5 && cfg.thu5.includes(cls.id)) return 5;
    return 4;
  }
  function exists(cls, thu, buoi, tiet, cfg) {
    return tiet >= 1 && tiet <= maxTiet(cls, thu, buoi, cfg);
  }
  // đoạn trong buổi: sáng tiết 1-3 | 4-5 ; chiều tiết 1-2 | 3 (giờ ra chơi để di chuyển)
  const seg = (buoi, tiet) => (buoi === 'S' ? (tiet <= 3 ? 0 : 1) : (tiet <= 2 ? 0 : 1));

  function teacherId(row) {
    return row.gv === 'GVCN' ? 'GVCN:' + row.lop : row.gv;
  }

  function index(db) {
    const cls = {}; db.classes.forEach(c => (cls[c.id] = c));
    const gv = {}; db.teachers.forEach(t => (gv[t.id] = t));
    const grid = {};
    db.tkb.forEach(r => { if (r.mon) grid[key(r.lop, r.thu, r.buoi, r.tiet)] = r; });
    return { cls, gv, grid };
  }

  function teacherLabel(db, ix, id) {
    if (id.startsWith('GVCN:')) {
      const c = ix.cls[id.slice(5)];
      return `GVCN ${c.id} (${c.gvcn})`;
    }
    return ix.gv[id] ? ix.gv[id].name : id;
  }

  /** Kiểm tra toàn bộ. Trả về danh sách {level:'loi'|'luuy', msg, cells:[key], lop?} */
  function check(db) {
    const ix = index(db);
    const cfg = db.config;
    const out = [];
    const add = (level, msg, cells, lop) => out.push({ level, msg, cells: cells || [], lop });

    // 1. Ô không tồn tại & trùng giáo viên
    const bySlotT = {};
    db.tkb.forEach(r => {
      if (!r.mon) return;
      const c = ix.cls[r.lop];
      const k = key(r.lop, r.thu, r.buoi, r.tiet);
      if (!c) return add('loi', `Lớp ${r.lop} không có trong danh sách lớp.`, [k]);
      if (!exists(c, r.thu, r.buoi, r.tiet, cfg))
        add('loi', `Lớp ${r.lop}: ${buoiName(r.thu, r.buoi)} không có tiết ${r.tiet}.`, [k], r.lop);
      const t = teacherId(r);
      const sk = `${t}|${r.thu}|${r.buoi}|${r.tiet}`;
      (bySlotT[sk] = bySlotT[sk] || []).push(r);
    });
    Object.values(bySlotT).forEach(rows => {
      if (rows.length > 1) {
        const r = rows[0];
        add('loi', `${teacherLabel(db, ix, teacherId(r))} bị trùng tiết ${r.tiet} ${buoiName(r.thu, r.buoi)}: ${rows.map(x => x.lop).join(', ')}.`,
          rows.map(x => key(x.lop, x.thu, x.buoi, x.tiet)), r.lop);
      }
    });

    // 2. Định mức từng lớp
    const cnt = {};
    db.tkb.forEach(r => { if (r.mon) { const q = `${r.lop}|${r.mon}|${r.gv}`; cnt[q] = (cnt[q] || 0) + 1; } });
    const seen = {};
    db.quota.forEach(q => {
      const k = `${q.lop}|${q.mon}|${q.gv}`; seen[k] = 1;
      const have = cnt[k] || 0;
      if (have !== q.n) {
        const who = q.gv === 'GVCN' ? 'GVCN' : (ix.gv[q.gv] ? ix.gv[q.gv].name : q.gv);
        add('loi', `Lớp ${q.lop}: ${q.mon} (${who}) có ${have}/${q.n} tiết theo định mức.`, [], q.lop);
      }
    });
    Object.keys(cnt).forEach(k => {
      if (!seen[k]) { const [lop, mon, gv] = k.split('|'); add('loi', `Lớp ${lop}: ${mon} (${gv === 'GVCN' ? 'GVCN' : (ix.gv[gv] ? ix.gv[gv].name : gv)}) không có trong định mức.`, [], lop); }
    });

    // 3. Theo lớp: tiết trống giữa buổi, buổi 1 tiết, Tiếng Việt liền nhau, môn lặp trong ngày, vị trí cố định
    db.classes.forEach(c => {
      BUOI.forEach(([thu, buoi]) => {
        const m = maxTiet(c, thu, buoi, cfg);
        let n = 0, gap = false, ended = false;
        const tv = [];
        for (let t = 1; t <= m; t++) {
          const r = ix.grid[key(c.id, thu, buoi, t)];
          if (r) { n++; if (ended) gap = true; if (r.mon === 'Tiếng Việt') tv.push(t); } else ended = true;
        }
        if (gap) add('luuy', `Lớp ${c.id}: ${buoiName(thu, buoi)} có tiết trống ở giữa buổi.`, [], c.id);
        if (n === 1) add('luuy', `Lớp ${c.id}: ${buoiName(thu, buoi)} học sinh chỉ học 1 tiết.`, [], c.id);
        if (tv.length > 2 || (tv.length === 2 && tv[1] - tv[0] !== 1))
          add('luuy', `Lớp ${c.id}: Tiếng Việt ${buoiName(thu, buoi)} không thành cặp 2 tiết liền.`, tv.map(t => key(c.id, thu, buoi, t)), c.id);
      });
      DAYS.forEach(thu => {
        const per = {};
        db.tkb.forEach(r => { if (r.lop === c.id && r.thu === thu && r.mon) (per[r.mon] = per[r.mon] || []).push(r); });
        Object.entries(per).forEach(([mon, rows]) => {
          const lim = mon === 'Tiếng Việt' ? (c.grade >= 3 ? 2 : 4) : mon === 'Tiếng Anh' ? 2 : (mon === 'HĐTN' || mon === 'SHDC') ? 9 : 1;
          if (rows.length > lim)
            add('luuy', `Lớp ${c.id}: thứ ${thu} có ${rows.length} tiết ${mon}, nên tách sang ngày khác.`, rows.map(r => key(r.lop, r.thu, r.buoi, r.tiet)), c.id);
        });
      });
      const f5 = ix.grid[key(c.id, 6, 'S', 5)];
      if (!f5 || f5.mon !== 'HĐTN') add('luuy', `Lớp ${c.id}: tiết 5 sáng thứ 6 nên là HĐTN.`, [key(c.id, 6, 'S', 5)], c.id);
      const hasTD = db.quota.some(q => q.lop === c.id && q.mon === 'TĐTV' && q.gv === 'GVCN');
      if (c.grade >= 4 && hasTD) {
        const w5 = ix.grid[key(c.id, 4, 'S', 5)];
        if (!w5 || w5.mon !== 'TĐTV') add('luuy', `Lớp ${c.id}: tiết 5 sáng thứ 4 nên là TĐTV do GVCN dạy.`, [key(c.id, 4, 'S', 5)], c.id);
      }
    });

    // 4. Theo giáo viên: di chuyển, buổi 1 tiết, buổi nghỉ
    const sched = {}; // teacher -> buoiKey -> [{tiet, lop}]
    db.tkb.forEach(r => {
      if (!r.mon) return;
      const t = teacherId(r); const bk = r.thu + r.buoi;
      ((sched[t] = sched[t] || {})[bk] = sched[t][bk] || []).push(r);
    });
    Object.entries(sched).forEach(([t, by]) => {
      const isSpec = !t.startsWith('GVCN:');
      const label = teacherLabel(db, ix, t);
      let free = 0;
      BUOI.forEach(([thu, buoi]) => {
        const rows = by[thu + buoi] || [];
        const distinct = new Set(rows.map(r => r.tiet));
        if (!rows.length) { free++; return; }
        if (distinct.size === 1) add('luuy', `${label}: ${buoiName(thu, buoi)} chỉ dạy 1 tiết.`, rows.map(r => key(r.lop, r.thu, r.buoi, r.tiet)));
        if (!isSpec) return;
        const sites = [new Set(), new Set()];
        rows.forEach(r => sites[seg(buoi, r.tiet)].add(ix.cls[r.lop].site));
        const cells = rows.map(r => key(r.lop, r.thu, r.buoi, r.tiet));
        if (sites[0].size > 1 || sites[1].size > 1) {
          add('loi', `${label}: ${buoiName(thu, buoi)} phải đổi điểm trường khi chưa tới giờ ra chơi (chỉ được đi sau tiết ${buoi === 'S' ? 3 : 2}).`, cells);
        } else if (sites[0].size && sites[1].size) {
          const a = [...sites[0]][0], b = [...sites[1]][0];
          const grp = ix.gv[t] ? ix.gv[t].group : 0;
          if (a !== b && MOVES[grp] && !MOVES[grp][a + '>' + b])
            add('loi', `${label}: ${buoiName(thu, buoi)} đi từ ${db.sites[a]} sang ${db.sites[b]}, sai chiều di chuyển quy định.`, cells);
        }
      });
      if (free === 0) add('luuy', `${label}: không có buổi nghỉ nào trong tuần.`, []);
    });

    out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'loi' ? -1 : 1));
    return out;
  }

  global.TKBRules = { DAYS, BUOI, key, maxTiet, exists, check, index, teacherId, teacherLabel, buoiName };
})(typeof window !== 'undefined' ? window : globalThis);
