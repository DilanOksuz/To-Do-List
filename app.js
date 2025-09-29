let tasks = [];
let categories = [];

let uiState = {
  search: "",
  filterCategory: "Tümü",
  sort: "createdDesc",
  filterStatus: "all",
  filterStart: "",
  filterEnd: "",
};

const UPCOMING_START_DAYS = 3;
const UPCOMING_DUE_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

function loadTasks() {
  try {
    const saved = localStorage.getItem("tasks");
    tasks = saved ? JSON.parse(saved) : [];
  } catch {
    tasks = [];
    localStorage.removeItem("tasks");
  }
}
function saveTasks() {
  localStorage.setItem("tasks", JSON.stringify(tasks));
}
function loadCategories() {
  try {
    const saved = localStorage.getItem("categories");
    categories = saved ? JSON.parse(saved) : [];
  } catch {
    categories = [];
    localStorage.removeItem("categories");
  }
}
function saveCategories() {
  localStorage.setItem("categories", JSON.stringify(categories));
}

function isValidDateStr(d) {
  if (typeof d !== "string" || d.trim() === "") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const dt = new Date(d + "T00:00:00");
  return !Number.isNaN(dt.getTime());
}
function isStartLEEnd(startStr, endStr) {
  const s = new Date(startStr + "T00:00:00").getTime();
  const e = new Date(endStr + "T00:00:00").getTime();
  return s <= e;
}
function fmtRange(startStr, endStr) {
  const s = startStr || "";
  const e = endStr || "";
  if (s && e) return `${s} → ${e}`;
  if (s && !e) return `${s} → `;
  if (!s && e) return `→ ${e}`;
  return "";
}
function fmtCreatedAt(iso) {
  try {
    return new Date(iso).toLocaleString("tr-TR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return iso || "";
  }
}
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function addDaysStr(isoYYYYMMDD, n) {
  const dt = new Date(isoYYYYMMDD + "T00:00:00");
  dt.setTime(dt.getTime() + n * DAY_MS);
  return dt.toISOString().slice(0, 10);
}

function isOverdue(task, tStr) {
  if (!task.endDate || task.completed) return false;
  return task.endDate < tStr;
}
function isDueSoon(task, tStr) {
  if (!task.endDate || task.completed) return false;
  const end = task.endDate;
  return end >= tStr && end <= addDaysStr(tStr, UPCOMING_DUE_DAYS);
}
function isStartSoon(task, tStr) {
  if (!task.startDate || task.completed) return false;
  const s = task.startDate;
  return s >= tStr && s <= addDaysStr(tStr, UPCOMING_START_DAYS);
}

function fillCategorySelects() {
  const categorySelect = document.getElementById("categorySelect");
  const filterCategory = document.getElementById("filterCategory");

  if (categorySelect) {
    categorySelect.innerHTML = "";
    const optNone = document.createElement("option");
    optNone.value = "";
    optNone.textContent = "(Kategorisiz)";
    categorySelect.appendChild(optNone);

    categories.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });
  }

  if (filterCategory) {
    filterCategory.innerHTML = "";
    const all = document.createElement("option");
    all.value = "Tümü";
    all.textContent = "Tümü";
    filterCategory.appendChild(all);

    const none = document.createElement("option");
    none.value = "(Kategorisiz)";
    none.textContent = "(Kategorisiz)";
    filterCategory.appendChild(none);

    categories.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      filterCategory.appendChild(opt);
    });

    filterCategory.value = uiState.filterCategory;
  }
}

