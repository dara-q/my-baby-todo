// 카테고리별 우선순위 및 파스텔 컬러 정의
export const categoryMeta = {
    baby: {
        label: '아이',
        priority: 1,
        btnClass: 'bg-[#FFF0F3] active:bg-[#FFE5EC] text-[#D86C84] border-[#FFC2D1]',
        badgeClass: 'bg-[#FFF0F3] text-[#D86C84] border-[#FFC2D1]',
        cardBorder: 'border-[#FFD6E0]',
        groupBg: 'bg-[#FFF5F7]/90 border-[#FFD6E0]',
        groupTitleClass: 'text-[#D86C84]'
    },
    adult: {
        label: '어른',
        priority: 2,
        btnClass: 'bg-[#EFF8F3] active:bg-[#DCF0E5] text-[#5E8B7E] border-[#C6E2D3]',
        badgeClass: 'bg-[#EFF8F3] text-[#5E8B7E] border-[#C6E2D3]',
        cardBorder: 'border-[#D4EAE0]',
        groupBg: 'bg-[#F2FAF6]/90 border-[#CBE6D8]',
        groupTitleClass: 'text-[#5E8B7E]'
    },
    etc: {
        label: '기타',
        priority: 3,
        btnClass: 'bg-[#FDF4E7] active:bg-[#F9E8D2] text-[#A67B5B] border-[#EAD5B7]',
        badgeClass: 'bg-[#FDF4E7] text-[#A67B5B] border-[#EAD5B7]',
        cardBorder: 'border-[#EFE0CC]',
        groupBg: 'bg-[#FCF6EE]/90 border-[#EAD9C3]',
        groupTitleClass: 'text-[#A67B5B]'
    }
};

// 기본 샘플 데이터
export const defaultTodos = [
    { id: 1, text: '젖병 열탕 소독하기', category: 'baby', done: false, note: '', completedAt: null, completedDate: null },
    { id: 2, text: '점심 식사 챙겨 먹기', category: 'adult', done: false, note: '', completedAt: null, completedDate: null },
    { id: 3, text: '기저귀 택배 박스 정리', category: 'etc', done: false, note: '', completedAt: null, completedDate: null }
];

export const defaultRoutines = [
    { id: 101, label: '수유하기', category: 'baby' },
    { id: 102, label: '기저귀 갈기', category: 'baby' },
    { id: 103, label: '낮잠 재우기', category: 'baby' },
    { id: 104, label: '이유식 먹이기', category: 'baby' },
    { id: 105, label: '영양제 챙겨 먹기', category: 'adult' },
    { id: 106, label: '물 한 잔 마시기', category: 'adult' },
    { id: 107, label: '빨래 돌리기', category: 'etc' }
];
