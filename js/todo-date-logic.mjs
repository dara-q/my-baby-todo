// 같은 ID의 항목은 뒤에 전달된 목록의 값으로 갱신하면서 순서를 유지합니다.
export function mergeTodos(...groups) {
    const merged = new Map();
    for (const group of groups) {
        for (const item of group) {
            merged.set(String(item.id), item);
        }
    }
    return [...merged.values()];
}

// 기존 날짜 정보가 없는 항목을 오늘 할 일과 완료 기록으로 나눕니다.
export function migrateLegacyTodos(todos, completedDate) {
    return {
        todayTodos: todos
            .filter(item => !item.done)
            .map(item => ({ ...item, completedAt: null, completedDate: null })),
        completedTodos: todos
            .filter(item => item.done)
            .map(item => ({ ...item, completedAt: null, completedDate }))
    };
}

// 구버전에서 갱신된 목록을 현재 날짜별 기록에 맞춰 다시 분류합니다.
export function reconcileLegacyTodos(todos, todayDate, yesterdayDate, yesterdayTodos) {
    const yesterdayCompletedIds = new Set(
        yesterdayTodos.filter(item => item.done).map(item => String(item.id))
    );
    const todayTodos = [];
    const completedYesterday = [];

    for (const item of todos) {
        if (!item.done) {
            todayTodos.push({ ...item, completedAt: null, completedDate: null });
        } else if (
            item.completedDate === yesterdayDate ||
            yesterdayCompletedIds.has(String(item.id))
        ) {
            completedYesterday.push({
                ...item,
                completedAt: item.completedAt ?? null,
                completedDate: yesterdayDate
            });
        } else {
            todayTodos.push({
                ...item,
                completedAt: typeof item.completedAt === 'number' ? item.completedAt : Date.now(),
                completedDate: item.completedDate || todayDate
            });
        }
    }

    return { todayTodos, completedYesterday };
}

// 미완료 항목만 다음 목록으로 옮기고 완료 항목은 원래 날짜에 남깁니다.
export function rolloverTodos(sourceTodos, destinationTodos) {
    const openTodos = sourceTodos.filter(item => !item.done);
    return {
        sourceTodos: sourceTodos.filter(item => item.done),
        destinationTodos: mergeTodos(openTodos, destinationTodos)
    };
}