function renderCategoryList() {
  const ul = document.getElementById("categoryList");
  if (!ul) return;

  ul.innerHTML = "";

  if (categories.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Henüz kategori eklenmedi.";
    ul.appendChild(li);
    return;
  }

  categories.forEach((cat, idx) => {
    const li = document.createElement("li");

    const name = document.createElement("span");
    name.textContent = cat;
    name.contentEditable = false;

    const renameBtn = document.createElement("button");
    renameBtn.textContent = "Yeniden Adlandır";
    renameBtn.addEventListener("click", () => {
      name.contentEditable = true;
      name.focus();

      const finishEdit = () => {
        const newName = name.textContent.trim();
        if (!newName) {
          alert("Kategori adı boş olamaz.");
          name.textContent = cat;
        } else if (categories.includes(newName) && newName !== cat) {
          alert("Bu isimde kategori zaten var.");
          name.textContent = cat;
        } else {
          categories[idx] = newName;
          tasks.forEach((t) => {
            if ((t.category || "") === cat) t.category = newName;
          });
          saveCategories();
          saveTasks();
          categories.sort((a, b) => a.localeCompare(b, "tr"));
          fillCategorySelects();
          renderCategoryList();
          renderTasks();
        }
        name.contentEditable = false;
        name.removeEventListener("blur", finishEdit);
        name.removeEventListener("keypress", onKeyPress);
      };

      const onKeyPress = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finishEdit();
        }
      };

      name.addEventListener("blur", finishEdit);
      name.addEventListener("keypress", onKeyPress);
    });

    const delBtn = document.createElement("button");
    delBtn.textContent = "Sil";
    delBtn.addEventListener("click", () => {
      if (!confirm(`"${cat}" kategorisini silmek istiyor musun?`)) return;
      if (
        !confirm(
          `"${cat}" kategorisinin içindeki görevleri de silmek istiyor musun?`
        )
      )
        return;
      categories = categories.filter((c) => c !== cat);
      tasks = tasks.filter((task) => task.category !== cat);

      saveCategories();
      saveTasks();
      fillCategorySelects();
      renderCategoryList();
      renderTasks();
    });

    li.append(name, renameBtn, delBtn);
    ul.appendChild(li);
  });
}

function addTask(title, startStr, endStr, categoryStr) {
  if (!title || !title.trim()) {
    alert("Boş görev eklenemez!");
    return;
  }

  const start = (startStr || "").trim();
  const end = (endStr || "").trim();

  if (start && !isValidDateStr(start)) {
    alert("Başlangıç tarihi formatı geçersiz. (YYYY-AA-GG)");
    return;
  }
  if (end && !isValidDateStr(end)) {
    alert("Bitiş tarihi formatı geçersiz. (YYYY-AA-GG)");
    return;
  }
  if (start && end && !isStartLEEnd(start, end)) {
    alert("Başlangıç tarihi, bitiş tarihinden sonra olamaz.");
    return;
  }

  const category = (categoryStr || "").trim();
  if (category && !categories.includes(category)) {
    alert("Geçersiz kategori. Lütfen önce kategori yönetiminden ekleyin.");
    return;
  }

  const newTask = {
    id: Date.now(),
    createdAt: new Date().toISOString(),
    title: title.trim(),
    completed: false,
    startDate: start,
    endDate: end,
    category: category,
  };

  tasks.unshift(newTask);

  saveTasks();
  renderTasks();
}
function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  saveTasks();
  renderTasks();
}
function toggleCompleted(id, checked) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.completed = !!checked;
  saveTasks();
  renderTasks();
}

function editTask(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;

  const li = document.querySelector(`li[data-task-id="${id}"]`);
  if (!li) return;

  li.innerHTML = "";

  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = !!t.completed;
  cb.addEventListener("change", () => toggleCompleted(t.id, cb.checked));

  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.value = t.title;

  const startInput = document.createElement("input");
  startInput.type = "date";
  startInput.value = t.startDate || "";

  const endInput = document.createElement("input");
  endInput.type = "date";
  endInput.value = t.endDate || "";

  const catSelect = document.createElement("select");
  const noneOpt = document.createElement("option");
  noneOpt.value = "";
  noneOpt.textContent = "(Kategorisiz)";
  catSelect.appendChild(noneOpt);

  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    if (t.category === cat) opt.selected = true;
    catSelect.appendChild(opt);
  });

  const saveBtn = document.createElement("button");
  saveBtn.textContent = "Kaydet";
  saveBtn.addEventListener("click", () => {
    const newTitle = titleInput.value.trim();
    if (!newTitle) {
      alert("Görev boş olamaz!");
      return;
    }

    const s = startInput.value.trim();
    const e = endInput.value.trim();
    const c = catSelect.value.trim();

    if (s && !isValidDateStr(s)) {
      alert("Başlangıç tarihi formatı geçersiz.");
      return;
    }
    if (e && !isValidDateStr(e)) {
      alert("Bitiş tarihi formatı geçersiz.");
      return;
    }
    if (s && e && !isStartLEEnd(s, e)) {
      alert("Başlangıç tarihi bitişten sonra olamaz.");
      return;
    }

    t.title = newTitle;
    t.startDate = s;
    t.endDate = e;
    t.category = c;

    saveTasks();
    renderTasks();
  });

  const cancelBtn = document.createElement("button");
  cancelBtn.textContent = "İptal";
  cancelBtn.addEventListener("click", () => renderTasks());

  li.append(
    cb,
    titleInput,
    startInput,
    endInput,
    catSelect,
    saveBtn,
    cancelBtn
  );
}

