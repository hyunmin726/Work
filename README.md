# Git/GitHub Practice

## 학습 목표
- Git의 기본 명령어 익히기
- GitHub 저장소 생성 및 관리
- 커밋과 푸시 과정 이해하기

## DORA 4대 지표 자동 수집

[`dora-metrics.yml`](.github/workflows/dora-metrics.yml)은 매주 월요일과 수동 실행 시
최근 7일의 **Lead Time, Deployment Frequency, MTTR, Change Failure Rate**를 GitHub
Deployments API에서 계산합니다. 실행 결과는 `dora-metrics.json`과 `weekly-report.md`
아티팩트로 90일간 보관됩니다. 수동 실행의 `window_days` 입력으로 측정 기간을 바꿀 수
있습니다.

### 대시보드 시안

Chart.js로 만든 정적 대시보드는 [`docs/dora-dashboard.html`](docs/dora-dashboard.html)에서
확인할 수 있습니다. 현재는 화면 예시용 데이터가 포함되어 있으며, Actions 아티팩트의
`dora-metrics.json`을 `data` 객체로 교체하면 실제 수치가 표시됩니다.

![DORA dashboard preview](docs/dora-dashboard-preview.svg)

지표 정의와 계산 기준도 JSON에 함께 기록해 재현성을 확보했습니다. Lead Time과 MTTR은
중앙값을 사용하며, Change Failure Rate는 실패·오류·취소된 배포를 모든 종료 배포로 나눈
값입니다.

## 학습 습관 분석

[`docs/learning-analysis.html`](docs/learning-analysis.html)은 학습 기록의 `localStorage`
데이터를 바탕으로 요일별 학습 빈도, 총·평균 학습 시간, 완료율, 자주 학습한 주제와
간단한 학습 패턴을 분석합니다. 학습 기록 관리 페이지에서 기록을 추가한 뒤 분석 페이지를
새로고침하면 최신 결과를 확인할 수 있습니다.

## 학습 기록 페르소나 평가

서로 다른 사용 패턴을 가진 LLM 생성 페르소나 10개의 시나리오와 합성 피드백을
[평가 보고서](docs/study-record-persona-evaluation.md)에 정리했습니다. 실제 사용자 인터뷰가
아닌 자동화된 시나리오 기반 개발 평가입니다.

## Feature Flags

Docker 실행 시 다음 환경 변수로 기능별 활성화 여부와 대상 사용자 allowlist를 설정합니다.
`*_USERS`가 비어 있으면 활성화된 기능은 모든 사용자에게 적용되고, 사용자 ID를 쉼표로
지정하면 해당 ID에만 적용됩니다. ID는 영문자, 숫자, 점, 밑줄, 하이픈만 사용할 수 있습니다.

| 기능 | 활성화 변수 | 대상 사용자 변수 |
|---|---|---|
| 학습 패턴 인사이트 | `FEATURE_LEARNING_INSIGHTS_ENABLED` | `FEATURE_LEARNING_INSIGHTS_USERS` |
| 성적 예측 | `FEATURE_GRADE_PREDICTION_ENABLED` | `FEATURE_GRADE_PREDICTION_USERS` |
| DORA 차트 | `FEATURE_DORA_CHARTS_ENABLED` | `FEATURE_DORA_CHARTS_USERS` |

예를 들어 `.env`에 아래 값을 설정하면 성적 예측은 `alice`에게만, DORA 차트는 전체 사용자에게
표시됩니다.

```dotenv
FEATURE_GRADE_PREDICTION_USERS=alice
FEATURE_DORA_CHARTS_ENABLED=true
```

대상 사용자 ID는 URL의 `?userId=alice` 값이 우선 적용되고, 없으면 브라우저의
`localStorage` 키 `study-user-id`를 사용합니다. 브라우저 개발자 도구 콘솔에서
`localStorage.setItem("study-user-id", "alice")`를 실행해 ID를 지정할 수 있으며, 둘 다 없으면
`anonymous`로 평가합니다.
환경 변수 변경은 `docker compose up -d` 실행 시 컨테이너에 반영됩니다. 정적 배포에서는 기본값이
모두 활성화됩니다. 이 클라이언트 측 플래그는 UI 노출 제어용이며 인증이나 보안 권한 검사를
대신하지 않습니다.

