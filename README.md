# GemGem400 SPACE 2 공동검토 페이지

정적 프로토콜은 GitHub Pages가 배포하고, 로그인·공동 댓글·답글은 Supabase가 저장한다. 교수님은 GitHub 계정 없이 초대받은 이메일의 일회용 링크로 로그인한다.

## 공개 범위

`.gitignore`와 Pages workflow가 아래 파일만 공개하도록 제한한다. 같은 폴더의 DOCX, 녹취, 오디오, 연구자료는 Git에 포함되지 않는다.

- `index.html`
- `SPACE1_SPACE2_통합설계_대시보드_20260825.html`
- `shared-comments.js`
- `supabase-config.js`

## 1. Supabase 설정

1. 새 Supabase 프로젝트를 만든다.
2. SQL Editor에서 `supabase/schema.sql` 전체를 실행한다.
3. Project Settings에서 Project URL과 publishable key(구 프로젝트는 anon key)를 확인한다. `service_role`/secret key는 브라우저 파일에 절대 넣지 않는다.
4. `supabase-config.js`에 URL과 publishable key를 입력한다.
5. Authentication의 URL Configuration에서 GitHub Pages 주소를 Site URL과 Redirect URLs에 추가한다.
6. Authentication의 Users 화면에서 검토자 이메일을 초대한다. 페이지는 `shouldCreateUser: false`로 설정되어 있어 초대되지 않은 이메일은 새 계정을 만들 수 없다.

## 2. GitHub Pages 설정

1. 이 폴더를 GitHub 저장소의 `main` 브랜치에 push한다.
2. 저장소 Settings → Pages → Source를 **GitHub Actions**로 선택한다.
3. Actions의 `Deploy protocol to GitHub Pages` 완료 후 표시된 URL을 공유한다.

## 댓글 권한

- 로그인한 검토자는 모든 공동 댓글과 답글을 본다.
- 각 검토자는 자기 댓글만 수정·삭제한다.
- 삭제 시 해당 댓글의 답글도 함께 삭제된다.
- 최초 댓글 작성 시 선택한 소속·이름이 계정 프로필로 고정된다.
- 생성시각과 수정시각은 데이터베이스에서 기록된다.

## 로컬 확인

브라우저 보안정책상 파일을 직접 더블클릭하기보다 이 폴더에서 정적 서버를 실행한다.

```bash
python3 -m http.server 8080
```

그 후 `http://localhost:8080`을 연다. Supabase 미연결 상태에서도 프로토콜 열람·KO/EN·목차 이동은 작동하고, 댓글 버튼은 연결 안내를 표시한다.
