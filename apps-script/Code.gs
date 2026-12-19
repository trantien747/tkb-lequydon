/**
 * Máy chủ dữ liệu TKB - Trường TH Lê Quý Đôn (Google Apps Script gắn với Google Sheet).
 * Triển khai: Deploy > New deployment > Web app; Execute as: Me; Who has access: Anyone.
 * Menu "TKB" trong Google Sheet: nạp dữ liệu mẫu, tạo tài khoản, đặt mật khẩu.
 */

var SEED_URL = 'https://trantien747.github.io/tkb-lequydon/data/seed.json';
var SHEETS = {
  TKB: ['lop', 'thu', 'buoi', 'tiet', 'mon', 'gv'],
  LOP: ['id', 'grade', 'gvcn', 'site'],
  GIAOVIEN: ['id', 'name', 'subject', 'group'],
  DINHMUC: ['lop', 'mon', 'gv', 'n'],
  CAUHINH: ['key', 'value'],
  TAIKHOAN: ['user', 'name', 'role', 'khoi', 'salt', 'hash', 'active'],
  NHATKY: ['time', 'user', 'detail']
};
var SESSION_SECONDS = 6 * 3600;

/* ------------------------- tiện ích ------------------------- */
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) {
    sh = ss_().insertSheet(name);
    sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function rows_(name) {
  var sh = sheet_(name);
  var v = sh.getDataRange().getValues();
  var head = v.shift();
  return v.filter(function (r) { return r.join('') !== ''; }).map(function (r) {
    var o = {}; head.forEach(function (h, i) { o[h] = r[i]; }); return o;
  });
}
function write_(name, objs) {
  var sh = sheet_(name), head = SHEETS[name];
  sh.clearContents();
  var data = [head].concat(objs.map(function (o) { return head.map(function (h) { return o[h] == null ? '' : o[h]; }); }));
  sh.getRange(1, 1, data.length, head.length).setValues(data);
  sh.getRange(1, 1, 1, head.length).setFontWeight('bold');
  sh.setFrozenRows(1);
}
function cfg_() {
  var o = {}; rows_('CAUHINH').forEach(function (r) { o[r.key] = String(r.value); }); return o;
}
function setCfg_(key, value) {
  var sh = sheet_('CAUHINH'), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (v[i][0] === key) { sh.getRange(i + 1, 2).setValue(value); return; }
  sh.appendRow([key, value]);
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function now_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'); }
function hash_(salt, pass) {
  var h = salt + '|' + pass;
  for (var i = 0; i < 2000; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  }
  return h;
}

/* ------------------------- dữ liệu công khai ------------------------- */
function buildData_() {
  var c = cfg_();
  return {
    meta: { school: c.school || '', term: c.term || '', from_date: c.from_date || '', updated: c.updated || '', version: +(c.version || 1) },
    sites: { C: c.site_C || 'Điểm chính', P: c.site_P || 'Phân hiệu', L: c.site_L || 'Điểm lẻ' },
    config: { thu5: (c.thu5 || '').split(/[,\s]+/).filter(String) },
    teachers: rows_('GIAOVIEN').map(function (t) { return { id: String(t.id), name: t.name, subject: t.subject, group: +t.group }; }),
    classes: rows_('LOP').map(function (l) { return { id: String(l.id), grade: +l.grade, gvcn: l.gvcn, site: l.site }; }),
    quota: rows_('DINHMUC').map(function (q) { return { lop: String(q.lop), mon: String(q.mon), gv: String(q.gv), n: +q.n }; }),
    tkb: rows_('TKB').filter(function (r) { return r.mon !== ''; }).map(function (r) {
      return { lop: String(r.lop), thu: +r.thu, buoi: String(r.buoi), tiet: +r.tiet, mon: String(r.mon), gv: String(r.gv) };
    })
  };
}
function cachedData_() {
  var cache = CacheService.getScriptCache();
  var parts = cache.get('data_n');
  if (parts) {
    var keys = []; for (var i = 0; i < +parts; i++) keys.push('data_' + i);
    var got = cache.getAll(keys), s = '';
    for (var j = 0; j < keys.length; j++) { if (!got[keys[j]]) { s = null; break; } s += got[keys[j]]; }
    if (s) return JSON.parse(s);
  }
  var d = buildData_(), str = JSON.stringify(d), map = {}, n = Math.ceil(str.length / 90000);
  for (var k = 0; k < n; k++) map['data_' + k] = str.substr(k * 90000, 90000);
  map.data_n = String(n);
  try { cache.putAll(map, 600); } catch (e) { /* bỏ qua */ }
  return d;
}
function clearCache_() {
  var cache = CacheService.getScriptCache(), n = +(cache.get('data_n') || 0), keys = ['data_n'];
  for (var i = 0; i < n; i++) keys.push('data_' + i);
  cache.removeAll(keys);
}

/* ------------------------- API ------------------------- */
function doGet(e) {
  try {
    var a = (e && e.parameter && e.parameter.action) || 'data';
    if (a === 'data') return json_(cachedData_());
    return json_({ error: 'Không rõ yêu cầu.' });
  } catch (err) { return json_({ error: 'Máy chủ gặp lỗi: ' + err.message }); }
}

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents || '{}');
    switch (b.action) {
      case 'login': return json_(login_(b));
      case 'logout': CacheService.getScriptCache().remove('tok_' + b.token); return json_({ ok: true });
      case 'save': return json_(save_(b));
      case 'password': return json_(password_(b));
      case 'log': return json_(log_(b));
    }
    return json_({ error: 'Không rõ yêu cầu.' });
  } catch (err) { return json_({ error: err.message }); }
}

