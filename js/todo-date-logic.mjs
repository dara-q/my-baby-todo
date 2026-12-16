export function mergeTodos(...groups) {
    const merged = new Map();
    for (const group of groups) {
        for (const item of group) {
            merged.set(String(item.id), item);
        }
    }
    return [...merged.values()];
}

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

export function rolloverTodos(sourceTodos, destinationTodos) {
    const openTodos = sourceTodos.filter(item => !item.done);
    return {
        sourceTodos: sourceTodos.filter(item => item.done),
        destinationTodos: mergeTodos(openTodos, destinationTodos)
    };
}
