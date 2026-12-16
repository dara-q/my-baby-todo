# my-baby-todo
육아 및 일상의 할 일 관리를 위한 웹 애플리케이션

## 이슈에서 `gemini-cli` 사용하는 방법
### gemini로 바로 개발
- 새 이슈 작성 시, `gemini-cli` 라벨 부착 또는 본문에 `@gemini-cli` 멘션 기재
- 댓글에 추가 요청사항 작성 시, `@gemini-cli` 멘션 기재

### gemini 설계 후 개발
- 새 이슈 작성 시, `gemini-plan` 라벨 부착 또는 이슈 댓글에 `@gemini-plan` 텍스트 기재
- 설계안이 의도와 맞으면 `gemini-cli` 라벨 부착 또는 댓글에 **`@gemini-cli ok`** 텍스트 기재

> 참고: 이슈 본문 단순 오타 수정(`edited`)만으로는 워크플로우 미실행

---

## 커밋 및 PR 규칙
- 모든 커밋 메시지와 PR 제목은 `<타입>: <한국어 요약>` 형식 준수
  - `feat`: 새 기능 추가
  - `fix`: 버그 수정
  - `style`: UI/스타일 변경
  - `refactor`: 코드 구조 개선
  - `chore`: 설정/기타 작업
  - `docs`: 문서 수정
- 예시: `feat: 완료 항목 숨기기 토글 추가`, `fix: 모바일 화면 여백 깨짐 수정`

---

## 기타 참고사항
Github 인증 상태 확인: `gh auth status`
재로그인: `gh auth login`
저장소 주소 확인 `git remote -v`