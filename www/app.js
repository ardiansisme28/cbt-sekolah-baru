/* global ApiClient, DocQuestionParser, CBT_CONFIG */

// ==========================================
// 1. HALAMAN LOGIN & PERAN PENGGUNA
// ==========================================
const AuthUI = {
  role: "SISWA",
  config: {},
  busy: false,

  setExamVisibility(visible) {
    const vExam = document.getElementById("view-exam");
    const grid = document.getElementById("q-grid");
    const nomorPanel = grid ? grid.closest(".card, .nomor-soal-card, .q-grid-card, aside, .sidebar") : null;
    const timerEl = document.getElementById("exam-timer");
    const timerBox = timerEl ? timerEl.closest(".timer-box, .exam-timer-wrap") : null;

    if (!visible) {
      if (vExam) {
        vExam.classList.add("hidden");
        vExam.style.display = "none";
      }
      if (nomorPanel) {
        nomorPanel.classList.add("hidden");
        nomorPanel.style.display = "none";
      }
      if (grid) {
        grid.classList.add("hidden");
        grid.style.display = "none";
      }
      if (timerBox) {
        timerBox.classList.add("hidden");
        timerBox.style.display = "none";
      }
      if (timerEl) {
        timerEl.textContent = "00:00:00";
      }
    } else {
      if (vExam) {
        vExam.classList.remove("hidden");
        vExam.style.display = "";
      }
      if (nomorPanel) {
        nomorPanel.classList.remove("hidden");
        nomorPanel.style.display = "";
      }
      if (grid) {
        grid.classList.remove("hidden");
        grid.style.display = "";
      }
      if (timerBox) {
        timerBox.classList.remove("hidden");
        timerBox.style.display = "";
      }
    }
  },

  async init() {
    this.bindEvents();
    this.resetLoginForm("SISWA");
    try {
      const res = await ApiClient.call("getPublicConfig", {}, { loadingText: "Menghubungkan ke server..." });
      if (res && res.status === "ok") {
        this.config = res.config || {};
        const nameEl = document.getElementById("school-name");
        const logoEl = document.getElementById("school-logo");
        if (nameEl) nameEl.textContent = this.config.Nama_Sekolah || "CBT ONLINE";
        if (logoEl && this.config.Logo_URL) {
          logoEl.src = this.config.Logo_URL;
          logoEl.classList.remove("hidden");
          logoEl.style.display = "block";
        }
      }
    } catch (err) {
      alert("Gagal memuat konfigurasi sekolah: " + err.message);
    }
  },

  resetLoginForm(targetRole) {
    this.busy = false;
    ExamEngine.cleanupSession();
    this.setExamVisibility(false);

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    ["violation-modal", "locked-modal", "loading-modal"].forEach(id => {
      const m = document.getElementById(id);
      if (m) {
        m.classList.add("hidden");
        m.style.display = "none";
      }
    });

    const vRes = document.getElementById("view-result");
    const vDash = document.getElementById("view-dashboard");
    const vLogin = document.getElementById("view-login");
    if (vRes) {
      vRes.classList.add("hidden");
      vRes.style.display = "none";
    }
    if (vDash) {
      vDash.classList.add("hidden");
      vDash.style.display = "none";
    }
    if (vLogin) {
      vLogin.classList.remove("hidden");
      vLogin.style.display = "";
      vLogin.style.pointerEvents = "auto";
    }

    const userEl = document.getElementById("login-user");
    const passEl = document.getElementById("login-pass");
    const tokenEl = document.getElementById("login-token");

    [userEl, passEl, tokenEl].forEach(inp => {
      if (!inp) return;
      inp.disabled = false;
      inp.readOnly = false;
      inp.style.pointerEvents = "auto";
      inp.value = "";
    });

    this.switchRole(targetRole || this.role || "SISWA");
  },

  bindEvents() {
    document.querySelectorAll(".tab-btn").forEach((btn, idx) => {
      const rawRole = (btn.dataset.role || btn.textContent || "").trim().toUpperCase();
      let mappedRole = "SISWA";
      if (rawRole.includes("GURU")) mappedRole = "GURU";
      else if (rawRole.includes("ADMIN")) mappedRole = "ADMIN";
      else if (rawRole.includes("SISWA")) mappedRole = "SISWA";
      else if (idx === 1) mappedRole = "GURU";
      else if (idx === 2) mappedRole = "ADMIN";

      btn.dataset.role = mappedRole;
      btn.type = "button";
      btn.style.pointerEvents = "auto";
      btn.style.cursor = "pointer";
      btn.onclick = (e) => {
        e.preventDefault();
        this.switchRole(mappedRole);
      };
    });

    const loginForm = document.getElementById("login-form") || document.querySelector("#view-login form");
    if (loginForm) {
      loginForm.onsubmit = (e) => this.handleLogin(e);
    }

    const loginBtn = document.getElementById("btn-login");
    if (loginBtn && !loginForm) {
      loginBtn.type = "button";
      loginBtn.onclick = (e) => this.handleLogin(e);
    }
  },

  switchRole(r) {
    const normalized = String(r || "SISWA").trim().toUpperCase();
    this.role = ["SISWA", "GURU", "ADMIN"].includes(normalized) ? normalized : "SISWA";
    this.setExamVisibility(false);

    document.querySelectorAll(".tab-btn").forEach(btn => {
      const isMatch = String(btn.dataset.role || "").toUpperCase() === this.role;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });

    const tokenBox = document.getElementById("token-box");
    const tokenInput = document.getElementById("login-token");
    const loginBtn = document.getElementById("btn-login");

    if (tokenBox) {
      tokenBox.classList.toggle("hidden", this.role !== "SISWA");
      tokenBox.style.display = this.role === "SISWA" ? "" : "none";
    }
    if (tokenInput) {
      tokenInput.required = this.role === "SISWA";
      tokenInput.disabled = false;
      tokenInput.readOnly = false;
    }
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.textContent = this.role === "SISWA" ? "Mulai Ujian" : `Masuk ${this.role}`;
    }
  },

  async handleLogin(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    if (this.busy) return;
    this.busy = true;

    try {
      const userEl = document.getElementById("login-user");
      const passEl = document.getElementById("login-pass");
      const tokenEl = document.getElementById("login-token");

      const username = userEl ? userEl.value.trim() : "";
      const password = passEl ? passEl.value : "";
      const token = tokenEl ? tokenEl.value.trim().toUpperCase() : "";

      if (!username || !password) {
        alert("Username dan Password wajib diisi.");
        return;
      }

      if (this.role === "SISWA") {
        if (token.length !== 3) {
          alert("Token ujian harus 3 huruf kapital.");
          return;
        }
        const res = await ApiClient.call("loginSiswa", { username, password, token }, { loadingText: "Memvalidasi sesi ujian..." });
        if (!res) {
          alert("Tidak ada respons dari server.");
          return;
        }
        if (res.is_locked || res.status === "locked") {
          const lockModal = document.getElementById("locked-modal");
          if (lockModal) {
            lockModal.classList.remove("hidden");
            lockModal.style.display = "";
          }
          return;
        }
        if (res.status !== "ok") {
          alert(res.message || "Login siswa gagal.");
          return;
        }
        ExamEngine.start(res);
      } else {
        const res = await ApiClient.call("loginStaff", { role: this.role, username, password }, { loadingText: "Memeriksa kredensial..." });
        if (!res) {
          alert("Tidak ada respons dari server.");
          return;
        }
        if (res.status !== "ok") {
          alert(res.message || "Login gagal.");
          return;
        }
        await DashboardUI.init(res.role || this.role, res.user || { Nama: username, Username: username }, this.config);
      }
    } catch (err) {
      alert("Terjadi kesalahan saat login: " + err.message);
    } finally {
      this.busy = false;
    }
  }
};

