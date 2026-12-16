import test from 'node:test';
import assert from 'node:assert/strict';
import {
    migrateLegacyTodos,
    reconcileLegacyTodos,
    rolloverTodos
} from '../js/todo-date-logic.mjs';

// 완료 날짜가 없는 레거시 항목은 지정 날짜로, 미완료 항목은 오늘 목록으로 분리되는지 확인합니다.
test('legacy completed todos are assigned the supplied history date', () => {
    const legacyTodos = [
        { id: 1, text: 'completed', done: true },
        { id: 2, text: 'open', done: false }
    ];

    const migrated = migrateLegacyTodos(legacyTodos, '2026-12-16');

    assert.deepEqual(migrated.completedTodos, [
        { id: 1, text: 'completed', done: true, completedAt: null, completedDate: '2026-12-16' }
    ]);
    assert.deepEqual(migrated.todayTodos, [
        { id: 2, text: 'open', done: false, completedAt: null, completedDate: null }
    ]);
});

// 이월 시 완료 항목은 남고 중복 ID는 목적지의 최신 값으로 유지되는지 확인합니다.
test('rollover moves only open todos and avoids duplicate ids', () => {
    const moved = rolloverTodos(
        [
            { id: 1, done: true },
            { id: 2, done: false },
            { id: 3, done: false }
        ],
        [
            { id: 3, done: false, text: 'latest destination item' }
        ]
    );

    assert.deepEqual(moved.sourceTodos, [{ id: 1, done: true }]);
    assert.deepEqual(moved.destinationTodos, [
        { id: 2, done: false },
        { id: 3, done: false, text: 'latest destination item' }
    ]);
});

// 구버전 목록 갱신이 어제 기록을 보존하고 새 완료를 오늘로 기록하는지 확인합니다.
test('legacy app updates preserve yesterday history and date new completions today', () => {
    const reconciled = reconcileLegacyTodos(
        [
            { id: 1, done: true },
            { id: 2, done: true },
            { id: 3, done: false }
        ],
        '2026-12-17',
        '2026-12-16',
        [{ id: 1, done: true, completedDate: '2026-12-16' }]
    );

    assert.deepEqual(reconciled.completedYesterday, [
        { id: 1, done: true, completedDate: '2026-12-16', completedAt: null }
    ]);
    assert.equal(reconciled.todayTodos[0].id, 2);
    assert.equal(reconciled.todayTodos[0].done, true);
    assert.equal(typeof reconciled.todayTodos[0].completedAt, 'number');
    assert.equal(reconciled.todayTodos[0].completedDate, '2026-12-17');
    assert.deepEqual(reconciled.todayTodos[1], {
        id: 3,
        done: false,
        completedAt: null,
        completedDate: null
    });
});
