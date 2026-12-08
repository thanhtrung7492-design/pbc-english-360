(function () {
  'use strict';

  const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const maxImageBytes = 2 * 1024 * 1024;
  const messages = {
    INVALID_URL: 'URL Apps Script cần là địa chỉ Web App /exec của Google.',
    NOT_CONFIGURED: 'Cổng nộp bài chưa có URL Apps Script.',
    CONNECTION: 'Không đọc được phản hồi Apps Script. Hãy kiểm tra URL /exec, quyền truy cập và kết nối mạng.',
    FILE_CONNECTION: 'Chưa đọc được phản hồi Apps Script khi mở qua file://. Hãy thử lại qua http://localhost hoặc HTTPS.',
    TIMEOUT: 'Apps Script chưa trả lời đúng hạn. Hãy kiểm tra kết nối và thử lại.',
    INVALID_RESPONSE: 'Apps Script trả phản hồi sai định dạng. Hãy kiểm tra bản triển khai /exec và quyền truy cập.',
    UNAUTHORIZED: 'Mã PIN chưa đúng hoặc đã được thay đổi.',
    SETUP_REQUIRED: 'Máy chủ chưa có đủ Script Properties.',
    SHEET_LAYOUT: 'Các cột trong tab BaiNop_HocSinh cần khớp với mẫu cài đặt.',
    BUSY: 'Máy chủ đang xử lý bài khác. Hãy thử lại.',
    INVALID_FIELDS: 'Vui lòng kiểm tra thông tin bài nộp.',
    INVALID_IMAGE: 'Hãy chọn ảnh JPG, PNG hoặc WebP hợp lệ.',
    IMAGE_TOO_LARGE: 'Ảnh sau khi nén cần nhỏ hơn 2 MB. Hãy chọn ảnh khác.',
    REQUEST_TOO_LARGE: 'Bài nộp quá lớn. Hãy chọn ảnh khác.',
    NOT_FOUND: 'Không còn tìm thấy bài nộp hoặc ảnh này.',
    LOCAL_STORAGE: 'Trình duyệt chưa lưu được bài trên thiết bị này. Hãy cho phép lưu trữ hoặc thử lại trên thiết bị khác.',
  };

  function error(code, message = messages[code] || 'Máy chủ chưa xử lý được yêu cầu. Hãy thử lại.') {
    return Object.assign(new Error(message), { code });
  }

  function endpoint() {
    const configured = window.SUBMISSION_CONFIG?.webAppUrl?.trim();
    if (!configured) return '';
    let url;
    try {
      url = new URL(configured);
    } catch (_) {
      throw error('INVALID_URL');
    }
    const webApp = /^\/(?:macros\/|a\/macros\/[^/]+\/)s\/[A-Za-z0-9_-]+\/exec\/?$/;
    if (url.origin !== 'https://script.google.com' || !webApp.test(url.pathname) ||
        url.search || url.hash || url.username || url.password) throw error('INVALID_URL');
    return url.href;
  }

  async function request(body) {
    const url = endpoint();
    if (!url) throw error('NOT_CONFIGURED');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
        credentials: 'omit',
        redirect: 'follow',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      }).catch(() => {
        if (controller.signal.aborted) throw error('TIMEOUT');
        throw error(window.location.protocol === 'file:' ? 'FILE_CONNECTION' : 'CONNECTION');
      });
      if (!response.ok) {
        throw error('HTTP_ERROR', 'Apps Script trả HTTP ' + response.status + '. Hãy kiểm tra URL /exec và quyền truy cập.');
      }
      const result = await response.json().catch(() => {
        throw error(controller.signal.aborted ? 'TIMEOUT' : 'INVALID_RESPONSE');
      });
      if (typeof result?.ok !== 'boolean') throw error('INVALID_RESPONSE');
      if (!result.ok) throw error(result.code || 'SERVER_ERROR');
      return result;
    } finally {
      clearTimeout(timeout);
    }
  }

  function localRecord(id, record) {
    return new Promise((resolve, reject) => {
      let abandoned = false;
      const fail = () => { abandoned = true; reject(error('LOCAL_STORAGE')); };
      let open;
      try {
        open = indexedDB.open('edu-portal-submission-v53', 1);
      } catch (_) {
        fail();
        return;
      }
      open.onblocked = open.onerror = fail;
      open.onupgradeneeded = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('submissions')) db.createObjectStore('submissions', { keyPath: 'MaBaiNop' });
      };
      open.onsuccess = () => {
        const db = open.result;
        if (abandoned) { db.close(); return; }
        try {
          const tx = db.transaction('submissions', record ? 'readwrite' : 'readonly');
          const store = tx.objectStore('submissions');
          const op = record ? store.put(record) : store.get(id);
          tx.oncomplete = () => { db.close(); resolve(op.result); };
          tx.onabort = () => { db.close(); fail(); };
        } catch (_) {
          db.close();
          fail();
        }
      };
    });
  }

  const receiptKey = 'edu-v53:last-local:' + location.pathname;
  async function savePending(record, connectionFailed) {
    const pending = { ...record, ThoiDiemNop: new Date().toISOString(), TrangThaiDuyet: 'ChoDuyet' };
    await localRecord(record.MaBaiNop, pending);
    const stored = await localRecord(record.MaBaiNop);
    if (stored?.MaBaiNop !== record.MaBaiNop || stored.TrangThaiDuyet !== 'ChoDuyet') throw error('LOCAL_STORAGE');
    // sessionStorage carries only the receipt ID for this tab. The submission lives in IndexedDB.
    try { sessionStorage.setItem(receiptKey, record.MaBaiNop); } catch (_) {}
    return connectionFailed
      ? 'Đã lưu bản chờ trên thiết bị này. Chưa xác nhận máy chủ đã nhận bài.'
      : 'Đã lưu bài thử trong trình duyệt này. Bài chưa được gửi cho giáo viên.';
  }

  function newDraft() {
    return { fields: {}, id: null, photo: null, preview: '', photoStatus: '', photoError: false, photoJob: null, saved: '' };
  }

  function imageDataUrl(payload) {
    if (!imageTypes.includes(payload?.imageMimeType) || typeof payload?.imageBase64 !== 'string' ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.imageBase64)) throw error('INVALID_IMAGE');
    return 'data:' + payload.imageMimeType + ';base64,' + payload.imageBase64;
  }

  async function compressImage(source) {
    const photo = new Image();
    photo.src = source;
    await photo.decode();
    if (!photo.naturalWidth || !photo.naturalHeight) throw error('INVALID_IMAGE');
    const scale = Math.min(1, 1280 / photo.naturalWidth, 2560 / photo.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!jpeg || jpeg.type !== 'image/jpeg') throw error('INVALID_IMAGE');
    if (jpeg.size > maxImageBytes) throw error('IMAGE_TOO_LARGE');
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(error('INVALID_IMAGE'));
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(jpeg);
    });
    return { imageMimeType: 'image/jpeg', imageBase64: dataUrl.slice(dataUrl.indexOf(',') + 1) };
  }

  function mount(host, options = {}) {
    const form = document.createElement('form');
    form.className = 'submission-form';
    form.innerHTML =
      '<h3>Nộp kết quả và sản phẩm cho giáo viên</h3>' +
      '<p>Gửi vào phòng chờ giáo viên · Chỉ hiện lên TV khi thầy/cô duyệt</p>' +
      '<p class="submission-mode"></p><p class="submission-receipt" role="status" hidden></p>' +
      '<fieldset class="submission-fields" aria-label="Thông tin bài nộp">' +
        '<label class="submission-field"><span>Họ và tên</span><input name="name" required maxlength="120" autocomplete="off"></label>' +
        '<label class="submission-field"><span>Lớp</span><select name="classroom" required>' +
          '<option value="">Chọn lớp</option><option>7/2</option><option>9/4</option><option>9/6</option><option value="other">Lớp khác</option>' +
        '</select></label>' +
        '<label class="submission-field" data-other-class hidden><span>Nhập lớp</span><input name="otherClass" maxlength="32" autocomplete="off"></label>' +
        '<label class="submission-field"><span>Nhóm (không bắt buộc)</span><input name="group" maxlength="60" autocomplete="off" placeholder="Ví dụ: Nhóm 1"></label>' +
        '<label class="submission-field" data-manual hidden><span>Bài học</span><select name="lesson" disabled></select></label>' +
        '<label class="submission-field" data-manual hidden><span>Điểm (0–10)</span><input name="score" type="number" min="0" max="10" step="any" disabled></label>' +
        '<label class="submission-field" data-manual hidden><span>Thời gian làm (giây)</span><input name="seconds" type="number" min="0" max="86400" step="1" disabled></label>' +
        '<div class="submission-media">' +
          '<label class="submission-field"><span>Ảnh sản phẩm (không bắt buộc)</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"></label>' +
          '<div class="submission-preview" hidden><img alt="Xem trước ảnh sản phẩm"><button type="button" class="submission-secondary">Bỏ ảnh</button></div>' +
          '<p class="submission-photo-status" role="status"></p>' +
        '</div>' +
        '<button type="submit" class="submission-primary">Nộp bài cho giáo viên</button>' +
      '</fieldset><p class="submission-status" role="status"></p>';
    host.append(form);

    const field = name => form.elements.namedItem(name);
    const inputs = ['name', 'classroom', 'otherClass', 'group', 'lesson', 'score', 'seconds'].map(field);
    const mode = form.querySelector('.submission-mode');
    const fields = form.querySelector('fieldset');
    const otherClass = form.querySelector('[data-other-class]');
    const submit = form.querySelector('[type="submit"]');
    const preview = form.querySelector('.submission-preview');
    const thumbnail = preview.querySelector('img');
    const cancelPhoto = preview.querySelector('button');
    const photoStatus = form.querySelector('.submission-photo-status');
    const status = form.querySelector('.submission-status');
    let draft = newDraft();
    let saving = false;

    if (options.lessons) {
      const lesson = field('lesson');
      lesson.add(new Option('Chọn bài học', ''));
      options.lessons.forEach(label => lesson.add(new Option(label, label)));
      form.querySelectorAll('[data-manual]').forEach(label => {
        label.hidden = false;
        const input = label.lastElementChild;
        input.disabled = false;
        input.required = true;
      });
    }

    try {
      mode.textContent = endpoint() ? '' : 'Chế độ thử nghiệm cục bộ. Bài chỉ lưu trong trình duyệt này.';
    } catch (problem) {
      mode.textContent = problem.message;
    }

    const receipt = form.querySelector('.submission-receipt');
    async function restoreReceipt() {
      let id;
      try { id = sessionStorage.getItem(receiptKey); } catch (_) { return; }
      if (!id) return;
      try {
        const stored = await localRecord(id);
        receipt.textContent = stored?.MaBaiNop === id && stored.TrangThaiDuyet === 'ChoDuyet'
          ? 'Đã tìm thấy bản chờ của lần nộp trước trong trình duyệt này.'
          : 'Không tìm thấy bản chờ của lần nộp trước trên thiết bị này.';
      } catch (problem) {
        receipt.textContent = 'Chưa đọc được bản chờ của lần nộp trước. Hãy kiểm tra quyền lưu trữ.';
      }
      receipt.hidden = false;
    }
    restoreReceipt();

    function message(text, failure = false) {
      status.textContent = text;
      status.dataset.error = String(failure);
    }

    function paint() {
      const custom = field('classroom').value === 'other';
      otherClass.hidden = !custom;
      field('otherClass').required = custom;
      fields.disabled = saving || Boolean(draft.saved);
      submit.disabled = saving || Boolean(draft.saved || draft.photoJob || draft.photoError);
      preview.hidden = !(draft.preview || draft.photoError);
      thumbnail.hidden = !draft.preview;
      if (draft.preview) thumbnail.src = draft.preview;
      else thumbnail.removeAttribute('src');
      photoStatus.textContent = draft.photoStatus;
      photoStatus.dataset.error = String(draft.photoError);
    }

    function setDraft(next) {
      draft = next;
      for (const input of inputs) input.value = draft.fields[input.name] || '';
      field('photo').value = '';
      message(draft.saved);
      paint();
    }

    inputs.forEach(input => input.addEventListener('input', () => {
      draft.fields[input.name] = input.value;
      draft.id = null;
      message('');
      if (input.name === 'classroom') paint();
    }));

    cancelPhoto.addEventListener('click', () => {
      draft.photoJob = draft.photo = draft.id = null;
      draft.preview = draft.photoStatus = '';
      draft.photoError = false;
      field('photo').value = '';
      paint();
    });

    field('photo').addEventListener('change', async () => {
      const file = field('photo').files[0];
      if (!file) return;
      const current = draft;
      const job = {};
      current.photoJob = job;
      current.photo = current.id = null;
      current.preview = '';
      current.photoError = false;
      current.photoStatus = 'Đang chuẩn bị ảnh…';
      let source;
      try {
        const namedImage = !file.type && /\.(jpe?g|png|webp)$/i.test(file.name);
        if ((!imageTypes.includes(file.type) && !namedImage) || !file.size) throw error('INVALID_IMAGE');
        if (file.size > 25 * 1024 * 1024) throw new Error('Hãy chọn ảnh gốc dưới 25 MB.');
        source = URL.createObjectURL(file);
        current.preview = source;
        paint();
        const photo = await compressImage(source);
        if (current.photoJob !== job) return;
        current.photo = photo;
        current.preview = imageDataUrl(photo);
        current.photoStatus = 'Ảnh đã sẵn sàng.';
      } catch (problem) {
        if (current.photoJob !== job) return;
        current.preview = '';
        current.photoError = true;
        current.photoStatus = (problem.code || !source ? problem.message : messages.INVALID_IMAGE) + ' Bạn có thể bỏ ảnh để tiếp tục.';
      } finally {
        if (source) URL.revokeObjectURL(source);
        if (current.photoJob === job) current.photoJob = null;
        if (current === draft) paint();
      }
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (saving || draft.saved || draft.photoJob || draft.photoError) return;
      const classroom = field('classroom').value === 'other' ? field('otherClass').value.trim() : field('classroom').value;
      const name = field('name').value.trim();
      const result = options.getResult ? options.getResult() : {
        BaiHoc: field('lesson').value,
        DiemSo: field('score').valueAsNumber,
        ThoiGianLam: field('seconds').valueAsNumber,
      };
      if (!result || !name || !classroom || !result.BaiHoc ||
          !Number.isFinite(result.DiemSo) || !Number.isInteger(result.ThoiGianLam)) {
        message(messages.INVALID_FIELDS, true);
        return;
      }

      saving = true;
      paint();
      message('Đang lưu bài…');
      try {
        if (!draft.id) draft.id = crypto.randomUUID();
        const record = {
          ...result,
          MaBaiNop: draft.id,
          HoVaTen: name,
          Lop: classroom,
          Nhom: field('group').value.trim(),
          ...draft.photo,
        };
        if (endpoint()) {
          try {
            const ack = await request({ action: 'submit', ...record });
            if (ack.MaBaiNop !== record.MaBaiNop) throw error('CONNECTION');
            draft.saved = 'Đã nộp bài cho giáo viên. Trạng thái ban đầu: Chờ duyệt.';
          } catch (problem) {
            if (location.protocol !== 'file:' || problem.code !== 'FILE_CONNECTION') throw problem;
            draft.saved = await savePending(record, true);
          }
        } else {
          draft.saved = await savePending(record, false);
        }
        message(draft.saved);
      } catch (problem) {
        message(problem.message, true);
      } finally {
        saving = false;
        paint();
      }
      if (draft.saved) options.onSaved?.();
    });

    return { setDraft, isBusy: () => saving || Boolean(draft.photoJob) };
  }

  window.StudentSubmissions = Object.freeze({ endpoint, request, imageDataUrl, mount, newDraft });
})();