// ==========================================
// 2. RUANG UJIAN SISWA, TIMER SERVER & ANTI-CURANG
// ==========================================
const ExamEngine = {
  payload: null,
  questions: [],
  idx: 0,
  answers: {},
  delta: {},
  offsetMs: 0,
  endMs: 0,
  tTimer: null,
  tSave: null,
  done: true,
  submitting: false,
  antiCheatBound: false,
  resizeBound: false,
  _onVisibilityChange: null,
  _onWindowBlur: null,
  _onFullscreenChange: null,
  _onResize: null,

  isExamActive() {
    const vExam = document.getElementById("view-exam");
    const isHiddenView = !vExam || vExam.classList.contains("hidden") || vExam.style.display === "none";
    return !this.done && !this.submitting && Boolean(this.payload) && !isHiddenView;
  },

  parseTimeMs(val) {
    if (val === null || val === undefined || val === "") return NaN;
    if (typeof val === "number") {
      return Number.isFinite(val) ? val : NaN;
    }
    if (val instanceof Date) {
      const t = val.getTime();
      return Number.isFinite(t) ? t : NaN;
    }
    const str = String(val).trim();
    if (/^\d+$/.test(str)) {
      const num = Number(str);
      return Number.isFinite(num) ? num : NaN;
    }
    const normalized = str.includes("T") ? str : str.replace(" ", "T");
    const parsed = Date.parse(normalized);
    if (Number.isFinite(parsed)) return parsed;
    const fallback = new Date(str).getTime();
    return Number.isFinite(fallback) ? fallback : NaN;
  },

  formatRemainingSeconds(remSec) {
    const safeSec = Math.max(0, Math.floor(Number.isFinite(remSec) ? remSec : 0));
    const h = String(Math.floor(safeSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((safeSec % 3600) / 60)).padStart(2, "0");
    const s = String(safeSec % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  },

  clearTimers() {
    if (this.tTimer) {
      clearInterval(this.tTimer);
      this.tTimer = null;
    }
    if (this.tSave) {
      clearInterval(this.tSave);
      this.tSave = null;
    }
  },

  unbindAntiCheat() {
    if (this._onVisibilityChange) {
      document.removeEventListener("visibilitychange", this._onVisibilityChange);
      this._onVisibilityChange = null;
    }
    if (this._onWindowBlur) {
      window.removeEventListener("blur", this._onWindowBlur);
      this._onWindowBlur = null;
    }
    if (this._onFullscreenChange) {
      document.removeEventListener("fullscreenchange", this._onFullscreenChange);
      this._onFullscreenChange = null;
    }
    this.antiCheatBound = false;
  },

  cleanupSession() {
    this.clearTimers();
    this.unbindAntiCheat();
    this.payload = null;
    this.questions = [];
    this.idx = 0;
    this.answers = {};
    this.delta = {};
    this.offsetMs = 0;
    this.endMs = 0;
    this.done = true;
    this.submitting = false;
  },

  shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  },

  start(p) {
    this.cleanupSession();
    this.payload = p || {};
    const sess = this.payload.session || {};
    const jadwal = this.payload.jadwal || {};

    this.answers = (sess.saved_answers && typeof sess.saved_answers === "object")
      ? Object.assign({}, sess.saved_answers)
      : {};
    this.delta = {};
    this.done = false;
    this.submitting = false;

    const pg = this.shuffle((this.payload.soal || []).filter(q => String(q.Tipe || "").toUpperCase() === "PG"));
    const esai = this.shuffle((this.payload.soal || []).filter(q => String(q.Tipe || "").toUpperCase() !== "PG"));
    this.questions = pg.concat(esai);

    const nowClientMs = Date.now();
    const serverNowMs = this.parseTimeMs(sess.server_now);
    this.offsetMs = Number.isFinite(serverNowMs) ? (serverNowMs - nowClientMs) : 0;

    const baseNowMs = nowClientMs + this.offsetMs;
    const durMenitRaw = Number(sess.durasi_menit ?? jadwal.Durasi_Menit ?? this.payload.durasi_menit ?? 90);
    const durMenit = (Number.isFinite(durMenitRaw) && durMenitRaw > 0) ? durMenitRaw : 90;

    const parsedEndMs = this.parseTimeMs(sess.expected_end_at);
    if (Number.isFinite(parsedEndMs) && parsedEndMs > baseNowMs - 86400000) {
      this.endMs = parsedEndMs;
    } else {
      this.endMs = baseNowMs + durMenit * 60 * 1000;
    }

    const vLogin = document.getElementById("view-login");
    const vRes = document.getElementById("view-result");
    const vDash = document.getElementById("view-dashboard");
    if (vLogin) {
      vLogin.classList.add("hidden");
      vLogin.style.display = "none";
    }
    if (vRes) {
      vRes.classList.add("hidden");
      vRes.style.display = "none";
    }
    if (vDash) {
      vDash.classList.add("hidden");
      vDash.style.display = "none";
    }
    AuthUI.setExamVisibility(true);

    const mapelEl = document.getElementById("exam-mapel");
    const siswaEl = document.getElementById("exam-siswa");
    const timerEl = document.getElementById("exam-timer");
    if (mapelEl) mapelEl.textContent = (this.payload.mapel && this.payload.mapel.Nama_Mapel) || "";
    if (siswaEl && this.payload.siswa) {
      siswaEl.textContent = `(${this.payload.siswa.Nama || ""} - ${this.payload.siswa.Kelas || ""} ${this.payload.siswa.Jurusan || ""})`;
    }
    if (timerEl) {
      const initRem = Math.max(0, Math.floor((this.endMs - (Date.now() + this.offsetMs)) / 1000));
      timerEl.textContent = this.formatRemainingSeconds(initRem);
    }

    if (!this.resizeBound) {
      this._onResize = () => {
        if (this.isExamActive()) this.placeGridAfterNav();
      };
      window.addEventListener("resize", this._onResize);
      this.resizeBound = true;
    }

    this.placeGridAfterNav();
    this.enterFullscreen();
    this.bindAntiCheat();
    this.renderQ(0);
    this.startLoops();
  },

  placeGridAfterNav() {
    if (!this.isExamActive()) {
      AuthUI.setExamVisibility(false);
      return;
    }

    const grid = document.getElementById("q-grid");
    if (!grid) return;

    const btnNext = document.getElementById("btn-next");
    const btnFinish = document.getElementById("btn-finish");
    const btnPrev = document.getElementById("btn-prev");
    const anchorBtn = (btnFinish && !btnFinish.classList.contains("hidden"))
      ? btnFinish
      : (btnNext || btnPrev);

    if (!anchorBtn || !anchorBtn.parentElement) return;

    const soalCard = anchorBtn.closest(".card, .soal-card, .question-box, .q-box") || anchorBtn.parentElement;
    const navRow = anchorBtn.closest(".exam-nav, .nav-buttons, .question-nav, .q-nav") || anchorBtn.parentElement;
    const nomorPanel = grid.closest(".card, .nomor-soal-card, .q-grid-card, aside, .sidebar");
    const targetBlock = (nomorPanel && nomorPanel !== soalCard) ? nomorPanel : grid;

    if (window.innerWidth <= 1024) {
      if (navRow && navRow.parentElement) {
        navRow.insertAdjacentElement("afterend", targetBlock);
      } else if (soalCard && soalCard.parentElement) {
        soalCard.insertAdjacentElement("afterend", targetBlock);
      }
    } else if (nomorPanel && nomorPanel !== soalCard && soalCard.parentElement) {
      soalCard.insertAdjacentElement("afterend", nomorPanel);
    }
  },

  enterFullscreen() {
    if (!this.isExamActive()) return;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  },

  resumeFullscreen() {
    const vm = document.getElementById("violation-modal");
    if (vm) vm.classList.add("hidden");
    this.enterFullscreen();
  },

  bindAntiCheat() {
    this.unbindAntiCheat();
    this.antiCheatBound = true;

    const reportViolation = async (reason) => {
      if (!this.isExamActive() || !this.payload || !this.payload.session) return;
      const deltaCopy = Object.assign({}, this.delta);
      this.delta = {};

      let res = null;
      try {
        res = await ApiClient.call("syncExamState", {
          session_id: this.payload.session.session_id,
          answers_delta: deltaCopy,
          add_violation: true
        }, { silent: true });
      } catch (e) {
        return;
      }

      if (!this.isExamActive()) return;

      if (res && res.server_now) {
        const srvMs = this.parseTimeMs(res.server_now);
        if (Number.isFinite(srvMs)) this.offsetMs = srvMs - Date.now();
      }

      if (res && (res.is_locked || res.status === "locked")) {
        this.done = true;
        this.clearTimers();
        this.unbindAntiCheat();
        const vm = document.getElementById("violation-modal");
        const lm = document.getElementById("locked-modal");
        if (vm) vm.classList.add("hidden");
        if (lm) {
          lm.classList.remove("hidden");
          lm.style.display = "";
        }
        return;
      }

      const vMsg = document.getElementById("violation-msg");
      const vCur = document.getElementById("viol-cur");
      const vMax = document.getElementById("viol-max");
      const vm = document.getElementById("violation-modal");
      if (vMsg) vMsg.textContent = reason;
      if (vCur) vCur.textContent = res ? res.violation_count : 1;
      if (vMax) vMax.textContent = res ? res.max_violations : 3;
      if (vm) {
        vm.classList.remove("hidden");
        vm.style.display = "";
      }
    };

    this._onVisibilityChange = () => {
      if (document.hidden && this.isExamActive()) {
        reportViolation("Terdeteksi berpindah tab atau meminimalkan layar.");
      }
    };
    this._onWindowBlur = () => {
      if (this.isExamActive()) {
        reportViolation("Terdeteksi jendela ujian kehilangan fokus.");
      }
    };
    this._onFullscreenChange = () => {
      if (!document.fullscreenElement && this.isExamActive()) {
        reportViolation("Terdeteksi keluar dari mode layar penuh.");
      }
    };

    document.addEventListener("visibilitychange", this._onVisibilityChange);
    window.addEventListener("blur", this._onWindowBlur);
    document.addEventListener("fullscreenchange", this._onFullscreenChange);
  },

  startLoops() {
    this.clearTimers();
    this.tTimer = setInterval(() => {
      if (!this.isExamActive()) return;
      const syncedNow = Date.now() + this.offsetMs;
      const diffSec = Math.floor((this.endMs - syncedNow) / 1000);
      const rem = Math.max(0, Number.isFinite(diffSec) ? diffSec : 0);
      const timerEl = document.getElementById("exam-timer");
      if (timerEl) timerEl.textContent = this.formatRemainingSeconds(rem);
      if (Number.isFinite(diffSec) && diffSec <= 0 && this.isExamActive()) {
        this.submitNow(true);
      }
    }, 1000);

    const intervalMs = (typeof CBT_CONFIG !== "undefined" && CBT_CONFIG.AUTO_SAVE_INTERVAL_MS)
      ? CBT_CONFIG.AUTO_SAVE_INTERVAL_MS
      : 10000;

    this.tSave = setInterval(async () => {
      if (!this.isExamActive() || Object.keys(this.delta).length === 0) return;
      const deltaCopy = Object.assign({}, this.delta);
      this.delta = {};

      let res = null;
      try {
        res = await ApiClient.call("syncExamState", {
          session_id: this.payload.session.session_id,
          answers_delta: deltaCopy,
          add_violation: false
        }, { silent: true });
      } catch (e) {
        return;
      }

      if (!this.isExamActive()) return;

      if (res && res.server_now) {
        const srvMs = this.parseTimeMs(res.server_now);
        if (Number.isFinite(srvMs)) this.offsetMs = srvMs - Date.now();
      }
      if (res && res.is_locked) {
        this.done = true;
        this.clearTimers();
        this.unbindAntiCheat();
        const lm = document.getElementById("locked-modal");
        if (lm) {
          lm.classList.remove("hidden");
          lm.style.display = "";
        }
      }
    }, intervalMs);
  },

  renderQ(i) {
    if (!this.isExamActive()) return;
    this.idx = i;
    const q = this.questions[i];
    if (!q) return;

    const qNo = document.getElementById("q-no");
    const qTipe = document.getElementById("q-tipe");
    const qTeks = document.getElementById("q-teks");
    if (qNo) qNo.textContent = `Soal ${i + 1}/${this.questions.length}`;
    if (qTipe) qTipe.textContent = q.Tipe;
    if (qTeks) qTeks.textContent = q.Pertanyaan;

    const wrap = document.getElementById("q-img-wrap");
    const qImg = document.getElementById("q-img");
    if (wrap && qImg) {
      if (q.Gambar_URL) {
        qImg.src = q.Gambar_URL;
        wrap.classList.remove("hidden");
      } else {
        wrap.classList.add("hidden");
      }
    }

    const box = document.getElementById("q-opsi");
    if (box) {
      box.innerHTML = "";
      const cur = this.answers[q.ID] || "";

      if (String(q.Tipe || "").toUpperCase() === "PG") {
        ["A", "B", "C", "D", "E"].forEach(k => {
          if (!q["Opsi_" + k]) return;
          const div = document.createElement("div");
          div.className = "opt" + (cur === k ? " selected" : "");
          div.innerHTML = `<b>${k}.</b> <span>${q["Opsi_" + k]}</span>`;
          div.onclick = () => this.setAns(q.ID, k, true);
          box.appendChild(div);
        });
      } else {
        const ta = document.createElement("textarea");
        ta.rows = 5;
        ta.value = cur;
        ta.oninput = (e) => this.setAns(q.ID, e.target.value, false);
        box.appendChild(ta);
      }
    }

    const btnPrev = document.getElementById("btn-prev");
    const btnNext = document.getElementById("btn-next");
    const btnFinish = document.getElementById("btn-finish");
    if (btnPrev) btnPrev.disabled = i === 0;
    const last = i === this.questions.length - 1;
    if (btnNext) btnNext.classList.toggle("hidden", last);
    if (btnFinish) btnFinish.classList.toggle("hidden", !last);
    this.placeGridAfterNav();
    this.renderGrid();
  },

  setAns(id, val, rerender) {
    this.answers[id] = val;
    this.delta[id] = val;
    if (rerender) this.renderQ(this.idx);
    else this.renderGrid();
  },

  renderGrid() {
    if (!this.isExamActive()) return;
    const g = document.getElementById("q-grid");
    if (!g) return;
    g.innerHTML = "";
    this.questions.forEach((q, i) => {
      const b = document.createElement("button");
      b.type = "button";
      const answered = Boolean(this.answers[q.ID] && String(this.answers[q.ID]).trim() !== "");
      b.className = `q-btn ${answered ? "answered" : ""} ${i === this.idx ? "active" : ""}`;
      b.textContent = String(i + 1);
      b.onclick = () => this.renderQ(i);
      g.appendChild(b);
    });
  },

  prev() {
    if (this.idx > 0) this.renderQ(this.idx - 1);
  },

  next() {
    if (this.idx < this.questions.length - 1) this.renderQ(this.idx + 1);
  },

  confirmSubmit() {
    if (this.done || this.submitting) return;
    if (confirm("Kumpulkan jawaban ujian sekarang?")) {
      this.submitNow(false);
    }
  },

  async submitNow(auto) {
    if (this.done || this.submitting) return;
    this.submitting = true;
    this.clearTimers();
    this.unbindAntiCheat();

    const finalAnswers = Object.assign({}, this.answers, this.delta);
    this.delta = {};

    let res = null;
    try {
      res = await ApiClient.call("submitExam", {
        session_id: this.payload.session.session_id,
        username: this.payload.siswa.Username,
        kode_mapel: this.payload.mapel.Kode_Mapel,
        answers: finalAnswers
      }, { loadingText: auto ? "Waktu habis! Mengirim..." : "Mengumpulkan..." });
    } catch (err) {
      alert("Gagal mengirim jawaban: " + err.message);
      this.submitting = false;
      this.bindAntiCheat();
      this.startLoops();
      return;
    }

    this.done = true;
    this.submitting = false;

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    const s = (res && res.summary) ? res.summary : {};
    const infoLines = [];
    if (s.Nama_Siswa) infoLines.push(`Nama: ${s.Nama_Siswa}`);
    if (s.Nama_Mapel) infoLines.push(`Mapel: ${s.Nama_Mapel}`);
    if (s.Benar_PG !== undefined) infoLines.push(`Benar PG: ${s.Benar_PG}`);
    if (s.Salah_PG !== undefined) infoLines.push(`Salah PG: ${s.Salah_PG}`);
    if (s.Status_Esai) infoLines.push(`Esai: ${s.Status_Esai}`);

    const summaryText = infoLines.length > 0
      ? `Jawaban berhasil disimpan.\n\n${infoLines.join("\n")}`
      : "Jawaban berhasil disimpan.";

    alert(summaryText);
    AuthUI.resetLoginForm("SISWA");
  }
};

// ==========================================
// 3. PANEL GURU & PANEL ADMIN
// ==========================================
const DashboardUI = {
  role: "",
  user: null,
  data: {},
  menu: "",
  editingId: null,
  selectedTanggalPengawas: "",

  async init(role, user, cfg) {
    this.role = String(role || "GURU").trim().toUpperCase();
    this.user = user || { Nama: "Pengguna", Username: "" };
    this.editingId = null;

    AuthUI.setExamVisibility(false);

    const vLogin = document.getElementById("view-login");
    const vDash = document.getElementById("view-dashboard");
    if (vLogin) {
      vLogin.classList.add("hidden");
      vLogin.style.display = "none";
    }
    if (vDash) {
      vDash.classList.remove("hidden");
      vDash.style.display = "";
    }

    const schoolEl = document.getElementById("dash-school");
    const roleEl = document.getElementById("dash-role");
    if (schoolEl) schoolEl.textContent = (cfg && cfg.Nama_Sekolah) || "CBT";
    if (roleEl) roleEl.textContent = `${this.user.Nama || this.user.Username} (${this.role})`;

    this.bindLogoutButton();

    try {
      await this.reloadData();
    } catch (err) {
      console.warn("Gagal memuat data awal dashboard:", err);
      this.data = this.data || {};
    }

    this.buildNav();
  },

  bindLogoutButton() {
    const logoutBtn = document.getElementById("btn-logout") || document.querySelector("[data-action='logout']");
    if (logoutBtn) {
      logoutBtn.type = "button";
      logoutBtn.onclick = (e) => {
        e.preventDefault();
        this.logout();
      };
    }
  },

  logout() {
    ExamEngine.cleanupSession();
    this.role = "";
    this.user = null;
    this.editingId = null;
    AuthUI.resetLoginForm("SISWA");
  },

  async reloadData() {
    const res = await ApiClient.call("getAdminData", {
      role: this.role,
      username: this.user.Username
    }, { loadingText: "Memuat data..." });
    if (res && res.status === "ok") {
      this.data = res;
    }
  },

  buildNav() {
    const menus = this.role === "GURU"
      ? [
          { id: "soal", label: "Bank Soal" },
          { id: "hasil", label: "Rekap & PDF" }
        ]
      : [
          { id: "sekolah", label: "Sekolah & Akun" },
          { id: "kj", label: "Kelas & Jurusan" },
          { id: "guru", label: "Data Guru" },
          { id: "siswa", label: "Data Siswa" },
          { id: "mapel", label: "Mata Pelajaran" },
          { id: "jadwal", label: "Jadwal Ujian" },
          { id: "soal", label: "Bank Soal" },
          { id: "kartu-peserta", label: "Kartu Peserta" },
          { id: "kartu-pengawas", label: "Kartu Pengawas" },
          { id: "hasil", label: "Hasil & PDF" }
        ];

    const nav = document.getElementById("dash-nav");
    if (!nav) {
      alert("Elemen navigasi (#dash-nav) tidak ditemukan di halaman.");
      return;
    }

    nav.classList.remove("hidden");
    nav.style.display = "";
    nav.style.pointerEvents = "auto";
    nav.innerHTML = "";

    menus.forEach((m, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.menu = m.id;
      b.className = "m-btn" + (i === 0 ? " active" : "");
      b.textContent = m.label;
      b.style.pointerEvents = "auto";
      b.style.cursor = "pointer";
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        this.editingId = null;
        nav.querySelectorAll(".m-btn").forEach(x => x.classList.remove("active"));
        b.classList.add("active");
        this.openMenu(m.id);
      });
      nav.appendChild(b);
    });

    this.openMenu(menus[0].id);
  },

  cancelEdit() {
    this.editingId = null;
    this.openMenu(this.menu);
  },

  makeKode(nama) {
    const w = String(nama || "").trim().toUpperCase().replace(/[^A-Z\s]/g, "").split(/\s+/).filter(Boolean);
    let p = "MPL";
    if (w.length >= 3) p = w[0][0] + w[1][0] + w[2][0];
    else if (w.length === 2) p = w[0].slice(0, 2) + w[1][0];
    else if (w.length === 1) p = w[0].slice(0, 3).padEnd(3, "X");
    const n = (this.data.mapel || []).filter(m => String(m.Kode_Mapel).startsWith(p)).length + 1;
    return `${p}-${String(n).padStart(2, "0")}`;
  },

  makeToken() {
    const c = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    return Array.from({ length: 3 }, () => c[Math.floor(Math.random() * c.length)]).join("");
  },

  formatJamMenit(val) {
    if (!val) return "--:--";
    if (val instanceof Date && !isNaN(val.getTime())) {
      const hh = String(val.getHours()).padStart(2, "0");
      const mm = String(val.getMinutes()).padStart(2, "0");
      return `${hh}:${mm}`;
    }
    const str = String(val).trim();
    const match = str.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      const hh = String(match[1]).padStart(2, "0");
      const mm = String(match[2]).padStart(2, "0");
      return `${hh}:${mm}`;
    }
    return str;
  },

  onChangeTanggalPengawas(tgl) {
    this.selectedTanggalPengawas = tgl;
    this.openMenu("kartu-pengawas");
  },

  printKartuPengawasPerHari() {
    const area = document.getElementById("area-cetak-pengawas");
    if (!area) {
      alert("Tidak ada kartu pengawas untuk dicetak.");
      return;
    }
    const win = window.open("", "_blank");
    if (!win) {
      alert("Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.");
      return;
    }
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Kartu Pengawas - ${this.selectedTanggalPengawas}</title>
        <style>
          body { font-family: system-ui, sans-serif; padding: 20px; color: #0f172a; }
          .id-card { border: 1.5px solid #334155; border-radius: 8px; padding: 14px; max-width: 650px; margin: auto; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
          th { background: #f1f5f9; }
        </style>
      </head>
      <body>
        ${area.outerHTML}
        <script>
          window.onload = function() { window.print(); };
        <\/script>
      </body>
      </html>
    `);
    win.document.close();
  },

  printHasilSiswa(hasilId) {
    const listHasil = this.data.hasil || [];
    const h = listHasil.find(item => String(item.ID) === String(hasilId));
    if (!h) {
      alert("Data hasil siswa tidak ditemukan.");
      return;
    }

    const cfg = this.data.config || {};
    const namaSekolah = cfg.Nama_Sekolah || "CBT ONLINE";
    const logoUrl = cfg.Logo_URL || "";

    let detailItems = [];
    if (h.Detail_JSON) {
      try {
        const parsed = typeof h.Detail_JSON === "string" ? JSON.parse(h.Detail_JSON) : h.Detail_JSON;
        if (Array.isArray(parsed)) detailItems = parsed;
      } catch (err) {
        detailItems = [];
      }
    }

    if (detailItems.length === 0) {
      const soalMapel = (this.data.bankSoal || []).filter(
        q => String(q.Kode_Mapel || "").trim() === String(h.Kode_Mapel || "").trim()
      );
      detailItems = soalMapel.map(q => ({
        tipe: q.Tipe || "PG",
        pertanyaan: q.Pertanyaan || "",
        jawaban_siswa: "(Detail jawaban tidak tersimpan)",
        kunci: q.Kunci_PG || "-",
        benar: null
      }));
    }

    const soalHtml = detailItems.map((it, idx) => {
      const tipeUpper = String(it.tipe || it.Tipe || "PG").toUpperCase();
      const pertanyaan = it.pertanyaan || it.Pertanyaan || "-";
      const jawaban = (it.jawaban_siswa !== undefined && it.jawaban_siswa !== null && String(it.jawaban_siswa).trim() !== "")
        ? String(it.jawaban_siswa)
        : "<em style='color:#64748b'>Tidak dijawab</em>";

      let statusBadge = "";
      if (tipeUpper === "PG" && it.benar !== undefined && it.benar !== null) {
        statusBadge = it.benar
          ? `<span style="color:#15803d;font-weight:700">Benar</span> (Kunci: ${it.kunci || "-"})`
          : `<span style="color:#b91c1c;font-weight:700">Salah</span> (Kunci: ${it.kunci || "-"})`;
      } else {
        statusBadge = `<span>Esai</span>`;
      }

      return `
        <div class="soal-item">
          <div class="soal-head">
            <span><b>No. ${idx + 1}</b> [${tipeUpper}]</span>
            <span>${statusBadge}</span>
          </div>
          <div class="soal-tanya">${pertanyaan}</div>
          <div class="soal-jawab"><b>Jawaban Siswa:</b> ${jawaban}</div>
        </div>
      `;
    }).join("");

    const logoHtml = logoUrl
      ? `<img src="${logoUrl}" alt="Logo Sekolah" style="width:60px;height:60px;object-fit:contain;border-radius:6px" />`
      : "";

    const win = window.open("", "_blank");
    if (!win) {
      alert("Pop-up diblokir browser. Izinkan pop-up untuk mencetak hasil siswa.");
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Hasil Ujian - ${h.Nama_Siswa || "Siswa"}</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a; line-height: 1.45; }
          .kop { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px; }
          .kop-title { font-size: 1.25rem; font-weight: 700; margin: 0; }
          .kop-sub { font-size: 0.9rem; color: #475569; margin: 2px 0 0; }
          .bio-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px; font-size: 0.95rem; }
          .soal-item { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; page-break-inside: avoid; }
          .soal-head { display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 6px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 4px; }
          .soal-tanya { margin-bottom: 6px; font-weight: 500; }
          .soal-jawab { background: #f1f5f9; padding: 6px 8px; border-radius: 6px; font-size: 0.92rem; }
          @media print {
            body { padding: 10px; }
          }
        </style>
      </head>
      <body>
        <div class="kop">
          ${logoHtml}
          <div>
            <div class="kop-title">${namaSekolah}</div>
            <div class="kop-sub">Lembar Hasil & Jawaban Ujian Siswa</div>
          </div>
        </div>

        <div class="bio-grid">
          <div><b>Nama Siswa:</b> ${h.Nama_Siswa || "-"}</div>
          <div><b>Kelas / Jurusan:</b> ${h.Kelas || "-"} ${h.Jurusan || ""}</div>
          <div><b>Mata Pelajaran:</b> ${h.Nama_Mapel || h.Kode_Mapel || "-"}</div>
          <div><b>Waktu Submit:</b> ${h.Waktu_Submit || "-"}</div>
          <div><b>Benar PG:</b> ${h.Benar_PG ?? 0} &nbsp;|&nbsp; <b>Salah PG:</b> ${h.Salah_PG ?? 0}</div>
          <div><b>Esai:</b> ${h.Status_Esai || "-"} ${h.Nilai_Esai ? `(Nilai: ${h.Nilai_Esai})` : ""}</div>
        </div>

        <h3 style="margin:0 0 10px">Rincian Soal & Jawaban Siswa</h3>
        ${soalHtml || "<p>Tidak ada rincian soal untuk hasil ini.</p>"}

        <script>
          window.onload = function() { window.print(); };
        <\/script>
      </body>
      </html>
    `);
    win.document.close();
  },

  openMenu(id) {
    this.menu = id;
    const main = document.getElementById("dash-main");
    if (!main) return;
    main.classList.remove("hidden");
    main.style.display = "";

    const cfg = this.data.config || {};

    if (id === "sekolah") {
      main.innerHTML = `<div class="card"><h3>Sekolah & Akun Admin</h3>
        <div class="form-group"><label>Nama Sekolah</label><input id="c-nama" value="${cfg.Nama_Sekolah || ""}" /></div>
        <div class="form-group"><label>URL Logo Saat Ini</label><input id="c-logo-url" value="${cfg.Logo_URL || ""}" placeholder="URL Logo atau upload file baru" /></div>
        <div class="form-group"><label>Upload Logo Baru</label><input type="file" id="c-logo" accept="image/*" /></div>
        <button type="button" class="btn btn-primary" onclick="DashboardUI.saveSekolah()">Simpan / Update Sekolah</button><hr/>
        <div class="form-group"><label>Username Admin</label><input id="a-user" value="${this.user.Username || ""}" /></div>
        <div class="form-group"><label>Password Admin Baru</label><input type="password" id="a-pass" placeholder="Isi password baru" /></div>
        <button type="button" class="btn btn-success" onclick="DashboardUI.saveAdmin()">Update Akun Admin</button></div>`;
    } else if (id === "mapel") {
      const editing = this.editingId ? (this.data.mapel || []).find(x => String(x.ID) === String(this.editingId)) : null;
      const kj = (this.data.kelasJurusan || []).map(x => {
        const val = `${x.Kelas}|${x.Jurusan}`;
        const sel = editing && editing.Kelas === x.Kelas && editing.Jurusan === x.Jurusan ? "selected" : "";
        return `<option value="${val}" ${sel}>${x.Kelas} ${x.Jurusan}</option>`;
      }).join("");
      const gr = (this.data.guru || []).map(x => {
        const sel = editing && editing.Guru_Username === x.Username ? "selected" : "";
        return `<option value="${x.Username}" ${sel}>${x.Nama}</option>`;
      }).join("");
      const rows = (this.data.mapel || []).map(m => `<tr>
        <td>${m.Kode_Mapel}</td><td>${m.Nama_Mapel}</td><td>${m.Kelas} ${m.Jurusan}</td><td>${m.Guru_Username}</td>
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.startEditMapel('${m.ID}')">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DashboardUI.del('Mapel','${m.ID}')">Hapus</button>
        </td>
      </tr>`).join("");

      main.innerHTML = `<div class="card"><h3>${editing ? "Edit Mata Pelajaran" : "Tambah Mata Pelajaran"}</h3>
        <input id="m-nama" placeholder="Nama Mapel" value="${editing ? editing.Nama_Mapel : ""}" oninput="if(!DashboardUI.editingId) document.getElementById('m-kode').value=DashboardUI.makeKode(this.value)" />
        <input id="m-kode" placeholder="Kode Otomatis" value="${editing ? editing.Kode_Mapel : ""}" ${editing ? "" : "readonly"} style="margin-top:6px" />
        <select id="m-kj" style="margin-top:6px">${kj}</select>
        <select id="m-guru" style="margin-top:6px">${gr}</select>
        <div style="margin-top:8px">
          <button type="button" class="btn btn-primary" onclick="DashboardUI.addMapel()">${editing ? "Simpan Perubahan" : "Tambah"}</button>
          ${editing ? `<button type="button" class="btn btn-secondary" onclick="DashboardUI.cancelEdit()">Batal Edit</button>` : ""}
        </div>
        <table><thead><tr><th>Kode</th><th>Mapel</th><th>Target</th><th>Guru</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    } else if (id === "jadwal") {
      const editing = this.editingId ? (this.data.jadwal || []).find(x => String(x.ID) === String(this.editingId)) : null;
      const mp = (this.data.mapel || []).map(m => {
        const sel = editing && editing.Kode_Mapel === m.Kode_Mapel ? "selected" : "";
        return `<option value="${m.Kode_Mapel}" ${sel}>${m.Kode_Mapel} - ${m.Nama_Mapel}</option>`;
      }).join("");
      const rows = (this.data.jadwal || []).map(j => `<tr>
        <td>${j.Kode_Mapel}</td><td>${j.Tanggal}</td><td>${this.formatJamMenit(j.Jam_Mulai)}-${this.formatJamMenit(j.Jam_Selesai)}</td><td>${j.Durasi_Menit}m</td><td>${j.Max_Peringatan}x</td><td><b>${j.Token}</b></td>
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.startEditJadwal('${j.ID}')">Edit</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.regenToken('${j.ID}')">Acak</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DashboardUI.del('Jadwal','${j.ID}')">Hapus</button>
        </td>
      </tr>`).join("");
      const locked = (this.data.sessions || []).map(s => `<tr><td>${s.Username}</td><td>${s.Kode_Mapel}</td><td><button type="button" class="btn btn-success btn-sm" onclick="DashboardUI.unlock('${s.Session_ID}')">Buka Kunci</button></td></tr>`).join("");

      main.innerHTML = `<div class="card"><h3>${editing ? "Edit Jadwal Ujian" : "Jadwal Ujian"}</h3>
        <select id="j-mp">${mp}</select>
        <input type="date" id="j-tgl" value="${editing ? editing.Tanggal : ""}" style="margin-top:6px" />
        <input type="time" id="j-mulai" value="${editing ? this.formatJamMenit(editing.Jam_Mulai) : "07:30"}" style="margin-top:6px" />
        <input type="time" id="j-selesai" value="${editing ? this.formatJamMenit(editing.Jam_Selesai) : "09:30"}" style="margin-top:6px" />
        <input type="number" id="j-dur" value="${editing ? editing.Durasi_Menit : 90}" placeholder="Durasi menit" style="margin-top:6px" />
        <input type="number" id="j-max" value="${editing ? editing.Max_Peringatan : 3}" placeholder="Max peringatan" style="margin-top:6px" />
        <div style="margin-top:8px">
          <button type="button" class="btn btn-primary" onclick="DashboardUI.addJadwal()">${editing ? "Simpan Perubahan" : "Simpan Jadwal"}</button>
          ${editing ? `<button type="button" class="btn btn-secondary" onclick="DashboardUI.cancelEdit()">Batal Edit</button>` : ""}
        </div>
        <table><thead><tr><th>Mapel</th><th>Tanggal</th><th>Jam</th><th>Durasi</th><th>Max</th><th>Token</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table>
        ${locked ? `<h4 style="color:red;margin-top:1rem">Sesi Terkunci</h4><table><tbody>${locked}</tbody></table>` : ""}</div>`;
    } else if (id === "soal") {
      const editing = this.editingId ? (this.data.bankSoal || []).find(x => String(x.ID) === String(this.editingId)) : null;
      const selectedMapel = editing ? editing.Kode_Mapel : null;
      const mp = (this.data.mapel || []).map(m => {
        const sel = selectedMapel && selectedMapel === m.Kode_Mapel ? "selected" : "";
        return `<option value="${m.Kode_Mapel}" data-t="${m.Kelas} ${m.Jurusan}" ${sel}>${m.Kode_Mapel} - ${m.Nama_Mapel}</option>`;
      }).join("");

      main.innerHTML = `<div class="card soal-compact">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
          <h3 style="margin:0">${editing ? "Edit Soal" : "Bank Soal"}</h3>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
            <select id="s-mp" onchange="DashboardUI.renderSoalList()" style="width:auto;min-width:190px">${mp}</select>
            <span id="s-badge" class="badge"></span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin-bottom:6px">
          <select id="s-tipe">
            <option value="PG" ${editing && editing.Tipe === "PG" ? "selected" : ""}>PG</option>
            <option value="ESAI" ${editing && editing.Tipe === "ESAI" ? "selected" : ""}>ESAI</option>
          </select>
          <select id="o-kunci">
            ${["A", "B", "C", "D", "E"].map(k => `<option value="${k}" ${editing && editing.Kunci_PG === k ? "selected" : ""}>Kunci: ${k}</option>`).join("")}
          </select>
          <input id="s-img-url" placeholder="URL Gambar (opsional)" value="${editing ? (editing.Gambar_URL || "") : ""}" />
          <input type="file" id="s-img" accept="image/*" title="Upload Gambar Soal" />
        </div>

        <textarea id="s-tanya" rows="2" placeholder="Tulis pertanyaan soal..." style="width:100%;margin-bottom:6px">${editing ? editing.Pertanyaan : ""}</textarea>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px;margin-bottom:8px">
          <input id="o-a" placeholder="Opsi A" value="${editing ? (editing.Opsi_A || "") : ""}" />
          <input id="o-b" placeholder="Opsi B" value="${editing ? (editing.Opsi_B || "") : ""}" />
          <input id="o-c" placeholder="Opsi C" value="${editing ? (editing.Opsi_C || "") : ""}" />
          <input id="o-d" placeholder="Opsi D" value="${editing ? (editing.Opsi_D || "") : ""}" />
          <input id="o-e" placeholder="Opsi E" value="${editing ? (editing.Opsi_E || "") : ""}" />
        </div>

        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding-top:6px;border-top:1px solid #e2e8f0">
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <button type="button" class="btn btn-primary btn-sm" onclick="DashboardUI.addSoal()">${editing ? "Simpan Perubahan" : "Simpan Soal"}</button>
            ${editing ? `<button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.cancelEdit()">Batal Edit</button>` : ""}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
            <input type="file" id="s-doc" accept=".doc,.docx,.rtf" style="max-width:200px" />
            <button type="button" class="btn btn-success btn-sm" onclick="DashboardUI.importDoc()">Import DOC</button>
          </div>
        </div>

        <div id="s-list" style="margin-top:10px"></div>
      </div>`;
      this.renderSoalList();
    } else if (id === "kartu-peserta") {
      const cards = (this.data.siswa || []).map(s => {
        const jd = (this.data.jadwal || []).filter(j => {
          const m = (this.data.mapel || []).find(x => x.Kode_Mapel === j.Kode_Mapel);
          return m && m.Kelas === s.Kelas && m.Jurusan === s.Jurusan;
        });
        return `<div class="id-card"><b>${cfg.Nama_Sekolah || ""}</b> — Kartu Peserta<br/>Nama: <b>${s.Nama}</b> (${s.Kelas} ${s.Jurusan})<br/>User: <b>${s.Username}</b> | Pass: <b>${s.Password}</b><table><tr><th>Tgl</th><th>Jam</th><th>Mapel</th></tr>${jd.map(j => `<tr><td>${j.Tanggal}</td><td>${this.formatJamMenit(j.Jam_Mulai)}-${this.formatJamMenit(j.Jam_Selesai)}</td><td>${j.Kode_Mapel}</td></tr>`).join("")}</table></div>`;
      }).join("");
      main.innerHTML = `<div class="card"><button type="button" class="btn btn-primary no-print" onclick="window.print()">Cetak Kartu Peserta</button><div class="cards-grid">${cards}</div></div>`;
    } else if (id === "kartu-pengawas") {
      const jadwalList = this.data.jadwal || [];
      const mapelList = this.data.mapel || [];

      const tanggalSet = new Set();
      jadwalList.forEach(j => {
        if (j.Tanggal) tanggalSet.add(String(j.Tanggal).trim());
      });
      const daftarTanggal = Array.from(tanggalSet).sort();

      if (!this.selectedTanggalPengawas || !daftarTanggal.includes(this.selectedTanggalPengawas)) {
        this.selectedTanggalPengawas = daftarTanggal[0] || "";
      }

      const pilihanTanggal = daftarTanggal.map(tgl =>
        `<option value="${tgl}" ${tgl === this.selectedTanggalPengawas ? "selected" : ""}>${tgl}</option>`
      ).join("");

      const filteredJadwal = jadwalList.filter(j =>
        String(j.Tanggal || "").trim() === String(this.selectedTanggalPengawas || "").trim()
      );

      const rows = filteredJadwal.map(j => {
        const mp = mapelList.find(m => String(m.Kode_Mapel || "").trim() === String(j.Kode_Mapel || "").trim());
        const namaMapel = mp ? (mp.Nama_Mapel || j.Kode_Mapel) : (j.Kode_Mapel || "-");
        const jamMulai = this.formatJamMenit(j.Jam_Mulai);
        const jamSelesai = this.formatJamMenit(j.Jam_Selesai);
        const token = j.Token || "-";

        return `
          <tr>
            <td>${jamMulai}</td>
            <td>${jamSelesai}</td>
            <td>${namaMapel}</td>
            <td><b>${token}</b></td>
          </tr>
        `;
      }).join("");

      const kartuHtml = this.selectedTanggalPengawas
        ? `
          <div id="area-cetak-pengawas" class="id-card">
            <div style="border-bottom:1px solid #cbd5e1;padding-bottom:6px;margin-bottom:8px">
              <b>${cfg.Nama_Sekolah || "CBT ONLINE"}</b> — Kartu Pengawas<br/>
              <span>Hari / Tanggal: <b>${this.selectedTanggalPengawas}</b></span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Jam Mulai</th>
                  <th>Jam Selesai</th>
                  <th>Nama Mata Pelajaran</th>
                  <th>Token</th>
                </tr>
              </thead>
              <tbody>
                ${rows || `<tr><td colspan="4">Tidak ada jadwal pada tanggal ini.</td></tr>`}
              </tbody>
            </table>
          </div>
        `
        : `<p>Belum ada jadwal ujian yang tersimpan.</p>`;

      main.innerHTML = `
        <div class="card">
          <h3>Kartu Pengawas (Cetak Per Hari)</h3>
          <div class="no-print" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px">
            <label style="margin:0">Pilih Hari / Tanggal:</label>
            <select id="filter-tgl-pengawas" style="max-width:220px" onchange="DashboardUI.onChangeTanggalPengawas(this.value)">
              ${pilihanTanggal || `<option value="">-- Kosong --</option>`}
            </select>
            <button type="button" class="btn btn-primary" onclick="DashboardUI.printKartuPengawasPerHari()">Cetak Kartu Hari Ini</button>
          </div>
          <div class="cards-grid">${kartuHtml}</div>
        </div>
      `;
    } else if (id === "hasil") {
      const listHasil = this.data.hasil || [];
      const rows = listHasil.map(h => `<tr>
        <td>${h.Waktu_Submit || "-"}</td>
        <td>${h.Nama_Siswa || "-"}</td>
        <td>${h.Kelas || "-"} ${h.Jurusan || ""}</td>
        <td>${h.Nama_Mapel || "-"}</td>
        <td>${h.Benar_PG ?? 0}</td>
        <td>${h.Salah_PG ?? 0}</td>
        <td>${h.Status_Esai || "-"}</td>
        <td class="no-print" style="white-space:nowrap">
          <button type="button" class="btn btn-primary btn-sm" onclick="DashboardUI.printHasilSiswa('${h.ID}')">Print</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DashboardUI.del('Hasil','${h.ID}')">Hapus</button>
        </td>
      </tr>`).join("");

      main.innerHTML = `<div class="card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
          <h3 style="margin:0">Hasil Ujian & Cetak Per Siswa</h3>
          <div class="no-print" style="display:flex;gap:6px">
            <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.reloadData().then(()=>DashboardUI.openMenu('hasil'))">Refresh</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="window.print()">Cetak Rekap Semua</button>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Siswa</th>
              <th>Kelas</th>
              <th>Mapel</th>
              <th>Benar</th>
              <th>Salah</th>
              <th>Esai</th>
              <th class="no-print">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows || `<tr><td colspan="8">Belum ada data hasil ujian.</td></tr>`}
          </tbody>
        </table>
      </div>`;
    } else if (id === "siswa") {
      const list = this.data.siswa || [];
      const kjList = this.data.kelasJurusan || [];
      const editing = this.editingId ? list.find(r => String(r.ID) === String(this.editingId)) : null;

      const kelasSet = new Set(kjList.map(x => String(x.Kelas || "").trim()).filter(Boolean));
      const jurusanSet = new Set(kjList.map(x => String(x.Jurusan || "").trim()).filter(Boolean));
      if (editing && editing.Kelas) kelasSet.add(String(editing.Kelas).trim());
      if (editing && editing.Jurusan) jurusanSet.add(String(editing.Jurusan).trim());

      const kelasOptions = Array.from(kelasSet).map(k =>
        `<option value="${k}" ${editing && String(editing.Kelas || "").trim() === k ? "selected" : ""}>${k}</option>`
      ).join("");

      const jurusanOptions = Array.from(jurusanSet).map(j =>
        `<option value="${j}" ${editing && String(editing.Jurusan || "").trim() === j ? "selected" : ""}>${j}</option>`
      ).join("");

      const kelasFieldHtml = kelasOptions
        ? `<select id="f-Kelas" style="margin-right:6px;margin-bottom:6px">${kelasOptions}</select>`
        : `<select id="f-Kelas" style="margin-right:6px;margin-bottom:6px"><option value="">-- Isi Menu Kelas & Jurusan Dulu --</option></select>`;

      const jurusanFieldHtml = jurusanOptions
        ? `<select id="f-Jurusan" style="margin-right:6px;margin-bottom:6px">${jurusanOptions}</select>`
        : `<select id="f-Jurusan" style="margin-right:6px;margin-bottom:6px"><option value="">-- Isi Menu Kelas & Jurusan Dulu --</option></select>`;

      const fields = ["NIS", "Nama", "Kelas", "Jurusan", "Username", "Password"];
      const inputsHtml = `
        <input id="f-NIS" placeholder="NIS" value="${editing ? (editing.NIS || "") : ""}" style="margin-right:6px;margin-bottom:6px" />
        <input id="f-Nama" placeholder="Nama" value="${editing ? (editing.Nama || "") : ""}" style="margin-right:6px;margin-bottom:6px" />
        ${kelasFieldHtml}
        ${jurusanFieldHtml}
        <input id="f-Username" placeholder="Username" value="${editing ? (editing.Username || "") : ""}" style="margin-right:6px;margin-bottom:6px" />
        <input id="f-Password" placeholder="Password" value="${editing ? (editing.Password || "") : ""}" style="margin-right:6px;margin-bottom:6px" />
      `;

      const rows = list.map(r => `<tr>
        ${fields.map(f => `<td>${r[f] || ""}</td>`).join("")}
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.startEditCrud('${r.ID}')">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DashboardUI.del('Siswa','${r.ID}')">Hapus</button>
        </td>
      </tr>`).join("");

      main.innerHTML = `<div class="card"><h3>${editing ? "Edit Siswa" : "Data Siswa"}</h3>
        ${inputsHtml}
        <div>
          <button type="button" class="btn btn-primary" onclick="DashboardUI.saveCrud('Siswa')">${editing ? "Simpan Perubahan" : "Simpan"}</button>
          ${editing ? `<button type="button" class="btn btn-secondary" onclick="DashboardUI.cancelEdit()">Batal Edit</button>` : ""}
        </div>
        <table><thead><tr>${fields.map(f => `<th>${f}</th>`).join("")}<th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    } else {
      const map = {
        kj: { sheet: "KelasJurusan", key: "kelasJurusan", fields: ["Kelas", "Jurusan"] },
        guru: { sheet: "Guru", key: "guru", fields: ["NIP", "Nama", "Username", "Password"] }
      }[id];

      const list = this.data[map.key] || [];
      const editing = this.editingId ? list.find(r => String(r.ID) === String(this.editingId)) : null;

      const inputs = map.fields.map(f => {
        const val = editing ? (editing[f] || "") : "";
        return `<input id="f-${f}" placeholder="${f}" value="${val}" style="margin-right:6px;margin-bottom:6px" />`;
      }).join("");

      const rows = list.map(r => `<tr>
        ${map.fields.map(f => `<td>${r[f] || ""}</td>`).join("")}
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.startEditCrud('${r.ID}')">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DashboardUI.del('${map.sheet}','${r.ID}')">Hapus</button>
        </td>
      </tr>`).join("");

      main.innerHTML = `<div class="card"><h3>${editing ? "Edit " + map.sheet : map.sheet}</h3>
        ${inputs}
        <div>
          <button type="button" class="btn btn-primary" onclick="DashboardUI.saveCrud('${map.sheet}')">${editing ? "Simpan Perubahan" : "Simpan"}</button>
          ${editing ? `<button type="button" class="btn btn-secondary" onclick="DashboardUI.cancelEdit()">Batal Edit</button>` : ""}
        </div>
        <table><thead><tr>${map.fields.map(f => `<th>${f}</th>`).join("")}<th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
  },

  startEditCrud(id) {
    this.editingId = id;
    this.openMenu(this.menu);
  },

  startEditMapel(id) {
    this.editingId = id;
    this.openMenu("mapel");
  },

  startEditJadwal(id) {
    this.editingId = id;
    this.openMenu("jadwal");
  },

  startEditSoal(id) {
    this.editingId = id;
    this.openMenu("soal");
  },

  async saveCrud(sheetName) {
    const fieldMap = {
      KelasJurusan: ["Kelas", "Jurusan"],
      Guru: ["NIP", "Nama", "Username", "Password"],
      Siswa: ["NIS", "Nama", "Kelas", "Jurusan", "Username", "Password"]
    };
    const fields = fieldMap[sheetName] || [];
    const record = {};
    if (this.editingId) record.ID = this.editingId;
    fields.forEach(f => {
      const el = document.getElementById("f-" + f);
      record[f] = el ? String(el.value || "").trim() : "";
    });
    if (sheetName === "Siswa" && (!record.Kelas || !record.Jurusan)) {
      alert("Pilih Kelas dan Jurusan terlebih dahulu (pastikan sudah diisi di menu Kelas & Jurusan).");
      return;
    }
    await ApiClient.call("saveRecord", { sheetName, record });
    this.editingId = null;
    await this.reloadData();
    this.openMenu(this.menu);
  },

  async saveSekolah() {
    const rec = {
      Nama_Sekolah: document.getElementById("c-nama").value.trim(),
      Logo_URL: document.getElementById("c-logo-url").value.trim()
    };
    const f = document.getElementById("c-logo").files[0];
    if (f) {
      const up = await ApiClient.call("uploadFile", {
        base64Data: await this.toB64(f),
        mimeType: f.type,
        fileName: f.name
      });
      if (up && up.url) rec.Logo_URL = up.url;
    }
    await ApiClient.call("saveRecord", { sheetName: "Config", record: rec });
    await this.reloadData();
    alert("Profil sekolah berhasil disimpan!");
  },

  async saveAdmin() {
    await ApiClient.call("saveRecord", {
      sheetName: "Admin",
      record: {
        ID: this.user.ID,
        Nama: this.user.Nama,
        Username: document.getElementById("a-user").value.trim(),
        Password: document.getElementById("a-pass").value
      }
    });
    alert("Akun admin diperbarui. Silakan login ulang.");
    this.logout();
  },

  async addMapel() {
    const parts = document.getElementById("m-kj").value.split("|");
    const record = {
      Kode_Mapel: document.getElementById("m-kode").value.trim(),
      Nama_Mapel: document.getElementById("m-nama").value.trim(),
      Kelas: parts[0] || "",
      Jurusan: parts[1] || "",
      Guru_Username: document.getElementById("m-guru").value
    };
    if (this.editingId) record.ID = this.editingId;
    await ApiClient.call("saveRecord", { sheetName: "Mapel", record });
    this.editingId = null;
    await this.reloadData();
    this.openMenu("mapel");
  },

  async addJadwal() {
    const existing = this.editingId ? (this.data.jadwal || []).find(x => String(x.ID) === String(this.editingId)) : null;
    const record = {
      Kode_Mapel: document.getElementById("j-mp").value,
      Tanggal: document.getElementById("j-tgl").value,
      Jam_Mulai: this.formatJamMenit(document.getElementById("j-mulai").value),
      Jam_Selesai: this.formatJamMenit(document.getElementById("j-selesai").value),
      Durasi_Menit: document.getElementById("j-dur").value,
      Max_Peringatan: document.getElementById("j-max").value,
      Token: existing ? existing.Token : this.makeToken()
    };
    if (this.editingId) record.ID = this.editingId;
    await ApiClient.call("saveRecord", { sheetName: "Jadwal", record });
    this.editingId = null;
    await this.reloadData();
    this.openMenu("jadwal");
  },

  async regenToken(id) {
    const item = (this.data.jadwal || []).find(x => x.ID === id);
    if (!item) return;
    item.Token = this.makeToken();
    await ApiClient.call("saveRecord", { sheetName: "Jadwal", record: item });
    await this.reloadData();
    this.openMenu("jadwal");
  },

  async unlock(session_id) {
    await ApiClient.call("unlockSession", { session_id });
    await this.reloadData();
    this.openMenu("jadwal");
  },

  renderSoalList() {
    const sel = document.getElementById("s-mp");
    if (!sel || !sel.options[sel.selectedIndex]) return;
    const badge = document.getElementById("s-badge");
    if (badge) badge.textContent = "Target: " + sel.options[sel.selectedIndex].dataset.t;
    const rows = (this.data.bankSoal || [])
      .filter(q => q.Kode_Mapel === sel.value)
      .map((q, i) => `<tr>
        <td>${i + 1}</td><td>${q.Tipe}</td><td>${q.Pertanyaan}</td><td>${q.Kunci_PG || "-"}</td>
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardUI.startEditSoal('${q.ID}')">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="DashboardUI.del('BankSoal','${q.ID}')">Hapus</button>
        </td>
      </tr>`)
      .join("");
    const listEl = document.getElementById("s-list");
    if (listEl) {
      listEl.innerHTML = `<table><thead><tr><th>No</th><th>Tipe</th><th>Soal</th><th>Kunci</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table>`;
    }
  },

  async addSoal() {
    let imgUrl = document.getElementById("s-img-url").value.trim();
    const f = document.getElementById("s-img").files[0];
    if (f) {
      const up = await ApiClient.call("uploadFile", {
        base64Data: await this.toB64(f),
        mimeType: f.type,
        fileName: f.name
      });
      if (up && up.url) imgUrl = up.url;
    }
    const tipe = document.getElementById("s-tipe").value;
    const record = {
      Kode_Mapel: document.getElementById("s-mp").value,
      Tipe: tipe,
      Pertanyaan: document.getElementById("s-tanya").value.trim(),
      Gambar_URL: imgUrl,
      Opsi_A: document.getElementById("o-a").value,
      Opsi_B: document.getElementById("o-b").value,
      Opsi_C: document.getElementById("o-c").value,
      Opsi_D: document.getElementById("o-d").value,
      Opsi_E: document.getElementById("o-e").value,
      Kunci_PG: tipe === "PG" ? document.getElementById("o-kunci").value : ""
    };
    if (this.editingId) record.ID = this.editingId;
    await ApiClient.call("saveRecord", { sheetName: "BankSoal", record });
    this.editingId = null;
    await this.reloadData();
    this.openMenu("soal");
  },

  async importDoc() {
    const f = document.getElementById("s-doc").files[0];
    if (!f) {
      alert("Pilih file .doc / .docx / .rtf terlebih dahulu.");
      return;
    }
    const items = await DocQuestionParser.parseFile(f);
    await ApiClient.call("importSoalBatch", {
      kode_mapel: document.getElementById("s-mp").value,
      items: items
    });
    await this.reloadData();
    this.renderSoalList();
    alert(`Berhasil mengimpor ${items.length} soal.`);
  },

  async del(sheetName, id) {
    if (!confirm("Hapus data ini?")) return;
    await ApiClient.call("deleteRecord", { sheetName, id });
    if (this.editingId === id) this.editingId = null;
    await this.reloadData();
    this.openMenu(this.menu);
  },

  toB64(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(file);
    });
  }
};

window.addEventListener("DOMContentLoaded", () => {
  AuthUI.init();
});