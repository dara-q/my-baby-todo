import { createFirebaseSync } from "./firebase.js";
import { defaultTodos, defaultRoutines } from "./data.js";
import { createUI, setTodayDate } from "./ui.js";
import {
    getDateKey,
    parseDateKey
} from "./date-utils.mjs";

let todos = [];
let hasLoadedTodos = false;
let quickRoutines = [...defaultRoutines];
let todayDateKey = getDateKey();
let currentFilter = 'all';
let currentCatFilter = 'all';
let selectedInputCategory = 'baby';
let isReorderMode = false;
let selectedRoutineCategory = 'baby';
let editingRoutineId = null;
let editingTodoId = null;
let isCalendarOpen = false;
let calendarYear = parseDateKey(todayDateKey).year;
let calendarMonth = parseDateKey(todayDateKey).month;
let selectedCalendarDate = todayDateKey;
let calendarCompletionMap = {};
let calendarTodos = [];
let calendarError = '';
let calendarRequestId = 0;

const ui = createUI({
    getState: () => ({
        todos,
        hasLoadedTodos,
        quickRoutines,
        todayDateKey,
        currentFilter,
        currentCatFilter,
        isReorderMode,
        editingRoutineId,
        editingTodoId,
        isCalendarOpen,
        calendarYear,
        calendarMonth,
        selectedCalendarDate,
        calendarCompletionMap,
        calendarTodos,
        calendarError
    }),
    actions: {
        toggleTodo,
        deleteTodo,
        editTodo,
        saveTodo,
        cancelTodoEdit,
        moveTodoWithinCategory,
        addTodo,
        saveRoutine,
        cancelRoutineEdit,
        editRoutine,
        deleteRoutine,
        selectCalendarDate,
        moveCalendarMonth
    }
});

// Firebase 연결 상태와 현재 가족 코드를 헤더 및 모달에 표시합니다.
function updateSyncUI(isConnected, message, familyCode) {
    const dot = document.getElementById('sync-dot');
    const label = document.getElementById('current-family-label');
    const msgBox = document.getElementById('sync-status-msg');

    label.textContent = familyCode || '미설정';
    if (isConnected) {
        dot.className = 'w-2 h-2 rounded-full bg-[#4CAF50]';
        msgBox.textContent = message || ('실시간 공유 연결됨 (가족 코드: ' + familyCode + ')');
    } else {
        dot.className = 'w-2 h-2 rounded-full bg-[#FF8FA3]';
        msgBox.textContent = message || '클라우드 연결 대기 중 (Firebase 설정값을 확인해 주세요)';
    }
}

const firebaseSync = createFirebaseSync({
    defaultTodos,
    defaultRoutines,
    getTodayDateKey: () => todayDateKey,
    onData: (data) => {
        if (Array.isArray(data.todos)) {
            todos = data.todos;
            hasLoadedTodos = true;
        }
        if (Array.isArray(data.quickRoutines)) quickRoutines = data.quickRoutines;
        ui.renderQuickButtons();
        ui.render();
        if (!document.getElementById('routine-modal').classList.contains('hidden')) {
            ui.renderRoutineManageList();
        }
        if (isCalendarOpen) {
            if (selectedCalendarDate === todayDateKey) {
                calendarTodos = todos.filter(item => item.done);
            }
            ui.renderCalendar();
        }
    },
    onStatus: updateSyncUI
});

// 같은 카테고리의 미완료 할 일을 위아래로 옮기고 변경 내용을 저장합니다.
function moveTodoWithinCategory(id, direction) {
    const idx = todos.findIndex(t => t.id === id);
    if (idx === -1) return;
    const targetItem = todos[idx];
    const targetCat = targetItem.category || 'etc';

    let swapIdx = idx + direction;
    while (swapIdx >= 0 && swapIdx < todos.length) {
        const candidate = todos[swapIdx];
        if (!candidate.done && (candidate.category || 'etc') === targetCat) {
            todos[idx] = candidate;
            todos[swapIdx] = targetItem;
            ui.render();
            firebaseSync.saveTodos(todos);
            return;
        }
        swapIdx += direction;
    }
}

// 입력창 또는 퀵 루틴에서 할 일을 추가하고 화면과 클라우드를 갱신합니다.
function addTodo(customText, customCategory) {
    const inputEl = document.getElementById('todo-input');
    const isQuick = typeof customText === 'string';
    const text = isQuick ? customText.trim() : inputEl.value.trim();
    const category = customCategory || selectedInputCategory || 'baby';

    if (!text) {
        if (!isQuick) inputEl.focus();
        return;
    }

    todos.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        text: text,
        category: category,
        done: false,
        note: '',
        completedAt: null,
        completedDate: null
    });

    if (!isQuick) {
        inputEl.value = '';
    }
    ui.render();
    firebaseSync.saveTodos(todos);
}

