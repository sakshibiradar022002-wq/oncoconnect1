import type { Level } from './types'

// Level 3 — Intermediate. TOPIK II begins: quotation, noun modifiers, passive
// and causative, and the writing section.
export const level3: Level = {
  level: 3,
  name: 'Intermediate',
  topik: 'TOPIK II · Level 3',
  cefr: 'B1',
  vocabTarget: '3,000 words',
  patterns: 196,
  weeks: '12–14 weeks',
  blurb: 'Report what people said, describe things in detail, and start writing essays.',
  units: [
    {
      title: 'Indirect quotation 1 · statements',
      goal: 'Report what someone said, asked and told you to do.',
      vocabulary: [
        ['전하다', 'to pass on, convey'],
        ['소식', 'news'],
        ['연락', 'contact'],
        ['메시지', 'message'],
        ['부탁', 'request, favour'],
        ['대답', 'answer'],
      ],
      grammar: [
        {
          pattern: '-다고 하다',
          gloss: 'said that (statement)',
          note: 'Drop 다 from the quoted sentence and add 다고 하다. Adjectives take the same form.',
          examples: [
            ['친구가 내일 온다고 했어요.', 'My friend said he is coming tomorrow.'],
            ['날씨가 좋다고 했어요.', 'They said the weather is good.'],
          ],
        },
        {
          pattern: '-냐고 하다',
          gloss: 'asked whether',
          note: 'For reported questions. With verbs, use -(느)냐고 in writing.',
          examples: [
            ['어디에 가냐고 물었어요.', 'She asked where I was going.'],
            ['몇 시냐고 했어요.', 'He asked what time it was.'],
          ],
        },
        {
          pattern: '-(으)라고 하다',
          gloss: 'told someone to',
          note: 'For reported commands. Negative: -지 말라고 하다.',
          examples: [
            ['선생님이 조용히 하라고 했어요.', 'The teacher told us to be quiet.'],
            ['늦지 말라고 했어요.', 'He told me not to be late.'],
          ],
        },
      ],
    },
    {
      title: 'Indirect quotation 2 · suggestions & shortening',
      goal: 'Pass on suggestions and use the short spoken forms.',
      vocabulary: [
        ['제안', 'suggestion'],
        ['질문', 'question'],
        ['기사', 'newspaper article'],
        ['인터뷰', 'interview'],
        ['발표', 'presentation'],
        ['소문', 'rumour'],
      ],
      grammar: [
        {
          pattern: '-자고 하다',
          gloss: 'suggested that we',
          note: 'For reported suggestions, matching -자 in direct speech.',
          examples: [
            ['친구가 같이 가자고 했어요.', 'My friend suggested we go together.'],
          ],
        },
        {
          pattern: '-대요 / -래요 / -냬요',
          gloss: 'short spoken quotation',
          note: 'In conversation the 고 하다 contracts: -다고 해요 becomes -대요, -(으)라고 해요 becomes -래요, -냐고 해요 becomes -냬요.',
          examples: [
            ['내일 온대요.', 'They say they are coming tomorrow.'],
            ['같이 가래요.', 'They want us to go together.'],
            ['어디 가냬요.', 'They are asking where you are going.'],
          ],
        },
      ],
    },
    {
      title: 'Noun modifiers 1 · past and present',
      goal: 'Describe a person or thing with a clause in front of it.',
      vocabulary: [
        ['모자', 'hat'],
        ['키', 'height'],
        ['머리', 'hair, head'],
        ['인상', 'impression'],
        ['표정', 'facial expression'],
        ['옷차림', 'way of dressing'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄴ + noun',
          gloss: 'a noun that was / is (adjective)',
          note: 'Adjectives take 은/ㄴ: 예쁜 사람 is a pretty person, 어제 온 사람 is the person who came yesterday.',
          examples: [
            ['예쁜 모자를 샀어요.', 'I bought a pretty hat.'],
            ['어제 온 사람이 누구예요?', 'Who is the person who came yesterday?'],
          ],
        },
        {
          pattern: '-는 + noun',
          gloss: 'a noun that does (present)',
          note: 'Verbs take 는 for an action happening now or repeatedly: 지금 읽는 책 is the book I am reading.',
          examples: [
            ['키가 큰 사람을 찾고 있어요.', 'I am looking for a tall person.'],
            ['매일 가는 카페예요.', 'It is the cafe I go to every day.'],
          ],
        },
      ],
    },
    {
      title: 'Noun modifiers 2 · future',
      goal: 'Talk about things that will happen, and about work and interviews.',
      vocabulary: [
        ['면접', 'job interview'],
        ['지원자', 'applicant'],
        ['경력', 'career, work experience'],
        ['자격증', 'certificate, licence'],
        ['미래', 'future'],
        ['회의', 'meeting'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ + noun',
          gloss: 'a noun that will / is to be',
          note: 'Marks something not yet real: 내일 할 일 is the work to do tomorrow. Also used for speculation.',
          examples: [
            ['내일 할 일이 많아요.', 'I have a lot to do tomorrow.'],
            ['앞으로 살 집을 보고 있어요.', 'I am looking at a house to live in later.'],
          ],
        },
        {
          pattern: 'Stacked modifiers',
          gloss: 'long descriptions',
          note: 'Several modifiers can sit before one noun. Keep the last one closest to the noun.',
          examples: [
            ['어제 회사에서 만난 지원자가 경력이 많았어요.', 'The applicant I met at the company yesterday had a lot of experience.'],
          ],
        },
      ],
    },
    {
      title: 'Conditions & supposition',
      goal: 'Say what would happen if things were different.',
      vocabulary: [
        ['만약', 'if (in case)'],
        ['상황', 'situation'],
        ['선택', 'choice'],
        ['결정', 'decision'],
        ['문제', 'problem'],
        ['해결', 'solution'],
      ],
      grammar: [
        {
          pattern: '-(으)면',
          gloss: 'if, when',
          note: 'Attach to the stem. Past form -았/었으면 is a counterfactual: if it had been.',
          examples: [
            ['시간이 있으면 영화를 봐요.', 'If I have time, I watch a movie.'],
            ['돈이 많으면 여행할 거예요.', 'If I had a lot of money, I would travel.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 것 같다',
          gloss: 'it seems, I think',
          note: 'The softened guess of everyday speech. Past: -(으)ㄴ 것 같다.',
          examples: [
            ['비가 올 것 같아요.', 'It looks like it will rain.'],
            ['그 사람은 바쁜 것 같아요.', 'He seems busy.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 테니까',
          gloss: 'since I will, so',
          note: 'Announces your own intention and asks the listener to act on it.',
          examples: [
            ['제가 준비할 테니까 먼저 가세요.', 'I will get ready, so you go ahead.'],
          ],
        },
      ],
    },
    {
      title: 'Experience & retrospection',
      goal: 'Compare how things were and how they are now.',
      vocabulary: [
        ['고향', 'hometown'],
        ['예전', 'the old days'],
        ['변하다', 'to change'],
        ['발전', 'development'],
        ['기억', 'memory'],
        ['추억', 'reminiscence'],
      ],
      grammar: [
        {
          pattern: '-더니',
          gloss: 'and then I noticed',
          note: 'Connects something you observed with a later change, usually about the past.',
          examples: [
            ['고향이 많이 변했더니 몰라보겠어요.', 'My hometown changed so much I barely recognise it.'],
            ['열심히 공부하더니 시험을 잘 봤어요.', 'She studied hard, and did well on the exam.'],
          ],
        },
        {
          pattern: '-더라고요',
          gloss: 'I found that, I noticed',
          note: 'Reports a fact you personally discovered.',
          examples: [
            ['그 식당은 생각보다 비싸더라고요.', 'That restaurant was more expensive than I expected.'],
          ],
        },
        {
          pattern: '-았/었었어요',
          gloss: 'used to, had been',
          note: 'A discontinued past: true then, no longer true now.',
          examples: [
            ['예전에는 여기서 살았었어요.', 'I used to live here.'],
          ],
        },
      ],
    },
    {
      title: 'Passive voice 1',
      goal: 'Say that a door was closed or a sound is heard.',
      vocabulary: [
        ['창문', 'window'],
        ['소리', 'sound'],
        ['닫히다', 'to be closed'],
        ['열리다', 'to be opened'],
        ['보이다', 'to be seen'],
        ['들리다', 'to be heard'],
      ],
      grammar: [
        {
          pattern: '-이/히/리/기- passive verbs',
          gloss: 'the object becomes the subject',
          note: 'Korean passives are built into the verb. 잠그다 closes something; 잠기다 gets locked.',
          examples: [
            ['문이 잠겼어요.', 'The door is locked.'],
            ['바다가 잘 보여요.', 'The sea is clearly visible.'],
            ['음악이 들려요.', 'Music can be heard.'],
          ],
        },
      ],
    },
    {
      title: 'Causative voice 1',
      goal: 'Say that you made or let someone do something.',
      vocabulary: [
        ['애완동물', 'pet'],
        ['강아지', 'puppy, dog'],
        ['고양이', 'cat'],
        ['입히다', 'to dress someone'],
        ['먹이다', 'to feed'],
        ['깨우다', 'to wake someone'],
      ],
      grammar: [
        {
          pattern: '-이/히/리/기/우/구/추- causative',
          gloss: 'make someone do',
          note: 'A causative verb adds a person to the action: 먹다 to eat, 먹이다 to feed.',
          examples: [
            ['아이에게 밥을 먹여요.', 'I feed the child.'],
            ['강아지에게 옷을 입혔어요.', 'I dressed the dog.'],
            ['아침에 동생을 깨웠어요.', 'I woke my younger sibling in the morning.'],
          ],
        },
      ],
    },
    {
      title: 'Reasons & explanations',
      goal: 'Explain a mistake and its cause at work.',
      vocabulary: [
        ['실수', 'mistake'],
        ['사고', 'accident'],
        ['책임', 'responsibility'],
        ['원인', 'cause'],
        ['결과', 'result'],
        ['교통', 'traffic'],
      ],
      grammar: [
        {
          pattern: '-는 바람에',
          gloss: 'because of (unexpected)',
          note: 'A sudden cause with a negative result. The second clause is usually past.',
          examples: [
            ['지하철이 늦는 바람에 회의에 늦었어요.', 'I was late to the meeting because the subway was delayed.'],
          ],
        },
        {
          pattern: '-탓에',
          gloss: 'because of, thanks to (blame)',
          note: 'Points at a cause that is to blame.',
          examples: [
            ['날씨 탓에 경기가 취소됐어요.', 'The game was cancelled because of the weather.'],
          ],
        },
        {
          pattern: '-기 마련이다',
          gloss: 'is bound to, inevitably',
          note: 'States a general truth about how things turn out.',
          examples: [
            ['처음에는 실수하기 마련이에요.', 'Everyone makes mistakes at first.'],
          ],
        },
      ],
    },
    {
      title: 'Changes & states',
      goal: 'Describe how your life changed after moving.',
      vocabulary: [
        ['생활', 'life, lifestyle'],
        ['환경', 'environment'],
        ['습관', 'habit'],
        ['적응', 'adjusting'],
        ['이사', 'moving house'],
        ['건강', 'health'],
      ],
      grammar: [
        {
          pattern: '-아/어지다',
          gloss: 'become',
          note: 'Turns an adjective into a change over time: 따뜻해졌어요 is it became warm.',
          examples: [
            ['날씨가 따뜻해졌어요.', 'The weather has become warm.'],
            ['한국 생활에 익숙해졌어요.', 'I have become used to life in Korea.'],
          ],
        },
        {
          pattern: '-게 되다',
          gloss: 'come to, end up',
          note: 'A change of circumstance rather than effort.',
          examples: [
            ['이사하게 됐어요.', 'I ended up moving.'],
            ['한국어를 배우게 됐어요.', 'I came to learn Korean.'],
          ],
        },
        {
          pattern: '-아/어하다',
          gloss: 'feel (about another person)',
          note: 'Emotion adjectives change to -아/어하다 when the subject is someone else.',
          examples: [
            ['동생이 무서워해요.', 'My little sibling is scared.'],
          ],
        },
      ],
    },
    {
      title: 'Purpose & intention',
      goal: 'Talk about goals and New Year resolutions.',
      vocabulary: [
        ['목표', 'goal'],
        ['노력', 'effort'],
        ['준비', 'preparation'],
        ['계획', 'plan'],
        ['자기계발', 'self-improvement'],
        ['도전', 'challenge'],
      ],
      grammar: [
        {
          pattern: '-기 위해서',
          gloss: 'in order to',
          note: 'Noun + 을/를 위해서 also works: 건강을 위해서.',
          examples: [
            ['시험에 합격하기 위해서 열심히 공부해요.', 'I study hard in order to pass the exam.'],
            ['건강을 위해서 매일 걸어요.', 'I walk every day for my health.'],
          ],
        },
        {
          pattern: '-도록',
          gloss: 'so that',
          note: 'A purpose or result, common in instructions and formal writing.',
          examples: [
            ['잊지 않도록 메모했어요.', 'I made a note so that I would not forget.'],
          ],
        },
        {
          pattern: '-(으)려면',
          gloss: 'if you intend to',
          note: 'Sets up the condition for a plan, usually followed by advice or a requirement.',
          examples: [
            ['한국어를 잘하려면 매일 연습해야 해요.', 'To speak Korean well, you have to practise every day.'],
          ],
        },
      ],
    },
    {
      title: 'Conjecture & guessing',
      goal: 'Guess why something happened.',
      vocabulary: [
        ['아마', 'probably'],
        ['분명히', 'certainly'],
        ['이유', 'reason'],
        ['가능성', 'possibility'],
        ['모양', 'appearance, shape'],
        ['상황', 'situation'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ지도 모르다',
          gloss: 'might',
          note: 'A weak possibility, softer than -(으)ㄹ 거예요.',
          examples: [
            ['내일 비가 올지도 몰라요.', 'It might rain tomorrow.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 리가 없다',
          gloss: 'there is no way that',
          note: 'Denies a possibility firmly.',
          examples: [
            ['그 사람이 거짓말할 리가 없어요.', 'There is no way he lied.'],
          ],
        },
        {
          pattern: '-는 모양이다',
          gloss: 'it looks like',
          note: 'An inference from what you can see around you.',
          examples: [
            ['불이 꺼진 걸 보니 집에 없는 모양이에요.', 'The lights are off, so it looks like nobody is home.'],
          ],
        },
      ],
    },
    {
      title: 'Nominalization',
      goal: 'Turn verbs into nouns to discuss ideas.',
      vocabulary: [
        ['생각', 'thought, opinion'],
        ['느낌', 'feeling'],
        ['장점', 'advantage'],
        ['단점', 'disadvantage'],
        ['도시', 'city'],
        ['교통', 'transport'],
      ],
      grammar: [
        {
          pattern: '-는 것',
          gloss: 'the act of doing',
          note: 'The everyday way to make a verb into a noun: 읽는 것 is reading.',
          examples: [
            ['책 읽는 것을 좋아해요.', 'I like reading books.'],
            ['도시에 사는 것은 편해요.', 'Living in the city is convenient.'],
          ],
        },
        {
          pattern: '-기',
          gloss: 'doing (as a noun)',
          note: 'Shorter and often fixed in expressions like -기가 어렵다.',
          examples: [
            ['한국어 발음하기가 어려워요.', 'Pronouncing Korean is difficult.'],
          ],
        },
        {
          pattern: '-(으)ㅁ',
          gloss: 'formal nominalization',
          note: 'Used in writing and signs: 출구 없음 means no exit.',
          examples: [
            ['주차 금지됨', 'parking prohibited'],
            ['그의 결정은 옳았음이 밝혀졌다.', 'His decision was shown to be right.'],
          ],
        },
      ],
    },
    {
      title: 'Casual speech · 반말',
      goal: 'Talk with close friends without the -요 ending.',
      vocabulary: [
        ['너', 'you (casual)'],
        ['우리', 'we, our'],
        ['진짜', 'really'],
        ['완전', 'totally'],
        ['대박', 'awesome, unbelievable'],
        ['헐', 'no way'],
      ],
      grammar: [
        {
          pattern: '반말 endings',
          gloss: 'drop the 요',
          note: 'Same stems, plain endings: 가 instead of 가요, 먹어 instead of 먹어요. Only with people younger than you or close friends.',
          examples: [
            ['밥 먹었어?', 'Did you eat?'],
            ['지금 어디야?', 'Where are you now?'],
          ],
        },
        {
          pattern: '-자 / -니?',
          gloss: 'let us / question tag',
          note: 'Casual suggestions and questions between friends.',
          examples: [
            ['같이 가자.', 'Let us go together.'],
            ['진짜야?', 'Really?'],
          ],
        },
      ],
    },
    {
      title: 'Writing · email & journal',
      goal: 'Write a short email and a diary entry in Korean.',
      vocabulary: [
        ['제목', 'title, subject line'],
        ['내용', 'content'],
        ['인사', 'greeting'],
        ['안부', 'news of how someone is'],
        ['일기', 'diary'],
        ['마무리', 'closing'],
      ],
      grammar: [
        {
          pattern: '-ㅂ니다 style in writing',
          gloss: 'formal written sentences',
          note: 'Emails to colleagues and teachers use the -ㅂ니다 style, with a greeting and a closing line.',
          examples: [
            ['안녕하십니까? 잘 지내십니까?', 'Hello. How have you been?'],
            ['감사합니다. 좋은 하루 되십시오.', 'Thank you. Have a good day.'],
          ],
        },
        {
          pattern: '-다 style in a diary',
          gloss: 'plain written narration',
          note: 'Diaries use the plain -다 ending: 오늘은 비가 왔다 is today it rained.',
          examples: [
            ['오늘은 친구를 만났다.', 'Today I met a friend.'],
          ],
        },
      ],
    },
    {
      title: 'Level 3 review & TOPIK II mock',
      goal: 'Review 196 patterns and 3,000 words, then sit a TOPIK II Level 3 mock (120+/300).',
      vocabulary: [
        ['인용', 'quotation'],
        ['수동', 'passive'],
        ['사동', 'causative'],
        ['명사화', 'nominalization'],
        ['반말', 'casual speech'],
        ['작문', 'writing, composition'],
      ],
      grammar: [
        {
          pattern: 'The Level 3 toolkit',
          gloss: 'reported speech, modifiers, voice',
          note: 'Level 3 turns sentences into building blocks: quotes inside sentences, clauses before nouns, and verbs that shift who acts.',
          examples: [
            ['친구가 어제 산 책이 재미있다고 했어요.', 'My friend said the book he bought yesterday is interesting.'],
          ],
        },
      ],
    },
    {
      title: 'Grammar clinic · 10 patterns you keep mixing up',
      goal: 'Separate the intermediate patterns that look alike and sound alike.',
      vocabulary: [
        ['반면', 'the other side, whereas', 'high'],
        ['대신', 'instead, in place of', 'high'],
        ['길', 'road, way', 'core'],
        ['챙기다', 'to pack, to take along', 'high'],
        ['미리', 'in advance', 'high'],
        ['결정하다', 'to decide', 'core'],
        ['피곤하다', 'to be tired', 'core'],
        ['습관', 'habit', 'high'],
      ],
      grammar: [
        {
          pattern: '-아/어 보이다',
          gloss: 'to look (like)',
          note: 'Attach it to an adjective stem to say how something appears: 피곤해 보이다 = to look tired. It reports an impression, not a fact you know.',
          examples: [
            ['그 가방은 비싸 보여요.', 'That bag looks expensive.'],
            ['오늘은 기분이 좋아 보이네요.', 'You look happy today.'],
          ],
        },
        {
          pattern: '-아/어 두다',
          gloss: 'to do in advance and leave it',
          note: 'An action done ahead of time whose result stays: 문을 열어 두다 = to leave the door open. -아/어 놓다 is close, but leans on the state left behind.',
          examples: [
            ['내일 먹을 김치를 미리 만들어 두었어요.', 'I made the kimchi for tomorrow in advance.'],
            ['창문은 닫아 둘게요.', 'I will leave the window closed.'],
          ],
        },
        {
          pattern: '-아/어 놓다',
          gloss: 'to leave (something) in a state',
          note: 'Focuses on the state left behind rather than the preparation. With a person as subject it can sound careless: 불을 켜 놓고 나갔다 = went out leaving the light on.',
          examples: [
            ['불을 켜 놓고 잠들었어요.', 'I fell asleep with the light left on.'],
            ['문을 열어 놓으니까 시원하네요.', 'It is cool with the door left open.'],
          ],
        },
        {
          pattern: '-는 길에',
          gloss: 'on the way to or from',
          note: 'Attach it to a movement verb: 가는 길에 (on the way there), 오는 길에 (on the way back). The main clause happens during that trip.',
          examples: [
            ['집에 오는 길에 약국에 들렀어요.', 'I stopped at the pharmacy on the way home.'],
            ['회사에 가는 길에 커피를 샀어요.', 'I bought coffee on my way to work.'],
          ],
        },
        {
          pattern: '-자마자',
          gloss: 'as soon as',
          note: 'No tense marker goes before it, and the second clause cannot be a command or suggestion. Past tense can follow: 도착하자마자 전화했어요.',
          examples: [
            ['수업이 끝나자마자 집에 갔어요.', 'I went home as soon as class ended.'],
            ['눈을 뜨자마자 핸드폰을 봐요.', 'I look at my phone the moment I open my eyes.'],
          ],
        },
        {
          pattern: '-(으)ㄴ 지',
          gloss: 'it has been … since',
          note: 'Verb + -(으)ㄴ 지 + time + 되다. The verb stays past and the duration present: 한국에 온 지 2년 됐어요.',
          examples: [
            ['이 책을 읽은 지 한 달이 넘었어요.', 'It has been over a month since I read this book.'],
            ['운동을 시작한 지 얼마 안 됐어요.', 'It has not been long since I started exercising.'],
          ],
        },
        {
          pattern: '-는 대신에',
          gloss: 'instead of, in exchange for',
          note: 'The replaced action goes before 대신에 and the replacement after. It also marks a trade-off: 값이 싼 대신에 질이 나빠요.',
          examples: [
            ['커피 대신에 차를 마셔요.', 'I drink tea instead of coffee.'],
            ['집이 작은 대신에 값이 싸요.', 'The house is small, but in exchange it is cheap.'],
          ],
        },
        {
          pattern: '-(으)ㄴ/는 반면에',
          gloss: 'whereas, on the other hand',
          note: 'Adjectives take -(으)ㄴ 반면에 and verbs -는 반면에. It contrasts two facts about the same topic, not two speakers.',
          examples: [
            ['도시는 복잡한 반면에 시골은 조용해요.', 'The city is busy, whereas the countryside is quiet.'],
            ['값은 비싼 반면에 품질이 좋아요.', 'It costs more, but the quality is good.'],
          ],
        },
        {
          pattern: '-기로 하다',
          gloss: 'to decide to',
          note: 'A decision you made: 내일부터 운동하기로 했어요. With a plural subject it means you agreed on it together.',
          examples: [
            ['올해에는 담배를 끊기로 했어요.', 'I decided to quit smoking this year.'],
            ['우리는 다음 주에 만나기로 했어요.', 'We agreed to meet next week.'],
          ],
        },
        {
          pattern: '-(으)ㄹ까 봐',
          gloss: 'for fear that, in case',
          note: 'A worry that explains an action, often with 걱정이다: 비가 올까 봐 우산을 챙겼어요.',
          examples: [
            ['늦을까 봐 택시를 탔어요.', 'I took a taxi in case I was late.'],
            ['시험이 어려울까 봐 걱정이에요.', 'I am worried the exam might be hard.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Overseas student life',
      goal: 'Express worry and purpose, and talk about campus life.',
      vocabulary: [
        ['유학', 'studying abroad'],
        ['등록금', 'tuition'],
        ['수강 신청', 'course registration'],
        ['기숙사', 'dormitory'],
        ['장학금', 'scholarship'],
        ['상담', 'consultation'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ까 봐(서)',
          gloss: 'worried that (something may happen)',
          note: 'Expresses concern about a possible future event. The first clause states the worry; the second states the resulting action.',
          examples: [
            ['늦을까 봐서 일찍 나왔어요.', 'I left early because I was worried about being late.'],
            ['살이 찔까 봐 못 먹겠어요.', 'I can\'t eat because I\'m worried about gaining weight.'],
          ],
        },
        {
          pattern: '-게',
          gloss: 'so that, in order to (purpose)',
          note: 'Indicates the purpose of the following action. Often used when asking someone to do something.',
          examples: [
            ['큰 소리로 말해 주세요.', 'Please speak loudly so everyone can hear.'],
            ['감기에 걸리지 않게 옷을 더 입어요.', 'I wear more clothes so I won\'t catch a cold.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Emotions',
      goal: 'Express feelings, console others, and give advice.',
      vocabulary: [
        ['감정', 'emotion, feeling'],
        ['우울하다', 'to be depressed'],
        ['기쁘다', 'to be glad'],
        ['슬프다', 'to be sad'],
        ['화나다', 'to get angry'],
        ['걱정', 'worry'],
        ['위로', 'consolation'],
      ],
      grammar: [
        {
          pattern: '-ㄴ/는/(으)ㄹ 것 같다',
          gloss: 'I think, it seems',
          note: 'Expresses a guess or impression based on what you see or feel. Use -ㄴ for adjectives, -는 for present verbs, -(으)ㄹ for future.',
          examples: [
            ['비가 올 것 같아요.', 'It looks like it will rain.'],
            ['그 사람이 힘들어하는 것 같아요.', 'It seems that person is having a hard time.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 텐데',
          gloss: 'I suppose / probably (softening)',
          note: 'Expresses an assumption about a situation, often to soften a request or show consideration.',
          examples: [
            ['바쁘실텐데 죄송해요.', 'I am sorry, I know you are busy.'],
            ['맛있을 텐데 한 번 드셔 보세요.', 'It should be delicious, please try it.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Leisure',
      goal: 'Recommend activities and talk about hobbies.',
      vocabulary: [
        ['여가', 'leisure'],
        ['취미', 'hobby'],
        ['등산', 'hiking'],
        ['수영', 'swimming'],
        ['영화', 'movie'],
        ['음악', 'music'],
        ['여행', 'travel'],
      ],
      grammar: [
        {
          pattern: '-아/어 보다',
          gloss: 'to try doing',
          note: 'Indicates trying an action to see what it is like. Often used when recommending or suggesting.',
          examples: [
            ['이 음식을 먹어 보세요.', 'Please try this food.'],
            ['한번 가 봤어요.', 'I tried going once.'],
          ],
        },
        {
          pattern: '-(으)러 가다 / 오다',
          gloss: 'go / come to do something',
          note: 'Expresses purpose of movement: the first verb states the purpose, the second the movement.',
          examples: [
            ['영화를 보러 가요.', 'I am going to watch a movie.'],
            ['친구를 만나러 왔어요.', 'I came to meet a friend.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Health & life',
      goal: 'Describe symptoms and give health advice.',
      vocabulary: [
        ['건강', 'health'],
        ['병원', 'hospital'],
        ['의사', 'doctor'],
        ['감기', 'cold'],
        ['열', 'fever'],
        ['약', 'medicine'],
        ['아프다', 'to be sick, to hurt'],
      ],
      grammar: [
        {
          pattern: '-아/어야 하다 / 되다',
          gloss: 'must, have to',
          note: '-아/어야 하다 expresses obligation; -아/어야 되다 is the more colloquial form. Both mean you must do something.',
          examples: [
            ['약을 먹어야 해요.', 'You have to take medicine.'],
            ['병원에 가야 돼요.', 'You must go to the hospital.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 뻔하다',
          gloss: 'almost (did something)',
          note: 'Indicates that something nearly happened but did not. Often used with negative outcomes.',
          examples: [
            ['넘어질 뻔했어요.', 'I almost fell.'],
            ['약을 안 먹었으면 큰일날 뻔했어요.', 'If I hadn\'t taken the medicine, it would have been serious.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · The city',
      goal: 'Talk about places in the city and compare them.',
      vocabulary: [
        ['도시', 'city'],
        ['서울', 'Seoul'],
        ['지하철', 'subway'],
        ['버스', 'bus'],
        ['편리하다', 'to be convenient'],
        ['복잡하다', 'to be crowded'],
        ['조용하다', 'to be quiet'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ수록',
          gloss: 'the more ..., the more ...',
          note: 'Indicates that as one thing increases or changes, another does too. Both clauses usually use the same subject.',
          examples: [
            ['공부할수록 재미있어요.', 'The more I study, the more interesting it gets.'],
            ['날씨가 추울수록 집에 있고 싶어요.', 'The colder it gets, the more I want to stay home.'],
          ],
        },
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ 적에',
          gloss: 'when (at the time that)',
          note: 'Refers to a past time. -ㄴ 적에 for adjectives, -는 적에 for verbs, -(으)ㄹ 적에 for future-in-past.',
          examples: [
            ['어렸을 적에 한국에 살았어요.', 'I lived in Korea when I was young.'],
            ['학생일 적에 여행을 많이 다녔어요.', 'I traveled a lot when I was a student.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · News & information',
      goal: 'Convey news and information to others.',
      vocabulary: [
        ['소식', 'news'],
        ['정보', 'information'],
        ['방송', 'broadcast'],
        ['기사', 'article'],
        ['신문', 'newspaper'],
        ['전하다', 'to convey, to pass on'],
        ['알리다', 'to inform'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ지',
          gloss: 'whether / I wonder if',
          note: 'Expresses uncertainty or a question about a fact. Used in indirect questions and wondering.',
          examples: [
            ['비가 올지 모르겠어요.', 'I wonder if it will rain.'],
            ['그 사람이 올지 안 올지 몰라요.', 'I don\'t know whether that person will come.'],
          ],
        },
        {
          pattern: '-는/(으)ㄴ 셈이다',
          gloss: 'it amounts to, in effect',
          note: 'Indicates that something is equivalent to or counts as something else.',
          examples: [
            ['공짜로 받는 셈이에요.', 'It amounts to getting it for free.'],
            ['실패한 셈이에요.', 'It amounts to a failure.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Men and women',
      goal: 'Talk about gender differences and make excuses.',
      vocabulary: [
        ['남자', 'man'],
        ['여자', 'woman'],
        ['차이', 'difference'],
        ['언어', 'language'],
        ['습관', 'habit'],
        ['변명', 'excuse'],
        ['실수', 'mistake'],
      ],
      grammar: [
        {
          pattern: '-아/어 버리다',
          gloss: 'to do completely, to end up doing',
          note: 'Indicates an action is completed or finished, sometimes with regret or relief.',
          examples: [
            ['돈을 다 써 버렸어요.', 'I ended up spending all the money.'],
            ['비밀을 말해 버렸어요.', 'I ended up telling the secret.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort or has value.',
          examples: [
            ['볼 만한 영화예요.', 'It is a movie worth watching.'],
            ['읽을 만한 책이에요.', 'It is a book worth reading.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Performances',
      goal: 'Talk about shows, music, and cultural events.',
      vocabulary: [
        ['공연', 'performance'],
        ['음악회', 'concert'],
        ['연극', 'play, theater'],
        ['영화', 'movie'],
        ['티켓', 'ticket'],
        ['예매', 'reservation'],
        ['무대', 'stage'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ까 하다',
          gloss: 'to be thinking of doing',
          note: 'Expresses a tentative intention or plan that has not been decided yet.',
          examples: [
            ['이번 주말에 영화를 볼까 해요.', 'I am thinking of watching a movie this weekend.'],
            ['한국어를 더 공부할까 해요.', 'I am thinking of studying more Korean.'],
          ],
        },
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ 뿌만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['저렴할 뿐만 아니라 빠르기도 해요.', 'It is not only cheap but also fast.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Problem solving',
      goal: 'Identify problems and find solutions.',
      vocabulary: [
        ['문제', 'problem'],
        ['해결', 'solution'],
        ['방법', 'method, way'],
        ['원인', 'cause'],
        ['결과', 'result'],
        ['고민', 'worry, concern'],
        ['조언', 'advice'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact. The clause before -지 contains the uncertainty.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 알다',
          gloss: 'I know whether',
          note: 'Expresses knowing a fact. Paired with 모르다 for contrast.',
          examples: [
            ['그 사람이 올지 알아요.', 'I know whether that person will come.'],
            ['어디에 있는지 알아요.', 'I know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Dreams & reality',
      goal: 'Talk about dreams, goals, and reality.',
      vocabulary: [
        ['꿈', 'dream'],
        ['현실', 'reality'],
        ['목표', 'goal'],
        ['미래', 'future'],
        ['희망', 'hope'],
        ['노력', 'effort'],
        ['성공', 'success'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ 뿐이다',
          gloss: 'only, nothing but',
          note: 'Emphasizes that something is limited to what is stated, often expressing resignation or simplicity.',
          examples: [
            ['기다릴 뿐이에요.', 'I can only wait.'],
            ['할 수 있는 건 이것뿐이에요.', 'This is all I can do.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if (indirect question)',
          note: 'Used in indirect questions to express uncertainty about a fact.',
          examples: [
            ['그 사람이 언제 올지 궁금해요.', 'I wonder when that person will come.'],
            ['무엇을 사야 할지 모르겠어요.', 'I don\'t know what to buy.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Incidents & accidents',
      goal: 'Describe incidents and accidents.',
      vocabulary: [
        ['사건', 'incident'],
        ['사고', 'accident'],
        ['경찰', 'police'],
        ['병원', 'hospital'],
        ['도둑', 'thief'],
        ['분실', 'loss'],
        ['신고', 'report'],
      ],
      grammar: [
        {
          pattern: '-아/어 버리다',
          gloss: 'to end up doing (regret/relief)',
          note: 'Indicates an action was completed, often with an emotional nuance of regret or relief.',
          examples: [
            ['지갑을 잃어버렸어요.', 'I lost my wallet.'],
            ['비밀을 말해 버렸어요.', 'I ended up telling the secret.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['누가 했는지 모르겠어요.', 'I don\'t know who did it.'],
            ['언제 일어났는지 알 수 없어요.', 'I can\'t tell when it happened.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Work life',
      goal: 'Talk about jobs and workplace situations.',
      vocabulary: [
        ['직장', 'workplace'],
        ['회사', 'company'],
        ['상사', 'boss'],
        ['동료', 'colleague'],
        ['회의', 'meeting'],
        ['야근', 'overtime work'],
        ['월급', 'salary'],
      ],
      grammar: [
        {
          pattern: '-(으)시다',
          gloss: 'honorific (subject is superior)',
          note: 'Honorific marker for subjects older or superior. Attaches to verb stems.',
          examples: [
            ['사장님이 오셨어요.', 'The boss came.'],
            ['선생님이 말씀하셨어요.', 'The teacher spoke.'],
          ],
        },
        {
          pattern: '-아/어 주다',
          gloss: 'to do for someone',
          note: 'Indicates doing an action for someone else\'s benefit.',
          examples: [
            ['도와 주세요.', 'Please help me.'],
            ['가르쳐 주셨어요.', 'They taught me.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Interpersonal relations',
      goal: 'Give advice on relationships and social life.',
      vocabulary: [
        ['관계', 'relationship'],
        ['친구', 'friend'],
        ['이웃', 'neighbor'],
        ['신뢰', 'trust'],
        ['약속', 'promise'],
        ['배려', 'consideration'],
        ['갈등', 'conflict'],
      ],
      grammar: [
        {
          pattern: '-아/어 주다',
          gloss: 'to do for someone',
          note: 'Indicates doing an action for someone else\'s benefit. Often used in requests.',
          examples: [
            ['조언해 주세요.', 'Please give me advice.'],
            ['이해해 주셨어요.', 'They understood me.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 믿을 수 있는지 모르겠어요.', 'I don\'t know if that person is trustworthy.'],
            ['무엇을 해야 할지 고민이에요.', 'I am worried about what to do.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Life abroad',
      goal: 'Talk about living in a foreign country.',
      vocabulary: [
        ['외국', 'foreign country'],
        ['문화', 'culture'],
        ['언어', 'language'],
        ['적응', 'adaptation'],
        ['향수', 'homesickness'],
        ['경험', 'experience'],
        ['교포', 'overseas Korean'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['언제 돌아갈지 몰라요.', 'I don\'t know when I will go back.'],
            ['어디서 살아야 할지 고민이에요.', 'I am worried about where to live.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact. The clause before -지 contains the uncertainty.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 3 · Life & choices',
      goal: 'Talk about life decisions and choices.',
      vocabulary: [
        ['인생', 'life'],
        ['선택', 'choice'],
        ['결정', 'decision'],
        ['후회', 'regret'],
        ['기회', 'opportunity'],
        ['가치', 'value'],
        ['행복', 'happiness'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['힘들었을 뿐만 아니라 외로웠어요.', 'It was not only hard but also lonely.'],
          ],
        },
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ 뿐이다',
          gloss: 'only, nothing but',
          note: 'Emphasizes that something is limited to what is stated.',
          examples: [
            ['기다릴 뿐이에요.', 'I can only wait.'],
            ['선택할 뿐이에요.', 'I can only choose.'],
          ],
        },
      ],
    },
  ],
}
