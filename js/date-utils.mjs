export const APP_TIME_ZONE = 'Asia/Seoul';

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});

// 주어진 시각을 한국 시간대로 변환해 YYYY-MM-DD 날짜 키를 만듭니다.
export function getDateKey(date = new Date()) {
    const parts = Object.fromEntries(
        dateKeyFormatter.formatToParts(date).map(({ type, value }) => [type, value])
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
}

// 날짜 키의 형식과 실제 달력 날짜를 검증해 연·월·일로 나눕니다.
export function parseDateKey(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (!match) throw new RangeError(`Invalid date key: ${dateKey}`);

    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        throw new RangeError(`Invalid date key: ${dateKey}`);
    }

    return { year, month, day };
}

// UTC 날짜 산술로 DST에 영향받지 않고 날짜 키를 이동합니다.
export function addDays(dateKey, amount) {
    const { year, month, day } = parseDateKey(dateKey);
    const date = new Date(Date.UTC(year, month - 1, day + amount));
    return [
        date.getUTCFullYear(),
        String(date.getUTCMonth() + 1).padStart(2, '0'),
        String(date.getUTCDate()).padStart(2, '0')
    ].join('-');
}

// 지정한 연·월의 날짜 수를 반환합니다.
export function getDaysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// 날짜 키의 요일을 일요일 0부터 토요일 6까지의 값으로 반환합니다.
export function getWeekday(dateKey) {
    const { year, month, day } = parseDateKey(dateKey);
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// 날짜 키를 한국어로 표시하고 필요한 날짜 형식 옵션을 적용합니다.
export function formatDateKey(dateKey, options = {}) {
    const { year, month, day } = parseDateKey(dateKey);
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    return new Intl.DateTimeFormat('ko-KR', {
        timeZone: APP_TIME_ZONE,
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        ...options
    }).format(date);
}