// 할 일의 완료 상태를 반전하고 변경 내용을 저장합니다.
function toggleTodo(id) {
    const completedAt = Date.now();
    todos = todos.map(item => {
        if (item.id === id) {
            item.done = !item.done;
            item.completedAt = item.done ? completedAt : null;
            item.completedDate = item.done ? getDateKey(new Date(completedAt)) : null;
        }
        return item;
    });
    ui.render();
    firebaseSync.saveTodos(todos);
    if (isCalendarOpen) {
        if (selectedCalendarDate === todayDateKey) calendarTodos = todos.filter(item => item.done);
        if (calendarYear === parseDateKey(todayDateKey).year && calendarMonth === parseDateKey(todayDateKey).month) {
            loadCalendarMonth();
        }
        ui.renderCalendar();
    }
}

// 지정한 할 일을 목록에서 제거하고 변경 내용을 저장합니다.
function deleteTodo(id) {
    todos = todos.filter(item => item.id !== id);
    ui.render();
    firebaseSync.saveTodos(todos);
}

// 지정한 할 일을 편집 상태로 전환합니다.
function editTodo(id) {
    editingTodoId = id;
    ui.render();
}

// 할 일의 제목과 메모를 수정하고 변경 내용을 저장합니다.
function saveTodo(id, text, note, category) {
    const todo = todos.find(item => item.id === id);
    if (!todo || !text.trim()) return;
    todo.text = text.trim();
    todo.note = note.trim();
    todo.category = category;
    editingTodoId = null;
    ui.render();
    firebaseSync.saveTodos(todos);
}

// 할 일 편집을 취소하고 목록을 다시 표시합니다.
function cancelTodoEdit() {
    editingTodoId = null;
    ui.render();
}

// 퀵 루틴의 이름과 카테고리를 수정하고 관리 목록을 갱신합니다.
function saveRoutine(id, label, category) {
    const routine = quickRoutines.find(item => item.id === id);
    if (!routine) return;
    routine.label = label;
    routine.category = category;
    editingRoutineId = null;
    ui.renderQuickButtons();
    ui.renderRoutineManageList();
    firebaseSync.saveQuickRoutines(quickRoutines);
}

// 퀵 루틴 편집을 취소하고 관리 목록을 다시 표시합니다.
function cancelRoutineEdit() {
    editingRoutineId = null;
    ui.renderRoutineManageList();
}

// 지정한 퀵 루틴을 편집 상태로 전환합니다.
function editRoutine(id) {
    editingRoutineId = id;
    ui.renderRoutineManageList();
}

// 퀵 루틴을 목록에서 제거하고 화면과 클라우드를 갱신합니다.
function deleteRoutine(id) {
    quickRoutines = quickRoutines.filter(item => item.id !== id);
    ui.renderQuickButtons();
    ui.renderRoutineManageList();
    firebaseSync.saveQuickRoutines(quickRoutines);
}

// 전체·미완료·완료 상태 필터를 변경하고 할 일 목록을 다시 렌더링합니다.
function changeFilter(filterName) {
    currentFilter = filterName;
    document.querySelectorAll('.filter-tab').forEach(tab => {
        if (tab.getAttribute('data-filter') === filterName) {
            tab.className = 'filter-tab bg-white text-[#FF758F] font-bold text-xs px-3 py-1.5 rounded-lg shadow-2xs cursor-pointer';
        } else {
            tab.className = 'filter-tab text-[#9C897E] font-bold text-xs px-3 py-1.5 rounded-lg cursor-pointer';
        }
    });
    ui.render();
}

// 카테고리 필터를 변경하고 할 일 목록을 다시 렌더링합니다.
function changeCatFilter(catName) {
    currentCatFilter = catName;
    document.querySelectorAll('.cat-filter-tab').forEach(tab => {
        const c = tab.getAttribute('data-cat-filter');
        tab.classList.remove('border-[#3D3532]', 'border-[#FF8FA3]', 'border-[#5E8B7E]', 'border-[#A67B5B]', 'border-transparent', 'opacity-65');
        if (c === catName) {
            if (c === 'all') tab.classList.add('border-[#3D3532]');
            if (c === 'baby') tab.classList.add('border-[#FF8FA3]');
            if (c === 'adult') tab.classList.add('border-[#5E8B7E]');
            if (c === 'etc') tab.classList.add('border-[#A67B5B]');
        } else {
            tab.classList.add('border-transparent', 'opacity-65');
        }
    });
    ui.render();
}

