import { categoryMeta } from "./data.js";
import {
    formatDateKey,
    getDaysInMonth,
    getWeekday,
    parseDateKey
} from "./date-utils.mjs";

// 헤더에 오늘 날짜와 요일을 표시합니다.
export function setTodayDate(dateKey) {
    const { year, month, day } = parseDateKey(dateKey);
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const weekday = getWeekday(dateKey);
    const text = `${year}년 ${month}월 ${day}일 (${days[weekday]})`;
    document.getElementById('header-date').textContent = text;
}

// 앱 상태 조회와 동작 콜백을 받아 UI 렌더링 함수를 구성합니다.
export function createUI({ getState, actions }) {
    // 미완료 항목을 먼저 두고, 완료 여부가 같으면 카테고리 우선순위로 정렬합니다.
    function sortTodosByPriority(todos) {
        todos.sort((a, b) => {
            if (a.done !== b.done) return a.done ? 1 : -1;
            const pA = (categoryMeta[a.category] || categoryMeta.etc).priority;
            const pB = (categoryMeta[b.category] || categoryMeta.etc).priority;
            return pA - pB;
        });
    }

    // 퀵 루틴을 카테고리 우선순위 순으로 정렬합니다.
    function sortRoutinesByPriority(quickRoutines) {
        quickRoutines.sort((a, b) => {
            const pA = (categoryMeta[a.category] || categoryMeta.etc).priority;
            const pB = (categoryMeta[b.category] || categoryMeta.etc).priority;
            return pA - pB;
        });
    }

    // 할 일 목록, 진행률, 필터 결과와 빈 목록 상태를 화면에 반영합니다.
    function render() {
        const { todos, hasLoadedTodos, currentFilter, currentCatFilter, isReorderMode, editingTodoId } = getState();
        sortTodosByPriority(todos);

        const containerEl = document.getElementById('todo-groups-container');
        const loadingBox = document.getElementById('todo-loading');
        const emptyBox = document.getElementById('empty-box');
        const emptyMessage = document.getElementById('empty-message');
        const emptyHint = document.getElementById('empty-hint');
        const statusBadge = document.getElementById('status-badge');
        const progressFill = document.getElementById('progress-fill');

        const totalCount = todos.length;
        const doneCount = todos.filter(item => item.done).length;
        statusBadge.textContent = `${doneCount} / ${totalCount} 완료`;

        const percent = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);
        progressFill.style.width = `${percent}%`;

        const filtered = todos.filter(item => {
            let statusMatch = true;
            if (currentFilter === 'active') statusMatch = !item.done;
            if (currentFilter === 'completed') statusMatch = item.done;

            let catMatch = true;
            if (currentCatFilter !== 'all') {
                catMatch = (item.category || 'etc') === currentCatFilter;
            }
            return statusMatch && catMatch;
        });

        containerEl.innerHTML = '';

        loadingBox.classList.toggle('hidden', hasLoadedTodos);
        if (!hasLoadedTodos) {
            emptyBox.classList.add('hidden');
            return;
        }

        if (filtered.length === 0) {
            const hasNoTodos = totalCount === 0;
            emptyMessage.textContent = hasNoTodos ? '할 일을 입력해주세요.' : '해당하는 할 일이 없어요';
            emptyHint.classList.toggle('hidden', hasNoTodos);
            emptyBox.classList.remove('hidden');
            return;
        }
        emptyBox.classList.add('hidden');

        // 할 일 하나의 DOM을 만들고 해당 항목의 동작을 연결합니다.
        function createTodoItemElement(item) {
            const catKey = item.category || 'etc';
            const meta = categoryMeta[catKey] || categoryMeta.etc;

            const li = document.createElement('li');
            li.className = 'p-2.5 rounded-xl border transition-all ' +
                (item.done ? 'bg-white/70 border-transparent' : 'bg-white shadow-xs ' + meta.cardBorder);

            if (editingTodoId === item.id) {
                li.classList.add('space-y-2');

                // 편집 중인 카테고리를 아이, 어른, 기타 순으로 순환합니다.
                let selectedCategory = categoryMeta[catKey] ? catKey : 'etc';
                const categoryButton = document.createElement('button');
                categoryButton.type = 'button';
                categoryButton.className = 'self-start text-xs font-bold px-2.5 py-1 rounded-full border cursor-pointer';
                categoryButton.onclick = () => {
                    const categories = ['baby', 'adult', 'etc'];
                    const nextIndex = (categories.indexOf(selectedCategory) + 1) % categories.length;
                    selectedCategory = categories[nextIndex];
                    const selectedMeta = categoryMeta[selectedCategory];
                    categoryButton.textContent = selectedMeta.label;
                    categoryButton.className = 'self-start text-xs font-bold px-2.5 py-1 rounded-full border cursor-pointer ' + selectedMeta.badgeClass;
                    categoryButton.setAttribute('aria-label', `카테고리: ${selectedMeta.label}. 클릭하여 변경`);
                };
                const selectedMeta = categoryMeta[selectedCategory];
                categoryButton.textContent = selectedMeta.label;
                categoryButton.className += ' ' + selectedMeta.badgeClass;
                categoryButton.setAttribute('aria-label', `카테고리: ${selectedMeta.label}. 클릭하여 변경`);

                const textInput = document.createElement('input');
                textInput.type = 'text';
                textInput.value = item.text;
                textInput.setAttribute('aria-label', '할 일 제목');
                textInput.className = 'w-full bg-[#F8F6F3] text-[#3D3532] px-3 py-2 rounded-xl border border-[#ECE8E1] focus:border-[#FFB3C6] focus:bg-white focus:outline-none text-sm';

                const noteInput = document.createElement('textarea');
                noteInput.value = item.note || '';
                noteInput.rows = 2;
                noteInput.placeholder = '메모를 입력하세요';
                noteInput.setAttribute('aria-label', '할 일 메모');
                noteInput.className = 'w-full resize-y bg-[#F8F6F3] text-[#5C4B43] placeholder-[#B09E94] px-3 py-2 rounded-xl border border-[#ECE8E1] focus:border-[#FFB3C6] focus:bg-white focus:outline-none text-sm';

                const actionRow = document.createElement('div');
                actionRow.className = 'flex justify-end gap-1.5';

                const saveBtn = document.createElement('button');
                saveBtn.type = 'button';
                saveBtn.textContent = '저장';
                saveBtn.className = 'bg-[#FF8FA3] text-white text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer';
                saveBtn.onclick = () => {
                    if (!textInput.value.trim()) {
                        textInput.focus();
                        return;
                    }
                    actions.saveTodo(item.id, textInput.value, noteInput.value, selectedCategory);
                };

                const cancelBtn = document.createElement('button');
                cancelBtn.type = 'button';
                cancelBtn.textContent = '취소';
                cancelBtn.className = 'bg-[#F5EBE0] text-[#9C897E] text-xs font-bold px-2.5 py-1.5 rounded-lg cursor-pointer';
                cancelBtn.onclick = actions.cancelTodoEdit;

                actionRow.appendChild(saveBtn);
                actionRow.appendChild(cancelBtn);
                li.appendChild(categoryButton);
                li.appendChild(textInput);
                li.appendChild(noteInput);
                li.appendChild(actionRow);
                return li;
            }

            li.classList.add('flex', 'items-center', 'justify-between', 'gap-2');

            const leftDiv = document.createElement('div');
            leftDiv.className = 'flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer';
            leftDiv.onclick = () => actions.toggleTodo(item.id);

            const checkCircle = document.createElement('span');
            checkCircle.className = 'w-5 h-5 mt-0.5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold border-2 ' +
                (item.done ? 'bg-[#FFB3C6] border-[#FFB3C6] text-white' : 'border-[#FFC2D1] bg-[#FFFDF9] text-transparent');
            checkCircle.textContent = '✓';

            const textSpan = document.createElement('span');
            textSpan.className = 'text-sm break-words leading-snug ' +
                (item.done ? 'line-through text-[#B09E94]' : 'text-[#5C4B43] font-medium');
            textSpan.textContent = item.text;

            const textContent = document.createElement('div');
            textContent.className = 'flex flex-col gap-0.5 min-w-0';
            textContent.appendChild(textSpan);

            if (typeof item.note === 'string' && item.note.trim()) {
                const noteSpan = document.createElement('span');
                noteSpan.className = 'text-xs text-[#9C897E] whitespace-pre-wrap break-words leading-relaxed';
                noteSpan.textContent = item.note;
                textContent.appendChild(noteSpan);
            }

            leftDiv.appendChild(checkCircle);

            if (item.done) {
                const doneCatBadge = document.createElement('span');
                doneCatBadge.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#EFEAE4] text-[#9C897E] shrink-0';
                doneCatBadge.textContent = meta.label;
                leftDiv.appendChild(doneCatBadge);
            }

            leftDiv.appendChild(textContent);

            const rightGroup = document.createElement('div');
            rightGroup.className = 'flex items-center gap-1 shrink-0';

            if (!item.done && isReorderMode) {
                const sameGroup = todos.filter(t => !t.done && (t.category || 'etc') === catKey);
                const posInGroup = sameGroup.findIndex(t => t.id === item.id);

                const upBtn = document.createElement('button');
                upBtn.type = 'button';
                upBtn.textContent = '▲';
                upBtn.className = 'text-[10px] px-1.5 py-1 rounded-md font-bold cursor-pointer ' +
                    (posInGroup > 0 ? 'text-[#5C4B43] bg-[#F5EBE0]' : 'text-[#E5DCD3] cursor-default');
                if (posInGroup > 0) {
                    upBtn.onclick = () => actions.moveTodoWithinCategory(item.id, -1);
                }

                const downBtn = document.createElement('button');
                downBtn.type = 'button';
                downBtn.textContent = '▼';
                downBtn.className = 'text-[10px] px-1.5 py-1 rounded-md font-bold cursor-pointer ' +
                    (posInGroup < sameGroup.length - 1 ? 'text-[#5C4B43] bg-[#F5EBE0]' : 'text-[#E5DCD3] cursor-default');
                if (posInGroup < sameGroup.length - 1) {
                    downBtn.onclick = () => actions.moveTodoWithinCategory(item.id, 1);
                }

                rightGroup.appendChild(upBtn);
                rightGroup.appendChild(downBtn);
            }

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'text-[#C8B8AF] hover:text-[#FF758F] px-1.5 py-1 text-xs font-bold cursor-pointer';
            delBtn.textContent = '삭제';
            delBtn.onclick = () => actions.deleteTodo(item.id);

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'text-xs font-bold text-[#6B7AA1] bg-[#F2F4FF] px-2 py-1.5 rounded-lg cursor-pointer';
            editBtn.textContent = '수정';
            editBtn.onclick = () => actions.editTodo(item.id);

            rightGroup.appendChild(editBtn);
            rightGroup.appendChild(delBtn);

            li.appendChild(leftDiv);
            li.appendChild(rightGroup);
            return li;
        }

        ['baby', 'adult', 'etc'].forEach(catKey => {
            const groupItems = filtered.filter(item => !item.done && (item.category || 'etc') === catKey);
            if (groupItems.length === 0) return;

            const meta = categoryMeta[catKey];
            const section = document.createElement('section');
            section.className = 'p-3 rounded-2xl border ' + meta.groupBg;

            const header = document.createElement('div');
            header.className = 'flex items-center justify-between mb-2 px-1';

            const titleSpan = document.createElement('span');
            titleSpan.className = 'text-xs font-bold ' + meta.groupTitleClass;
            titleSpan.textContent = `${meta.label} · ${groupItems.length}`;

            header.appendChild(titleSpan);
            section.appendChild(header);

            const ul = document.createElement('ul');
            ul.className = 'space-y-2';
            groupItems.forEach(item => ul.appendChild(createTodoItemElement(item)));

            section.appendChild(ul);
            containerEl.appendChild(section);
        });

        const completedItems = filtered.filter(item => item.done);
        if (completedItems.length > 0) {
            const doneSection = document.createElement('section');
            doneSection.className = 'p-3 rounded-2xl border bg-[#F6F0E8]/80 border-[#E8DDD0]';

            const doneHeader = document.createElement('div');
            doneHeader.className = 'flex items-center justify-between mb-2 px-1';

            const doneTitle = document.createElement('span');
            doneTitle.className = 'text-xs font-bold text-[#9C897E]';
            doneTitle.textContent = `완료됨 · ${completedItems.length}`;

            doneHeader.appendChild(doneTitle);
            doneSection.appendChild(doneHeader);

            const doneUl = document.createElement('ul');
            doneUl.className = 'space-y-2';
            completedItems.forEach(item => doneUl.appendChild(createTodoItemElement(item)));

            doneSection.appendChild(doneUl);
            containerEl.appendChild(doneSection);
        }
    }

    function renderCalendar() {
        const {
            todayDateKey,
            calendarYear,
            calendarMonth,
            selectedCalendarDate,
            calendarCompletionMap,
            calendarTodos,
            calendarError
        } = getState();
        const grid = document.getElementById('calendar-grid');
        const monthLabel = document.getElementById('calendar-month-label');
        const selectedDateLabel = document.getElementById('calendar-selected-date');
        const historyList = document.getElementById('calendar-history-list');
        const emptyMessage = document.getElementById('calendar-empty');
        const errorMessage = document.getElementById('calendar-error');
        const nextMonthButton = document.getElementById('calendar-next-month-btn');
        const today = parseDateKey(todayDateKey);

        monthLabel.textContent = `${calendarYear}년 ${calendarMonth}월`;
        nextMonthButton.disabled = calendarYear === today.year && calendarMonth === today.month;
        nextMonthButton.classList.toggle('opacity-40', nextMonthButton.disabled);

        grid.innerHTML = '';
        const firstDateKey = `${calendarYear}-${String(calendarMonth).padStart(2, '0')}-01`;
        const daysInMonth = getDaysInMonth(calendarYear, calendarMonth);
        const leadingBlankDays = getWeekday(firstDateKey);

        for (let index = 0; index < leadingBlankDays; index += 1) {
            const blank = document.createElement('span');
            blank.className = 'h-10';
            blank.setAttribute('aria-hidden', 'true');
            grid.appendChild(blank);
        }

        for (let day = 1; day <= daysInMonth; day += 1) {
            const dateKey = `${calendarYear}-${String(calendarMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isFutureDate = dateKey > todayDateKey;
            const hasCompletions = Boolean(calendarCompletionMap[dateKey]);
            const isSelected = dateKey === selectedCalendarDate;
            const button = document.createElement('button');
            button.type = 'button';
            button.disabled = isFutureDate;
            button.className = 'mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-full text-xs ' +
                (isSelected
                    ? 'bg-[#FF8FA3] text-white font-bold'
                    : isFutureDate
                        ? 'text-[#D8D0CB] cursor-default'
                        : 'text-[#5C4B43] hover:bg-[#FFF0F3] cursor-pointer');
            button.setAttribute('aria-label', `${formatDateKey(dateKey)}${hasCompletions ? ', 완료 기록 있음' : ''}`);
            if (isSelected) button.setAttribute('aria-pressed', 'true');

            const dayNumber = document.createElement('span');
            dayNumber.textContent = String(day);
            button.appendChild(dayNumber);

            const dot = document.createElement('span');
            dot.className = 'h-1 w-1 rounded-full ' +
                (hasCompletions ? (isSelected ? 'bg-white' : 'bg-[#FF8FA3]') : 'bg-transparent');
            dot.setAttribute('aria-hidden', 'true');
            button.appendChild(dot);
            if (!isFutureDate) button.onclick = () => actions.selectCalendarDate(dateKey);
            grid.appendChild(button);
        }

        selectedDateLabel.textContent = selectedCalendarDate
            ? formatDateKey(selectedCalendarDate, { weekday: 'long' })
            : '날짜를 선택해 주세요';
        historyList.innerHTML = '';
        emptyMessage.classList.toggle('hidden', !selectedCalendarDate || calendarTodos.length > 0);

        calendarTodos
            .filter(item => item.done)
            .forEach(item => {
                const meta = categoryMeta[item.category] || categoryMeta.etc;
                const row = document.createElement('li');
                row.className = 'flex items-start gap-2 p-2.5 rounded-xl border border-[#E8DDD0] bg-[#F6F0E8]/70';

                const check = document.createElement('span');
                check.className = 'w-5 h-5 mt-0.5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold bg-[#FFB3C6] text-white';
                check.textContent = '✓';

                const content = document.createElement('div');
                content.className = 'flex-1 min-w-0';
                const title = document.createElement('p');
                title.className = 'text-sm text-[#5C4B43] break-words';
                title.textContent = item.text;
                content.appendChild(title);

                if (item.note) {
                    const note = document.createElement('p');
                    note.className = 'text-xs text-[#9C897E] mt-0.5 whitespace-pre-wrap break-words';
                    note.textContent = item.note;
                    content.appendChild(note);
                }

                const details = document.createElement('div');
                details.className = 'flex items-center gap-1.5 mt-1';
                const category = document.createElement('span');
                category.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full ' + meta.badgeClass;
                category.textContent = meta.label;
                details.appendChild(category);

                if (typeof item.completedAt === 'number' && Number.isFinite(item.completedAt)) {
                    const time = document.createElement('time');
                    time.className = 'text-[10px] text-[#9C897E]';
                    time.dateTime = new Date(item.completedAt).toISOString();
                    time.textContent = new Intl.DateTimeFormat('ko-KR', {
                        timeZone: 'Asia/Seoul',
                        hour: '2-digit',
                        minute: '2-digit'
                    }).format(item.completedAt);
                    details.appendChild(time);
                }

                content.appendChild(details);
                row.appendChild(check);
                row.appendChild(content);
                historyList.appendChild(row);
            });

        errorMessage.textContent = calendarError;
        errorMessage.classList.toggle('hidden', !calendarError);
    }

    // 카테고리별 퀵 루틴 추가 버튼을 표시합니다.
    function renderQuickButtons() {
        const { quickRoutines } = getState();
        sortRoutinesByPriority(quickRoutines);
        const container = document.getElementById('quick-routines');
        container.innerHTML = '';

        if (quickRoutines.length === 0) {
            const guide = document.createElement('p');
            guide.className = 'text-xs text-[#B09E94] py-1';
            guide.textContent = '우측 [관리] 버튼을 눌러 자주 쓰는 루틴을 추가해 보세요!';
            container.appendChild(guide);
            return;
        }

        quickRoutines.forEach(r => {
            const catKey = r.category || 'etc';
            const meta = categoryMeta[catKey] || categoryMeta.etc;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'border text-xs font-bold px-2.5 py-1.5 rounded-xl transition-transform active:scale-95 cursor-pointer ' + meta.btnClass;
            btn.textContent = '+ ' + r.label;
            btn.onclick = () => actions.addTodo(r.label, catKey);
            container.appendChild(btn);
        });
    }

    // 퀵 루틴 관리 목록과 각 항목의 편집 동작을 표시합니다.
    function renderRoutineManageList() {
        const { quickRoutines, editingRoutineId } = getState();
        sortRoutinesByPriority(quickRoutines);
        const listEl = document.getElementById('routine-manage-list');
        listEl.innerHTML = '';

        if (quickRoutines.length === 0) {
            const empty = document.createElement('li');
            empty.className = 'text-center py-6 text-xs text-[#9C897E]';
            empty.textContent = '등록된 퀵 루틴이 없습니다. 위에서 새로 등록해 보세요!';
            listEl.appendChild(empty);
            return;
        }

        quickRoutines.forEach(r => {
            const catKey = r.category || 'etc';
            const meta = categoryMeta[catKey] || categoryMeta.etc;

            const li = document.createElement('li');
            li.className = 'flex items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-[#F3E7D8] shadow-sm';

            if (editingRoutineId === r.id) {
                const editWrap = document.createElement('div');
                editWrap.className = 'flex flex-col gap-2 flex-1 min-w-0';

                const topRow = document.createElement('div');
                topRow.className = 'flex items-center gap-1.5';

                const catSelect = document.createElement('select');
                catSelect.className = 'bg-[#FDF8F2] border border-[#EAD5B7] rounded-lg px-2 py-1.5 text-xs font-bold text-[#5C4B43] focus:outline-none';
                ['baby', 'adult', 'etc'].forEach(k => {
                    const opt = document.createElement('option');
                    opt.value = k;
                    opt.textContent = categoryMeta[k].label;
                    if (k === catKey) opt.selected = true;
                    catSelect.appendChild(opt);
                });

                const labelInput = document.createElement('input');
                labelInput.type = 'text';
                labelInput.value = r.label;
                labelInput.className = 'flex-1 min-w-0 bg-[#FDF8F2] border border-[#FFB3C6] rounded-lg px-2.5 py-1.5 text-sm focus:outline-none';

                topRow.appendChild(catSelect);
                topRow.appendChild(labelInput);

                const actionRow = document.createElement('div');
                actionRow.className = 'flex justify-end gap-1.5';

                const saveBtn = document.createElement('button');
                saveBtn.type = 'button';
                saveBtn.textContent = '저장';
                saveBtn.className = 'bg-[#FF8FA3] text-white text-xs font-bold px-3 py-1 rounded-lg cursor-pointer';
                saveBtn.onclick = () => {
                    const newLabel = labelInput.value.trim();
                    if (!newLabel) return;
                    actions.saveRoutine(r.id, newLabel, catSelect.value);
                };

                const cancelBtn = document.createElement('button');
                cancelBtn.type = 'button';
                cancelBtn.textContent = '취소';
                cancelBtn.className = 'bg-[#F5EBE0] text-[#9C897E] text-xs font-bold px-2.5 py-1 rounded-lg cursor-pointer';
                cancelBtn.onclick = actions.cancelRoutineEdit;

                actionRow.appendChild(saveBtn);
                actionRow.appendChild(cancelBtn);

                editWrap.appendChild(topRow);
                editWrap.appendChild(actionRow);
                li.appendChild(editWrap);
            } else {
                const infoDiv = document.createElement('div');
                infoDiv.className = 'flex items-center gap-2 flex-1 min-w-0';

                const catTag = document.createElement('span');
                catTag.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ' + meta.badgeClass;
                catTag.textContent = meta.label;

                const badge = document.createElement('span');
                badge.className = 'border text-xs font-bold px-2.5 py-1 rounded-xl truncate ' + meta.btnClass;
                badge.textContent = r.label;

                infoDiv.appendChild(catTag);
                infoDiv.appendChild(badge);

                const btnGroup = document.createElement('div');
                btnGroup.className = 'flex items-center gap-1.5 shrink-0';

                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.textContent = '수정';
                editBtn.className = 'text-xs font-bold text-[#6B7AA1] bg-[#F2F4FF] px-2.5 py-1.5 rounded-lg cursor-pointer';
                editBtn.onclick = () => actions.editRoutine(r.id);

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.textContent = '삭제';
                delBtn.className = 'text-xs font-bold text-[#D86C84] bg-[#FFF0F3] px-2.5 py-1.5 rounded-lg cursor-pointer';
                delBtn.onclick = () => actions.deleteRoutine(r.id);

                btnGroup.appendChild(editBtn);
                btnGroup.appendChild(delBtn);

                li.appendChild(infoDiv);
                li.appendChild(btnGroup);
            }

            listEl.appendChild(li);
        });
    }

    return {
        render,
        renderCalendar,
        renderQuickButtons,
        renderRoutineManageList
    };
}
