import type { Level } from './types'

// Level 4 — Upper intermediate. Abstract discussion, advanced connectives,
// formal media, idioms, and a 400–600 character opinion essay.
export const level4: Level = {
  level: 4,
  name: 'Upper intermediate',
  topik: 'TOPIK II · Level 4',
  cefr: 'B2',
  vocabTarget: '4,500 words',
  patterns: 300,
  weeks: '14–16 weeks',
  blurb: 'Debate abstract topics, read the news, and write a structured opinion essay.',
  units: [
    {
      title: 'Advanced contrast & concession',
      goal: 'Argue a point while conceding the other side.',
      vocabulary: [
        ['사회', 'society'],
        ['미디어', 'media'],
        ['논쟁', 'debate, argument'],
        ['찬성', 'agreement, in favour'],
        ['반대', 'opposition'],
        ['의견', 'opinion'],
      ],
      grammar: [
        {
          pattern: '-는데도',
          gloss: 'even though',
          note: 'Concedes a fact and still asserts the opposite result.',
          examples: [
            ['비가 오는데도 사람이 많았어요.', 'Even though it was raining, there were many people.'],
          ],
        },
        {
          pattern: '-에도 불구하고',
          gloss: 'despite',
          note: 'A formal written concession, usually with a noun or nominalised clause.',
          examples: [
            ['어려운 상황에도 불구하고 끝까지 했어요.', 'Despite the difficulties, she saw it through.'],
          ],
        },
        {
          pattern: '-기는커녕',
          gloss: 'far from, let alone',
          note: 'The first thing is not even true, let alone the second.',
          examples: [
            ['칭찬은커녕 화만 냈어요.', 'Far from praising me, he just got angry.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 뿐만 아니라',
          gloss: 'not only … but also',
          note: 'Adds a second, often stronger point.',
          examples: [
            ['값도 쌀 뿐만 아니라 맛있어요.', 'It is not only cheap but also tasty.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced conditions',
      goal: 'Talk about requirements and the more you do something.',
      vocabulary: [
        ['연습', 'practice'],
        ['조건', 'condition'],
        ['규칙', 'rule'],
        ['요구', 'demand, requirement'],
        ['습관', 'habit'],
        ['기준', 'standard'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ수록',
          gloss: 'the more … the more',
          note: 'Usually paired: 공부할수록 재미있어요 is the more I study, the more fun it is.',
          examples: [
            ['연습할수록 늘어요.', 'The more you practise, the more you improve.'],
          ],
        },
        {
          pattern: '-기만 하면',
          gloss: 'as long as, whenever',
          note: 'Says that one condition is all it takes.',
          examples: [
            ['시간만 있으면 공부해요.', 'Whenever I have time, I study.'],
          ],
        },
        {
          pattern: '-는 한',
          gloss: 'as long as',
          note: 'States a limit: while this holds, the result holds.',
          examples: [
            ['규칙을 지키는 한 문제가 없어요.', 'As long as you follow the rules, there is no problem.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced causative',
      goal: 'Give instructions as a manager.',
      vocabulary: [
        ['관리자', 'manager'],
        ['직원', 'employee'],
        ['지시', 'instruction'],
        ['업무', 'task, duties'],
        ['보고서', 'report'],
        ['회의', 'meeting'],
      ],
      grammar: [
        {
          pattern: '-게 하다 vs -도록 하다',
          gloss: 'make / have someone do',
          note: '게 하다 is direct causation; 도록 하다 is a softer instruction or arrangement.',
          examples: [
            ['직원들이 회의에 참석하게 했어요.', 'I had the staff attend the meeting.'],
            ['내일까지 보고서를 제출하도록 하세요.', 'Please see that the report is submitted by tomorrow.'],
          ],
        },
        {
          pattern: '시키다',
          gloss: 'to make someone do, to order',
          note: 'For work, tasks and orders. 일을 시키다 is to give someone work.',
          examples: [
            ['너무 많은 일을 시키지 마세요.', 'Do not give them too much work.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced passive',
      goal: 'Read a news report about an incident.',
      vocabulary: [
        ['사건', 'incident'],
        ['피해', 'damage, harm'],
        ['영향', 'influence, effect'],
        ['원인', 'cause'],
        ['조사', 'investigation, survey'],
        ['발생', 'occurrence'],
      ],
      grammar: [
        {
          pattern: '-아/어지다 passive vs short passive',
          gloss: 'two ways to be affected',
          note: 'Short passives are lexical (보이다, 열리다); -아/어지다 is productive and often about a change of state.',
          examples: [
            ['문이 열렸어요.', 'The door opened.'],
            ['문제가 해결됐어요.', 'The problem was solved.'],
          ],
        },
        {
          pattern: '-로 인해 / 인하다',
          gloss: 'due to',
          note: 'Formal written cause, common in news and reports.',
          examples: [
            ['폭우로 인해 도로가 막혔습니다.', 'The road was blocked due to heavy rain.'],
          ],
        },
      ],
    },
    {
      title: 'Retrospective endings',
      goal: 'Talk about childhood and how things used to be.',
      vocabulary: [
        ['어린 시절', 'childhood'],
        ['그때', 'then, at that time'],
        ['추억', 'memory'],
        ['예전', 'the old days'],
        ['향수', 'nostalgia'],
        ['변화', 'change'],
      ],
      grammar: [
        {
          pattern: '-던 vs -았/었던',
          gloss: 'used to / had done',
          note: '던 recalls a repeated or unfinished past; 았/었던 marks a completed state that is now over.',
          examples: [
            ['자주 가던 식당이 문을 닫았어요.', 'The restaurant I used to go to has closed.'],
            ['어렸을 때 살았던 집을 찾았어요.', 'I found the house I lived in as a child.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 줄 알았다',
          gloss: 'I thought it would',
          note: 'An expectation that did not match reality.',
          examples: [
            ['시험이 쉬울 줄 알았어요.', 'I thought the exam would be easy.'],
          ],
        },
      ],
    },
    {
      title: 'Conjecture & assumption',
      goal: 'Recommend places and judge whether something is worth it.',
      vocabulary: [
        ['맛집', 'well-known good restaurant'],
        ['여행지', 'travel destination'],
        ['추천', 'recommendation'],
        ['경험', 'experience'],
        ['가치', 'value'],
        ['평가', 'evaluation'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ 만하다',
          gloss: 'worth doing',
          note: 'A measured recommendation.',
          examples: [
            ['이 식당은 한번 갈 만해요.', 'This restaurant is worth a visit.'],
          ],
        },
        {
          pattern: '-기 십상이다',
          gloss: 'is likely to (badly)',
          note: 'A negative prediction about an easy mistake.',
          examples: [
            ['급하게 하면 실수하기 십상이에요.', 'If you rush, you are bound to make a mistake.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 법하다 / -는 법이다',
          gloss: 'it is plausible / that is how it goes',
          note: '법하다 is a reasonable inference; 는 법이다 states a rule of life.',
          examples: [
            ['그럴 법한 이야기예요.', 'That is a plausible story.'],
            ['노력하면 되는 법이에요.', 'That is how it works: effort pays off.'],
          ],
        },
      ],
    },
    {
      title: 'Regret & near misses',
      goal: 'Say you almost did something, or should have.',
      vocabulary: [
        ['후회', 'regret'],
        ['기회', 'opportunity'],
        ['아깝다', 'to be a waste, a shame'],
        ['놓치다', 'to miss'],
        ['망설이다', 'to hesitate'],
        ['실수', 'mistake'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ 뻔했다',
          gloss: 'almost did',
          note: 'Usually something avoided by luck: 넘어질 뻔했어요 is I almost fell.',
          examples: [
            ['버스를 놓칠 뻔했어요.', 'I almost missed the bus.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 걸 그랬어요',
          gloss: 'I should have',
          note: 'Regret about your own past choice.',
          examples: [
            ['그때 살 걸 그랬어요.', 'I should have bought it then.'],
          ],
        },
        {
          pattern: '-지 그랬어요',
          gloss: 'you should have (gently)',
          note: 'Suggests what the other person could have done.',
          examples: [
            ['미리 말하지 그랬어요.', 'You should have told me in advance.'],
          ],
        },
      ],
    },
    {
      title: 'Emphasis & emotion',
      goal: 'React to surprising news like a native speaker.',
      vocabulary: [
        ['놀라다', 'to be surprised'],
        ['정말', 'really'],
        ['물론', 'of course'],
        ['당연하다', 'to be natural, obvious'],
        ['짜증', 'annoyance'],
        ['감동', 'being moved'],
      ],
      grammar: [
        {
          pattern: '-거든요',
          gloss: 'you see, because',
          note: 'Adds an explanation the listener does not yet know.',
          examples: [
            ['오늘 못 가요. 약속이 있거든요.', 'I cannot go today. I have an appointment, you see.'],
          ],
        },
        {
          pattern: '-잖아요',
          gloss: 'as you know',
          note: 'Reminds the listener of shared knowledge, sometimes with a hint of impatience.',
          examples: [
            ['제가 말했잖아요.', 'I told you, did I not?'],
          ],
        },
        {
          pattern: '-기는요',
          gloss: 'not at all',
          note: 'A modest denial of a compliment or assumption.',
          examples: [
            ['잘하시네요. — 잘하기는요.', 'You are good at this. — Not at all.'],
          ],
        },
      ],
    },
    {
      title: 'Formal & literary expressions',
      goal: 'Read a newspaper article and a report.',
      vocabulary: [
        ['통계', 'statistics'],
        ['정부', 'government'],
        ['발표', 'announcement'],
        ['자료', 'data, material'],
        ['보도', 'news report'],
        ['분석', 'analysis'],
      ],
      grammar: [
        {
          pattern: '-에 의하면',
          gloss: 'according to',
          note: 'Formal attribution, always followed by a report verb like 밝혔다.',
          examples: [
            ['조사에 의하면 젊은 사람이 더 많이 읽습니다.', 'According to the survey, younger people read more.'],
          ],
        },
        {
          pattern: '-을 비롯하여',
          gloss: 'including, starting with',
          note: 'Introduces a representative example of a group.',
          examples: [
            ['서울을 비롯하여 여러 도시에서 열렸습니다.', 'It was held in several cities, including Seoul.'],
          ],
        },
        {
          pattern: '-는 바',
          gloss: 'the fact that (formal)',
          note: 'Literary or legal noun clause, common in written statements.',
          examples: [
            ['발표한 바에 따르면 증가했습니다.', 'According to what was announced, it increased.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced quotation',
      goal: 'Quote sources inside sentences.',
      vocabulary: [
        ['인용', 'quotation'],
        ['주장', 'claim, assertion'],
        ['발언', 'remark'],
        ['근거', 'basis, grounds'],
        ['출처', 'source'],
        ['논리', 'logic'],
      ],
      grammar: [
        {
          pattern: '-는/-ㄴ다는',
          gloss: 'the claim that …',
          note: 'Modifies a noun with a quoted statement: 성장했다는 발표.',
          examples: [
            ['경제가 성장했다는 발표가 있었습니다.', 'There was an announcement that the economy grew.'],
          ],
        },
        {
          pattern: '-라는',
          gloss: 'called, that says',
          note: 'Attaches to nouns and quoted names.',
          examples: [
            ['그는 전문가라는 평가를 받았습니다.', 'He was judged to be an expert.'],
          ],
        },
      ],
    },
    {
      title: 'Simultaneous actions & interruptions',
      goal: 'Describe what happened while you were doing something else.',
      vocabulary: [
        ['갑자기', 'suddenly'],
        ['멈추다', 'to stop'],
        ['넘어지다', 'to fall over'],
        ['중', 'in the middle of'],
        ['사고', 'accident'],
        ['운전', 'driving'],
      ],
      grammar: [
        {
          pattern: '-는 중이다',
          gloss: 'is in the middle of',
          note: 'A clear progressive, often with a noun: 회의 중입니다.',
          examples: [
            ['지금 운전하는 중이에요.', 'I am driving right now.'],
          ],
        },
        {
          pattern: '-다가',
          gloss: 'while doing, and then',
          note: 'An action interrupted or followed by another.',
          examples: [
            ['걷다가 넘어졌어요.', 'I was walking and fell over.'],
            ['공부하다가 잠이 들었어요.', 'I fell asleep while studying.'],
          ],
        },
        {
          pattern: '-는 동안',
          gloss: 'while',
          note: 'Two actions running in parallel.',
          examples: [
            ['제가 운전하는 동안 지도 좀 봐 주세요.', 'Please watch the map while I drive.'],
          ],
        },
      ],
    },
    {
      title: 'Obligation & permission',
      goal: 'Explain company rules to a new employee.',
      vocabulary: [
        ['규정', 'regulation'],
        ['허락', 'permission'],
        ['금지', 'prohibition'],
        ['신입사원', 'new employee'],
        ['출근', 'going to work'],
        ['보고', 'reporting'],
      ],
      grammar: [
        {
          pattern: '-아/어야 되다 / 하다',
          gloss: 'must',
          note: 'Both mean must; 하다 is slightly more common in writing.',
          examples: [
            ['아홉 시까지 출근해야 해요.', 'You have to be at work by nine.'],
          ],
        },
        {
          pattern: '-(으)ㄹ 수밖에 없다',
          gloss: 'have no choice but to',
          note: 'Presents the only available option.',
          examples: [
            ['규정이라서 따를 수밖에 없어요.', 'It is the rule, so we have no choice but to follow it.'],
          ],
        },
        {
          pattern: '-기 나름이다',
          gloss: 'depends on how you do it',
          note: 'The result depends on the effort or approach.',
          examples: [
            ['결과는 노력하기 나름이에요.', 'The result depends on your effort.'],
          ],
        },
      ],
    },
    {
      title: 'Idioms & proverbs',
      goal: 'Use four-character idioms and everyday proverbs naturally.',
      vocabulary: [
        ['새옹지마', 'a blessing or a curse may turn out the other way'],
        ['일석이조', 'one stone, two birds'],
        ['고진감래', 'after hardship comes sweetness'],
        ['우물 안 개구리', 'a frog in a well — a narrow view'],
        ['발이 넓다', 'to know a lot of people'],
        ['눈이 높다', 'to have high standards'],
      ],
      grammar: [
        {
          pattern: 'Proverbs in a sentence',
          gloss: 'set phrases',
          note: 'Most proverbs work as a noun phrase and take 이다 or a comment sentence after them.',
          examples: [
            ['이번 일은 일석이조예요.', 'This job is two birds with one stone.'],
            ['고생 끝에 낙이 온다고 했어요.', 'They say after hardship comes joy.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced listening · variety & drama',
      goal: 'Follow contracted speech in dramas and variety shows.',
      vocabulary: [
        ['축약형', 'contracted form'],
        ['웃기다', 'to be funny'],
        ['짜증나다', 'to be annoyed'],
        ['설레다', 'to be excited, fluttered'],
        ['눈치', 'sense of the room, tact'],
        ['분위기', 'atmosphere'],
      ],
      grammar: [
        {
          pattern: 'Contractions in speech',
          gloss: '뭔가, 어떻게 → 어떡해',
          note: 'Spoken Korean compresses constantly: 무엇을 becomes 뭘, 어떻게 becomes 어떡해 in exclamations, and 것이 becomes 게.',
          examples: [
            ['뭐 먹을래?', 'What do you want to eat?'],
            ['어떡해!', 'What do I do!'],
          ],
        },
        {
          pattern: 'Reaction endings',
          gloss: '-다니, -라니',
          note: 'Expresses surprise or disbelief at what you just heard.',
          examples: [
            ['그게 사실이라니 믿을 수 없어요.', 'I cannot believe that is true.'],
          ],
        },
      ],
    },
    {
      title: 'Writing · opinion essay',
      goal: 'Write a 400–600 character opinion essay with a clear structure.',
      vocabulary: [
        ['서론', 'introduction'],
        ['본론', 'body'],
        ['결론', 'conclusion'],
        ['근거', 'grounds, evidence'],
        ['사례', 'case, example'],
        ['따라서', 'therefore'],
      ],
      grammar: [
        {
          pattern: 'Essay structure',
          gloss: '서론 · 본론 · 결론',
          note: 'State the question and your position, give two reasons with examples, then restate the position. Formal -ㅂ니다 style throughout.',
          examples: [
            ['온라인 수업은 효율적이라고 생각합니다.', 'I think online classes are efficient.'],
            ['첫째, 시간과 장소의 제한이 없습니다.', 'First, there is no limit of time or place.'],
          ],
        },
        {
          pattern: 'Signposting',
          gloss: 'linking your argument',
          note: 'Use 첫째, 둘째, 예를 들어, 따라서 to make the logic visible to the examiner.',
          examples: [
            ['예를 들어, 지방의 학생도 서울 수업을 들을 수 있습니다.', 'For example, students in the countryside can take Seoul classes.'],
          ],
        },
      ],
    },
    {
      title: 'Level 4 review & TOPIK II mock',
      goal: 'Review 300 patterns and 4,500 words, then sit a TOPIK II Level 4 mock (190+/300).',
      vocabulary: [
        ['양보', 'concession'],
        ['주장', 'argument'],
        ['근거', 'evidence'],
        ['관용어', 'idiom'],
        ['속담', 'proverb'],
        ['논설문', 'argumentative essay'],
      ],
      grammar: [
        {
          pattern: 'The Level 4 shift',
          gloss: 'argument, not description',
          note: 'At Level 4 you stop describing situations and start taking positions: concede, contrast, then assert.',
          examples: [
            ['장점도 있지만 단점이 더 크다고 봅니다.', 'There are advantages, but I think the drawbacks are bigger.'],
          ],
        },
      ],
    },
    {
      title: 'Grammar clinic · precision patterns',
      goal: 'Add nuance: how much, compared to what, and what it ended up being.',
      vocabulary: [
        ['비교', 'comparison', 'high'],
        ['공급', 'supply', 'high'],
        ['노력', 'effort', 'core'],
        ['연습', 'practice', 'core'],
        ['결국', 'in the end', 'high'],
        ['조건', 'condition, term', 'high'],
        ['성공', 'success', 'high'],
        ['차이', 'difference', 'high'],
      ],
      grammar: [
        {
          pattern: '-더라도',
          gloss: 'even if (hypothetically)',
          note: 'Stronger and more hypothetical than -아/어도: it concedes a case that may not happen. The second clause keeps its own ending.',
          examples: [
            ['늦더라도 꼭 와 주세요.', 'Even if you are late, please come.'],
            ['아무리 바쁘더라도 식사는 하세요.', 'However busy you are, you should still eat.'],
          ],
        },
        {
          pattern: '-기는 하다',
          gloss: 'it is true that …, but',
          note: 'Concedes a point before a -지만 or -는데 clause. Spoken emphasis lands on 기: 맛있기는 해요.',
          examples: [
            ['맛있기는 한데 값이 비싸요.', 'It is true that it is tasty, but it is expensive.'],
            ['그 영화를 보기는 했어요.', 'I did see that film, yes.'],
          ],
        },
        {
          pattern: '-는 편이다',
          gloss: 'to tend to, to be on the … side',
          note: 'Describes a general tendency rather than a fact at one moment. Adjectives use -(으)ㄴ 편이다: 조용한 편이에요.',
          examples: [
            ['저는 아침을 잘 먹는 편이에요.', 'I tend to eat a good breakfast.'],
            ['이 동네는 조용한 편이에요.', 'This neighbourhood is on the quiet side.'],
          ],
        },
        {
          pattern: '-기 쉽다 / -기 어렵다',
          gloss: 'easy to / hard to',
          note: 'Attach to a verb stem. Unlike -기가 쉽다 with the particle, the fixed form is about the action itself, not the speaker.',
          examples: [
            ['이 문제는 풀기 어려워요.', 'This problem is hard to solve.'],
            ['그 사람은 믿기 쉬운 성격이에요.', 'He has a trusting nature.'],
          ],
        },
        {
          pattern: '-에 비해서',
          gloss: 'compared to',
          note: 'Marks the standard of comparison before the clause: 작년에 비해서. A more is followed by the difference, often 더 or 덜.',
          examples: [
            ['작년에 비해서 일이 많아졌어요.', 'Compared to last year, there is more work.'],
            ['이 책은 다른 책에 비해서 설명이 자세해요.', 'Compared with other books, this one explains things in more detail.'],
          ],
        },
        {
          pattern: '-는 데다가',
          gloss: 'on top of that',
          note: 'Stacks a second fact in the same direction, the way -고 does, but with a tone of adding to a problem or a bonus.',
          examples: [
            ['방이 좁은 데다가 조용하지도 않아요.', 'The room is small and, on top of that, not even quiet.'],
            ['비가 오는 데다가 바람까지 불어요.', 'It is raining and windy on top of it.'],
          ],
        },
        {
          pattern: '-다 보면',
          gloss: 'if you keep doing',
          note: 'A repeated action leading to a natural result: 연습하다 보면 늘 거예요. The second clause is a prediction, not a command.',
          examples: [
            ['연습하다 보면 늘 거예요.', 'If you keep practising, you will improve.'],
            ['살다 보면 좋은 일도 있어요.', 'As you live, good things happen too.'],
          ],
        },
        {
          pattern: '-고 말다',
          gloss: 'to end up doing',
          note: 'Regret or inevitability about a finished action. In the past it means it already happened despite intending otherwise.',
          examples: [
            ['결국 지하철을 놓치고 말았어요.', 'In the end I missed the subway.'],
            ['그 일은 무사히 끝나고 말았어요.', 'The work ended up finishing safely.'],
          ],
        },
        {
          pattern: '-는 셈이다',
          gloss: 'to amount to, to count as',
          note: 'Sums up a situation: 거의 다 온 셈이에요. Negated, -지 않은 셈이다 means it is as good as not happening.',
          examples: [
            ['거의 다 온 셈이에요.', 'It amounts to having arrived already.'],
            ['세 명이 빠졌으니까 다섯 명이 온 셈이에요.', 'Three were absent, so it counts as five arriving.'],
          ],
        },
        {
          pattern: '-아/어야만',
          gloss: 'only if, only when',
          note: 'A strengthened -아/어야: the condition is the only route to the result. Common in rules and advice.',
          examples: [
            ['노력해야만 성공할 수 있어요.', 'You can succeed only if you make an effort.'],
            ['이 약을 먹어야만 나아요.', 'You only get better if you take this medicine.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Meetings & relationships',
      goal: 'Build relationships and express first impressions.',
      vocabulary: [
        ['만남', 'meeting, encounter'],
        ['인상', 'impression'],
        ['친근하다', 'to be friendly'],
        ['어색하다', 'to be awkward'],
        ['대화', 'conversation'],
        ['공통점', 'common point'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 믿을 만한지 모르겠어요.', 'I don\'t know if that person is trustworthy.'],
            ['무엇을 해야 할지 고민이에요.', 'I am worried about what to do.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort or has value.',
          examples: [
            ['만날 만한 사람이에요.', 'He is a person worth meeting.'],
            ['읽을 만한 책이에요.', 'It is a book worth reading.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Problems & solutions',
      goal: 'Identify problems and propose solutions.',
      vocabulary: [
        ['문제', 'problem'],
        ['해결', 'solution'],
        ['원인', 'cause'],
        ['결과', 'result'],
        ['방법', 'method'],
        ['고민', 'worry'],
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
      title: 'Ewha 4 · TV & daily life',
      goal: 'Talk about media and daily routines.',
      vocabulary: [
        ['TV', 'television'],
        ['방송', 'broadcast'],
        ['드라마', 'drama'],
        ['뉴스', 'news'],
        ['시청', 'viewing'],
        ['취미', 'hobby'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적이 있다',
          gloss: 'to have done before',
          note: 'Indicates prior experience. Often used with ever/never questions.',
          examples: [
            ['한국에 간 적이 있어요.', 'I have been to Korea before.'],
            ['이 음식을 먹은 적이 없어요.', 'I have never eaten this food.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 것 같다',
          gloss: 'it seems, I think',
          note: 'Expresses a guess or impression based on what you see or feel.',
          examples: [
            ['비가 올 것 같아요.', 'It looks like it will rain.'],
            ['그 사람이 힘들어하는 것 같아요.', 'It seems that person is having a hard time.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Career & jobs',
      goal: 'Discuss career paths and job choices.',
      vocabulary: [
        ['진로', 'career path'],
        ['직업', 'occupation'],
        ['취업', 'employment'],
        ['면접', 'interview'],
        ['이력서', 'resume'],
        ['적성', 'aptitude'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐이다',
          gloss: 'only, nothing but',
          note: 'Emphasizes that something is limited to what is stated.',
          examples: [
            ['할 수 있는 건 이것뿐이에요.', 'This is all I can do.'],
            ['기다릴 뿐이에요.', 'I can only wait.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 테니(까)',
          gloss: 'since it is likely that',
          note: 'Expresses an assumption and gives a reason or instruction based on it.',
          examples: [
            ['비가 올 테니 우산을 가져가세요.', 'Since it will probably rain, take an umbrella.'],
            ['바쁘실텐데 죄송해요.', 'I am sorry, I know you are busy.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Travel & festivals',
      goal: 'Talk about travel and cultural festivals.',
      vocabulary: [
        ['여행', 'travel'],
        ['축제', 'festival'],
        ['관광', 'sightseeing'],
        ['명소', 'famous spot'],
        ['숙소', 'accommodation'],
        ['예매', 'reservation'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뻔하다',
          gloss: 'almost (did something)',
          note: 'Indicates that something nearly happened but did not.',
          examples: [
            ['넘어질 뻔했어요.', 'I almost fell.'],
            ['약을 안 먹었으면 큰일날 뻔했어요.', 'If I hadn\'t taken the medicine, it would have been serious.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['볼 만한 전시예요.', 'It is an exhibition worth seeing.'],
            ['갈 만한 곳이에요.', 'It is a place worth visiting.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Food & health',
      goal: 'Talk about food and health habits.',
      vocabulary: [
        ['음식', 'food'],
        ['건강', 'health'],
        ['영양', 'nutrition'],
        ['다이어트', 'diet'],
        ['체중', 'body weight'],
        ['습관', 'habit'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 수 있다 / 없다',
          gloss: 'can / cannot',
          note: 'Expresses ability or possibility. 수 있다 = can; 수 없다 = cannot.',
          examples: [
            ['한국어를 할 수 있어요.', 'I can speak Korean.'],
            ['그 음식을 먹을 수 없어요.', 'I cannot eat that food.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적이 있다',
          gloss: 'to have done before',
          note: 'Indicates prior experience.',
          examples: [
            ['이 음식을 먹은 적이 있어요.', 'I have eaten this food before.'],
            ['한국 음식을 만든 적이 없어요.', 'I have never made Korean food.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Holidays & celebrations',
      goal: 'Talk about holidays and traditional events.',
      vocabulary: [
        ['명절', 'holiday, festive season'],
        ['설날', 'Lunar New Year'],
        ['추석', 'Chuseok'],
        ['기념일', 'anniversary'],
        ['전통', 'tradition'],
        ['의례', 'ceremony'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적에',
          gloss: 'when (at the time that)',
          note: 'Refers to a past time. Often used with childhood or past experiences.',
          examples: [
            ['어렸을 적에 한국에 살았어요.', 'I lived in Korea when I was young.'],
            ['학생일 적에 여행을 많이 다녔어요.', 'I traveled a lot when I was a student.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['힘들었을 뿐만 아니라 외로웠어요.', 'It was not only hard but also lonely.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Marriage',
      goal: 'Talk about marriage and family formation.',
      vocabulary: [
        ['결혼', 'marriage'],
        ['신랑', 'groom'],
        ['신부', 'bride'],
        ['약혼', 'engagement'],
        ['웨딩', 'wedding'],
        ['부부', 'married couple'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 언제 결혼할지 모르겠어요.', 'I don\'t know when that person will marry.'],
            ['무엇을 선물해야 할지 고민이에요.', 'I am worried about what to give as a gift.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['축하할 만한 일이에요.', 'It is an event worth celebrating.'],
            ['기다릴 만한 가치가 있어요.', 'It is worth waiting for.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Neighbors & community',
      goal: 'Talk about neighbors and community life.',
      vocabulary: [
        ['이웃', 'neighbor'],
        ['공동체', 'community'],
        ['봉사', 'volunteer service'],
        ['협력', 'cooperation'],
        ['갈등', 'conflict'],
        ['소통', 'communication'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact.',
          examples: [
            ['그 사람이 믿을 수 있는지 모르겠어요.', 'I don\'t know if that person is trustworthy.'],
            ['무엇을 해야 할지 고민이에요.', 'I am worried about what to do.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 알다',
          gloss: 'I know whether',
          note: 'Expresses knowing a fact.',
          examples: [
            ['그 사람이 믿을 수 있는지 알아요.', 'I know if that person is trustworthy.'],
            ['무엇을 해야 할지 알아요.', 'I know what to do.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 4 · Modern society',
      goal: 'Discuss modern social issues.',
      vocabulary: [
        ['현대 사회', 'modern society'],
        ['문제', 'problem'],
        ['변화', 'change'],
        ['경쟁', 'competition'],
        ['스트레스', 'stress'],
        ['해결책', 'solution'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐이다',
          gloss: 'only, nothing but',
          note: 'Emphasizes that something is limited to what is stated.',
          examples: [
            ['할 수 있는 건 이것뿐이에요.', 'This is all I can do.'],
            ['기다릴 뿐이에요.', 'I can only wait.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 테니(까)',
          gloss: 'since it is likely that',
          note: 'Expresses an assumption and gives a reason based on it.',
          examples: [
            ['비가 올 테니 우산을 가져가세요.', 'Since it will probably rain, take an umbrella.'],
            ['바쁘실텐데 죄송해요.', 'I am sorry, I know you are busy.'],
          ],
        },
      ],
    },
  ],
}
