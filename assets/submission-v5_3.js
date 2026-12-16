(function () {
  'use strict';

  const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const maxImageBytes = 2 * 1024 * 1024;
  const messages = {
    INVALID_URL: 'URL Apps Script cần là địa chỉ Web App /exec của Google.',
    NOT_CONFIGURED: 'Đây là bản ngoại tuyến. Không có dữ liệu nào được gửi đi.',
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
    const url = window.SUBMISSION_CONFIG?.webAppUrl?.trim();
    if (!url) return '';
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) throw error('INVALID_URL');
    return url;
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
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });
      if (!response.ok) throw error('CONNECTION');
      const result = await response.json();
      if (typeof result?.ok !== 'boolean') throw error('INVALID_RESPONSE');
      if (!result.ok) throw error(result.code || 'SERVER_ERROR');
      return result;
    } catch (problem) {
      if (controller.signal.aborted) throw error('TIMEOUT');
      if (problem instanceof SyntaxError) throw error('INVALID_RESPONSE');
      throw problem instanceof TypeError ? error('CONNECTION') : problem;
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

  async function saveLocal(record) {
    const pending = { ...record, ThoiDiemNop: new Date().toISOString(), TrangThaiDuyet: 'ChoDuyet' };
    await localRecord(record.MaBaiNop, pending);
    const stored = await localRecord(record.MaBaiNop);
    if (stored?.MaBaiNop !== record.MaBaiNop || stored.TrangThaiDuyet !== 'ChoDuyet') throw error('LOCAL_STORAGE');
  }

  const notices = {
    ready: 'Bài sẽ được gửi riêng cho giáo viên để duyệt.',
    local: 'Bài chỉ lưu trên thiết bị này. Thầy chưa nhận được bài.',
    failed: 'Chưa gửi được bài. Em hãy giữ lại kết quả và thử lại sau.',
    sent: 'Đã gửi bài thành công. Bài đang chờ giáo viên duyệt.',
  };

  function destination() {
    try {
      return endpoint() ? 'remote' : 'local';
    } catch {
      return 'invalid';
    }
  }

  function unavailable(target) {
    return target === 'invalid' || (target === 'remote' && navigator.onLine === false);
  }

  function newDraft() {
    return { fields: {}, id: null, photo: null, preview: '', photoStatus: '', photoError: false, photoJob: null, saved: '', failure: '' };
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
      '<h3>Kết quả và sản phẩm học tập</h3>' +
      '<p class="submission-status" role="status" aria-atomic="true"></p>' +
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
          '<label class="submission-field"><span>Ảnh sản phẩm (không bắt buộc)</span>' +
        '<small class="submission-privacy" id="submission-privacy">Chỉ gửi ảnh sản phẩm học tập. Không gửi ảnh có khuôn mặt, họ tên, chữ ký hoặc thông tin cá nhân của em và các bạn.</small>' +
        '<input aria-describedby="submission-privacy" name="photo" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"></label>' +
          '<div class="submission-preview" hidden><img alt="Xem trước ảnh sản phẩm"><button type="button" class="submission-secondary">Bỏ ảnh</button></div>' +
          '<p class="submission-photo-status" role="status"></p>' +
        '</div>' +
        '<button type="submit" class="submission-primary"></button>' +
      '</fieldset>';
    host.append(form);

    const field = name => form.elements.namedItem(name);
    const inputs = ['name', 'classroom', 'otherClass', 'group', 'lesson', 'score', 'seconds'].map(field);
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

    window.addEventListener('online', paint);
    window.addEventListener('offline', paint);

    function message(text, failure = false) {
      if (status.textContent !== text) status.textContent = text;
      status.dataset.error = String(failure);
    }

    function paint() {
      const custom = field('classroom').value === 'other';
      otherClass.hidden = !custom;
      field('otherClass').required = custom;
      const target = draft.saved || destination();
      const local = target === 'local';
      const blocked = unavailable(target);
      fields.disabled = saving || Boolean(draft.saved);
      submit.disabled = fields.disabled || blocked || Boolean(draft.photoJob || draft.photoError);
      submit.textContent = local
        ? (draft.saved ? 'Đã lưu trên máy' : 'Lưu kết quả trên máy')
        : (draft.saved ? 'Đã gửi bài' : 'Nộp bài cho giáo viên');

      if (draft.saved) message(local ? notices.local : notices.sent);
      else if (saving) message(local ? 'Đang lưu bài…' : 'Đang gửi bài…');
      else if (blocked || draft.failure) message(blocked ? notices.failed : draft.failure, true);
      else message(local ? notices.local : notices.ready);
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
      paint();
    }

    paint();
    inputs.forEach(input => input.addEventListener('input', () => {
      draft.fields[input.name] = input.value;
      draft.id = null;
      if (input.name === 'classroom' || draft.failure) {
        draft.failure = '';
        paint();
      }
    }));

    cancelPhoto.addEventListener('click', () => {
      draft.photoJob = draft.photo = draft.id = null;
      draft.failure = '';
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
      current.failure = '';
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
      const target = destination();
      if (unavailable(target)) {
        paint();
        return;
      }
      const classroom = field('classroom').value === 'other' ? field('otherClass').value.trim() : field('classroom').value;
      const name = field('name').value.trim();
      const result = options.getResult ? options.getResult() : {
        BaiHoc: field('lesson').value,
        DiemSo: field('score').valueAsNumber,
        ThoiGianLam: field('seconds').valueAsNumber,
      };
      if (!result || !name || !classroom || !result.BaiHoc ||
          !Number.isFinite(result.DiemSo) || !Number.isInteger(result.ThoiGianLam)) {
        draft.failure = messages.INVALID_FIELDS;
        paint();
        return;
      }

      saving = true;
      draft.failure = '';
      paint();
      try {
        if (!draft.id) draft.id = crypto.randomUUID();
        // Only score fields and the prepared product image belong in a submission.
        const record = {
          MaBaiNop: draft.id,
          BaiHoc: result.BaiHoc,
          DiemSo: result.DiemSo,
          ThoiGianLam: result.ThoiGianLam,
          HoVaTen: name,
          Lop: classroom,
          Nhom: field('group').value.trim(),
        };
        if (draft.photo) {
          record.imageMimeType = draft.photo.imageMimeType;
          record.imageBase64 = draft.photo.imageBase64;
        }
        if (target === 'local') {
          await saveLocal(record);
        } else {
          const ack = await request({ action: 'submit', ...record });
          if (ack.MaBaiNop !== record.MaBaiNop) throw error('INVALID_RESPONSE');
        }
        draft.saved = target;
      } catch {
        draft.failure = target === 'local' ? messages.LOCAL_STORAGE : notices.failed;
      } finally {
        saving = false;
        paint();
      }
      status.scrollIntoView({ block: 'nearest' });
      if (draft.saved) options.onSaved?.();
    });

    return { setDraft, isBusy: () => saving || Boolean(draft.photoJob) };
  }

  window.StudentSubmissions = Object.freeze({ endpoint, request, imageDataUrl, mount, newDraft });
})();
