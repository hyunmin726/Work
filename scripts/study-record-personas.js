const personas = [
  {
    id: "P01",
    persona: "바쁜 직장인",
    pattern: "짧은 세션을 빠르게 기록",
    scenario: [
      { type: "add", id: "quick-1", input: { topic: "복습", date: "2026-12-10", duration: 25, status: "completed", tags: "focus, morning", notes: "" } },
      { type: "summary", key: "summary" }
    ],
    expected: { ids: ["quick-1"], topics: ["복습"], summary: { recordCount: 1, totalMinutes: 25, completedCount: 1 } },
    feedback: "분 단위 기록과 쉼표 태그 입력이 짧은 학습 세션에 잘 맞습니다."
  },
  {
    id: "P02",
    persona: "태그 중심 정리 사용자",
    pattern: "태그로 과목별 기록을 찾음",
    scenario: [
      { type: "add", id: "react-review", input: { topic: "React", date: "2026-12-09", duration: 40, status: "completed", tags: "review, frontend", notes: "" } },
      { type: "add", id: "css-plan", input: { topic: "CSS", date: "2026-12-10", duration: 30, status: "planned", tags: "review, frontend", notes: "" } },
      { type: "filter", key: "matches", query: "REVIEW", status: "completed" }
    ],
    expected: { ids: ["react-review", "css-plan"], topics: ["React", "CSS"], matches: ["react-review"] },
    feedback: "대소문자를 구분하지 않는 태그 검색과 상태 필터를 함께 쓰기 편합니다."
  },
  {
    id: "P03",
    persona: "기록을 자주 보완하는 학습자",
    pattern: "저장 후 주제와 메모를 수정",
    scenario: [
      { type: "add", id: "edit-1", input: { topic: "초안", date: "2026-12-08", duration: 50, status: "in-progress", tags: "", notes: "" } },
      { type: "update", id: "edit-1", input: { topic: "TypeScript", date: "2026-12-08", duration: 55, status: "completed", tags: "types", notes: "복습 완료" } }
    ],
    expected: { ids: ["edit-1"], topics: ["TypeScript"] },
    feedback: "수정 후에도 같은 기록 ID가 유지되어 기존 항목을 안전하게 보완할 수 있습니다."
  },
  {
    id: "P04",
    persona: "미리 계획하는 학습자",
    pattern: "예정 상태 기록만 모아 봄",
    scenario: [
      { type: "add", id: "planned-1", input: { topic: "알고리즘", date: "2026-12-12", duration: 60, status: "planned", tags: "coding", notes: "" } },
      { type: "add", id: "done-1", input: { topic: "영어", date: "2026-12-11", duration: 30, status: "completed", tags: "language", notes: "" } },
      { type: "filter", key: "planned", query: "", status: "planned" }
    ],
    expected: { ids: ["planned-1", "done-1"], topics: ["알고리즘", "영어"], planned: ["planned-1"] },
    feedback: "예정한 항목만 골라 볼 수 있어 다음 학습 계획을 확인하기 쉽습니다."
  },
  {
    id: "P05",
    persona: "완료량을 확인하는 학습자",
    pattern: "총 학습 시간과 완료 수를 비교",
    scenario: [
      { type: "add", id: "metric-1", input: { topic: "수학", date: "2026-12-10", duration: 90, status: "completed", tags: "", notes: "" } },
      { type: "add", id: "metric-2", input: { topic: "과학", date: "2026-12-11", duration: 45, status: "in-progress", tags: "", notes: "" } },
      { type: "summary", key: "summary" }
    ],
    expected: { ids: ["metric-1", "metric-2"], topics: ["수학", "과학"], summary: { recordCount: 2, totalMinutes: 135, completedCount: 1 } },
    feedback: "전체 시간과 완료 기록 수가 같은 요약에서 확인되어 진행 상황을 파악하기 쉽습니다."
  },
  {
    id: "P06",
    persona: "메모를 다시 찾아보는 학습자",
    pattern: "주제가 아닌 메모 내용으로 검색",
    scenario: [
      { type: "add", id: "note-1", input: { topic: "네트워크", date: "2026-12-10", duration: 35, status: "completed", tags: "", notes: "retry 정책 정리" } },
      { type: "add", id: "note-2", input: { topic: "운영체제", date: "2026-12-09", duration: 35, status: "completed", tags: "", notes: "스케줄링" } },
      { type: "filter", key: "matches", query: "retry", status: "all" }
    ],
    expected: { ids: ["note-1", "note-2"], topics: ["네트워크", "운영체제"], matches: ["note-1"] },
    feedback: "메모까지 검색되어 예전에 정리한 기술 키워드를 다시 찾을 수 있습니다."
  },
  {
    id: "P07",
    persona: "입력 실수를 바로잡고 싶은 사용자",
    pattern: "잘못된 분량을 고치며 입력 오류를 확인",
    scenario: [
      { type: "validate", key: "validation", input: { topic: "학습", date: "2026-12-10", duration: 0, status: "completed", tags: "", notes: "" } }
    ],
    expected: { ids: [], topics: [], validation: { valid: false, fields: ["duration"] } },
    feedback: "잘못된 시간이 막히는 것은 좋지만, 오류 난 입력란을 표시하고 포커스를 옮겨 주면 더 빠르게 고칠 수 있습니다."
  },
  {
    id: "P08",
    persona: "날짜 경계를 확인하는 사용자",
    pattern: "윤년 날짜와 존재하지 않는 날짜를 입력",
    scenario: [
      { type: "add", id: "leap-1", input: { topic: "달력 테스트", date: "2024-02-29", duration: 20, status: "completed", tags: "", notes: "" } },
      { type: "validate", key: "invalidDate", input: { topic: "오류 날짜", date: "2024-02-30", duration: 20, status: "completed", tags: "", notes: "" } }
    ],
    expected: { ids: ["leap-1"], topics: ["달력 테스트"], invalidDate: { valid: false, fields: ["date"] } },
    feedback: "유효한 윤년 날짜는 허용하고 실제 달력에 없는 날짜는 막아 데이터가 정확합니다."
  },
  {
    id: "P09",
    persona: "기록을 정리하는 사용자",
    pattern: "불필요한 기록 하나만 삭제",
    scenario: [
      { type: "add", id: "keep-1", input: { topic: "계속할 학습", date: "2026-12-10", duration: 40, status: "completed", tags: "", notes: "" } },
      { type: "add", id: "remove-1", input: { topic: "중복", date: "2026-12-10", duration: 40, status: "completed", tags: "", notes: "" } },
      { type: "delete", id: "remove-1" }
    ],
    expected: { ids: ["keep-1"], topics: ["계속할 학습"] },
    feedback: "삭제 대상만 제거되고 나머지 기록은 그대로 남습니다."
  },
  {
    id: "P10",
    persona: "긴 학습 세션을 기록하는 사용자",
    pattern: "하루 한도 분량을 시간 단위로 확인",
    scenario: [
      { type: "add", id: "long-1", input: { topic: "집중 학습", date: "2026-12-10", duration: 1440, status: "completed", tags: "deep-work", notes: "" } },
      { type: "format", key: "duration", minutes: 1440 }
    ],
    expected: { ids: ["long-1"], topics: ["집중 학습"], duration: "24시간 0분" },
    feedback: "하루 최대 입력값도 허용되고 시간으로 변환되어 긴 세션을 이해하기 쉽습니다."
  }
];

module.exports = { personas };
