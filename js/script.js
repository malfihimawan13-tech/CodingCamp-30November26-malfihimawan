// ===== Local Storage helpers =====
function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Could not save data:", error);
  }
}

const $ = (id) => document.getElementById(id);

function createButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

// ===== Greeting, clock, and custom name =====
let userName = load("userName", "");

function getGreeting(hour) {
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  if (hour >= 17 && hour < 21) return "Good Evening";
  return "Good Night";
}

function updateClock() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString("en-GB");
  $("date").textContent = now.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const greeting = getGreeting(now.getHours());
  $("greeting-text").textContent = userName ? `${greeting}, ${userName}` : greeting;
}

$("name-input").value = userName;
$("name-form").addEventListener("submit", (event) => {
  event.preventDefault();
  userName = $("name-input").value.trim();
  save("userName", userName);
  updateClock();
});

updateClock();
setInterval(updateClock, 1000);

// ===== Light / Dark mode =====
function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark", isDark);
  $("theme-toggle").textContent = isDark ? "Light mode" : "Dark mode";
}

applyTheme(load("theme", "light"));
$("theme-toggle").addEventListener("click", () => {
  const theme = document.body.classList.contains("dark") ? "light" : "dark";
  save("theme", theme);
  applyTheme(theme);
});

// ===== Focus timer =====
let minutes = load("timerMinutes", 25);
let remaining = minutes * 60;
let endTime = 0;
let timerId = null;

function showTime() {
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  $("timer-display").textContent = `${mm}:${ss}`;
  $("start-btn").disabled = timerId !== null;
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  showTime();
}

function resetTimer() {
  remaining = minutes * 60;
  $("timer-message").textContent = "";
  stopTimer();
}

// Compare with the end time so the timer stays accurate in background tabs
function tick() {
  remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
  if (remaining === 0) {
    stopTimer();
    $("timer-message").textContent = "Time is up. Take a break!";
    return;
  }
  showTime();
}

$("start-btn").addEventListener("click", () => {
  if (timerId !== null) return;
  if (remaining === 0) remaining = minutes * 60;
  $("timer-message").textContent = "";
  endTime = Date.now() + remaining * 1000;
  timerId = setInterval(tick, 250);
  showTime();
});

$("stop-btn").addEventListener("click", () => {
  if (timerId === null) return;
  tick();
  stopTimer();
});

$("reset-btn").addEventListener("click", resetTimer);

$("duration-input").value = minutes;
$("duration-form").addEventListener("submit", (event) => {
  event.preventDefault();
  minutes = Number($("duration-input").value);
  save("timerMinutes", minutes);
  resetTimer();
});

showTime();

// ===== To-do list =====
let tasks = load("tasks", []);
let editingId = null;

function updateTasks() {
  save("tasks", tasks);
  renderTasks();
}

function saveEdit(task, text) {
  if (text.trim()) task.text = text.trim();
  editingId = null;
  updateTasks();
}

function renderTasks() {
  $("task-list").replaceChildren(...tasks.map((task) => {
    const item = document.createElement("li");
    item.className = task.done ? "task done" : "task";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.setAttribute("aria-label", `Mark "${task.text}" as done`);
    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      updateTasks();
    });

    let content;
    let editButton;

    if (task.id === editingId) {
      content = document.createElement("input");
      content.type = "text";
      content.maxLength = 120;
      content.value = task.text;
      content.addEventListener("keydown", (event) => {
        if (event.key === "Enter") saveEdit(task, content.value);
        if (event.key === "Escape") { editingId = null; renderTasks(); }
      });
      editButton = createButton("Save", "btn small", () => saveEdit(task, content.value));
    } else {
      content = document.createElement("span");
      content.textContent = task.text;
      editButton = createButton("Edit", "btn secondary small", () => {
        editingId = task.id;
        renderTasks();
        $("task-list").querySelector('input[type="text"]').focus();
      });
    }

    const deleteButton = createButton("Delete", "btn danger small", () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      updateTasks();
    });

    item.append(checkbox, content, editButton, deleteButton);
    return item;
  }));
}

$("task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("task-input").value.trim();
  if (!text) return;
  tasks.push({ id: Date.now(), text, done: false });
  $("task-input").value = "";
  updateTasks();
});

renderTasks();

// ===== Quick links =====
let links = load("links", [
  { name: "Google", url: "https://www.google.com/" },
  { name: "Gmail", url: "https://mail.google.com/" },
  { name: "Calendar", url: "https://calendar.google.com/" },
]);

// Returns a safe http/https URL, or null if the input is not valid
function toWebUrl(input) {
  const text = input.trim();
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes(".") || url.hostname === "localhost" ? url.href : null;
  } catch (error) {
    return null;
  }
}

function renderLinks() {
  $("link-list").replaceChildren(...links.map((link, index) => {
    const item = document.createElement("div");
    item.className = "link-item";

    const anchor = document.createElement("a");
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.textContent = link.name;

    const remove = createButton("×", "", () => {
      links.splice(index, 1);
      save("links", links);
      renderLinks();
    });
    remove.setAttribute("aria-label", `Remove ${link.name}`);

    item.append(anchor, remove);
    return item;
  }));
}

$("link-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("link-name").value.trim();
  const url = toWebUrl($("link-url").value);
  if (!name || !url) {
    $("link-message").textContent = "Please enter a name and a valid web address.";
    return;
  }
  links.push({ name, url });
  save("links", links);
  renderLinks();
  event.target.reset();
  $("link-message").textContent = "";
});

renderLinks();
