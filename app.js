let tasks = [];
let categories = [];

let uiState = {
  search: "",
  filterCategory: "Tümü",
  sort: "createdAsc",
};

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

function isOverdue(task, todayStr) {
  if (!task.endDate || task.completed) return false;
  return task.endDate <= todayStr;
}

function fillCategorySelects() {
  const categorySelect = document.getElementById("categorySelect");
  const filterCategory = document.getElementById("filterCategory");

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

function renderCategoryList() {
  const ul = document.getElementById("categoryList");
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

  let start = startStr?.trim() || "";
  let end = endStr?.trim() || "";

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

  tasks.push(newTask);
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
    if (!q) return true;
    const hay = (t.title + " " + (t.category || "")).toLowerCase();
    return hay.includes(q);
  });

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
      default:
        return 0;
    }
  });

  return list;
}

function renderTasks() {
  const listEl = document.getElementById("task-list");
  listEl.innerHTML = "";
  const today = new Date().toISOString().slice(0, 10);
  const list = getFilteredSortedTasks();

  list.forEach((task) => {
    const li = document.createElement("li");
    li.dataset.taskId = String(task.id);
    if (isOverdue(task, today)) li.classList.add("overdue");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!task.completed;
    cb.addEventListener("change", () => toggleCompleted(task.id, cb.checked));

    const title = document.createElement("span");
    title.className = "title";
    title.textContent = task.title;

    const cat = document.createElement("span");
    cat.className = "pill";
    cat.textContent = task.category ? task.category : "—";

    const range = document.createElement("small");
    const rangeText = fmtRange(task.startDate, task.endDate);
    if (rangeText) range.textContent = " " + rangeText;

    const editBtn = document.createElement("button");
    editBtn.textContent = "Düzenle";
    editBtn.addEventListener("click", () => editTask(task.id));

    const delBtn = document.createElement("button");
    delBtn.textContent = "Sil";
    delBtn.addEventListener("click", () => deleteTask(task.id));

    li.append(cb, title, cat, range, editBtn, delBtn);
    listEl.appendChild(li);
  });

  document.getElementById(
    "counter"
  ).textContent = `${list.length} görev (toplam: ${tasks.length})`;
}

window.addEventListener("load", () => {
  loadTasks();
  loadCategories();
  fillCategorySelects();
  renderCategoryList();
  renderTasks();

  document.getElementById("taskForm").addEventListener("submit", (e) => {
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

  document.getElementById("clearBtn").addEventListener("click", () => {
    if (confirm("Tüm görevleri silmek istediğine emin misin?")) {
      tasks = [];
      saveTasks();
      renderTasks();
    }
  });

  document.getElementById("addCategoryBtn").addEventListener("click", () => {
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
  });

  document.getElementById("searchInput").addEventListener("input", (e) => {
    uiState.search = e.target.value || "";
    renderTasks();
  });

  document.getElementById("filterCategory").addEventListener("change", (e) => {
    uiState.filterCategory = e.target.value;
    renderTasks();
  });

  document.getElementById("sortSelect").addEventListener("change", (e) => {
    uiState.sort = e.target.value;
    renderTasks();
  });

  document.getElementById("resetFiltersBtn").addEventListener("click", () => {
    uiState.search = "";
    uiState.filterCategory = "Tümü";
    uiState.sort = "createdAsc";
    document.getElementById("searchInput").value = "";
    document.getElementById("filterCategory").value = "Tümü";
    document.getElementById("sortSelect").value = "createdAsc";
    renderTasks();
  });
});
