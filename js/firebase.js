import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
    doc,
    getDoc,
    getFirestore,
    onSnapshot,
    runTransaction,
    setDoc,
    updateDoc,
    writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { addDays, getDaysInMonth } from "./date-utils.mjs";
import {
    mergeTodos,
    migrateLegacyTodos,
    reconcileLegacyTodos,
    rolloverTodos
} from "./todo-date-logic.mjs";

const myCustomFirebaseConfig = {
    apiKey: "AIzaSyCEq46cxbAoTx5qeSxsHJ7bAIqyj2rHbDE",
    authDomain: "my-baby-todo.firebaseapp.com",
    projectId: "my-baby-todo",
    storageBucket: "my-baby-todo.firebasestorage.app",
    messagingSenderId: "150645303436",
    appId: "1:150645303436:web:48e112afaf3ede01f733a9"
};

const DATA_SCHEMA_VERSION = 2;

export function createFirebaseSync({
    onData,
    onStatus,
    defaultTodos,
    defaultRoutines,
    getTodayDateKey
}) {
    let familyCode = '우리집';
    let db = null;
    let auth = null;
    let currentUser = null;
    let unsubscribeRoom = null;
    let unsubscribeDay = null;
    let currentFamilyDocId = null;
    let activeDateKey = null;
    let isReconcilingLegacyTodos = false;
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'family-baby-todo';

    function sanitizeFamilyId(raw) {
        const trimmed = (raw || '').trim();
        if (!trimmed) return 'default-family';
        return encodeURIComponent(trimmed).replace(/\./g, '%2E');
    }

    function getRoomRef(familyDocId = currentFamilyDocId) {
        return doc(db, 'artifacts', appId, 'public', 'data', 'family_rooms', familyDocId);
    }

    function getDayRef(dateKey, familyDocId = currentFamilyDocId) {
        return doc(
            db,
            'artifacts',
            appId,
            'public',
            'data',
            'family_rooms',
            `${familyDocId}__day__${dateKey}`
        );
    }

    function updateStatus(isConnected, message) {
        onStatus(isConnected, message, familyCode);
    }

    function dayData(dateKey, todos) {
        return {
            familyCode,
            dateKey,
            todos,
            updatedAt: Date.now()
        };
    }

    async function ensureFamilyData(todayDateKey) {
        const familyDocId = currentFamilyDocId;
        const roomRef = getRoomRef(familyDocId);
        const todayRef = getDayRef(todayDateKey, familyDocId);
        const yesterdayDateKey = addDays(todayDateKey, -1);
        const yesterdayRef = getDayRef(yesterdayDateKey, familyDocId);

        await runTransaction(db, async (transaction) => {
            const roomSnap = await transaction.get(roomRef);
            const todaySnap = await transaction.get(todayRef);
            const yesterdaySnap = await transaction.get(yesterdayRef);
            const roomData = roomSnap.exists() ? roomSnap.data() : {};

            if (roomData.schemaVersion >= DATA_SCHEMA_VERSION) {
                const hasLegacyTodoUpdate = Array.isArray(roomData.todos) &&
                    Number(roomData.updatedAt || 0) > Number(roomData.legacyTodosUpdatedAt || 0);
                const roomUpdates = {};
                if (hasLegacyTodoUpdate) {
                    const yesterdayTodos = yesterdaySnap.exists() && Array.isArray(yesterdaySnap.data().todos)
                        ? yesterdaySnap.data().todos
                        : [];
                    const reconciled = reconcileLegacyTodos(
                        roomData.todos,
                        todayDateKey,
                        yesterdayDateKey,
                        yesterdayTodos
                    );
                    transaction.set(todayRef, dayData(todayDateKey, reconciled.todayTodos), { merge: true });
                    transaction.set(yesterdayRef, dayData(yesterdayDateKey, reconciled.completedYesterday), { merge: true });
                    roomUpdates.legacyTodosUpdatedAt = Number(roomData.updatedAt || Date.now());
                } else if (!todaySnap.exists()) {
                    transaction.set(todayRef, dayData(todayDateKey, []));
                }
                if (!roomData.lastRolloverDate) {
                    roomUpdates.lastRolloverDate = todayDateKey;
                }
                if (Object.keys(roomUpdates).length > 0) transaction.set(roomRef, roomUpdates, { merge: true });
                return;
            }

            const legacyTodos = Array.isArray(roomData.todos)
                ? roomData.todos
                : roomSnap.exists() ? [] : defaultTodos;
            const migrated = migrateLegacyTodos(legacyTodos, yesterdayDateKey);
            const todayTodos = mergeTodos(
                migrated.todayTodos,
                todaySnap.exists() && Array.isArray(todaySnap.data().todos) ? todaySnap.data().todos : []
            );
            const yesterdayTodos = mergeTodos(
                migrated.completedTodos,
                yesterdaySnap.exists() && Array.isArray(yesterdaySnap.data().todos) ? yesterdaySnap.data().todos : []
            );

            const updatedAt = Date.now();
            const legacyMirrorTodos = mergeTodos(migrated.todayTodos, migrated.completedTodos);
            transaction.set(todayRef, dayData(todayDateKey, todayTodos), { merge: true });
            if (yesterdayTodos.length > 0) {
                transaction.set(yesterdayRef, dayData(yesterdayDateKey, yesterdayTodos), { merge: true });
            }
            transaction.set(roomRef, {
                familyCode,
                quickRoutines: Array.isArray(roomData.quickRoutines) ? roomData.quickRoutines : defaultRoutines,
                schemaVersion: DATA_SCHEMA_VERSION,
                lastRolloverDate: todayDateKey,
                todos: legacyMirrorTodos,
                legacyTodosUpdatedAt: updatedAt,
                updatedAt
            }, { merge: true });
        });
    }

    async function rolloverOpenTodos(todayDateKey) {
        const roomRef = getRoomRef();
        const roomSnap = await getDoc(roomRef);
        if (!roomSnap.exists()) return;

        let rolloverDate = roomSnap.data().lastRolloverDate;
        if (typeof rolloverDate !== 'string' || rolloverDate >= todayDateKey) {
            if (rolloverDate !== todayDateKey) {
                await updateDoc(roomRef, { lastRolloverDate: todayDateKey });
            }
            return;
        }

        const sourceRef = getDayRef(rolloverDate);
        const todayRef = getDayRef(todayDateKey);

        await runTransaction(db, async (transaction) => {
            const sourceSnap = await transaction.get(sourceRef);
            const todaySnap = await transaction.get(todayRef);
            if (!sourceSnap.exists()) return;

            const sourceTodos = Array.isArray(sourceSnap.data().todos) ? sourceSnap.data().todos : [];
            const todayTodos = todaySnap.exists() && Array.isArray(todaySnap.data().todos)
                ? todaySnap.data().todos
                : [];
            const movedTodos = rolloverTodos(sourceTodos, todayTodos);
            if (movedTodos.sourceTodos.length === sourceTodos.length) return;

            transaction.set(todayRef, dayData(todayDateKey, movedTodos.destinationTodos), { merge: true });
            transaction.set(sourceRef, dayData(rolloverDate, movedTodos.sourceTodos), { merge: true });
        });

        const todayTodos = await loadDayTodos(todayDateKey);
        const updatedAt = Date.now();
        await setDoc(roomRef, {
            todos: todayTodos,
            lastRolloverDate: todayDateKey,
            legacyTodosUpdatedAt: updatedAt,
            updatedAt
        }, { merge: true });
    }

    function subscribeToRoom() {
        if (unsubscribeRoom) unsubscribeRoom();
        unsubscribeRoom = onSnapshot(getRoomRef(), (snapshot) => {
            const data = snapshot.exists() ? snapshot.data() : {};
            if (Array.isArray(data.quickRoutines)) {
                onData({ quickRoutines: data.quickRoutines });
            }
            if (
                Array.isArray(data.todos) &&
                Number(data.updatedAt || 0) > Number(data.legacyTodosUpdatedAt || 0) &&
                !isReconcilingLegacyTodos
            ) {
                isReconcilingLegacyTodos = true;
                ensureFamilyData(getTodayDateKey())
                    .catch((error) => {
                        console.error('기존 버전 할 일 동기화 실패:', error);
                        updateStatus(false, '기존 버전 할 일 동기화에 실패했습니다.');
                    })
                    .finally(() => {
                        isReconcilingLegacyTodos = false;
                    });
            }
            updateStatus(true, '실시간 동기화 완료 · 가족방: ' + familyCode);
        }, (error) => {
            console.error('Firestore 가족방 구독 오류:', error);
            updateStatus(false, '가족방 동기화 오류: Firestore 권한 또는 네트워크를 확인해 주세요.');
        });
    }

    function subscribeToDay(dateKey) {
        if (unsubscribeDay) unsubscribeDay();
        activeDateKey = dateKey;
        unsubscribeDay = onSnapshot(getDayRef(dateKey), (snapshot) => {
            const data = snapshot.exists() ? snapshot.data() : {};
            onData({ todos: Array.isArray(data.todos) ? data.todos : [] });
        }, (error) => {
            console.error('Firestore 날짜별 할 일 구독 오류:', error);
            updateStatus(false, '날짜별 할 일 동기화 오류: 권한 또는 네트워크를 확인해 주세요.');
        });
    }

    async function connectToFamilyRoom(code) {
        familyCode = (code || '').trim() || '우리집';

        if (!db || !currentUser) {
            updateStatus(false, 'Firebase 설정이 완료되면 실시간 동기화가 시작됩니다.');
            return;
        }

        if (unsubscribeRoom) unsubscribeRoom();
        if (unsubscribeDay) unsubscribeDay();
        unsubscribeRoom = null;
        unsubscribeDay = null;
        activeDateKey = null;
        currentFamilyDocId = sanitizeFamilyId(familyCode);
        const todayDateKey = getTodayDateKey();

        updateStatus(false, '가족방 [' + familyCode + '] 연결 중...');

        try {
            await ensureFamilyData(todayDateKey);
            await rolloverOpenTodos(todayDateKey);
            subscribeToRoom();
            subscribeToDay(todayDateKey);
        } catch (error) {
            console.error('가족방 연결 실패:', error);
            updateStatus(false, '가족방 연결 또는 날짜별 데이터 이전에 실패했습니다.');
        }
    }

    async function saveTodos(todos) {
        if (!db || !currentUser || !activeDateKey) return;
        try {
            const updatedAt = Date.now();
            const batch = writeBatch(db);
            batch.set(getDayRef(activeDateKey), dayData(activeDateKey, todos), { merge: true });
            batch.set(getRoomRef(), {
                familyCode,
                todos,
                legacyTodosUpdatedAt: updatedAt,
                updatedAt
            }, { merge: true });
            await batch.commit();
        } catch (error) {
            console.error('날짜별 할 일 저장 실패:', error);
            updateStatus(false, '할 일 저장에 실패했습니다. 네트워크와 Firestore 권한을 확인해 주세요.');
        }
    }

    async function saveQuickRoutines(quickRoutines) {
        if (!db || !currentUser) return;
        try {
            const updatedAt = Date.now();
            await setDoc(getRoomRef(), {
                familyCode,
                quickRoutines,
                legacyTodosUpdatedAt: updatedAt,
                updatedAt
            }, { merge: true });
        } catch (error) {
            console.error('퀵 루틴 저장 실패:', error);
            updateStatus(false, '퀵 루틴 저장에 실패했습니다. 네트워크와 Firestore 권한을 확인해 주세요.');
        }
    }

    async function loadDayTodos(dateKey) {
        if (!db || !currentUser || !currentFamilyDocId) return [];
        const snapshot = await getDoc(getDayRef(dateKey));
        return snapshot.exists() && Array.isArray(snapshot.data().todos) ? snapshot.data().todos : [];
    }

    async function loadMonthCompletionMap(year, month) {
        if (!db || !currentUser || !currentFamilyDocId) return {};

        const days = getDaysInMonth(year, month);
        const entries = await Promise.all(Array.from({ length: days }, async (_, index) => {
            const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;
            const todos = await loadDayTodos(dateKey);
            return [dateKey, todos.some(item => item.done)];
        }));
        return Object.fromEntries(entries);
    }

    async function initialize() {
        let config = null;
        if (typeof __firebase_config !== 'undefined' && __firebase_config) {
            try {
                config = JSON.parse(__firebase_config);
            } catch (error) {
                console.error('Firebase 설정 JSON을 읽지 못했습니다:', error);
                updateStatus(false, 'Firebase 설정을 읽지 못했습니다.');
                return;
            }
        } else if (myCustomFirebaseConfig && myCustomFirebaseConfig.apiKey) {
            config = myCustomFirebaseConfig;
        }

        const urlParams = new URLSearchParams(window.location.search);
        const paramFamily = urlParams.get('family');
        if (paramFamily) familyCode = paramFamily;

        if (!config) {
            updateStatus(false, '오프라인 모드입니다. 배포 시 Firebase 설정값을 입력해 주세요.');
            return;
        }

        try {
            const app = initializeApp(config);
            auth = getAuth(app);
            db = getFirestore(app);

            if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                const credential = await signInWithCustomToken(auth, __initial_auth_token);
                currentUser = credential.user;
            } else {
                const credential = await signInAnonymously(auth);
                currentUser = credential.user;
            }

            await connectToFamilyRoom(familyCode);
        } catch (error) {
            console.error('Firebase 초기화 실패:', error);
            updateStatus(false, 'Firebase 인증에 실패했습니다. 설정값을 확인해 주세요.');
        }
    }

    return {
        getFamilyCode: () => familyCode,
        connectToFamilyRoom,
        initialize,
        loadDayTodos,
        loadMonthCompletionMap,
        saveQuickRoutines,
        saveTodos
    };
}