## A/B 테스트

성적 예측 버튼 실험 `gradePredictionCta`는 `control`(기존 “성적 예측”)과 `treatment`
(“내 예상 성적 확인”) 두 variant를 50:50으로 할당합니다. 실험명과 사용자 ID를 이용한 결정적
해시를 사용하므로 같은 사용자는 페이지를 다시 열어도 같은 variant를 받습니다. 사용자 ID는
Feature Flag와 같은 URL `userId` 또는 `study-user-id`를 사용합니다.

노출은 `experiment_exposure`, 버튼 클릭은 `grade_prediction_attempted`, 예측 성공은
`grade_prediction_completed` 이벤트로 기록합니다. 이벤트는 브라우저 `localStorage`의
`study-ab-test-events`에 최근 500개까지 저장하고, `study:experiment-event` 브라우저 이벤트로도
발행해 분석 도구에서 연결할 수 있습니다. 서버로 자동 전송되지는 않습니다.

## 단위 테스트 및 커버리지

`npm test`는 Node.js 내장 테스트 러너로 단위 테스트를 실행하고, `c8`으로 DORA 수집기,
학습 기록 도메인, Feature Flag 판정기, A/B 이벤트 추적기의 라인·함수·분기 커버리지를
측정합니다. 각 지표가 80% 미만이면 명령이 실패하며, CI의 Node 품질 검사도 같은 명령을
실행해 기준을 적용합니다.

## CI

`.github/workflows/ci.yml`은 `main`, 기능·수정 브랜치 push와 `main` 대상 Pull Request에서
Ubuntu·Windows·macOS와 Node.js 20·22·24 조합을 매트릭스로 검증합니다. `build`와 `test`는
`.github/workflows/reusable-node-checks.yml`을 호출하고, 공통 Node.js 설치·의존성 설치·
Lint/Test 로직은 `.github/actions/node-quality` Composite Action으로 재사용합니다.
`build → test → deploy` 의존성을 보장하며, 조합별 빌드 아티팩트를 테스트 단계에서
다운로드하고 모든 테스트가 통과하면 배포용 아티팩트를 업로드합니다. 추가로 9개 조합에서
캐시를 비운 설치 시간과 캐시가 채워진 설치 시간을 측정하고, 평균 실행 시간과 개선률을
Actions Summary에 표로 보고합니다.

배포 단계는 `main` 브랜치에 push된 경우에만 실행되며, Pull Request와 기능·수정 브랜치에서는
Build/Test만 수행합니다. `dorny/paths-filter`로 `docs/**`, `package.json`,
`package-lock.json` 변경을 감지하고, 배포 대상 파일이 변경된 경우에만 배포용 아티팩트를
생성합니다.

## Docker

저장소의 `docs/` 정적 페이지를 Nginx 이미지로 제공합니다. Docker Compose로 로컬에서 실행할 수
있습니다.

```bash
docker compose up --build -d
```

브라우저에서 `http://localhost:8080`을 열고, 종료할 때는 다음 명령을 실행합니다.

```bash
docker compose down
```

`.github/workflows/docker-image.yml`은 Pull Request와 `main` 또는 `v*` 태그 push에서 이미지를
빌드하고 컨테이너를 실행해 주요 페이지의 HTTP 응답을 확인합니다. 검증에 성공하면
GitHub Container Registry에 `main`/`latest`, 버전 태그, 커밋 SHA 태그로 이미지를 push합니다.

## Dependabot 및 보안 스캔

`.github/dependabot.yml`은 npm 의존성과 GitHub Actions를 매주 월요일 04:00(KST)에 확인합니다.
patch와 minor 업데이트는 각각 그룹 PR로 묶고 major 업데이트는 별도 PR로 둡니다.
`.github/workflows/dependabot-auto-merge.yml`은 Dependabot patch PR만 CI 검증이 모두 통과한 뒤
squash 자동 머지를 요청합니다. minor/major PR은 자동 머지하지 않습니다. 이 동작을 위해
저장소에서 **Allow auto-merge**와 `main` 브랜치 보호 규칙의 필수 CI 검사를 설정해야 합니다.

