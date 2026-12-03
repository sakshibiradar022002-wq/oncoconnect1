import type { Level } from './types'

// Level 2 — Beginner. Future plans, honorifics, connectors, counters and the
// irregular verbs, with 64 new patterns (110 total).
export const level2: Level = {
  level: 2,
  name: 'Beginner',
  topik: 'TOPIK I · Level 2',
  cefr: 'A2',
  vocabTarget: '1,500–2,000 words',
  patterns: 112,
  weeks: '10–12 weeks',
  blurb: 'Make plans, explain why, speak politely to elders, and handle everyday transactions.',
  units: [
    {
      title: 'Future plans & intentions',
      goal: 'Talk about what you are going to do, and what you intend to do.',
      vocabulary: [
        ['계획', 'plan'],
        ['약속', 'appointment, promise'],
        ['예약', 'reservation'],
        ['여행', 'travel'],
        ['다음', 'next'],
        ['같이', 'together'],
        ['주말', 'weekend'],
        ['시간', 'time'],
        ['언제', 'when'],
        ['바쁘다', 'to be busy'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ 거예요',
          gloss: 'I am going to…',
          note: 'The everyday future. ㄹ 거예요 after a vowel, 을 거예요 after a consonant. It works for plans and for predictions.',
          examples: [
            ['주말에 영화를 볼 거예요.', 'I am going to watch a movie this weekend.'],
            ['내일은 집에 있을 거예요.', 'I will be at home tomorrow.'],
          ],
        },
        {
          pattern: '-겠어요',
          gloss: 'I will, I intend to',
          note: 'A little more determined or formal than -(으)ㄹ 거예요, and common in promises and at service counters.',
          examples: [
            ['제가 하겠습니다.', 'I will do it.'],
            ['다음에 꼭 가겠어요.', 'I will definitely go next time.'],
          ],
        },
        {
          pattern: '-(으)려고 하다',
          gloss: 'plan to, be about to',
          note: 'Attach to the stem to show intention. In the past tense -(으)려고 했어요 means I was going to but did not necessarily.',
          examples: [
            ['한국어를 배우려고 해요.', 'I plan to learn Korean.'],
            ['여행을 가려고 했어요.', 'I was planning to travel.'],
          ],
        },
      ],
      dialogue: {
        title: 'Making weekend plans',
        lines: [
          { who: '준호', ko: '주말에 뭐 할 거예요?', en: 'What are you going to do this weekend?' },
          { who: '미아', ko: '친구하고 등산을 하려고 해요. 같이 갈래요?', en: 'I am planning to go hiking with a friend. Want to come?' },
          { who: '준호', ko: '좋아요! 몇 시에 만날 거예요?', en: 'Sure! What time will you meet?' },
          { who: '미아', ko: '아홉 시에 만나기로 했어요.', en: 'We agreed to meet at nine.' },
        ],
      },
    },
    {
      title: 'Reasons & causes',
      goal: 'Explain why: because I was late, because it was raining.',
      vocabulary: [
        ['늦다', 'to be late'],
        ['아프다', 'to be sick'],
        ['피곤하다', 'to be tired'],
        ['기분', 'mood, feeling'],
        ['기쁘다', 'to be glad'],
        ['슬프다', 'to be sad'],
        ['화나다', 'to get angry'],
        ['걱정', 'worry'],
        ['그래서', 'so, therefore'],
      ],
      grammar: [
        {
          pattern: '-아서 / -어서',
          gloss: 'because, so',
          note: 'The most common reason connector. The two clauses are tied closely, so no past tense or command in the second half.',
          examples: [
            ['늦어서 죄송해요.', 'I am sorry because I am late.'],
            ['비가 와서 우산을 샀어요.', 'It rained, so I bought an umbrella.'],
          ],
        },
        {
          pattern: '-(으)니까',
          gloss: 'since, because',
          note: 'Stronger and more subjective than -아서. Unlike -아서, it can be followed by an imperative or a suggestion.',
          examples: [
            ['비가 오니까 우산을 가져가세요.', 'Since it is raining, take an umbrella.'],
            ['피곤하니까 먼저 자요.', 'I am tired, so I am going to bed first.'],
          ],
        },
        {
          pattern: '-기 때문에',
          gloss: 'because of',
          note: 'The most written and neutral form. Put a noun directly before 때문에.',
          examples: [
            ['시험이 있기 때문에 바빠요.', 'I am busy because I have an exam.'],
            ['감기 때문에 학교에 못 갔어요.', 'I could not go to school because of a cold.'],
          ],
        },
      ],
      dialogue: {
        title: 'Why are you late?',
        lines: [
          { who: '선배', ko: '왜 늦었어요?', en: 'Why were you late?' },
          { who: '후배', ko: '지하철이 고장 났어서 늦었어요. 죄송합니다.', en: 'The subway broke down, so I was late. I am sorry.' },
          { who: '선배', ko: '다음에는 일찍 출발하세요.', en: 'Next time leave early.' },
          { who: '후배', ko: '네, 알겠습니다. 내일은 일찍 오겠습니다.', en: 'Yes, understood. I will come early tomorrow.' },
        ],
      },
    },
    {
      title: 'Contrast & concession',
      goal: 'Say but and however, and describe a situation before your main point.',
      vocabulary: [
        ['크다', 'to be big'],
        ['작다', 'to be small'],
        ['넓다', 'to be spacious'],
        ['좁다', 'to be narrow'],
        ['조용하다', 'to be quiet'],
        ['시끄럽다', 'to be noisy'],
        ['비싸다', 'to be expensive'],
        ['싸다', 'to be cheap'],
        ['깨끗하다', 'to be clean'],
      ],
      grammar: [
        {
          pattern: '-지만',
          gloss: 'but',
          note: 'Attach to the stem to join two opposite clauses in one sentence.',
          examples: [
            ['이 집은 비싸지만 좋아요.', 'This house is expensive but good.'],
            ['한국어는 어렵지만 재미있어요.', 'Korean is hard but fun.'],
          ],
        },
        {
          pattern: '그런데',
          gloss: 'however, by the way',
          note: 'Starts a new sentence and gently turns the conversation, or adds background.',
          examples: [
            ['어제 갔어요. 그런데 문이 닫혔어요.', 'I went yesterday. However, it was closed.'],
          ],
        },
        {
          pattern: '-(으)ㄴ/는데',
          gloss: 'and, but, since (background)',
          note: 'Gives the listener context before your point. Use ㄴ데 after adjectives, 는데 after verbs, and 인데 after nouns.',
          examples: [
            ['이 동네는 조용한데 살기 좋아요.', 'This neighbourhood is quiet, and good to live in.'],
            ['지금 가는데 같이 갈래요?', 'I am going now, want to come along?'],
          ],
        },
      ],
      dialogue: {
        title: 'Comparing two apartments',
        lines: [
          { who: '중개인', ko: '이 집은 넓고 밝아요.', en: 'This flat is spacious and bright.' },
          { who: '손님', ko: '그런데 조금 비싸지 않아요?', en: 'But is it not a little expensive?' },
          { who: '중개인', ko: '조금 비싸지만 역에서 가까워요.', en: 'It is a little expensive, but it is close to the station.' },
          { who: '손님', ko: '그럼 다른 집도 보고 싶은데요.', en: 'Then I would like to see another one as well.' },
        ],
      },
    },
    {
      title: 'Honorifics & speech levels',
      goal: 'Speak respectfully to a teacher or a grandparent.',
      vocabulary: [
        ['선생님', 'teacher'],
        ['진지', 'meal (honorific)'],
        ['연세', 'age (honorific)'],
        ['댁', 'home (honorific)'],
        ['성함', 'name (honorific)'],
        ['말씀', 'words (honorific)'],
        ['드시다', 'to eat (honorific)'],
        ['계시다', 'to be, to stay (honorific)'],
        ['주무시다', 'to sleep (honorific)'],
        ['뵙다', 'to see someone (humble)'],
      ],
      grammar: [
        {
          pattern: '-시-',
          gloss: 'honorific infix',
          note: 'Add 시 before the ending when the subject is someone you respect. Some verbs have a separate honorific word: 먹다 becomes 드시다, 있다 becomes 계시다.',
          examples: [
            ['선생님이 오세요.', 'The teacher comes.'],
            ['할머니께서는 지금 주무세요.', 'Grandmother is sleeping now.'],
          ],
        },
        {
          pattern: '께 / 께서',
          gloss: 'honorific particles',
          note: '께 replaces 에게 (to a person) and 께서 replaces 이/가 as the subject marker for someone respected.',
          examples: [
            ['선생님께 물어봤어요.', 'I asked the teacher.'],
            ['할아버지께서 오셨어요.', 'Grandfather arrived.'],
          ],
        },
        {
          pattern: '-ㅂ니다 / -습니다',
          gloss: 'formal polite',
          note: 'The style for presentations, news, the army and first meetings. Add ㅂ니다 after a vowel and 습니다 after a consonant.',
          examples: [
            ['저는 학생입니다.', 'I am a student.'],
            ['한국어를 공부합니다.', 'I study Korean.'],
          ],
        },
      ],
      dialogue: {
        title: 'Speaking to a teacher',
        lines: [
          { who: '학생', ko: '선생님, 안녕하세요. 질문이 있습니다.', en: 'Teacher, hello. I have a question.' },
          { who: '선생님', ko: '네, 말씀하세요.', en: 'Yes, go ahead.' },
          { who: '학생', ko: '이 문법을 잘 모르겠습니다.', en: 'I do not really understand this grammar.' },
          { who: '선생님', ko: '그럼 수업 후에 제 사무실로 오세요.', en: 'Then come to my office after class.' },
        ],
      },
    },
    {
      title: 'Requests & suggestions',
      goal: 'Ask someone to do something, suggest doing it together, and say do not.',
      vocabulary: [
        ['빨래', 'laundry'],
        ['청소', 'cleaning'],
        ['설거지', 'washing the dishes'],
        ['쓰레기', 'rubbish'],
        ['도와주다', 'to help'],
        ['같이', 'together'],
        ['저녁', 'evening, dinner'],
        ['영화', 'movie'],
      ],
      grammar: [
        {
          pattern: '-(으)세요',
          gloss: 'please do',
          note: 'Polite request or instruction. Add 으세요 after a consonant and 세요 after a vowel.',
          examples: [
            ['여기 앉으세요.', 'Please sit here.'],
            ['천천히 드세요.', 'Please eat slowly.'],
          ],
        },
        {
          pattern: '-(으)ㅂ시다',
          gloss: 'let us',
          note: 'A suggestion to a group. It has no past or question form; for a polite question use -(으)ㄹ까요?',
          examples: [
            ['같이 저녁을 먹읍시다.', 'Let us have dinner together.'],
            ['내일 만납시다.', 'Let us meet tomorrow.'],
          ],
        },
        {
          pattern: '-(으)ㄹ까요? · -지 마세요',
          gloss: 'shall we / do not',
          note: 'ㄹ까요 asks for an opinion or makes a soft suggestion. 지 마세요 is the polite negative command.',
          examples: [
            ['제가 도와줄까요?', 'Shall I help?'],
            ['여기에서 사진을 찍지 마세요.', 'Please do not take photos here.'],
          ],
        },
      ],
      dialogue: {
        title: 'Asking a roommate about chores',
        lines: [
          { who: '민지', ko: '오늘 청소 좀 해 줄 수 있어요?', en: 'Could you do some cleaning today?' },
          { who: '알렉스', ko: '네, 그런데 설거지는 누가 해요?', en: 'Sure, but who does the dishes?' },
          { who: '민지', ko: '제가 할게요. 쓰레기는 내일 버려 주세요.', en: 'I will. Please take out the rubbish tomorrow.' },
          { who: '알렉스', ko: '알겠어요. 저녁 같이 먹을까요?', en: 'Got it. Shall we have dinner together?' },
        ],
      },
    },
    {
      title: 'Connecting actions',
      goal: 'Put your day in order: before, after, and then.',
      vocabulary: [
        ['일어나다', 'to get up'],
        ['씻다', 'to wash'],
        ['양치하다', 'to brush teeth'],
        ['입다', 'to wear'],
        ['나가다', 'to go out'],
        ['준비하다', 'to prepare'],
        ['먼저', 'first'],
        ['그리고', 'and then'],
      ],
      grammar: [
        {
          pattern: '-고',
          gloss: 'and then, and',
          note: 'Joins two verbs in sequence. The tense is marked once, on the last verb.',
          examples: [
            ['샤워하고 아침을 먹어요.', 'I shower and then eat breakfast.'],
            ['친구를 만나고 영화를 봤어요.', 'I met a friend and watched a movie.'],
          ],
        },
        {
          pattern: '-기 전에',
          gloss: 'before doing',
          note: 'Attach to the verb stem. The second clause carries the tense.',
          examples: [
            ['자기 전에 책을 읽어요.', 'I read before sleeping.'],
            ['집을 나가기 전에 문을 잠갔어요.', 'I locked the door before leaving home.'],
          ],
        },
        {
          pattern: '-(으)ㄴ 후에',
          gloss: 'after doing',
          note: 'Attach ㄴ 후에 after a vowel and 은 후에 after a consonant.',
          examples: [
            ['밥을 먹은 후에 약을 드세요.', 'Take the medicine after eating.'],
            ['수업이 끝난 후에 만나요.', 'Let us meet after class.'],
          ],
        },
      ],
      dialogue: {
        title: 'Your morning sequence',
        lines: [
          { who: '수아', ko: '아침에 보통 뭐 해요?', en: 'What do you usually do in the morning?' },
          { who: '벤', ko: '일어나고 샤워해요. 그리고 커피를 마셔요.', en: 'I get up and shower. Then I drink coffee.' },
          { who: '수아', ko: '운동은 언제 해요?', en: 'When do you exercise?' },
          { who: '벤', ko: '일하기 전에 공원에서 걸어요.', en: 'Before work I walk in the park.' },
        ],
      },
    },
    {
      title: 'Experience & ability',
      goal: 'Say whether you have done something before, and whether you know how.',
      vocabulary: [
        ['해외', 'overseas'],
        ['비행기', 'aeroplane'],
        ['등산', 'hiking'],
        ['수영', 'swimming'],
        ['자전거', 'bicycle'],
        ['처음', 'the first time'],
        ['벌써', 'already'],
        ['아직', 'still, yet'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄴ 적이 있어요',
          gloss: 'have done before',
          note: 'For experience up to now. Negative: -(으)ㄴ 적이 없어요.',
          examples: [
            ['한국에 가 본 적이 있어요?', 'Have you ever been to Korea?'],
            ['김치를 먹은 적이 없어요.', 'I have never eaten kimchi.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 줄 알아요 / 몰라요',
          gloss: 'know how to / do not know how to',
          note: 'For learned skills, especially languages, instruments and driving. Do not confuse it with -(으)ㄹ 수 있어요, which is ability in general.',
          examples: [
            ['한국어를 할 줄 알아요.', 'I know how to speak Korean.'],
            ['피아노를 칠 줄 몰라요.', 'I do not know how to play the piano.'],
          ],
        },
      ],
      dialogue: {
        title: 'Talking about travel',
        lines: [
          { who: '다나', ko: '해외여행을 해 본 적이 있어요?', en: 'Have you ever travelled abroad?' },
          { who: '지석', ko: '네, 일본에 가 본 적이 있어요.', en: 'Yes, I have been to Japan.' },
          { who: '다나', ko: '일본어를 할 줄 알아요?', en: 'Do you know how to speak Japanese?' },
          { who: '지석', ko: '조금 해요. 아직 잘 못해요.', en: 'A little. I am still not good at it.' },
        ],
      },
    },
    {
      title: 'Giving & receiving',
      goal: 'Give, receive, and do something for someone.',
      vocabulary: [
        ['선물', 'gift'],
        ['편지', 'letter'],
        ['빌려주다', 'to lend'],
        ['가르쳐 주다', 'to teach (for someone)'],
        ['사 주다', 'to buy for someone'],
        ['꽃', 'flower'],
        ['마음', 'heart, mind'],
        ['드리다', 'to give (humble)'],
        ['받다', 'to receive'],
      ],
      grammar: [
        {
          pattern: '주다 / 드리다',
          gloss: 'give',
          note: 'Use 드리다 when the receiver is someone you respect. 받다 is to receive.',
          examples: [
            ['친구에게 선물을 줬어요.', 'I gave a gift to a friend.'],
            ['선생님께 꽃을 드렸어요.', 'I gave flowers to the teacher.'],
          ],
        },
        {
          pattern: '-아/어 주다',
          gloss: 'do something for someone',
          note: 'Add 주다 to a verb stem to show the action benefits someone. -아/어 주세요 asks for the favour.',
          examples: [
            ['문을 열어 주세요.', 'Please open the door for me.'],
            ['친구가 숙제를 도와줬어요.', 'My friend helped me with my homework.'],
          ],
        },
        {
          pattern: '에게 / 한테 / 께',
          gloss: 'to a person',
          note: '에게 and the colloquial 한테 mark the receiver; 께 is the honorific form.',
          examples: [
            ['동생한테 편지를 보냈어요.', 'I sent a letter to my younger sibling.'],
            ['할머니께 전화했어요.', 'I called grandmother.'],
          ],
        },
      ],
      dialogue: {
        title: 'Asking a colleague for a favour',
        lines: [
          { who: '직원', ko: '죄송한데, 이 서류를 좀 봐 주시겠어요?', en: 'Sorry, could you look at this document for me?' },
          { who: '동료', ko: '네, 제가 도와드릴게요.', en: 'Yes, I will help you.' },
          { who: '직원', ko: '정말 감사합니다. 커피도 사 드릴게요.', en: 'Thank you so much. I will buy you coffee too.' },
          { who: '동료', ko: '아니에요, 괜찮아요.', en: 'No, it is fine.' },
        ],
      },
    },
    {
      title: 'Imperatives & prohibition · formal',
      goal: 'Read signs and understand announcements in stations and airports.',
      vocabulary: [
        ['출구', 'exit'],
        ['입구', 'entrance'],
        ['안내', 'announcement, guidance'],
        ['표', 'ticket'],
        ['주차', 'parking'],
        ['위험', 'danger'],
        ['금지', 'prohibition'],
        ['문', 'door'],
        ['밀다', 'to push'],
        ['당기다', 'to pull'],
      ],
      grammar: [
        {
          pattern: '-(으)십시오',
          gloss: 'please do (formal)',
          note: 'The formal written imperative, seen on signs and announcements. Negative: -지 마십시오.',
          examples: [
            ['여기에서 기다리십시오.', 'Please wait here.'],
            ['안전벨트를 매십시오.', 'Please fasten your seatbelt.'],
          ],
        },
        {
          pattern: '-지 마십시오',
          gloss: 'please do not (formal)',
          note: 'Used on signs and in announcements for a firm but polite prohibition.',
          examples: [
            ['주차하지 마십시오.', 'Do not park here.'],
            ['들어가지 마십시오.', 'Do not enter.'],
          ],
        },
        {
          pattern: '-ㅂ니다 / -ㅅ니까? formal statements and questions',
          gloss: 'formal polite pair',
          note: '습니까 is the formal question ending that pairs with 습니다: 갑니까? is are you going?',
          examples: [
            ['어디에 가십니까?', 'Where are you going?'],
            ['표를 확인하십시오.', 'Please check your ticket.'],
          ],
        },
      ],
      dialogue: {
        title: 'At the airport',
        lines: [
          { who: '안내 방송', ko: '삼 번 출구로 가십시오. 표를 준비하십시오.', en: 'Please go to exit 3. Have your ticket ready.' },
          { who: '승객', ko: '저기요, 탑승구가 어디입니까?', en: 'Excuse me, where is the gate?' },
          { who: '직원', ko: '이 층에서 오른쪽으로 가십시오.', en: 'Go right on this floor.' },
          { who: '승객', ko: '감사합니다. 여기에서 사진을 찍어도 됩니까?', en: 'Thank you. May I take photos here?' },
          { who: '직원', ko: '죄송합니다. 사진을 찍지 마십시오.', en: 'Sorry. Please do not take photos.' },
        ],
      },
    },
    {
      title: 'Counters & quantities',
      goal: 'Buy things by the piece, the bottle and the person.',
      vocabulary: [
        ['개', 'counter for things'],
        ['명', 'counter for people'],
        ['마리', 'counter for animals'],
        ['권', 'counter for books'],
        ['잔', 'counter for cups'],
        ['병', 'bottle, counter for bottles'],
        ['그릇', 'bowl, counter for servings'],
        ['몇', 'how many'],
        ['밖에', 'only (with a negative)'],
        ['사과', 'apple'],
        ['계란', 'egg'],
        ['옷', 'clothes'],
      ],
      grammar: [
        {
          pattern: 'Noun + counter',
          gloss: 'three apples, two people',
          note: 'The number comes before the counter: 사과 세 개. Native numbers are usual up to about twenty.',
          examples: [
            ['사과 세 개 주세요.', 'Three apples, please.'],
            ['학생이 열 명 있어요.', 'There are ten students.'],
            ['고양이 두 마리가 있어요.', 'There are two cats.'],
          ],
        },
        {
          pattern: '몇 + counter',
          gloss: 'how many',
          note: '몇 replaces the number: 몇 개예요? is how many are there?',
          examples: [
            ['몇 명이에요?', 'How many people?'],
            ['커피 몇 잔 드릴까요?', 'How many cups of coffee shall I bring?'],
          ],
        },
        {
          pattern: '밖에 + negative',
          gloss: 'only',
          note: '밖에 always needs a negative verb: 천 원밖에 없어요 means I only have 1,000 won.',
          examples: [
            ['물밖에 없어요.', 'There is only water.'],
            ['한 명밖에 안 왔어요.', 'Only one person came.'],
          ],
        },
      ],
      dialogue: {
        title: 'Bargaining at the market',
        lines: [
          { who: '손님', ko: '이 사과 어떻게 팔아요?', en: 'How are these apples sold?' },
          { who: '상인', ko: '한 개에 천 원이에요.', en: 'One thousand won each.' },
          { who: '손님', ko: '그럼 다섯 개 주세요.', en: 'Then give me five.' },
          { who: '상인', ko: '오천 원입니다. 계란도 필요하세요?', en: 'That is 5,000 won. Do you need eggs too?' },
          { who: '손님', ko: '아니요, 돈이 만 원밖에 없어요.', en: 'No, I only have 10,000 won.' },
        ],
      },
    },
    {
      title: 'Comparisons',
      goal: 'Compare two things and pick the best one.',
      vocabulary: [
        ['더', 'more'],
        ['덜', 'less'],
        ['가장', 'the most'],
        ['제일', 'the most (colloquial)'],
        ['같다', 'to be the same as'],
        ['다르다', 'to be different'],
        ['빠르다', 'to be fast'],
        ['느리다', 'to be slow'],
        ['젊다', 'to be young'],
      ],
      grammar: [
        {
          pattern: 'A보다 B가 더 …',
          gloss: 'B is more … than A',
          note: '보다 marks the standard of comparison, then 더 before the adjective. 더 can be dropped in speech.',
          examples: [
            ['이거보다 저게 더 싸요.', 'That one is cheaper than this one.'],
            ['오늘은 어제보다 따뜻해요.', 'Today is warmer than yesterday.'],
          ],
        },
        {
          pattern: '제일 / 가장',
          gloss: 'the most',
          note: 'Goes before the adjective. 제일 is more common in speech, 가장 in writing.',
          examples: [
            ['이게 제일 맛있어요.', 'This is the tastiest.'],
            ['한국에서 가장 큰 도시예요.', 'It is the biggest city in Korea.'],
          ],
        },
        {
          pattern: '같다 / 처럼',
          gloss: 'same as / like',
          note: '같아요 means is the same; 처럼 attaches to a noun to mean like that noun.',
          examples: [
            ['저도 같은 생각이에요.', 'I think the same.'],
            ['눈처럼 하얘요.', 'It is white like snow.'],
          ],
        },
      ],
      dialogue: {
        title: 'Comparing phones before buying',
        lines: [
          { who: '직원', ko: '이 모델이 저 모델보다 카메라가 좋아요.', en: 'This model has a better camera than that one.' },
          { who: '손님', ko: '그런데 가격이 더 비싸죠?', en: 'But it is more expensive, right?' },
          { who: '직원', ko: '네, 조금 비싸요. 그런데 제일 가벼워요.', en: 'Yes, a little. But it is the lightest.' },
          { who: '손님', ko: '그럼 이걸로 주세요.', en: 'Then I will take this one.' },
        ],
      },
    },
    {
      title: 'Irregular verbs 1 · ㅂ, ㄷ, 으',
      goal: 'Handle the three most common irregular stems.',
      vocabulary: [
        ['맵다', 'to be spicy'],
        ['쉽다', 'to be easy'],
        ['어렵다', 'to be difficult'],
        ['듣다', 'to listen'],
        ['걷다', 'to walk'],
        ['묻다', 'to ask'],
        ['크다', 'to be big'],
        ['바쁘다', 'to be busy'],
      ],
      grammar: [
        {
          pattern: 'ㅂ irregular',
          gloss: '덥다 → 더워요',
          note: 'When ㅂ meets a vowel ending it becomes 우. 돕다 and 곱다 are the exceptions and take 오.',
          examples: [
            ['날씨가 더워요.', 'The weather is hot.'],
            ['이 음식은 매워요.', 'This food is spicy.'],
            ['도와주세요.', 'Please help me.'],
          ],
        },
        {
          pattern: 'ㄷ irregular',
          gloss: '듣다 → 들어요',
          note: 'ㄷ becomes ㄹ before a vowel ending. 묻다 and 받다 are regular.',
          examples: [
            ['음악을 들어요.', 'I listen to music.'],
            ['학교까지 걸어요.', 'I walk to school.'],
          ],
        },
        {
          pattern: '으 irregular',
          gloss: '바쁘다 → 바빠요',
          note: 'When the stem ends in 으, the 으 drops before 아/어 and you choose the vowel from the syllable before it.',
          examples: [
            ['요즘 바빠요.', 'I am busy these days.'],
            ['집이 커요.', 'The house is big.'],
            ['글씨를 써요.', 'I write letters.'],
          ],
        },
      ],
      dialogue: {
        title: 'At the doctor',
        lines: [
          { who: '의사', ko: '어디가 아프세요?', en: 'Where does it hurt?' },
          { who: '환자', ko: '머리가 아프고 열이 나요.', en: 'My head hurts and I have a fever.' },
          { who: '의사', ko: '많이 더우세요?', en: 'Do you feel very hot?' },
          { who: '환자', ko: '네, 그리고 목이 아파요.', en: 'Yes, and my throat hurts.' },
        ],
      },
    },
    {
      title: 'Irregular verbs 2 · 르, ㅅ, ㄹ',
      goal: 'Finish the irregular set: 모르다, 낫다, 살다.',
      vocabulary: [
        ['모르다', 'to not know'],
        ['부르다', 'to call, to sing'],
        ['낫다', 'to get better'],
        ['붓다', 'to pour, to swell'],
        ['짓다', 'to build, to make'],
        ['살다', 'to live'],
        ['알다', 'to know'],
        ['멀다', 'to be far'],
      ],
      grammar: [
        {
          pattern: '르 irregular',
          gloss: '모르다 → 몰라요',
          note: 'The ㄹ doubles and the 으 becomes 라 or 러: 모르 + 아요 becomes 몰라요.',
          examples: [
            ['저는 그 사람을 몰라요.', 'I do not know that person.'],
            ['노래를 불러 주세요.', 'Please sing a song.'],
          ],
        },
        {
          pattern: 'ㅅ irregular',
          gloss: '낫다 → 나아요',
          note: 'The ㅅ disappears before a vowel ending. Some verbs like 웃다 are regular.',
          examples: [
            ['감기가 나았어요.', 'My cold got better.'],
            ['약을 먹으니까 나아요.', 'It gets better when I take medicine.'],
          ],
        },
        {
          pattern: 'ㄹ dropping',
          gloss: '살다 → 사세요, ㄹ is dropped',
          note: 'Stems ending in ㄹ drop it before ㄴ, ㅂ and 시 endings.',
          examples: [
            ['서울에 사세요?', 'Do you live in Seoul?'],
            ['여기에서 멀어요?', 'Is it far from here?'],
          ],
        },
      ],
      dialogue: {
        title: 'At the pharmacy',
        lines: [
          { who: '약사', ko: '어디가 불편하세요?', en: 'What is the trouble?' },
          { who: '손님', ko: '감기 때문에 목이 아파요. 약이 있어요?', en: 'My throat hurts from a cold. Do you have medicine?' },
          { who: '약사', ko: '네, 이 약을 드세요. 하루에 세 번이에요.', en: 'Yes, take this. Three times a day.' },
          { who: '손님', ko: '먹으면 나아요?', en: 'Will it get better if I take it?' },
          { who: '약사', ko: '네, 이틀이면 나아요.', en: 'Yes, in two days it will be better.' },
        ],
      },
    },
    {
      title: 'Time & duration',
      goal: 'Talk about how long you have been doing something and your work schedule.',
      vocabulary: [
        ['아르바이트', 'part-time job'],
        ['동안', 'during, for'],
        ['부터', 'from'],
        ['까지', 'until, to'],
        ['시험', 'exam'],
        ['방학', 'school holiday'],
        ['쉬다', 'to rest'],
        ['계속', 'continuously'],
      ],
      grammar: [
        {
          pattern: '에서 … 까지',
          gloss: 'from … to',
          note: '에서 for the starting point, 까지 for the end. In time expressions 부터 can replace 에서.',
          examples: [
            ['아홉 시부터 여섯 시까지 일해요.', 'I work from nine to six.'],
            ['서울에서 부산까지 기차로 두 시간 걸려요.', 'Seoul to Busan takes two hours by train.'],
          ],
        },
        {
          pattern: '-는 동안',
          gloss: 'while, during',
          note: 'Attach 는 동안 to a verb stem for while doing, or use 시간 + 동안 for a duration of time.',
          examples: [
            ['제가 요리하는 동안 기다리세요.', 'Wait while I cook.'],
            ['두 시간 동안 공부했어요.', 'I studied for two hours.'],
          ],
        },
        {
          pattern: '-고 있다',
          gloss: 'is doing (progressive)',
          note: 'The present continuous. With certain verbs it also means a resulting state, as in 결혼하고 있어요.',
          examples: [
            ['지금 책을 읽고 있어요.', 'I am reading a book now.'],
            ['카페에서 일하고 있어요.', 'I am working at a cafe.'],
          ],
        },
      ],
      dialogue: {
        title: 'Your part-time job',
        lines: [
          { who: '친구', ko: '요즘 뭐 하고 있어요?', en: 'What are you doing these days?' },
          { who: '유나', ko: '카페에서 아르바이트하고 있어요.', en: 'I am working part-time at a cafe.' },
          { who: '친구', ko: '몇 시부터 몇 시까지 일해요?', en: 'From what time to what time do you work?' },
          { who: '유나', ko: '오후 두 시부터 여덟 시까지 일해요. 방학 동안만 해요.', en: 'From two to eight in the afternoon. Only during the holidays.' },
        ],
      },
    },
    {
      title: 'Transportation & directions',
      goal: 'Ask how to get somewhere and understand the answer.',
      vocabulary: [
        ['지하철', 'subway'],
        ['버스', 'bus'],
        ['택시', 'taxi'],
        ['기차', 'train'],
        ['비행기', 'aeroplane'],
        ['역', 'station'],
        ['정류장', 'bus stop'],
        ['길', 'road, way'],
        ['왼쪽', 'left side'],
        ['오른쪽', 'right side'],
        ['건너편', 'the opposite side'],
        ['갈아타다', 'to transfer'],
      ],
      grammar: [
        {
          pattern: '-(으)로',
          gloss: 'by means of, towards',
          note: 'Marks the means of transport or the direction. Use 으로 after a consonant and 로 after a vowel or ㄹ.',
          examples: [
            ['지하철로 가요.', 'I go by subway.'],
            ['오른쪽으로 가세요.', 'Please go to the right.'],
          ],
        },
        {
          pattern: '타다 / 내리다 / 갈아타다',
          gloss: 'get on, get off, transfer',
          note: '타다 is to ride or board, 내리다 is to get off, 갈아타다 is to change lines or vehicles.',
          examples: [
            ['여기에서 버스를 타세요.', 'Take the bus here.'],
            ['다음 역에서 내리세요.', 'Get off at the next station.'],
            ['두 번 갈아타세요.', 'Transfer twice.'],
          ],
        },
      ],
      dialogue: {
        title: 'Asking for subway directions',
        lines: [
          { who: '관광객', ko: '시청역에 어떻게 가요?', en: 'How do I get to City Hall station?' },
          { who: '주민', ko: '이 버스를 타고 삼 번 출구에서 내리세요.', en: 'Take this bus and get off at exit 3.' },
          { who: '관광객', ko: '갈아타야 돼요?', en: 'Do I have to transfer?' },
          { who: '주민', ko: '네, 시청 앞에서 이 호선으로 갈아타세요.', en: 'Yes, transfer to this line in front of City Hall.' },
        ],
      },
    },
    {
      title: 'Level 2 review & TOPIK I mock',
      goal: 'Review 110 patterns and 2,000 words, then sit a full TOPIK I Level 2 mock (140+/200).',
      vocabulary: [
        ['계획', 'plan'],
        ['약속', 'promise, appointment'],
        ['선물', 'gift'],
        ['빨래', 'laundry'],
        ['경험', 'experience'],
        ['비교', 'comparison'],
        ['교통', 'transport'],
        ['아르바이트', 'part-time job'],
        ['여행', 'travel'],
        ['건강', 'health'],
      ],
      grammar: [
        {
          pattern: 'Future, reason, contrast',
          gloss: 'the sentence skeleton of Level 2',
          note: 'Most Level 2 sentences are a reason plus a result, or a contrast plus a preference. Learn the connectors as one set.',
          examples: [
            ['비가 와서 못 갔어요.', 'It rained, so I could not go.'],
            ['비싸지만 살 거예요.', 'It is expensive, but I will buy it.'],
          ],
        },
        {
          pattern: 'Honorifics and formality',
          gloss: 'who you are talking to',
          note: 'Pick the speech level first: -요 for everyday politeness, -ㅂ니다 for formal settings, and -시- whenever the subject deserves respect.',
          examples: [
            ['선생님께서 오십니다.', 'The teacher is coming (formal).'],
            ['할머니, 진지 드세요.', 'Grandmother, please eat.'],
          ],
        },
      ],
      dialogue: {
        title: 'A weekend that did not go to plan',
        lines: [
          { who: '소희', ko: '주말에 여행 갔어요?', en: 'Did you go on your trip at the weekend?' },
          { who: '제임스', ko: '아니요, 비가 와서 못 갔어요.', en: 'No, it rained so I could not go.' },
          { who: '소희', ko: '그럼 뭐 했어요?', en: 'Then what did you do?' },
          { who: '제임스', ko: '집에서 영화를 봤어요. 다음 주에 가려고 해요.', en: 'I watched movies at home. I am planning to go next week.' },
        ],
      },
    },
    {
      title: 'Core vocabulary · daily life',
      goal: 'Words for shopping, transport, and everyday errands.',
      vocabulary: [
        ['가게', 'shop, store', 'core'],
        ['시장', 'market', 'core'],
        ['백화점', 'department store', 'core'],
        ['편의점', 'convenience store', 'core'],
        ['가격', 'price', 'core'],
        ['할인', 'discount', 'core'],
        ['카드', 'card (credit)', 'core'],
        ['현금', 'cash', 'core'],
        ['영수증', 'receipt', 'core'],
        ['봉투', 'bag, envelope', 'core'],
        ['선물', 'gift', 'core'],
        ['옷가게', 'clothing store', 'core'],
        ['신발 가게', 'shoe store', 'core'],
        ['약국', 'pharmacy', 'core'],
        ['서점', 'bookstore', 'core'],
        ['미용실', 'hair salon', 'core'],
        ['식당', 'restaurant', 'core'],
        ['카페', 'cafe', 'core'],
        ['호텔', 'hotel', 'core'],
        ['지하철', 'subway', 'core'],
        ['버스', 'bus', 'core'],
        ['택시', 'taxi', 'core'],
        ['기차', 'train', 'core'],
        ['비행기', 'airplane', 'core'],
        ['공항', 'airport', 'core'],
        ['역', 'station', 'core'],
        ['정류장', 'bus stop', 'core'],
        ['표', 'ticket', 'core'],
        ['환승', 'transfer (transport)', 'core'],
        ['출구', 'exit', 'core'],
        ['입구', 'entrance', 'core'],
        ['왼쪽', 'left', 'core'],
        ['오른쪽', 'right', 'core'],
        ['직진', 'straight ahead', 'core'],
        ['가까운', 'near', 'core'],
        ['먼', 'far', 'core'],
        ['빨리', 'quickly', 'core'],
        ['천천히', 'slowly', 'core'],
        ['일찍', 'early', 'core'],
        ['늦게', 'late', 'core'],
        ['항상', 'always', 'core'],
        ['자주', 'often', 'core'],
        ['가끔', 'sometimes', 'core'],
        ['절대', 'never, absolutely', 'core'],
        ['아주', 'very', 'core'],
        ['너무', 'too much', 'core'],
        ['조금', 'a little', 'core'],
        ['많이', 'a lot', 'core'],
        ['조금만', 'just a little', 'core'],
        ['같이', 'together', 'core'],
      ],
      grammar: [
        {
          pattern: 'N 에서 · place of action',
          gloss: 'at, in, on (where an action happens)',
          note: '에서 attaches to a place noun when an action takes place there. Contrast 에, which marks a destination or point in time.',
          examples: [
            ['도서관에서 공부해요.', 'I study at the library.'],
            ['식당에서 밥을 먹어요.', 'I eat at a restaurant.'],
          ],
        },
        {
          pattern: 'N 으로/로 · direction or means',
          gloss: 'to, by, with',
          note: '으로 follows a consonant-final noun and 로 follows a vowel-final noun. It marks direction (towards), means (by bus), or material (made of).',
          examples: [
            ['버스로 가요.', 'I go by bus.'],
            ['한국으로 여행해요.', 'I travel to Korea.'],
          ],
        },
      ],
    },
  ],
}