function session_(token) {
  var s = token && CacheService.getScriptCache().get('tok_' + token);
  if (!s) throw new Error('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.');
  CacheService.getScriptCache().put('tok_' + token, s, SESSION_SECONDS);
  return JSON.parse(s);
}

function login_(b) {
  var user = String(b.user || '').trim().toLowerCase(), cache = CacheService.getScriptCache();
  var fails = +(cache.get('fail_' + user) || 0);
  if (fails >= 5) throw new Error('Đăng nhập sai quá 5 lần. Hãy thử lại sau 15 phút.');
  var acc = rows_('TAIKHOAN').filter(function (a) { return String(a.user).toLowerCase() === user; })[0];
  if (!acc || !acc.hash || String(acc.active).toLowerCase() === 'khong' || hash_(acc.salt, String(b.pass || '')) !== acc.hash) {
    cache.put('fail_' + user, String(fails + 1), 900);
    throw new Error('Sai tên đăng nhập hoặc mật khẩu.');
  }
  cache.remove('fail_' + user);
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  var info = { user: String(acc.user), name: String(acc.name), role: String(acc.role), khoi: String(acc.khoi || '') };
  cache.put('tok_' + token, JSON.stringify(info), SESSION_SECONDS);
  info.token = token;
  return info;
}

function password_(b) {
  var s = session_(b.token);
  if (String(b['new'] || '').length < 8) throw new Error('Mật khẩu mới cần ít nhất 8 ký tự.');
  var sh = sheet_('TAIKHOAN'), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).toLowerCase() === s.user.toLowerCase()) {
      if (hash_(v[i][4], String(b.old || '')) !== v[i][5]) throw new Error('Mật khẩu hiện tại chưa đúng.');
      var salt = Utilities.getUuid();
      sh.getRange(i + 1, 5, 1, 2).setValues([[salt, hash_(salt, String(b['new']))]]);
      sheet_('NHATKY').appendRow([now_(), s.name, 'Đổi mật khẩu']);
      return { ok: true };
    }
  }
  throw new Error('Không tìm thấy tài khoản.');
}

function log_(b) {
  session_(b.token);
  var r = rows_('NHATKY').slice(-300).reverse();
  return { rows: r.map(function (x) { return { time: String(x.time), user: String(x.user), detail: String(x.detail) }; }) };
}

function save_(b) {
  var s = session_(b.token);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Có người khác đang lưu, hãy thử lại sau ít giây.');
  try {
    var classes = {}; rows_('LOP').forEach(function (l) { classes[String(l.id)] = +l.grade; });
    var key = function (r) { return [r.lop, +r.thu, r.buoi, +r.tiet].join('|'); };
    var map = {}; rows_('TKB').forEach(function (r) { r.lop = String(r.lop); if (r.mon !== '') map[key(r)] = r; });
    var logs = [], n = 0;
    (b.changes || []).forEach(function (c) {
      c.lop = String(c.lop);
      if (!(c.lop in classes)) throw new Error('Lớp ' + c.lop + ' không tồn tại.');
      if (s.role !== 'admin' && String(classes[c.lop]) !== String(s.khoi))
        throw new Error('Tài khoản tổ trưởng khối ' + s.khoi + ' không được sửa lớp ' + c.lop + '.');
      if (['S', 'C'].indexOf(c.buoi) < 0 || +c.thu < 2 || +c.thu > 6 || +c.tiet < 1 || +c.tiet > 5) throw new Error('Ô tiết học không hợp lệ.');
      var k = key(c), old = map[k];
      var before = old ? old.mon + (old.gv !== 'GVCN' ? ' (' + old.gv + ')' : '') : 'trống';
      var after = c.mon ? c.mon + (c.gv !== 'GVCN' ? ' (' + c.gv + ')' : '') : 'trống';
      if (before === after) return;
      if (c.mon) map[k] = { lop: c.lop, thu: +c.thu, buoi: c.buoi, tiet: +c.tiet, mon: String(c.mon), gv: String(c.gv) };
      else delete map[k];
      logs.push([now_(), s.name, c.lop + ' thứ ' + c.thu + ' ' + (c.buoi === 'S' ? 'sáng' : 'chiều') + ' tiết ' + c.tiet + ': ' + before + ' thành ' + after]);
      n++;
    });
    var all = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b2) {
      return a.lop < b2.lop ? -1 : a.lop > b2.lop ? 1 : (a.thu - b2.thu) || (a.buoi === b2.buoi ? a.tiet - b2.tiet : a.buoi === 'S' ? -1 : 1);
    });
    write_('TKB', all);
    if (logs.length) { var lg = sheet_('NHATKY'); lg.getRange(lg.getLastRow() + 1, 1, logs.length, 3).setValues(logs); }
    var c0 = cfg_();
    setCfg_('updated', now_());
    setCfg_('version', +(c0.version || 1) + 1);
    SpreadsheetApp.flush();
    clearCache_();
    return { saved: n, data: cachedData_() };
  } finally { lock.releaseLock(); }
}

