/* Student Attendance Management System
   Front-end only. Data in localStorage.
*/

(() => {

  // --- helpers ---
  const $ = (sel) => document.querySelector(sel);
  const fmtDate = (d) => d.toISOString().slice(0, 10);
  const today = new Date();
  function uuid() { return Math.random().toString(36).slice(2, 9); }

  // --- storage ---
  const STORAGE_KEY = "sa_classes";
  const TEACHER_KEY = "sa_teacher";

  function loadClasses() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch (e) { return []; }
  }
  function saveClasses(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function getTeacher() { return localStorage.getItem(TEACHER_KEY); }
  function setTeacher(name) { localStorage.setItem(TEACHER_KEY, name); }

  // --- state ---
  let classes = loadClasses();
  let currentClassId = classes[0] ? classes[0].id : null;
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();

  // --- elements ---
  const loginOverlay = $("#loginOverlay");
  const loginForm = $("#loginForm");
  const teacherInput = $("#teacherInput");
  const teacherName = $("#teacher-name");
  const logoutBtn = $("#logoutBtn");

  const classListEl = $("#classList");
  const addClassForm = $("#addClassForm");
  const classInput = $("#className");

  const calendarEl = $("#calendar");
  const monthLabel = $("#monthLabel");
  const prevMonth = $("#prevMonth");
  const nextMonth = $("#nextMonth");
  const viewDateSelect = $("#viewDateSelect");
  const gotoTodayBtn = $("#gotoToday");

  const attendanceTitle = $("#attendanceTitle");
  const attendanceTableBody = $("#attendanceTable tbody");

  const addStudentForm = $("#addStudentForm");
  const studentNameInput = $("#studentName");
  const initialStatusSelect = document.getElementById("initialStatus");

  const exportBtn = $("#exportBtn");
  const showOnlyToday = $("#showOnlyToday");

  // summary elements
  const presentList = $("#presentList");
  const absentList = $("#absentList");

  // ================================================================
  // AUTH
  // ================================================================
  function checkAuth() {
    const t = getTeacher();
    if (!t) {
      loginOverlay.style.display = "flex";
      teacherName.textContent = "";
    } else {
      loginOverlay.style.display = "none";
      teacherName.textContent = `Hi, ${t}`;
    }
  }

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = teacherInput.value.trim();
    if (!name) return;
    setTeacher(name);
    loginOverlay.style.display = "none";
    renderAll();
  });

  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem(TEACHER_KEY);
    checkAuth();
  });

  // ================================================================
  // CLASS LIST
  // ================================================================
  function renderClassList() {
    classListEl.innerHTML = "";
    classes.forEach((c) => {
      const li = document.createElement("li");
      li.dataset.id = c.id;
      li.className = c.id === currentClassId ? "active" : "";

      li.innerHTML = `
        <div>
          <div style="font-weight:600">${c.name}</div>
          <div class="meta">${(c.students || []).length} students</div>
        </div>
        <div>
          <button class="ghost btn-edit">✏️</button>
          <button class="ghost btn-delete">🗑️</button>
        </div>
      `;

      classListEl.appendChild(li);
    });
  }

  classListEl.addEventListener("click", (e) => {
    const li = e.target.closest("li");
    if (!li) return;
    const id = li.dataset.id;

    const c = classes.find((x) => x.id === id);

    if (e.target.classList.contains("btn-delete")) {
      if (confirm("Delete class?")) {
        classes = classes.filter((x) => x.id !== id);
        saveClasses(classes);
        currentClassId = classes[0] ? classes[0].id : null;
        renderAll();
      }
      return;
    }

    if (e.target.classList.contains("btn-edit")) {
      const newName = prompt("Rename class", c.name);
      if (newName && newName.trim()) {
        c.name = newName.trim();
        saveClasses(classes);
        renderAll();
      }
      return;
    }

    currentClassId = id;
    renderAll();
  });

  addClassForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = classInput.value.trim();
    if (!name) return;

    const newClass = { id: uuid(), name, students: [], attendance: {} };
    classes.push(newClass);
    saveClasses(classes);

    currentClassId = newClass.id;
    renderAll();
    classInput.value = "";
  });

  // ================================================================
  // CALENDAR
  // ================================================================
  function firstDay(y, m) { return new Date(y, m, 1); }
  function lastDay(y, m) { return new Date(y, m + 1, 0); }

  function renderCalendar() {
    calendarEl.innerHTML = "";

    const first = firstDay(viewYear, viewMonth);
    const last = lastDay(viewYear, viewMonth);

    monthLabel.textContent = first.toLocaleString("default", {
      month: "long",
      year: "numeric",
    });

    const blanks = first.getDay();
    for (let i = 0; i < blanks; i++) {
      const d = document.createElement("div");
      d.className = "day other-month";
      calendarEl.appendChild(d);
    }

    for (let i = 1; i <= last.getDate(); i++) {
      const date = new Date(viewYear, viewMonth, i);
      const ds = fmtDate(date);

      const d = document.createElement("div");
      d.className = "day";
      if (ds === fmtDate(today)) d.classList.add("today");

      const c = classes.find((x) => x.id === currentClassId);
      let presentCount = 0;

      if (c?.attendance?.[ds]) {
        presentCount = Object.values(c.attendance[ds]).filter(
          (v) => v === "present"
        ).length;
      }

      d.dataset.date = ds;
      d.innerHTML = `
        <div style="display:flex; justify-content:space-between;">
          <div class="date-num">${i}</div>
          ${presentCount ? `<div class="badge">${presentCount} P</div>` : ""}
        </div>
        <div class="mini-note">Click to view/edit</div>
      `;

      calendarEl.appendChild(d);
    }

    populateDateSelect();
  }

  calendarEl.addEventListener("click", (e) => {
    const day = e.target.closest(".day");
    if (!day || !day.dataset.date) return;
    openAttendanceFor(day.dataset.date);
  });

  prevMonth.addEventListener("click", () => {
    viewMonth--;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear--;
    }
    renderCalendar();
  });

  nextMonth.addEventListener("click", () => {
    viewMonth++;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear++;
    }
    renderCalendar();
  });

  gotoTodayBtn.addEventListener("click", () => {
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    renderCalendar();
  });

  function populateDateSelect() {
    viewDateSelect.innerHTML = "";

    const first = firstDay(viewYear, viewMonth);
    const last = lastDay(viewYear, viewMonth);

    for (let i = 1; i <= last.getDate(); i++) {
      const date = new Date(viewYear, viewMonth, i);
      const opt = document.createElement("option");
      opt.value = fmtDate(date);
      opt.textContent = date.toLocaleDateString();
      viewDateSelect.appendChild(opt);
    }

    const todayStr = fmtDate(today);
    viewDateSelect.value =
      viewDateSelect.querySelector(`option[value="${todayStr}"]`)
        ? todayStr
        : viewDateSelect.firstChild.value;
  }

  viewDateSelect.addEventListener("change", () =>
    openAttendanceFor(viewDateSelect.value)
  );

  // ================================================================
  // ATTENDANCE
  // ================================================================
  function openAttendanceFor(dateStr) {
    const c = classes.find((x) => x.id === currentClassId);
    if (!c) return;

    attendanceTitle.textContent = `${c.name} — ${dateStr}`;

    if (!c.attendance[dateStr]) {
      c.attendance[dateStr] = {};
      c.students.forEach((s) => (c.attendance[dateStr][s.id] = ""));
      saveClasses(classes);
    }

    renderAttendanceTable(c, dateStr);
    renderDailySummary(c, dateStr);
  }

  function renderAttendanceTable(c, dateStr) {
    attendanceTableBody.innerHTML = "";

    c.students.forEach((stu, i) => {
      const status = c.attendance[dateStr][stu.id] || "";
      const row = document.createElement("tr");

      row.innerHTML = `
        <td>${i + 1}</td>
        <td>${stu.name}</td>
        <td>
          <button class="status-btn ${
            status === "present"
              ? "status-present"
              : status === "absent"
              ? "status-absent"
              : ""
          }" data-student="${stu.id}">
            ${status || "not marked"}
          </button>
          <button class="ghost btn-remove" data-student="${stu.id}">✖</button>
        </td>
      `;

      attendanceTableBody.appendChild(row);
    });
  }

  attendanceTableBody.addEventListener("click", (e) => {
    const btn = e.target.closest(".status-btn");
    if (btn) {
      const sid = btn.dataset.student;
      const dateStr = viewDateSelect.value;
      const c = classes.find((x) => x.id === currentClassId);

      const current = c.attendance[dateStr][sid];
      c.attendance[dateStr][sid] =
        current === "present"
          ? "absent"
          : current === "absent"
          ? ""
          : "present";

      saveClasses(classes);
      renderAttendanceTable(c, dateStr);
      renderCalendar();
      renderDailySummary(c, dateStr);
    }

    const rem = e.target.closest(".btn-remove");
    if (rem) {
      const sid = rem.dataset.student;
      const c = classes.find((x) => x.id === currentClassId);

      if (confirm("Remove student?")) {
        c.students = c.students.filter((s) => s.id !== sid);
        for (const d in c.attendance) delete c.attendance[d][sid];
        saveClasses(classes);
        renderAll();
      }
    }
  });

  // ================================================================
  // ADD STUDENT (UPDATED)
  // ================================================================
  addStudentForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = studentNameInput.value.trim();
    const initial = initialStatusSelect.value;
    if (!name) return;

    const c = classes.find((x) => x.id === currentClassId);
    const stu = { id: uuid(), name };

    c.students.push(stu);

    const todayStr = fmtDate(today);
    c.attendance[todayStr] = c.attendance[todayStr] || {};
    c.attendance[todayStr][stu.id] = initial;

    for (const d in c.attendance) {
      if (d !== todayStr) c.attendance[d][stu.id] = "";
    }

    saveClasses(classes);
    studentNameInput.value = "";
    renderAll();
  });

  // ================================================================
  // SUMMARY
  // ================================================================
  function renderDailySummary(c, dateStr) {
    presentList.innerHTML = "";
    absentList.innerHTML = "";

    c.students.forEach((stu) => {
      const status = c.attendance[dateStr][stu.id];
      const li = document.createElement("li");
      li.textContent = stu.name;

      if (status === "present") presentList.appendChild(li);
      else if (status === "absent") absentList.appendChild(li);
    });
  }

  // ================================================================
  // EXPORT CSV
  // ================================================================
  exportBtn.addEventListener("click", () => {
    const c = classes.find((x) => x.id === currentClassId);
    if (!c) return;

    const dates = Object.keys(c.attendance).sort();
    const header = ["Student", "ID", ...dates];

    const rows = c.students.map((s) => [
      s.name,
      s.id,
      ...dates.map((d) => c.attendance[d][s.id] || ""),
    ]);

    const csv =
      [header, ...rows].map((r) => r.join(",")).join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${c.name}_attendance.csv`;
    a.click();

    URL.revokeObjectURL(url);
  });

  // ================================================================
  // INIT
  // ================================================================
  function renderAll() {
    classes = loadClasses();
    renderClassList();
    checkAuth();
    if (!currentClassId && classes[0]) currentClassId = classes[0].id;
    renderCalendar();
    openAttendanceFor(viewDateSelect.value || fmtDate(today));
  }

  if (!classes.length) {
    classes = [
      {
        id: uuid(),
        name: "BSc CS - A",
        students: [],
        attendance: {},
      },
    ];
    saveClasses(classes);
  }

  renderAll();

})();
