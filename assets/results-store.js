// Practice Lab and the portal share one atomic snapshot on this browser.
(() => {
  'use strict';
  const key = 'edu_portal_gradebook_v2';
  const oldResults = 'edu_portal_results_v1';
  const oldQueue = 'edu_portal_pending_sync_v1';
  const fields = ['ts', 'code', 'itemId', 'itemTitle', 'score'];
  const invalid = () => new Error('Dữ liệu điểm trên máy có định dạng không hợp lệ. Hãy kiểm tra bản dữ liệu hiện có trước khi thử lại.');
  const newId = () => crypto.randomUUID();
  function entries(raw) {
    let rows;
    try { rows = JSON.parse(raw === null ? '[]' : raw); }
    catch { throw invalid(); }
    if (!Array.isArray(rows) || !rows.every(r => r &&
      fields.slice(0, 4).every(f => typeof r[f] === 'string' && r[f].trim()) &&
      Number.isFinite(r.score) && r.score >= 0 && r.score <= 10 && typeof r.synced === 'boolean')) throw invalid();
    return rows;
  }

  // Old versions wrote two arrays. Match occurrences so a partially written
  // queue or two genuine, identical attempts can both be recovered.
  function legacy() {
    const results = entries(localStorage.getItem(oldResults));
    const queue = entries(localStorage.getItem(oldQueue));
    const matches = new Map();
    const signature = row => JSON.stringify(fields.map(f => row[f]));
    results.forEach(row => {
      const signatureKey = signature(row);
      if (!matches.has(signatureKey)) matches.set(signatureKey, []);
      matches.get(signatureKey).push(row);
    });
    for (const pending of queue) {
      const group = matches.get(signature(pending));
      const row = group?.shift();
      if (row) row.synced = false;
      else results.push({ ...pending, synced: false });
    }
    return results.map((row, i) => ({ ...row, id: 'v1-' + (i + 1) }));
  }

  function read() {
    const raw = localStorage.getItem(key);
    if (raw === null) return legacy();
    const rows = entries(raw);
    if (rows.some(row => typeof row.id !== 'string' || !row.id) ||
        new Set(rows.map(row => row.id)).size !== rows.length) throw invalid();
    return rows;
  }

  async function transaction(change) {
    if (!navigator.locks) throw new Error('Trình duyệt chưa hỗ trợ lưu điểm an toàn. Hãy mở học liệu bằng Chrome hoặc Edge.');
    return navigator.locks.request(key, () => {
      const rows = read();
      const count = change(rows);
      if (count) {
        const serialized = JSON.stringify(rows);
        localStorage.setItem(key, serialized);
        if (localStorage.getItem(key) !== serialized) {
          throw new Error('Chưa xác nhận được dữ liệu vừa ghi. Hãy thử lại trên máy này.');
        }
      }
      return count;
    });
  }

  function save(entry) {
    if (typeof entry.id !== 'string' || !entry.id) throw invalid();
    entries(JSON.stringify([entry]));
    return transaction(rows => {
      const existing = rows.find(row => row.id === entry.id);
      if (existing) {
        if (fields.some(f => existing[f] !== entry[f])) throw new Error('Lượt này đã được lưu với thông tin khác. Hãy kiểm tra bảng điểm.');
        return 0;
      }
      rows.push({ ...entry, synced: false });
      return 1;
    });
  }

  function sync() {
    return transaction(rows => {
      const pending = rows.filter(row => !row.synced);
      pending.forEach(row => { row.synced = true; });
      return pending.length;
    });
  }

  function seed(examples) {
    return transaction(rows => {
      if (rows.length) return 0;
      rows.push(...examples);
      return examples.length;
    });
  }

  function explain(error) {
    if (error.name === 'QuotaExceededError') return 'Bộ nhớ trình duyệt đã đầy. Chưa thể ghi kết quả.';
    if (error.name === 'SecurityError') return 'Trình duyệt đang chặn bộ nhớ của trang. Hãy cho phép lưu trên thiết bị rồi thử lại.';
    return error instanceof Error && error.constructor === Error ? error.message : 'Không thể truy cập bảng điểm trên thiết bị. Hãy thử lại.';
  }

  window.EduResults = Object.freeze({ read, save, sync, seed, newId, explain,
    watches: k => k === null || [key, oldResults, oldQueue].includes(k) });
})();