/* ------------------------- menu trong Google Sheet ------------------------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('TKB')
    .addItem('Nạp dữ liệu mẫu (ghi đè toàn bộ)', 'napDuLieuMau')
    .addItem('Tạo tài khoản / đặt lại mật khẩu', 'datMatKhau')
    .addItem('Xóa bộ nhớ đệm web', 'clearCache_')
    .addToUi();
}

function napDuLieuMau() {
  var ui = SpreadsheetApp.getUi();
  var ok = ui.alert('Nạp dữ liệu mẫu', 'Thao tác này ghi đè các sheet TKB, LOP, GIAOVIEN, DINHMUC, CAUHINH bằng dữ liệu từ:\n' + SEED_URL + '\n\nTài khoản và nhật ký được giữ nguyên. Tiếp tục?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  var d = JSON.parse(UrlFetchApp.fetch(SEED_URL + '?t=' + Date.now()).getContentText());
  write_('TKB', d.tkb);
  write_('LOP', d.classes);
  write_('GIAOVIEN', d.teachers);
  write_('DINHMUC', d.quota);
  write_('CAUHINH', [
    { key: 'school', value: d.meta.school }, { key: 'term', value: d.meta.term },
    { key: 'from_date', value: d.meta.from_date }, { key: 'updated', value: now_() }, { key: 'version', value: 1 },
    { key: 'thu5', value: d.config.thu5.join(', ') },
    { key: 'site_C', value: d.sites.C }, { key: 'site_P', value: d.sites.P }, { key: 'site_L', value: d.sites.L }
  ]);
  sheet_('TAIKHOAN'); sheet_('NHATKY');
  var def = ss_().getSheetByName('Sheet1') || ss_().getSheetByName('Trang tính1');
  if (def && ss_().getSheets().length > 1) ss_().deleteSheet(def);
  clearCache_();
  ui.alert('Đã nạp ' + d.tkb.length + ' tiết học của ' + d.classes.length + ' lớp.');
}

function datMatKhau() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Tài khoản', 'Tên đăng nhập (viết liền, không dấu, ví dụ: admin, tokhoi1):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var user = r.getResponseText().trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,30}$/.test(user)) { ui.alert('Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch dưới (3-30 ký tự).'); return; }
  var sh = sheet_('TAIKHOAN'), v = sh.getDataRange().getValues(), row = -1;
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).toLowerCase() === user) row = i + 1;
  var name, role, khoi;
  if (row < 0) {
    r = ui.prompt('Tài khoản mới: ' + user, 'Họ tên người dùng:', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return; name = r.getResponseText().trim();
    r = ui.prompt('Quyền của ' + name, 'Gõ 0 nếu là quản trị toàn trường; gõ 1-5 nếu là tổ trưởng khối đó:', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return;
    var k = r.getResponseText().trim();
    if (!/^[0-5]$/.test(k)) { ui.alert('Chỉ gõ một số từ 0 đến 5.'); return; }
    role = k === '0' ? 'admin' : 'totruong'; khoi = k === '0' ? '' : k;
  }
  r = ui.prompt('Mật khẩu cho ' + user, 'Gõ mật khẩu (ít nhất 8 ký tự). Sau khi bấm OK, mật khẩu được mã hóa, không ai xem lại được:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var pass = r.getResponseText();
  if (pass.length < 8) { ui.alert('Mật khẩu cần ít nhất 8 ký tự.'); return; }
  var salt = Utilities.getUuid(), h = hash_(salt, pass);
  if (row < 0) sh.appendRow([user, name, role, khoi, salt, h, 'co']);
  else sh.getRange(row, 5, 1, 2).setValues([[salt, h]]);
  sheet_('NHATKY').appendRow([now_(), Session.getActiveUser().getEmail() || 'Chủ sheet', (row < 0 ? 'Tạo tài khoản ' : 'Đặt lại mật khẩu ') + user]);
  ui.alert(row < 0 ? 'Đã tạo tài khoản ' + user + '.' : 'Đã đặt lại mật khẩu cho ' + user + '.');
}