function statusPriority(task, tStr) {
  if (task.completed) return 4;
  if (isOverdue(task, tStr)) return 0;
  if (isDueSoon(task, tStr)) return 1;
  if (isStartSoon(task, tStr)) return 2;
  return 3;
}

function getFilteredSortedTasks() {
  const q = uiState.search.trim().toLowerCase();
  const cat = uiState.filterCategory;
  const sort = uiState.sort;

  let list = tasks.filter((t) => {
    const categoryMatch =
      cat === "Tümü"
        ? true
        : cat === "(Kategorisiz)"
        ? (t.category || "") === ""
        : (t.category || "") === cat;
    if (!categoryMatch) return false;

    if (uiState.filterStatus === "active" && t.completed) return false;
    if (uiState.filterStatus === "completed" && !t.completed) return false;

    const taskStart = t.startDate || t.endDate || "0000-01-01";
    const taskEnd = t.endDate || t.startDate || "9999-12-31";
    const fs = uiState.filterStart || "0000-01-01";
    const fe = uiState.filterEnd || "9999-12-31";
    const overlap =
      (!uiState.filterStart && !uiState.filterEnd) ||
      (taskStart <= fe && taskEnd >= fs);
    if (!overlap) return false;

    if (!q) return true;
    const hay = (t.title + " " + (t.category || "")).toLowerCase();
    return hay.includes(q);
  });

  const tStr = todayStr();

  list.sort((a, b) => {
    switch (sort) {
      case "createdAsc":
        return new Date(a.createdAt) - new Date(b.createdAt);
      case "createdDesc":
        return new Date(b.createdAt) - new Date(a.createdAt);
      case "titleAsc":
        return a.title.localeCompare(b.title, "tr");
      case "titleDesc":
        return b.title.localeCompare(a.title, "tr");
      case "dueAsc": {
        const aa = a.endDate || "9999-12-31";
        const bb = b.endDate || "9999-12-31";
        return new Date(aa) - new Date(bb);
      }
      case "dueDesc": {
        const aa = a.endDate || "0001-01-01";
        const bb = b.endDate || "0001-01-01";
        return new Date(bb) - new Date(aa);
      }
      case "status": {
        const pa = statusPriority(a, tStr);
        const pb = statusPriority(b, tStr);
        if (pa !== pb) return pa - pb;

        if (!a.completed && !b.completed) {
          const adue = a.endDate || "9999-12-31";
          const bdue = b.endDate || "9999-12-31";
          const cmpDue = new Date(adue) - new Date(bdue);
          if (cmpDue !== 0) return cmpDue;
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      default:
        return 0;
    }
  });

  return list;
}

function makeTaskListItem(task, tStr) {
  const li = document.createElement("li");
  li.dataset.taskId = String(task.id);

  if (isOverdue(task, tStr)) li.classList.add("overdue");
  else if (isDueSoon(task, tStr)) li.classList.add("due-soon");
  if (isStartSoon(task, tStr)) li.classList.add("start-soon");

  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = !!task.completed;
  cb.addEventListener("change", () => toggleCompleted(task.id, cb.checked));

  const title = document.createElement("span");
  title.className = "title";
  title.textContent = task.title;

  const cat = document.createElement("span");
  cat.className = "category-label";
  if (task.category) {
    cat.innerHTML = `📂 <strong>${task.category}</strong>`;
  } else {
    cat.innerHTML = `<span class="no-category">—</span>`;
  }

  const range = document.createElement("small");
  const rangeText = fmtRange(task.startDate, task.endDate);
  if (rangeText) range.textContent = " " + rangeText;

  const created = document.createElement("small");
  created.textContent = " • oluşturuldu: " + fmtCreatedAt(task.createdAt);

  const editBtn = document.createElement("button");
  editBtn.textContent = "Düzenle";
  editBtn.addEventListener("click", () => editTask(task.id));

  const delBtn = document.createElement("button");
  delBtn.textContent = "Sil";
  delBtn.addEventListener("click", () => deleteTask(task.id));

  li.append(cb, title, cat, range, created, editBtn, delBtn);
  return li;
}

function renderTasks() {
  const listEl = document.getElementById("task-list");
  if (!listEl) return;
  listEl.innerHTML = "";

  const tStr = todayStr();
  const list = getFilteredSortedTasks();

  list.forEach((task) => listEl.appendChild(makeTaskListItem(task, tStr)));

  const counter = document.getElementById("counter");
  if (counter)
    counter.textContent = `${list.length} görev (toplam: ${tasks.length})`;

  const nonCompletedHeader = document.getElementById("non-completed-task");
  const nonCompletedList = document.getElementById("non-completed-task-list");
  const completedHeader = document.getElementById("completed-task");
  const completedList = document.getElementById("completed-task-list");

  const upcomingStartHeader = document.getElementById("upcoming-start-header");
  const upcomingStartList = document.getElementById("upcoming-start-list");
  const upcomingDueHeader = document.getElementById("upcoming-due-header");
  const upcomingDueList = document.getElementById("upcoming-due-list");

  if (nonCompletedList) nonCompletedList.innerHTML = "";
  if (completedList) completedList.innerHTML = "";
  if (upcomingStartList) upcomingStartList.innerHTML = "";
  if (upcomingDueList) upcomingDueList.innerHTML = "";

  const pending = list.filter((t) => !t.completed);
  const done = list.filter((t) => t.completed);
  const startSoon = list.filter((t) => !t.completed && isStartSoon(t, tStr));
  const dueSoon = list.filter((t) => !t.completed && isDueSoon(t, tStr));

  if (nonCompletedHeader && nonCompletedList) {
    nonCompletedHeader.textContent = `Tamamlanması Gereken Görevler (${pending.length})`;
    nonCompletedHeader.hidden = pending.length === 0;
    nonCompletedList.hidden = pending.length === 0;
    pending.forEach((t) =>
      nonCompletedList.appendChild(makeTaskListItem(t, tStr))
    );
  }
  if (completedHeader && completedList) {
    completedHeader.textContent = `Tamamlanmış Görevler (${done.length})`;
    completedHeader.hidden = done.length === 0;
    completedList.hidden = done.length === 0;
    done.forEach((t) => completedList.appendChild(makeTaskListItem(t, tStr)));
  }
  if (upcomingStartHeader && upcomingStartList) {
    upcomingStartHeader.textContent = `Yaklaşan Başlangıçlar (${startSoon.length})`;
    upcomingStartHeader.hidden = startSoon.length === 0;
    upcomingStartList.hidden = startSoon.length === 0;
    startSoon.forEach((t) =>
      upcomingStartList.appendChild(makeTaskListItem(t, tStr))
    );
  }
  if (upcomingDueHeader && upcomingDueList) {
    upcomingDueHeader.textContent = `Bitirme Tarihi Yaklaşanlar (${dueSoon.length})`;
    upcomingDueHeader.hidden = dueSoon.length === 0;
    upcomingDueList.hidden = dueSoon.length === 0;
    dueSoon.forEach((t) =>
      upcomingDueList.appendChild(makeTaskListItem(t, tStr))
    );
  }
}

function fillQuickCategorySelect() {
  const sel = document.getElementById("qCategory");
  if (!sel) return;
  sel.innerHTML = "";

  const none = document.createElement("option");
  none.value = "";
  none.textContent = "(Kategorisiz)";
  sel.appendChild(none);

  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    sel.appendChild(opt);
  });
}
function toggleQuickDetails(show) {
  const sec = document.getElementById("qDetails");
  const btn = document.getElementById("qToggleDetails");
  const willShow = show ?? sec.hasAttribute("hidden");

  if (willShow) {
    sec.removeAttribute("hidden");
    btn.textContent = "Detayı gizle";
    btn.setAttribute("aria-expanded", "true");
    fillQuickCategorySelect();
    const s = document.getElementById("qStart");
    if (s) s.focus();
  } else {
    sec.setAttribute("hidden", "");
    btn.textContent = "Detay ekle";
    btn.setAttribute("aria-expanded", "false");
    const s = document.getElementById("qStart");
    const e = document.getElementById("qEnd");
    const c = document.getElementById("qCategory");
    if (s) s.value = "";
    if (e) e.value = "";
    if (c) c.value = "";
  }
}
function openQuickDialog(prefillTitle = "") {
  const dlg = document.getElementById("quickDialog");
  const t = document.getElementById("qTitle");
  if (t) t.value = prefillTitle || "";
  toggleQuickDetails(false);
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "");
}
function closeQuickDialog() {
  const dlg = document.getElementById("quickDialog");
  if (typeof dlg.close === "function") dlg.close();
  else dlg.removeAttribute("open");
}

