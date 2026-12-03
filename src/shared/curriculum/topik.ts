// Exam-style drills in the shape of TOPIK I and TOPIK II tasks. Each question
// belongs to a level, so the bank grades itself against the course. Listening
// items carry a Korean line that the page speaks aloud.

export type TopikSection = 'vocabulary' | 'grammar' | 'reading' | 'listening'

export interface TopikQuestion {
  id: string
  level: number
  section: TopikSection
  /** Passage to read, or the line to hear for a listening task. */
  passage?: string
  prompt: string
  choices: string[]
  answer: number
  explanation: string
}

export const TOPIK_QUESTIONS: TopikQuestion[] = [
  // Level 1 — TOPIK I 1급
  {
    id: 'l1-1',
    level: 1,
    section: 'vocabulary',
    prompt: 'What does 먹다 mean?',
    choices: ['to eat', 'to drink', 'to sleep', 'to go'],
    answer: 0,
    explanation: '먹다 is "to eat". Drinking is 마시다; sleeping is 자다.',
  },
  {
    id: 'l1-2',
    level: 1,
    section: 'grammar',
    prompt: '저는 매일 학교에 ___.',
    choices: ['가요', '먹어요', '봐요', '자요'],
    answer: 0,
    explanation: 'School takes a movement verb: 학교에 가요 = I go to school.',
  },
  {
    id: 'l1-3',
    level: 1,
    section: 'reading',
    passage: '저는 아침에 빵과 우유를 먹어요. 그리고 학교에 가요.',
    prompt: 'What does the speaker do in the morning?',
    choices: ['Eats bread and milk', 'Drinks only water', 'Studies at the library', 'Goes to work'],
    answer: 0,
    explanation: '빵과 우유를 먹어요 — bread and milk, then school.',
  },
  {
    id: 'l1-4',
    level: 1,
    section: 'vocabulary',
    prompt: 'Which word is the opposite of 크다?',
    choices: ['작다', '많다', '짧다', '낮다'],
    answer: 0,
    explanation: '크다 (big) ↔ 작다 (small).',
  },
  {
    id: 'l1-5',
    level: 1,
    section: 'grammar',
    prompt: '책이 책상 위에 ___.',
    choices: ['있어요', '먹어요', '가요', '마셔요'],
    answer: 0,
    explanation: 'Existence uses 있다: 책이 책상 위에 있어요 = The book is on the desk.',
  },
  {
    id: 'l1-6',
    level: 1,
    section: 'listening',
    passage: '오늘은 날씨가 좋아요.',
    prompt: 'How is the weather today?',
    choices: ['Good', 'Rainy', 'Cold', 'Very hot'],
    answer: 0,
    explanation: '날씨가 좋아요 = the weather is good.',
  },

  // Level 2 — TOPIK I 2급
  {
    id: 'l2-1',
    level: 2,
    section: 'grammar',
    prompt: '비가 와서 우산을 ___.',
    choices: ['샀어요', '팔았어요', '열었어요', '닫았어요'],
    answer: 0,
    explanation: 'It rained, so I bought an umbrella — 사다 in the past: 샀어요.',
  },
  {
    id: 'l2-2',
    level: 2,
    section: 'vocabulary',
    prompt: 'What does 약속 mean?',
    choices: ['A promise or appointment', 'A medicine', 'A shop', 'A holiday'],
    answer: 0,
    explanation: '약속 is a promise or an appointment; 약 is medicine.',
  },
  {
    id: 'l2-3',
    level: 2,
    section: 'reading',
    passage: '저는 주말에 친구와 영화를 봤어요. 영화가 아주 재미있었어요.',
    prompt: 'What did the speaker do at the weekend?',
    choices: ['Watched a movie with a friend', 'Studied for an exam', 'Went shopping', 'Visited family'],
    answer: 0,
    explanation: '친구와 영화를 봤어요 — saw a film with a friend.',
  },
  {
    id: 'l2-4',
    level: 2,
    section: 'grammar',
    prompt: '한국에 ___ 싶어요.',
    choices: ['가고', '가서', '가면', '가지만'],
    answer: 0,
    explanation: 'Desire uses -고 싶어요: 가고 싶어요 = I want to go.',
  },
  {
    id: 'l2-5',
    level: 2,
    section: 'listening',
    passage: '내일 오후 세 시에 만나요.',
    prompt: 'When are they meeting?',
    choices: ['Tomorrow at 3 p.m.', 'Today at 3 a.m.', 'Tomorrow at 3 a.m.', 'Next week at 3 p.m.'],
    answer: 0,
    explanation: '내일 오후 세 시 = tomorrow, 3 p.m.',
  },
  {
    id: 'l2-6',
    level: 2,
    section: 'vocabulary',
    prompt: 'Which word is the opposite of 비싸다?',
    choices: ['싸다', '좁다', '짧다', '어둡다'],
    answer: 0,
    explanation: '비싸다 (expensive) ↔ 싸다 (cheap).',
  },

  // Level 3 — TOPIK II 3급
  {
    id: 'l3-1',
    level: 3,
    section: 'grammar',
    prompt: '친구가 내일 ___.',
    choices: ['온다고 했어요', '오라고 했어요', '오자고 했어요', '오냐고 했어요'],
    answer: 0,
    explanation: 'A reported statement takes -다고 하다: 온다고 했어요 = said they are coming.',
  },
  {
    id: 'l3-2',
    level: 3,
    section: 'reading',
    passage: '저는 다음 달에 이사를 합니다. 지금 집은 회사에서 멀어서 시간이 많이 걸립니다.',
    prompt: 'Why is the speaker moving?',
    choices: ['The current home is far from work', 'The rent went up', 'The apartment is too small', 'A family member is ill'],
    answer: 0,
    explanation: '회사에서 멀어서 시간이 많이 걸립니다 — it is far from the office.',
  },
  {
    id: 'l3-3',
    level: 3,
    section: 'vocabulary',
    prompt: 'What does 부탁 mean?',
    choices: ['A request or favour', 'A refusal', 'An apology', 'A complaint'],
    answer: 0,
    explanation: '부탁 is a request or favour; 부탁하다 = to ask for a favour.',
  },
  {
    id: 'l3-4',
    level: 3,
    section: 'grammar',
    prompt: '한국에 ___ 3년이 되었어요.',
    choices: ['온 지', '오는 지', '올 지', '와서'],
    answer: 0,
    explanation: 'Duration since an event: -(으)ㄴ 지 … 되다 → 온 지 3년이 되었어요.',
  },
  {
    id: 'l3-5',
    level: 3,
    section: 'listening',
    passage: '수업이 끝나자마자 도서관에 갔어요.',
    prompt: 'Where did the speaker go right after class?',
    choices: ['The library', 'The cafeteria', 'Home', 'The gym'],
    answer: 0,
    explanation: '끝나자마자 도서관에 갔어요 — went to the library the moment class ended.',
  },
  {
    id: 'l3-6',
    level: 3,
    section: 'reading',
    passage: '안내: 이번 주 금요일에는 도서관이 문을 닫습니다. 책은 목요일까지 반납해 주세요.',
    prompt: 'What does the notice ask?',
    choices: ['Return books by Thursday', 'Come on Friday', 'Pay a late fee', 'Borrow more books'],
    answer: 0,
    explanation: '목요일까지 반납해 주세요 — return books by Thursday, before the Friday closure.',
  },

  // Level 4 — TOPIK II 4급
  {
    id: 'l4-1',
    level: 4,
    section: 'grammar',
    prompt: '아무리 바쁘___ 식사는 꼭 하세요.',
    choices: ['더라도', '어서', '고', '지만'],
    answer: 0,
    explanation: 'Hypothetical concession: 아무리 바쁘더라도 = however busy you may be.',
  },
  {
    id: 'l4-2',
    level: 4,
    section: 'vocabulary',
    prompt: 'What does 대체로 mean?',
    choices: ['Generally, on the whole', 'Rarely', 'Suddenly', 'Exactly'],
    answer: 0,
    explanation: '대체로 means generally or on the whole.',
  },
  {
    id: 'l4-3',
    level: 4,
    section: 'reading',
    passage: '인터넷 쇼핑은 편리한 반면에 물건을 직접 확인할 수 없다는 단점이 있다.',
    prompt: 'What is the disadvantage mentioned?',
    choices: ['You cannot inspect the item in person', 'Delivery is always slow', 'Prices are higher', 'The choice is limited'],
    answer: 0,
    explanation: '물건을 직접 확인할 수 없다 — you cannot check the goods yourself.',
  },
  {
    id: 'l4-4',
    level: 4,
    section: 'grammar',
    prompt: '그 식당은 값도 싼 데다가 ___.',
    choices: ['맛도 있어요', '맛이 없어요', '문을 닫았어요', '사람이 없어요'],
    answer: 0,
    explanation: '-는 데다가 adds a fact in the same direction: cheap and tasty too.',
  },
  {
    id: 'l4-5',
    level: 4,
    section: 'listening',
    passage: '결국 버스를 놓치고 말았어요.',
    prompt: 'What happened in the end?',
    choices: ['The speaker missed the bus', 'The speaker caught the bus', 'The bus was late', 'The speaker walked home'],
    answer: 0,
    explanation: '-고 말다 marks an unwanted outcome: missed the bus after all.',
  },
  {
    id: 'l4-6',
    level: 4,
    section: 'reading',
    passage: '이 약은 식후 30분에 드세요. 하루 세 번입니다.',
    prompt: 'When should the medicine be taken?',
    choices: ['30 minutes after meals, three times a day', 'Before breakfast only', 'At bedtime', 'Every two hours'],
    answer: 0,
    explanation: '식후 30분 = 30 minutes after eating; 하루 세 번 = three times a day.',
  },

  // Level 5 — TOPIK II 5–6급
  {
    id: 'l5-1',
    level: 5,
    section: 'grammar',
    prompt: '약속한 ___ 지켜야 합니다.',
    choices: ['이상', '동안', '대신', '반면'],
    answer: 0,
    explanation: '-는 이상 states an accepted fact that creates an obligation: since you promised.',
  },
  {
    id: 'l5-2',
    level: 5,
    section: 'vocabulary',
    prompt: 'What does 상당히 mean?',
    choices: ['Considerably', 'Barely', 'Temporarily', 'Equally'],
    answer: 0,
    explanation: '상당히 means considerably or quite a lot.',
  },
  {
    id: 'l5-3',
    level: 5,
    section: 'grammar',
    prompt: '정부는 일자리를 ___ 정책을 마련했다.',
    choices: ['늘리고자', '늘리면서', '늘리더라도', '늘리므로'],
    answer: 0,
    explanation: '-고자 expresses purpose in formal writing: in order to create jobs.',
  },
  {
    id: 'l5-4',
    level: 5,
    section: 'reading',
    passage: '수요는 빠르게 늘어난 데 반해 공급은 거의 그대로였다. 그 결과 가격이 크게 올랐다.',
    prompt: 'Which statement matches the passage?',
    choices: ['Demand rose while supply stayed flat', 'Supply grew faster than demand', 'Prices fell sharply', 'Both demand and supply fell'],
    answer: 0,
    explanation: '늘어난 데 반해 … 그대로였다 — demand grew, supply did not, so prices rose.',
  },
  {
    id: 'l5-5',
    level: 5,
    section: 'listening',
    passage: '그는 대답을 하는 둥 마는 둥 했다.',
    prompt: 'How did he answer?',
    choices: ['Half-heartedly', 'Very politely', 'In detail', 'Not at all'],
    answer: 0,
    explanation: '-는 둥 마는 둥 = barely, without really doing it.',
  },
  {
    id: 'l5-6',
    level: 5,
    section: 'reading',
    passage: '정부는 청년 일자리를 늘리기 위해 예산을 확대하기로 했다. 다만 재원 마련 방안은 아직 논의 중이다.',
    prompt: 'What is still undecided?',
    choices: ['How to fund the plan', 'Whether to help young people', 'When to hold the election', 'Who will lead the ministry'],
    answer: 0,
    explanation: '재원 마련 방안은 아직 논의 중이다 — the funding plan is still under discussion.',
  },
]

export const TOPIK_TOTAL = TOPIK_QUESTIONS.length

export const sectionLabel: Record<TopikSection, string> = {
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  reading: 'Reading',
  listening: 'Listening',
}