`.github/workflows/security-scan.yml`은 매주 월요일 04:30(KST), `main`의 패키지 파일 변경 시,
또는 수동 실행 시 `npm audit`과 Snyk 검사를 실행합니다. 발견 결과는
`[Security] Dependency scan results` 이슈 하나에 생성/갱신하며, 두 스캔이 모두 정상 완료되고
취약점이 없어지면 자동으로 닫습니다. Snyk 사용을 위해 저장소의
**Settings → Secrets and variables → Actions**에 `SNYK_TOKEN` secret을 등록하세요. 등록 전에는
스캔 미설정 상태를 이슈에 알리고, 미완료 스캔을 근거로 이슈를 닫지 않습니다.

## GitHub Projects 계획·추적

이슈 생성 시 다음 Issue Form을 사용하면 계획에 필요한 정보와 완료 조건을 일정한 형식으로
수집할 수 있습니다.

- [Bug 템플릿](.github/ISSUE_TEMPLATE/bug.yml): 재현 절차, 영향 범위, 실행 환경, 증거 자료,
  완료 조건
- [Feature 템플릿](.github/ISSUE_TEMPLATE/feature.yml): 문제 정의, 사용자 스토리, 범위,
  수용 기준, 릴리스 계획, 작업 분해

두 템플릿은 저장소에 해당 라벨이 존재할 경우 `type: bug` 또는 `type: feature` 라벨을
자동으로 붙입니다. GitHub Projects에서 이 라벨을 기준으로 Bug/Feature 보기를 나누고,
`priority` 응답(P0~P3)을 Priority 필드와
동기화하면 백로그 우선순위와 진행 상황을 함께 추적할 수 있습니다. 이슈의 상태는 Projects의
기본 Status 필드에서 `Todo → In Progress → Done`으로 관리합니다.

# StudyInsight

**Learning Data Analysis & Grade Prediction Platform**

StudyInsight는 사용자의 학습 데이터를 활용하여 학습 패턴을 분석하고 예상 성적 및 학습 인사이트를 제공하는 프로젝트입니다.

## 1. Project Overview

학습 시간, 수면 시간, 스트레스 점수 등 다양한 학습 관련 데이터를 분석하여 학습 습관과 성적 사이의 관계를 파악하는 것을 목표로 합니다.

## 2. Main Features

- **Study Record Management**: 학습 데이터 입력 및 관리
- **Grade Prediction**: 머신러닝 기반 예상 성적 분석
- **Learning Pattern Analysis**: 학습 습관 및 패턴 분석
- **Data Visualization**: 분석 결과 시각화

## 3. Technology Stack

실제 프로젝트에서 사용하는 기술을 기재합니다.

| Category | Technology |
|---|---|
| Backend | Spring Boot |
| Language | Java |
| Machine Learning | Python, Scikit-learn |
| Database | 프로젝트 적용 DB |
| Version Control | Git, GitHub |

## 4. Project Structure

```text
StudyInsight/
├── docs/
│   └── adr/
├── .github/
│   └── workflows/
├── src/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
└── CODE_OF_CONDUCT.md
```

실제 프로젝트 디렉터리 구조에 맞춰 수정해주세요.

## 5. Getting Started

### Requirements

- Java 17 이상 (실제 프로젝트 설정 확인 필요)
- Python (머신러닝 모듈 사용 시)
- Git

### Clone Repository

```bash
git clone https://github.com/hyunmin726/Work.git
cd Work
```

### Run Application

Spring Boot 프로젝트라면 Gradle Wrapper를 이용할 수 있습니다.

```bash
./gradlew bootRun
```

Windows 환경에서는 다음 명령어를 사용합니다.

```bash
gradlew.bat bootRun
```

실제 실행에 필요한 DB 및 환경 변수 설정은 별도로 확인해야 합니다.

## 6. Contribution

StudyInsight는 오픈소스 협업을 지향합니다.

버그 수정, 기능 개선, 문서 작성 등의 기여를 환영합니다.

기여 전 [CONTRIBUTING.md](CONTRIBUTING.md)를 확인해주세요.

## 7. Documentation

- [Getting Started](Wiki 링크)
- [Development Guide](Wiki 링크)
- [Troubleshooting](Wiki 링크)

## 8. License

This project is licensed under the MIT License.
See the [LICENSE](LICENSE) file for details.

## 9. Code of Conduct

프로젝트 참여자는 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)의 협업 규칙을 준수해야 합니다.
