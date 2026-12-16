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

// 한국 자정 전후 UTC 시각이 날짜 키에서 올바르게 나뉘는지 확인합니다.
test('date keys use the Seoul calendar day', () => {
    assert.equal(getDateKey(new Date('2026-12-16T14:59:59.000Z')), '2026-12-16');
    assert.equal(getDateKey(new Date('2026-12-16T15:00:00.000Z')), '2026-12-17');
});

// 월말·연말과 윤년 2월의 날짜 이동을 검증합니다.
test('date arithmetic crosses month and year boundaries', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2027-01-01', -1), '2026-12-31');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

// 달력 계산, 요일, 표시 형식과 잘못된 날짜 거부를 확인합니다.
test('calendar helpers validate and format date keys', () => {
    assert.equal(getDaysInMonth(2028, 2), 29);
    assert.equal(getWeekday('2026-12-17'), 4);
    assert.equal(formatDateKey('2026-12-17'), '2026년 12월 17일');
    assert.throws(() => parseDateKey('2026-02-30'), RangeError);
});
