// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  onValue,
  update,
  remove,
  child,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBJyax2OXzDK0RHO71JkeUgygdS1omDfCg",
  authDomain: "todofirebasebackend.firebaseapp.com",
  databaseURL: "https://todofirebasebackend-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "todofirebasebackend",
  storageBucket: "todofirebasebackend.firebasestorage.app",
  messagingSenderId: "471753482921",
  appId: "1:471753482921:web:5f7081e3eff68fa6997fb8",
};

const NO_GROUP = "";

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const todosRef = ref(db, "todos");
const groupsRef = ref(db, "groups");

let todos = [];
let groups = [];
let editingId = null;
let activeGroupFilter = "all";

const groupForm = document.getElementById("groupForm");
const groupInput = document.getElementById("groupInput");
const groupFilter = document.getElementById("groupFilter");
const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const todoGroup = document.getElementById("todoGroup");
const todoStart = document.getElementById("todoStart");
const todoEnd = document.getElementById("todoEnd");
const todoList = document.getElementById("todoList");
const todoCount = document.getElementById("todoCount");
const emptyMessage = document.getElementById("emptyMessage");
const editModal = document.getElementById("editModal");
const editInput = document.getElementById("editInput");
const editGroup = document.getElementById("editGroup");
const editStart = document.getElementById("editStart");
const editEnd = document.getElementById("editEnd");
const modalBackdrop = document.getElementById("modalBackdrop");
const cancelEdit = document.getElementById("cancelEdit");
const saveEdit = document.getElementById("saveEdit");

