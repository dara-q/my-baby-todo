import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// 외부 배포 시 Firebase 콘솔에서 받은 설정값으로 교체합니다.
const myCustomFirebaseConfig = {
    apiKey: "AIzaSyCEq46cxbAoTx5qeSxsHJ7bAIqyj2rHbDE",
    authDomain: "my-baby-todo.firebaseapp.com",
    projectId: "my-baby-todo",
    storageBucket: "my-baby-todo.firebasestorage.app",
    messagingSenderId: "150645303436",
    appId: "1:150645303436:web:48e112afaf3ede01f733a9"
};

// 앱에서 데이터·상태 콜백을 받아 Firebase 동기화 기능을 구성합니다.
export function createFirebaseSync({ getData, onData, onStatus }) {
    let familyCode = '우리집';
    let db = null;
    let auth = null;
    let currentUser = null;
    let unsubscribeRoom = null;
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'family-baby-todo';

    // 가족 코드를 Firestore 문서 ID에 사용할 수 있는 문자열로 변환합니다.
    function sanitizeFamilyId(raw) {
        const trimmed = (raw || '').trim();
        if (!trimmed) return 'default-family';
        return encodeURIComponent(trimmed).replace(/\./g, '%2E');
    }

    // 연결 상태와 현재 가족 코드를 앱 UI에 전달합니다.
    function updateStatus(isConnected, message) {
        onStatus(isConnected, message, familyCode);
    }

    // 가족 코드에 해당하는 Firestore 문서를 실시간 구독합니다.
    function connectToFamilyRoom(code) {
        familyCode = (code || '').trim() || '우리집';

        if (!db || !currentUser) {
            updateStatus(false, 'Firebase 설정이 완료되면 실시간 동기화가 시작됩니다.');
            return;
        }

        if (unsubscribeRoom) {
            unsubscribeRoom();
            unsubscribeRoom = null;
        }

        const docId = sanitizeFamilyId(familyCode);
        const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'family_rooms', docId);

        updateStatus(true, '가족방 [' + familyCode + '] 실시간 연결 중...');

        unsubscribeRoom = onSnapshot(roomRef, (snap) => {
            if (snap.exists()) {
                onData(snap.data());
            } else {
                // 새 가족방이면 현재 기본 데이터를 최초 저장합니다.
                save();
            }
            updateStatus(true, '실시간 동기화 완료 · 가족방: ' + familyCode);
        }, (error) => {
            console.error('Firestore 구독 오류:', error);
            updateStatus(false, '연결 오류: Firestore 권한 규칙 또는 네트워크를 확인해 주세요.');
        });
    }

    // 현재 할 일과 퀵 루틴을 가족방 문서에 저장합니다.
    async function save() {
        if (!db || !currentUser) return;
        try {
            const docId = sanitizeFamilyId(familyCode);
            const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'family_rooms', docId);
            const data = getData();
            await setDoc(roomRef, {
                familyCode: familyCode,
                todos: data.todos,
                quickRoutines: data.quickRoutines,
                updatedAt: Date.now()
            }, { merge: true });
        } catch (e) {
            console.error('저장 실패:', e);
        }
    }

    // Firebase를 초기화하고 익명 또는 전달된 토큰으로 인증합니다.
    async function initialize() {
        let config = null;
        if (typeof __firebase_config !== 'undefined' && __firebase_config) {
            try {
                config = JSON.parse(__firebase_config);
            } catch (e) {}
        } else if (myCustomFirebaseConfig && myCustomFirebaseConfig.apiKey) {
            config = myCustomFirebaseConfig;
        }

        // URL에 ?family=코드가 있으면 해당 가족방을 우선 사용합니다.
        const urlParams = new URLSearchParams(window.location.search);
        const paramFamily = urlParams.get('family');
        if (paramFamily) {
            familyCode = paramFamily;
        }

        if (!config) {
            updateStatus(false, '오프라인 모드입니다. 배포 시 Firebase 설정값을 입력해 주세요.');
            return;
        }

        try {
            const app = initializeApp(config);
            auth = getAuth(app);
            db = getFirestore(app);

            if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                const cred = await signInWithCustomToken(auth, __initial_auth_token);
                currentUser = cred.user;
            } else {
                const cred = await signInAnonymously(auth);
                currentUser = cred.user;
            }

            connectToFamilyRoom(familyCode);
        } catch (err) {
            console.error('Firebase 초기화 실패:', err);
            updateStatus(false, 'Firebase 인증에 실패했습니다. 설정값을 확인해 주세요.');
        }
    }

    return {
        getFamilyCode: () => familyCode,
        connectToFamilyRoom,
        initialize,
        save
    };
}