// 할 일 순서 변경 버튼의 모드를 켜거나 끕니다.
function toggleReorderMode() {
    isReorderMode = !isReorderMode;
    const btn = document.getElementById('toggle-reorder-btn');
    if (isReorderMode) {
        btn.className = 'flex items-center gap-1 text-[11px] font-bold text-white bg-[#FF8FA3] px-2.5 py-1.5 rounded-lg border border-[#FF8FA3] shadow-2xs cursor-pointer transition-colors';
    } else {
        btn.className = 'flex items-center gap-1 text-[11px] font-bold text-[#8E7D73] bg-[#F5F3EF] px-2.5 py-1.5 rounded-lg border border-transparent cursor-pointer transition-colors';
    }
    ui.render();
}

// 이벤트 리스너 등록
document.getElementById('add-btn').addEventListener('click', () => addTodo());
document.getElementById('todo-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        addTodo();
    }
});

document.querySelectorAll('.input-cat-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        selectedInputCategory = this.getAttribute('data-cat');
        document.querySelectorAll('.input-cat-btn').forEach(el => {
            el.classList.remove('border-2', 'border-[#FF8FA3]', 'border-[#5E8B7E]', 'border-[#A67B5B]');
            el.classList.add('border', 'opacity-60');
        });
        this.classList.remove('border', 'opacity-60');
        this.classList.add('border-2');
        if (selectedInputCategory === 'baby') this.classList.add('border-[#FF8FA3]');
        if (selectedInputCategory === 'adult') this.classList.add('border-[#5E8B7E]');
        if (selectedInputCategory === 'etc') this.classList.add('border-[#A67B5B]');
    });
});

// 가족 코드 모달 열기/닫기/저장
document.getElementById('open-family-modal-btn').addEventListener('click', () => {
    document.getElementById('family-code-input').value = firebaseSync.getFamilyCode();
    document.getElementById('family-modal').classList.remove('hidden');
});
document.getElementById('close-family-modal-btn').addEventListener('click', () => {
    document.getElementById('family-modal').classList.add('hidden');
});
document.getElementById('save-family-code-btn').addEventListener('click', () => {
    const newCode = document.getElementById('family-code-input').value.trim();
    if (!newCode) return;
    todos = [];
    hasLoadedTodos = false;
    ui.render();
    firebaseSync.connectToFamilyRoom(newCode);
    document.getElementById('family-modal').classList.add('hidden');
});

// 퀵 루틴 관리 모달
document.getElementById('open-routine-modal-btn').addEventListener('click', () => {
    editingRoutineId = null;
    ui.renderRoutineManageList();
    document.getElementById('routine-modal').classList.remove('hidden');
});
document.getElementById('close-routine-modal-btn').addEventListener('click', () => {
    editingRoutineId = null;
    document.getElementById('routine-modal').classList.add('hidden');
});

document.querySelectorAll('.cat-opt').forEach(opt => {
    opt.addEventListener('click', function() {
        selectedRoutineCategory = this.getAttribute('data-cat');
        document.querySelectorAll('.cat-opt').forEach(el => {
            el.classList.remove('border-2', 'border-[#FF8FA3]', 'border-[#5E8B7E]', 'border-[#A67B5B]');
            el.classList.add('border', 'opacity-60');
        });
        this.classList.remove('border', 'opacity-60');
        this.classList.add('border-2');
        if (selectedRoutineCategory === 'baby') this.classList.add('border-[#FF8FA3]');
        if (selectedRoutineCategory === 'adult') this.classList.add('border-[#5E8B7E]');
        if (selectedRoutineCategory === 'etc') this.classList.add('border-[#A67B5B]');
    });
});

document.getElementById('add-routine-btn').addEventListener('click', () => {
    const labelInput = document.getElementById('new-routine-label');
    const labelVal = labelInput.value.trim();
    if (!labelVal) {
        labelInput.focus();
        return;
    }
    quickRoutines.push({
        id: Date.now(),
        label: labelVal,
        category: selectedRoutineCategory
    });
    labelInput.value = '';
    ui.renderQuickButtons();
    ui.renderRoutineManageList();
    firebaseSync.saveQuickRoutines(quickRoutines);
});

document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', function() {
        changeFilter(this.getAttribute('data-filter'));
    });
});

document.querySelectorAll('.cat-filter-tab').forEach(tab => {
    tab.addEventListener('click', function() {
        changeCatFilter(this.getAttribute('data-cat-filter'));
    });
});

document.getElementById('toggle-reorder-btn').addEventListener('click', toggleReorderMode);

