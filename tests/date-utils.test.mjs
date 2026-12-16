import test from 'node:test';
import assert from 'node:assert/strict';
import {
    addDays,
    formatDateKey,
    getDateKey,
    getDaysInMonth,
    getWeekday,
    parseDateKey
} from '../js/date-utils.mjs';

test('date keys use the Seoul calendar day', () => {
    assert.equal(getDateKey(new Date('2026-12-16T14:59:59.000Z')), '2026-12-16');
    assert.equal(getDateKey(new Date('2026-12-16T15:00:00.000Z')), '2026-12-17');
});

test('date arithmetic crosses month and year boundaries', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2027-01-01', -1), '2026-12-31');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('calendar helpers validate and format date keys', () => {
    assert.equal(getDaysInMonth(2028, 2), 29);
    assert.equal(getWeekday('2026-12-17'), 4);
    assert.equal(formatDateKey('2026-12-17'), '2026년 12월 17일');
    assert.throws(() => parseDateKey('2026-02-30'), RangeError);
});