window.addEventListener("load", () => {
  loadTasks();
  loadCategories();
  fillCategorySelects();
  renderCategoryList();
  renderTasks();

  const fab = document.getElementById("fabAdd");
  if (fab) fab.addEventListener("click", () => openQuickDialog());

  const qForm = document.getElementById("quickForm");
  const qCancel = document.getElementById("qCancelBtn");
  const qToggle = document.getElementById("qToggleDetails");
  if (qToggle) qToggle.addEventListener("click", () => toggleQuickDetails());
  if (qCancel) {
    qCancel.addEventListener("click", () => {
      const t = document.getElementById("qTitle");
      if (t) t.value = "";
      toggleQuickDetails(false);
      closeQuickDialog();
    });
  }
  if (qForm) {
    qForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = (document.getElementById("qTitle").value || "").trim();
      if (!title) {
        alert("Başlık gerekli.");
        return;
      }
      const detailsVisible = !document
        .getElementById("qDetails")
        .hasAttribute("hidden");
      let s = "",
        e2 = "",
        c = "";
      if (detailsVisible) {
        s = document.getElementById("qStart").value;
        e2 = document.getElementById("qEnd").value;
        c = document.getElementById("qCategory").value;
      }
      addTask(title, s, e2, c);

      document.getElementById("qTitle").value = "";
      toggleQuickDetails(false);
      closeQuickDialog();
    });
  }

  const taskForm = document.getElementById("taskForm");
  if (taskForm) {
    taskForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("taskInput");
      const startInput = document.getElementById("startDate");
      const endInput = document.getElementById("endDate");
      const categorySelect = document.getElementById("categorySelect");

      addTask(
        input.value,
        startInput.value,
        endInput.value,
        categorySelect.value
      );

      input.value = "";
      startInput.value = "";
      endInput.value = "";
      categorySelect.value = "";
      input.focus();
    });
  }

  const clearBtn = document.getElementById("clearBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (confirm("Tüm görevleri silmek istediğine emin misin?")) {
        tasks = [];
        saveTasks();
        renderTasks();
      }
    });
  }

  const addCategoryBtn = document.getElementById("addCategoryBtn");
  if (addCategoryBtn) {
    addCategoryBtn.addEventListener("click", () => {
      const inp = document.getElementById("newCategoryInput");
      const raw = (inp.value || "").trim();
      if (!raw) {
        alert("Kategori adı boş olamaz.");
        return;
      }
      if (categories.includes(raw)) {
        alert("Bu kategori zaten var.");
        return;
      }

      categories.push(raw);
      categories.sort((a, b) => a.localeCompare(b, "tr"));
      saveCategories();

      inp.value = "";
      fillCategorySelects();
      renderCategoryList();

      const detailsVisible =
        document.getElementById("qDetails") &&
        !document.getElementById("qDetails").hasAttribute("hidden");
      if (detailsVisible) fillQuickCategorySelect();
    });
  }

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      uiState.search = e.target.value || "";
      renderTasks();
    });
  }

  const filterCategory = document.getElementById("filterCategory");
  if (filterCategory) {
    filterCategory.addEventListener("change", (e) => {
      uiState.filterCategory = e.target.value;
      renderTasks();
    });
  }

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      uiState.sort = e.target.value;
      renderTasks();
    });
  }

  const resetFiltersBtn = document.getElementById("resetFiltersBtn");
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
      uiState.search = "";
      uiState.filterCategory = "Tümü";
      uiState.sort = "createdDesc";
      uiState.filterStatus = "all";
      uiState.filterStart = "";
      uiState.filterEnd = "";

      const sI = document.getElementById("searchInput");
      const fC = document.getElementById("filterCategory");
      const sS = document.getElementById("sortSelect");
      if (sI) sI.value = "";
      if (fC) fC.value = "Tümü";
      if (sS) sS.value = "createdDesc";

      const fStatus = document.getElementById("filterStatus");
      const fStart = document.getElementById("filterStart");
      const fEnd = document.getElementById("filterEnd");
      if (fStatus) fStatus.value = "all";
      if (fStart) fStart.value = "";
      if (fEnd) fEnd.value = "";

      renderTasks();
    });
  }

  const filterStatus = document.getElementById("filterStatus");
  if (filterStatus) {
    filterStatus.addEventListener("change", (e) => {
      uiState.filterStatus = e.target.value || "all";
      renderTasks();
    });
  }
  const filterStart = document.getElementById("filterStart");
  if (filterStart) {
    filterStart.addEventListener("change", (e) => {
      uiState.filterStart = e.target.value || "";
      renderTasks();
    });
  }
  const filterEnd = document.getElementById("filterEnd");
  if (filterEnd) {
    filterEnd.addEventListener("change", (e) => {
      uiState.filterEnd = e.target.value || "";
      renderTasks();
    });
  }
});