let isAddAreaOpen = false;
document.getElementById('toggle-add-area-btn').addEventListener('click', () => {
    isAddAreaOpen = !isAddAreaOpen;
    const wrapper = document.getElementById('add-area-wrapper');
    const textEl = document.getElementById('toggle-add-area-text');
    const iconEl = document.getElementById('toggle-add-area-icon');

    if (isAddAreaOpen) {
        wrapper.classList.remove('hidden');
        textEl.textContent = '접기';
        iconEl.style.transform = 'rotate(0deg)';
    } else {
        wrapper.classList.add('hidden');
        textEl.textContent = '펼치기';
        iconEl.style.transform = 'rotate(180deg)';
    }
});

async function loadCalendarMonth() {
    const requestId = ++calendarRequestId;
    try {
        const completionMap = await firebaseSync.loadMonthCompletionMap(calendarYear, calendarMonth);
        if (requestId !== calendarRequestId) return;
        calendarCompletionMap = completionMap;
        calendarError = '';
        ui.renderCalendar();
    } catch (error) {
        console.error('달력 기록을 불러오지 못했습니다:', error);
        calendarError = '달력 기록을 불러오지 못했어요. 연결 상태를 확인해 주세요.';
        ui.renderCalendar();
    }
}

async function selectCalendarDate(dateKey) {
    if (dateKey > todayDateKey) return;
    selectedCalendarDate = dateKey;
    calendarTodos = dateKey === todayDateKey ? todos.filter(item => item.done) : [];
    calendarError = '';
    ui.renderCalendar();

    if (dateKey === todayDateKey) return;

    try {
        const history = await firebaseSync.loadDayTodos(dateKey);
        if (selectedCalendarDate !== dateKey) return;
        calendarTodos = history.filter(item => item.done);
        ui.renderCalendar();
    } catch (error) {
        console.error('선택한 날짜의 완료 기록을 불러오지 못했습니다:', error);
        calendarError = '완료 기록을 불러오지 못했어요. 연결 상태를 확인해 주세요.';
        ui.renderCalendar();
    }
}

function moveCalendarMonth(offset) {
    const nextMonth = new Date(Date.UTC(calendarYear, calendarMonth - 1 + offset, 1));
    const nextYear = nextMonth.getUTCFullYear();
    const nextMonthNumber = nextMonth.getUTCMonth() + 1;
    const today = parseDateKey(todayDateKey);
    if (nextYear > today.year || (nextYear === today.year && nextMonthNumber > today.month)) return;

    calendarYear = nextYear;
    calendarMonth = nextMonthNumber;
    selectedCalendarDate = null;
    calendarTodos = [];
    ui.renderCalendar();
    loadCalendarMonth();
}

function openCalendar() {
    const today = parseDateKey(todayDateKey);
    calendarYear = today.year;
    calendarMonth = today.month;
    calendarCompletionMap = {};
    isCalendarOpen = true;
    selectedCalendarDate = todayDateKey;
    calendarTodos = todos.filter(item => item.done);
    document.getElementById('calendar-modal').classList.remove('hidden');
    ui.renderCalendar();
    loadCalendarMonth();
}

function closeCalendar() {
    isCalendarOpen = false;
    document.getElementById('calendar-modal').classList.add('hidden');
}

document.getElementById('open-calendar-btn').addEventListener('click', openCalendar);
document.getElementById('close-calendar-btn').addEventListener('click', closeCalendar);
document.getElementById('calendar-prev-month-btn').addEventListener('click', () => moveCalendarMonth(-1));
document.getElementById('calendar-next-month-btn').addEventListener('click', () => moveCalendarMonth(1));

let isRefreshingDate = false;
async function refreshDateIfNeeded() {
    const currentDateKey = getDateKey();
    if (currentDateKey === todayDateKey || isRefreshingDate) return;

    isRefreshingDate = true;
    todayDateKey = currentDateKey;
    setTodayDate(todayDateKey);
    const today = parseDateKey(todayDateKey);
    calendarYear = today.year;
    calendarMonth = today.month;
    selectedCalendarDate = todayDateKey;
    calendarCompletionMap = {};
    calendarTodos = [];
    calendarError = '';
    todos = [];
    hasLoadedTodos = false;
    ui.render();

    try {
        await firebaseSync.connectToFamilyRoom(firebaseSync.getFamilyCode());
        if (isCalendarOpen) {
            calendarTodos = todos.filter(item => item.done);
            ui.renderCalendar();
            await loadCalendarMonth();
        }
    } finally {
        isRefreshingDate = false;
    }
}

window.addEventListener('focus', refreshDateIfNeeded);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshDateIfNeeded();
});
window.setInterval(refreshDateIfNeeded, 60_000);

// 앱 시작
setTodayDate(todayDateKey);
ui.renderQuickButtons();
ui.render();
firebaseSync.initialize();
