(() => {
  const STORAGE_KEY = "todo.tasks.v1";
  const FILTERS = ["all", "active", "completed"];

  const form = document.getElementById("task-form");
  const input = document.getElementById("task-input");
  const addButton = document.getElementById("add-button");
  const list = document.getElementById("task-list");
  const stats = document.getElementById("task-stats");
  const emptyState = document.getElementById("empty-state");
  const clearCompletedButton = document.getElementById("clear-completed");
  const filterButtons = document.querySelectorAll(".filter");

  let tasks = loadTasks();
  let currentFilter = "all";

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }

    return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function isValidTask(value) {
    return (
      value &&
      typeof value === "object" &&
      typeof value.id === "string" &&
      typeof value.text === "string" &&
      typeof value.completed === "boolean" &&
      typeof value.createdAt === "string"
    );
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.filter(isValidTask).map((task) => ({
        id: task.id,
        text: task.text,
        completed: task.completed,
        createdAt: task.createdAt,
      }));
    } catch (error) {
      return [];
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function getVisibleTasks() {
    if (currentFilter === "active") {
      return tasks.filter((task) => !task.completed);
    }

    if (currentFilter === "completed") {
      return tasks.filter((task) => task.completed);
    }

    return tasks;
  }

  function updateComposerState() {
    addButton.disabled = input.value.trim().length === 0;
  }

  function updateStats() {
    const remaining = tasks.filter((task) => !task.completed).length;
    stats.textContent = `Осталось выполнить: ${remaining} · Всего задач: ${tasks.length}`;
    clearCompletedButton.disabled = !tasks.some((task) => task.completed);
  }

  function updateEmptyState(visibleCount) {
    if (tasks.length === 0) {
      emptyState.hidden = false;
      emptyState.textContent = "Пока нет задач. Добавьте первую выше.";
      return;
    }

    if (visibleCount === 0) {
      emptyState.hidden = false;
      emptyState.textContent =
        currentFilter === "active"
          ? "Нет активных задач."
          : "Нет выполненных задач.";
      return;
    }

    emptyState.hidden = true;
  }

  function createTaskElement(task) {
    const item = document.createElement("li");
    item.className = "task";
    item.dataset.id = task.id;
    if (task.completed) {
      item.classList.add("is-completed");
    }

    const label = document.createElement("label");
    label.className = "task__toggle";

    const checkbox = document.createElement("input");
    checkbox.className = "task__checkbox";
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Отметить задачу: ${task.text}`);

    const text = document.createElement("span");
    text.className = "task__text";
    text.textContent = task.text;

    const deleteButton = document.createElement("button");
    deleteButton.className = "task__delete";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Удалить задачу: ${task.text}`);
    deleteButton.textContent = "×";

    label.append(checkbox, text);
    item.append(label, deleteButton);
    return item;
  }

  function render() {
    const visibleTasks = getVisibleTasks();
    list.replaceChildren();

    visibleTasks.forEach((task) => {
      list.append(createTaskElement(task));
    });

    updateStats();
    updateEmptyState(visibleTasks.length);
  }

  function addTask(rawText) {
    const text = rawText.trim();
    if (!text) {
      return;
    }

    const task = {
      id: createId(),
      text,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    tasks.push(task);
    saveTasks();

    if (currentFilter === "completed") {
      currentFilter = "all";
      syncFilterButtons();
    }

    render();

    const created = list.querySelector(`[data-id="${CSS.escape(task.id)}"]`);
    if (created) {
      created.classList.add("is-entering");
      requestAnimationFrame(() => {
        created.classList.remove("is-entering");
      });
    }

    input.value = "";
    updateComposerState();
    input.focus();
  }

  function toggleTask(id) {
    const task = tasks.find((item) => item.id === id);
    if (!task) {
      return;
    }

    task.completed = !task.completed;
    saveTasks();
    render();
  }

  function removeTask(id) {
    const item = list.querySelector(`[data-id="${CSS.escape(id)}"]`);

    const finishRemoval = () => {
      tasks = tasks.filter((task) => task.id !== id);
      saveTasks();
      render();
      input.focus();
    };

    if (!item || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishRemoval();
      return;
    }

    item.classList.add("is-leaving");
    item.addEventListener("transitionend", finishRemoval, { once: true });
  }

  function clearCompleted() {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    render();
  }

  function syncFilterButtons() {
    filterButtons.forEach((button) => {
      const isActive = button.dataset.filter === currentFilter;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    addTask(input.value);
  });

  input.addEventListener("input", updateComposerState);

  list.addEventListener("change", (event) => {
    const checkbox = event.target.closest(".task__checkbox");
    if (!checkbox) {
      return;
    }

    const item = checkbox.closest(".task");
    if (item) {
      toggleTask(item.dataset.id);
    }
  });

  list.addEventListener("click", (event) => {
    const deleteButton = event.target.closest(".task__delete");
    if (!deleteButton) {
      return;
    }

    const item = deleteButton.closest(".task");
    if (item) {
      removeTask(item.dataset.id);
    }
  });

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const nextFilter = button.dataset.filter;
      if (!FILTERS.includes(nextFilter)) {
        return;
      }

      currentFilter = nextFilter;
      syncFilterButtons();
      render();
    });
  });

  clearCompletedButton.addEventListener("click", clearCompleted);

  updateComposerState();
  render();
  input.focus();
})();