function timestampToDatetimeLocal(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function datetimeLocalToTimestamp(value) {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

function formatDateTime(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleString("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getGroupName(groupId) {
  if (!groupId) return "미분류";
  return groups.find((group) => group.id === groupId)?.name ?? "삭제된 그룹";
}

function validateDateRange(startAt, endAt) {
  if (startAt && endAt && endAt < startAt) {
    showError("종료 일시는 시작 일시보다 이후여야 합니다.");
    return false;
  }
  return true;
}

function subscribeTodos(onData, onError) {
  return onValue(
    todosRef,
    (snapshot) => {
      const value = snapshot.val();
      if (!value) {
        onData([]);
        return;
      }

      const data = Object.entries(value)
        .map(([id, todo]) => ({
          id,
          text: todo.text,
          completed: todo.completed ?? false,
          groupId: todo.groupId ?? NO_GROUP,
          startAt: todo.startAt ?? null,
          endAt: todo.endAt ?? null,
          createdAt: todo.createdAt ?? 0,
        }))
        .sort((a, b) => b.createdAt - a.createdAt);

      onData(data);
    },
    onError
  );
}

function subscribeGroups(onData, onError) {
  return onValue(
    groupsRef,
    (snapshot) => {
      const value = snapshot.val();
      if (!value) {
        onData([]);
        return;
      }

      const data = Object.entries(value)
        .map(([id, group]) => ({
          id,
          name: group.name,
          createdAt: group.createdAt ?? 0,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "ko"));

      onData(data);
    },
    onError
  );
}

async function addGroupToDatabase(name) {
  const newGroupRef = push(groupsRef);
  await set(newGroupRef, {
    name,
    createdAt: Date.now(),
  });
}

async function addTodoToDatabase(todoData) {
  const newTodoRef = push(todosRef);
  await set(newTodoRef, {
    ...todoData,
    completed: false,
    createdAt: Date.now(),
  });
}

async function updateTodoInDatabase(id, data) {
  const todoRef = child(todosRef, id);
  await update(todoRef, {
    ...data,
    updatedAt: Date.now(),
  });
}

async function deleteTodoFromDatabase(id) {
  const todoRef = child(todosRef, id);
  await remove(todoRef);
}

function showError(message) {
  todoCount.textContent = message;
  todoCount.style.color = "#ff5c6c";
}

function populateGroupSelect(selectElement, selectedGroupId = NO_GROUP) {
  selectElement.innerHTML = "";

  const defaultOption = document.createElement("option");
  defaultOption.value = NO_GROUP;
  defaultOption.textContent = "미분류";
  selectElement.appendChild(defaultOption);

  groups.forEach((group) => {
    const option = document.createElement("option");
    option.value = group.id;
    option.textContent = group.name;
    selectElement.appendChild(option);
  });

  selectElement.value = selectedGroupId;
}

function renderGroupFilter() {
  groupFilter.innerHTML = "";

  const allButton = document.createElement("button");
  allButton.type = "button";
  allButton.className = "group-chip" + (activeGroupFilter === "all" ? " active" : "");
  allButton.textContent = "전체";
  allButton.addEventListener("click", () => {
    activeGroupFilter = "all";
    render();
  });
  groupFilter.appendChild(allButton);

  const ungroupedButton = document.createElement("button");
  ungroupedButton.type = "button";
  ungroupedButton.className = "group-chip" + (activeGroupFilter === NO_GROUP ? " active" : "");
  ungroupedButton.textContent = "미분류";
  ungroupedButton.addEventListener("click", () => {
    activeGroupFilter = NO_GROUP;
    render();
  });
  groupFilter.appendChild(ungroupedButton);

  groups.forEach((group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "group-chip" + (activeGroupFilter === group.id ? " active" : "");
    button.textContent = group.name;
    button.addEventListener("click", () => {
      activeGroupFilter = group.id;
      render();
    });
    groupFilter.appendChild(button);
  });
}

async function addGroup(name) {
  const trimmed = name.trim();
  if (!trimmed) return;

  const exists = groups.some((group) => group.name === trimmed);
  if (exists) {
    showError("이미 존재하는 그룹 이름입니다.");
    return;
  }

  try {
    await addGroupToDatabase(trimmed);
    groupInput.value = "";
    groupInput.focus();
  } catch (error) {
    console.error("그룹 추가 실패:", error);
    showError("그룹 추가에 실패했습니다.");
  }
}

async function addTodo(text, groupId, startAt, endAt) {
  const trimmed = text.trim();
  if (!trimmed) return;
  if (!validateDateRange(startAt, endAt)) return;

  try {
    await addTodoToDatabase({
      text: trimmed,
      groupId: groupId || NO_GROUP,
      startAt,
      endAt,
    });
    todoInput.value = "";
    todoStart.value = "";
    todoEnd.value = "";
    todoInput.focus();
  } catch (error) {
    console.error("할 일 추가 실패:", error);
    showError("할 일 추가에 실패했습니다.");
  }
}

async function deleteTodo(id) {
  const todo = todos.find((item) => item.id === id);
  if (!todo) return;

  const confirmed = confirm(`"${todo.text}" 할 일을 삭제하시겠습니까?`);
  if (!confirmed) return;

  try {
    await deleteTodoFromDatabase(id);
    if (editingId === id) closeEditModal();
  } catch (error) {
    console.error("할 일 삭제 실패:", error);
    showError("할 일 삭제에 실패했습니다.");
  }
}

async function toggleTodo(id) {
  const todo = todos.find((item) => item.id === id);
  if (!todo) return;

  try {
    await updateTodoInDatabase(id, { completed: !todo.completed });
  } catch (error) {
    console.error("상태 변경 실패:", error);
    showError("상태 변경에 실패했습니다.");
  }
}

function openEditModal(id) {
  const todo = todos.find((item) => item.id === id);
  if (!todo) return;

  editingId = id;
  editInput.value = todo.text;
  populateGroupSelect(editGroup, todo.groupId);
  editStart.value = timestampToDatetimeLocal(todo.startAt);
  editEnd.value = timestampToDatetimeLocal(todo.endAt);
  editModal.classList.add("open");
  editModal.setAttribute("aria-hidden", "false");
  editInput.focus();
  editInput.select();
}

function closeEditModal() {
  editingId = null;
  editInput.value = "";
  editStart.value = "";
  editEnd.value = "";
  editModal.classList.remove("open");
  editModal.setAttribute("aria-hidden", "true");
}

async function saveEditTodo() {
  const trimmed = editInput.value.trim();
  if (!trimmed || !editingId) return;

  const startAt = datetimeLocalToTimestamp(editStart.value);
  const endAt = datetimeLocalToTimestamp(editEnd.value);
  if (!validateDateRange(startAt, endAt)) return;

  try {
    await updateTodoInDatabase(editingId, {
      text: trimmed,
      groupId: editGroup.value || NO_GROUP,
      startAt,
      endAt,
    });
    closeEditModal();
  } catch (error) {
    console.error("할 일 수정 실패:", error);
    showError("할 일 수정에 실패했습니다.");
  }
}

function getFilteredTodos() {
  if (activeGroupFilter === "all") return todos;
  return todos.filter((todo) => todo.groupId === activeGroupFilter);
}

function render() {
  populateGroupSelect(todoGroup);
  renderGroupFilter();

  const visibleTodos = getFilteredTodos();
  todoList.innerHTML = "";

  visibleTodos.forEach((todo) => {
    const li = document.createElement("li");
    li.className = "todo-item";
    li.dataset.id = todo.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = todo.completed;
    checkbox.setAttribute("aria-label", "완료 표시");
    checkbox.addEventListener("change", () => toggleTodo(todo.id));

    const content = document.createElement("div");
    content.className = "todo-content";

    const textRow = document.createElement("div");
    textRow.className = "todo-text-row";

    const span = document.createElement("span");
    span.className = "todo-text" + (todo.completed ? " completed" : "");
    span.textContent = todo.text;

    const groupBadge = document.createElement("span");
    groupBadge.className = "group-badge";
    groupBadge.textContent = getGroupName(todo.groupId);

    textRow.append(span, groupBadge);

    const meta = document.createElement("div");
    meta.className = "todo-meta";

    if (todo.startAt || todo.endAt) {
      const schedule = document.createElement("span");
      schedule.className = "todo-schedule";
      const startText = todo.startAt ? formatDateTime(todo.startAt) : "미정";
      const endText = todo.endAt ? formatDateTime(todo.endAt) : "미정";
      schedule.textContent = `${startText} → ${endText}`;
      meta.appendChild(schedule);
    }

    content.append(textRow, meta);

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-edit";
    editBtn.textContent = "수정";
    editBtn.addEventListener("click", () => openEditModal(todo.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-delete";
    deleteBtn.textContent = "삭제";
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

    actions.append(editBtn, deleteBtn);
    li.append(checkbox, content, actions);
    todoList.appendChild(li);
  });

  const remaining = visibleTodos.filter((todo) => !todo.completed).length;
  todoCount.style.color = "";
  todoCount.textContent =
    visibleTodos.length === 0
      ? "0개의 할 일"
      : `${remaining}개 남음 (표시 ${visibleTodos.length}개 / 전체 ${todos.length}개)`;

  emptyMessage.classList.toggle("hidden", visibleTodos.length > 0);
}

groupForm.addEventListener("submit", (e) => {
  e.preventDefault();
  addGroup(groupInput.value);
});

todoForm.addEventListener("submit", (e) => {
  e.preventDefault();
  addTodo(
    todoInput.value,
    todoGroup.value,
    datetimeLocalToTimestamp(todoStart.value),
    datetimeLocalToTimestamp(todoEnd.value)
  );
});

cancelEdit.addEventListener("click", closeEditModal);
modalBackdrop.addEventListener("click", closeEditModal);
saveEdit.addEventListener("click", saveEditTodo);

editInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") saveEditTodo();
  if (e.key === "Escape") closeEditModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && editModal.classList.contains("open")) {
    closeEditModal();
  }
});

todoCount.textContent = "Firebase 연결 중...";

subscribeGroups(
  (data) => {
    groups = data;
    render();
  },
  (error) => {
    console.error("그룹 불러오기 실패:", error);
    showError("그룹 불러오기에 실패했습니다.");
  }
);

subscribeTodos(
  (data) => {
    todos = data;
    render();
  },
  (error) => {
    console.error("Firebase 연결 실패:", error);
    showError("Firebase 연결에 실패했습니다.");
  }
);
