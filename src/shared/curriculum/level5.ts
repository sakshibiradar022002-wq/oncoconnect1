import type { Level } from './types'

// Level 5 — Advanced. Academic, professional and literary Korean: formal
// written style, nuanced modality, hanja families and a full TOPIK essay.
export const level5: Level = {
  level: 5,
  name: 'Advanced',
  topik: 'TOPIK II · Level 5–6',
  cefr: 'C1',
  vocabTarget: '6,000+ words',
  patterns: 416,
  weeks: '16–20 weeks',
  blurb: 'Read academic and literary Korean, present and debate, and write a 700-character essay.',
  units: [
    {
      title: 'Formal written style · 문어체',
      goal: 'Write like a report rather than a conversation.',
      vocabulary: [
        ['논문', 'academic paper'],
        ['연구', 'research'],
        ['분석', 'analysis'],
        ['대상', 'subject, target'],
        ['결과', 'result'],
        ['제시', 'presenting'],
      ],
      grammar: [
        {
          pattern: '-다 / -ㄴ다 / -는다',
          gloss: 'plain written declarative',
          note: 'The backbone of articles, reports and essays. Adjectives take 다, verbs take 는다 or ㄴ다.',
          examples: [
            ['이 연구는 세 가지를 분석한다.', 'This study analyses three things.'],
            ['결과는 명확하다.', 'The result is clear.'],
          ],
        },
        {
          pattern: '-(으)ㅁ nominalization',
          gloss: 'formal nouns from verbs',
          note: 'Used in headings and conclusions: 증가함을 보였다 is showed an increase.',
          examples: [
            ['매출이 증가하였음을 확인하였다.', 'It was confirmed that sales increased.'],
          ],
        },
        {
          pattern: '-바',
          gloss: 'the fact that (legal)',
          note: 'A formal noun clause found in contracts, notices and official statements.',
          examples: [
            ['아래와 같이 안내하는 바입니다.', 'We inform you as follows.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced concession & concession-contrast',
      goal: 'Concede a point while holding your position.',
      vocabulary: [
        ['양보', 'concession'],
        ['반박', 'rebuttal'],
        ['전제', 'premise'],
        ['주장', 'claim'],
        ['논지', 'line of argument'],
        ['타당성', 'validity'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ지라도',
          gloss: 'even if',
          note: 'A hypothetical concession, stronger and more literary than -아/어도.',
          examples: [
            ['어려울지라도 계속해야 합니다.', 'Even if it is difficult, we must continue.'],
          ],
        },
        {
          pattern: '-기는커녕 / -(으)나 마나',
          gloss: 'let alone / whether or not',
          note: 'The second is pointless to try: 물어보나 마나 is no need to ask.',
          examples: [
            ['칭찬은커녕 관심도 없었습니다.', 'Far from praise, there was not even interest.'],
          ],
        },
        {
          pattern: '-건만 / -(으)련만',
          gloss: 'and yet (literary)',
          note: 'A wistful contrast, common in literature and formal prose.',
          examples: [
            ['봄이 왔건만 아직 춥다.', 'Spring has come, and yet it is still cold.'],
          ],
        },
      ],
    },
    {
      title: 'Causative & passive in formal contexts',
      goal: 'Use Sino-Korean passive and causative patterns in academic text.',
      vocabulary: [
        ['경제적', 'economic'],
        ['사회적', 'social'],
        ['문화적', 'cultural'],
        ['피동', 'passive voice'],
        ['사동', 'causative voice'],
        ['영향력', 'influence'],
      ],
      grammar: [
        {
          pattern: '-되다 / -받다 / -당하다',
          gloss: 'Sino-Korean passives',
          note: 'Noun + 되다 is the default formal passive: 선택되다 is to be selected. 받다 marks receiving an action, 당하다 often a negative one.',
          examples: [
            ['이 정책은 많은 비판을 받았다.', 'This policy received a lot of criticism.'],
            ['그는 부당하게 해고당했다.', 'He was unfairly dismissed.'],
          ],
        },
        {
          pattern: '-롭다 / -하다 adjectives',
          gloss: 'word families',
          note: 'Sino-Korean roots build families: 경제 economy, 경제적 economic, 경제학 economics.',
          examples: [
            ['경제적 어려움이 사회적 문제로 이어졌다.', 'Economic hardship led to social problems.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced conditionals & concessive conditions',
      goal: 'Argue hypotheticals in a debate.',
      vocabulary: [
        ['가정', 'assumption'],
        ['전제', 'premise'],
        ['토론', 'debate'],
        ['쟁점', 'issue, point of contention'],
        ['합의', 'agreement'],
        ['대안', 'alternative'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ망정',
          gloss: 'even if it means',
          note: 'Choosing one sacrifice over another, with a strong written tone.',
          examples: [
            ['거짓말할망정 침묵하겠다.', 'I would rather stay silent than lie.'],
          ],
        },
        {
          pattern: '-(으)ㄹ진대',
          gloss: 'given that, if indeed',
          note: 'A literary premise that leads to an inevitable conclusion.',
          examples: [
            ['네가 그렇게 말할진대 믿을 수밖에 없다.', 'Given that you say so, I have no choice but to believe it.'],
          ],
        },
        {
          pattern: '-거든',
          gloss: 'if (literary)',
          note: 'Not the explanatory -거든요; this one is a conditional in poetry and formal prose.',
          examples: [
            ['비가 오거든 우산을 챙겨라.', 'If it rains, take an umbrella.'],
          ],
        },
      ],
    },
    {
      title: 'Quotation in academic writing',
      goal: 'Cite sources and report claims precisely.',
      vocabulary: [
        ['인용', 'citation'],
        ['밝히다', 'to state, reveal'],
        ['근거', 'grounds'],
        ['통계', 'statistics'],
        ['설문', 'questionnaire'],
        ['조사', 'survey'],
      ],
      grammar: [
        {
          pattern: '-고 밝혔다 / -고 주장했다',
          gloss: 'reported claims',
          note: 'The standard news and academic reporting pair. 밝히다 is neutral, 주장하다 marks a contested claim.',
          examples: [
            ['연구진은 결과가 유의미하다고 밝혔다.', 'The researchers stated the result was significant.'],
            ['전문가는 규제가 필요하다고 주장했다.', 'The expert argued that regulation is needed.'],
          ],
        },
        {
          pattern: '-에 따르면',
          gloss: 'according to',
          note: 'Sources data: 통계청에 따르면 according to the statistics office.',
          examples: [
            ['설문 조사에 따르면 70퍼센트가 찬성했다.', 'According to the survey, 70 percent were in favour.'],
          ],
        },
      ],
    },
    {
      title: 'Emphasis & rhetorical devices',
      goal: 'Persuade with emphasis rather than volume.',
      vocabulary: [
        ['강조', 'emphasis'],
        ['수사', 'rhetoric'],
        ['표현', 'expression'],
        ['설득', 'persuasion'],
        ['반복', 'repetition'],
        ['호소', 'appeal'],
      ],
      grammar: [
        {
          pattern: '-기 싫을 뿐더러',
          gloss: 'not only would not, but',
          note: 'Stacks two reasons, the second stronger.',
          examples: [
            ['듣기 싫을 뿐더러 시간도 없다.', 'I do not want to hear it, and I have no time either.'],
          ],
        },
        {
          pattern: '-는 셈 치다',
          gloss: 'count it as, pretend',
          note: 'Treats something as if it were the case.',
          examples: [
            ['내가 한번 더 늦었으니 밥을 산 셈 치자.', 'I was late once more, so let us call it bonding.'],
          ],
        },
        {
          pattern: '-ㄹ 뿐이다',
          gloss: 'there is only',
          note: 'A closing emphasis that narrows the point to one thing.',
          examples: [
            ['우리가 할 수 있는 일은 기다리는 것뿐이다.', 'The only thing we can do is wait.'],
          ],
        },
      ],
    },
    {
      title: 'Literary & poetic expressions',
      goal: 'Read a short story or poem and hear the sound of Korean.',
      vocabulary: [
        ['반짝반짝', 'twinkle, glitter'],
        ['살랑살랑', 'gently blowing, swaying'],
        ['두근두근', 'thump-thump, nervous heartbeat'],
        ['졸졸', 'trickling'],
        ['우당탕', 'crash, clatter'],
        ['그렁그렁', 'brimming with tears'],
      ],
      grammar: [
        {
          pattern: '-노라 / -ㄹ쏘냐',
          gloss: 'archaic endings',
          note: 'Appear in poetry and historical drama; recognise them rather than produce them.',
          examples: [
            ['나는 노래하노라.', 'I sing (literary).'],
          ],
        },
        {
          pattern: '의성어 / 의태어',
          gloss: 'sound and manner words',
          note: 'Korean uses far more mimetic words than English. They often take -거리다 or -하다.',
          examples: [
            ['별이 반짝반짝 빛난다.', 'The stars twinkle.'],
            ['바람이 살랑살랑 분다.', 'The wind blows gently.'],
          ],
        },
      ],
    },
    {
      title: 'Business & professional Korean',
      goal: 'Write a business email and take meeting minutes.',
      vocabulary: [
        ['계약', 'contract'],
        ['협상', 'negotiation'],
        ['거래', 'transaction'],
        ['이익', 'profit'],
        ['손해', 'loss'],
        ['보고서', 'report'],
        ['회의록', 'meeting minutes'],
      ],
      grammar: [
        {
          pattern: 'Business email format',
          gloss: 'greeting, body, closing',
          note: 'Open with 안녕하십니까, name the matter, close with 검토 부탁드립니다 and a signature block.',
          examples: [
            ['자료를 첨부하여 보내드립니다. 검토 부탁드립니다.', 'I am sending the materials attached. Please review them.'],
          ],
        },
        {
          pattern: '-하오 / -(으)오체',
          gloss: 'traditional formal register',
          note: 'Still used in some corporate and literary settings; recognisable but rarely produced by learners.',
          examples: [
            ['그 일은 제가 하겠소.', 'I will do that work (older formal).'],
          ],
        },
      ],
    },
    {
      title: 'Advanced nominalization & clause stacking',
      goal: 'Read long academic sentences by finding the spine.',
      vocabulary: [
        ['구조', 'structure'],
        ['절', 'clause'],
        ['문장', 'sentence'],
        ['논리', 'logic'],
        ['일관성', 'consistency'],
        ['생략', 'omission'],
      ],
      grammar: [
        {
          pattern: '-(으)ㅁ에도',
          gloss: 'despite the fact that',
          note: 'Formal concession built on a nominalised clause.',
          examples: [
            ['많은 노력에도 불구하고 실패하였다.', 'It failed despite much effort.'],
          ],
        },
        {
          pattern: '-기에 망정이지',
          gloss: 'it is just as well that',
          note: 'Marks a lucky escape: a worse outcome was avoided.',
          examples: [
            ['미리 예약했기에 망정이지 못 갔을 것이다.', 'It is just as well we booked ahead, or we would not have gone.'],
          ],
        },
        {
          pattern: 'Long-sentence strategy',
          gloss: 'find the final verb',
          note: 'Korean puts the main verb last. Read backwards to the predicate, then unpack each modifier.',
          examples: [
            ['정부가 발표한 정책이 시장에 미친 영향은 예상보다 컸다.', 'The effect of the policy announced by the government on the market was larger than expected.'],
          ],
        },
      ],
    },
    {
      title: 'Nuanced modality',
      goal: 'Tell apart patterns that look almost identical.',
      vocabulary: [
        ['뉘앙스', 'nuance'],
        ['차이', 'difference'],
        ['가능성', 'possibility'],
        ['추측', 'guess'],
        ['당위성', 'justification'],
        ['한계', 'limit'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ 법하다 vs -(으)ㄹ 만하다',
          gloss: 'plausible vs worth doing',
          note: '법하다 is an inference about likelihood; 만하다 is a judgement of value.',
          examples: [
            ['그럴 법한 일이다.', 'That is the sort of thing that happens.'],
            ['읽을 만한 책이다.', 'It is a book worth reading.'],
          ],
        },
        {
          pattern: '-기 십상이다 / -기 일쑤다',
          gloss: 'liable to',
          note: '십상 is a near-certain bad outcome; 일쑤 is something that happens all too often.',
          examples: [
            ['서두르다가는 다치기 일쑤다.', 'If you rush, you will keep getting hurt.'],
          ],
        },
      ],
    },
    {
      title: 'Korean culture & history',
      goal: 'Follow a documentary on history, art and tradition.',
      vocabulary: [
        ['역사', 'history'],
        ['전통', 'tradition'],
        ['문화재', 'cultural heritage'],
        ['왕', 'king'],
        ['조선', 'the Joseon dynasty'],
        ['예술', 'art'],
      ],
      grammar: [
        {
          pattern: '-을 비롯한',
          gloss: 'including',
          note: 'Modifies a noun with a representative example.',
          examples: [
            ['한글을 비롯한 문화유산을 보존해야 한다.', 'We must preserve cultural heritage including Hangul.'],
          ],
        },
        {
          pattern: 'Historical narration',
          gloss: 'past in formal written style',
          note: 'History writing uses 았/었 in the plain -다 style: 세워졌다, 이어졌다.',
          examples: [
            ['조선은 1392년에 세워졌다.', 'Joseon was founded in 1392.'],
          ],
        },
      ],
    },
    {
      title: 'Advanced essay writing',
      goal: 'Write a 700-character TOPIK essay on environmental policy.',
      vocabulary: [
        ['논제', 'essay topic'],
        ['입장', 'position'],
        ['사례', 'case'],
        ['대책', 'countermeasure'],
        ['지속가능', 'sustainability'],
        ['설득', 'persuasion'],
      ],
      grammar: [
        {
          pattern: 'Full TOPIK essay structure',
          gloss: 'four paragraphs',
          note: 'Introduction with the topic and your position, two body paragraphs with reasons and examples, a conclusion that restates the position.',
          examples: [
            ['환경 문제는 더 이상 미룰 수 없는 과제이다.', 'Environmental problems are a task that can no longer be postponed.'],
            ['따라서 정부와 기업이 함께 노력해야 한다.', 'Therefore government and business must work together.'],
          ],
        },
        {
          pattern: 'Logical connectors',
          gloss: '그러므로, 따라서, 즉',
          note: 'Formal connectors signal the logic; use one per paragraph, not in every sentence.',
          examples: [
            ['즉, 개인의 실천이 곧 사회적 변화이다.', 'In other words, individual practice is social change.'],
          ],
        },
      ],
    },
    {
      title: 'Idioms, proverbs & hanja families',
      goal: 'Expand vocabulary through Sino-Korean roots.',
      vocabulary: [
        ['인구', 'population (인 = person)'],
        ['민족', 'ethnic group (민 = people)'],
        ['사회', 'society (사 = collective)'],
        ['문화', 'culture (문 = writing)'],
        ['경제', 'economy (경 = manage)'],
        ['정치', 'politics (정 = govern)'],
      ],
      grammar: [
        {
          pattern: 'Hanja roots',
          gloss: 'one character, many words',
          note: 'Learning 200 common characters unlocks thousands of words: 인 (person) gives 인구, 인간, 인사, 개인.',
          examples: [
            ['인구가 줄어드는 사회적 문제가 생겼다.', 'A social problem of a shrinking population has arisen.'],
          ],
        },
        {
          pattern: 'Idiom-rich editorial',
          gloss: 'reading strategy',
          note: 'Idioms in editorials carry the argument. Recognise the four characters, then read the sentence as a comment on them.',
          examples: [
            ['새옹지마라고, 결과는 아무도 모른다.', 'As they say, a blessing can turn: nobody knows the outcome.'],
          ],
        },
      ],
    },
    {
      title: 'Fast listening · news & panels',
      goal: 'Follow unscripted native-speed discussion.',
      vocabulary: [
        ['진행자', 'host, moderator'],
        ['패널', 'panel member'],
        ['발언', 'remark'],
        ['토론', 'debate'],
        ['보도', 'news report'],
        ['현장', 'the scene, on site'],
      ],
      grammar: [
        {
          pattern: 'News bulletin style',
          gloss: '-ㅂ니다 and plain -다',
          note: 'Headlines use noun phrases; the report body uses -ㅂ니다 or plain -다 with reported claims.',
          examples: [
            ['정부가 대책을 발표했습니다.', 'The government announced measures.'],
          ],
        },
        {
          pattern: 'Panel discussion markers',
          gloss: 'turn-taking phrases',
          note: '진행자 turns: 말씀해 주시죠, 어떻게 보십니까? Panellists hedge with -다고 봅니다.',
          examples: [
            ['저는 그렇게 보지 않습니다.', 'I do not see it that way.'],
          ],
        },
      ],
    },
    {
      title: 'Speaking · presentations & debate',
      goal: 'Give a three-minute presentation and disagree politely.',
      vocabulary: [
        ['발표', 'presentation'],
        ['요약', 'summary'],
        ['청중', 'audience'],
        ['질의응답', 'Q&A'],
        ['근거', 'evidence'],
        ['반론', 'counter-argument'],
      ],
      grammar: [
        {
          pattern: 'Presentation openers and closers',
          gloss: 'framing a talk',
          note: 'Open with 오늘은 …에 대해 말씀드리겠습니다; close with 이상으로 발표를 마치겠습니다.',
          examples: [
            ['오늘은 한국의 교육 제도에 대해 말씀드리겠습니다.', 'Today I will talk about the Korean education system.'],
            ['이상으로 발표를 마치겠습니다. 감사합니다.', 'That concludes my presentation. Thank you.'],
          ],
        },
        {
          pattern: 'Polite disagreement',
          gloss: '-다고 생각합니다, 다만',
          note: 'Concede then differ: 말씀도 일리가 있지만…',
          examples: [
            ['그 의견도 일리가 있지만 다른 문제가 있습니다.', 'That opinion has merit, but there is another problem.'],
          ],
        },
      ],
    },
    {
      title: 'Level 5 review & TOPIK II Level 5–6 mock',
      goal: 'Review all 416 patterns and 6,000 words, then sit the final mock (230+/300).',
      vocabulary: [
        ['문어체', 'written style'],
        ['수사', 'rhetoric'],
        ['한자어', 'Sino-Korean vocabulary'],
        ['관용구', 'idiomatic phrase'],
        ['논술', 'discursive writing'],
        ['발표', 'presentation'],
      ],
      grammar: [
        {
          pattern: 'The whole course in one sentence',
          gloss: 'stack, nominalise, attribute',
          note: 'Advanced Korean is built by stacking: a quote inside a modifier inside a nominalised clause, finished by one formal predicate.',
          examples: [
            ['정부가 발표한 바에 따르면 경제가 회복되었다고 한다.', 'According to what the government announced, the economy has reportedly recovered.'],
          ],
        },
      ],
    },
    {
      title: 'Grammar clinic · argument & nuance',
      goal: 'Build the connective patterns an essay or a debate needs.',
      vocabulary: [
        ['수요', 'demand', 'mid'],
        ['공사', 'construction work', 'mid'],
        ['긴장', 'tension, nerves', 'mid'],
        ['후회', 'regret', 'mid'],
        ['정책', 'policy', 'mid'],
        ['몰두하다', 'to be absorbed in', 'low'],
        ['떠들다', 'to chatter, to make noise', 'mid'],
        ['미루다', 'to postpone', 'mid'],
      ],
      grammar: [
        {
          pattern: '-고자',
          gloss: 'in order to (formal, written)',
          note: 'The written cousin of -(으)려고. It takes no tense and pairs with -합니다 or -한다: 늘리고자 정책을 바꿨다.',
          examples: [
            ['회의에서 이 문제를 논의하고자 합니다.', 'I would like to discuss this issue at the meeting.'],
            ['정부는 일자리를 늘리고자 정책을 바꿨다.', 'The government changed policy in order to create jobs.'],
          ],
        },
        {
          pattern: '-는가 하면',
          gloss: 'on one hand … on the other',
          note: 'Presents two contrasting groups or cases in the same sentence, common in reports and essays.',
          examples: [
            ['어떤 사람은 좋아하는가 하면 어떤 사람은 싫어한다.', 'Some people like it, while others dislike it.'],
            ['값이 오르는가 하면 내리는 경우도 있다.', 'Prices rise, and in other cases fall.'],
          ],
        },
        {
          pattern: '-는 데 반해',
          gloss: 'in contrast to',
          note: 'Sets up a direct opposition between two measured facts. Adjectives take -(으)ㄴ 데 반해.',
          examples: [
            ['수요는 늘어난 데 반해 공급은 그대로였다.', 'Demand grew, in contrast to supply, which stayed the same.'],
            ['그는 말은 많은 데 반해 행동은 적다.', 'He talks a lot, in contrast to how little he acts.'],
          ],
        },
        {
          pattern: '-(으)ㄴ 나머지',
          gloss: 'because of an excess of',
          note: 'An extreme state causing an unintended result, usually negative: 긴장한 나머지 말을 잊었다.',
          examples: [
            ['너무 긴장한 나머지 말을 잊어버렸다.', 'I was so nervous that I forgot what to say.'],
            ['그 일에 몰두한 나머지 밥도 못 먹었다.', 'I was so absorbed in the work that I could not even eat.'],
          ],
        },
        {
          pattern: '-지 않고서는',
          gloss: 'without doing …, it is impossible',
          note: 'Always paired with a negative result: -지 않고서는 … 수 없다. It names a necessary condition.',
          examples: [
            ['노력하지 않고서는 성공할 수 없다.', 'You cannot succeed without effort.'],
            ['이 약을 먹지 않고서는 나을 수 없어요.', 'You cannot get better without taking this medicine.'],
          ],
        },
        {
          pattern: '-는 통에',
          gloss: 'because of (a disturbance)',
          note: 'A commotion or nuisance in the first clause causes the result. It never takes a positive cause.',
          examples: [
            ['옆집 공사 소리 때문에 잠을 못 잔 통에 지각했다.', 'I was late because construction next door kept me awake.'],
            ['아이들이 떠드는 통에 전화 통화를 못 했다.', 'I could not talk on the phone because the children were making a racket.'],
          ],
        },
        {
          pattern: '-기로서니',
          gloss: 'even granting that …',
          note: 'Concedes a fact and rejects the conclusion drawn from it, usually in a rhetorical question.',
          examples: [
            ['아무리 바쁘기로서니 밥은 먹어야지요.', 'However busy you may be, you still have to eat.'],
            ['그가 잘못했기로서니 그렇게 화낼 일인가요?', 'Granted he was wrong, is that a reason to get so angry?'],
          ],
        },
        {
          pattern: '-는 둥 마는 둥',
          gloss: 'half-heartedly',
          note: 'Repeats the same verb around 둥 … 둥 to say an action is barely done or done without care.',
          examples: [
            ['그는 대답을 하는 둥 마는 둥 했다.', 'He answered only half-heartedly.'],
            ['요즘은 밥을 먹는 둥 마는 둥 한다.', 'These days I barely eat.'],
          ],
        },
        {
          pattern: '-는 이상',
          gloss: 'now that, since (a fact holds)',
          note: 'A condition already accepted as true, followed by an obligation or conclusion: 약속한 이상 지켜야 한다.',
          examples: [
            ['약속한 이상 지켜야 한다.', 'Since you promised, you must keep it.'],
            ['시작한 이상 끝까지 해 봅시다.', 'Now that we have started, let us see it through.'],
          ],
        },
        {
          pattern: '-는 마당에',
          gloss: 'now that things have come to this',
          note: 'An irreversible situation that makes the second clause pointless or necessary: 그만둔 마당에 후회해 봤자.',
          examples: [
            ['회사를 그만둔 마당에 후회해 봤자 소용없다.', 'Now that I have quit the company, regretting it is pointless.'],
            ['이렇게 된 마당에 책임을 미룰 수 없다.', 'Now that it has come to this, we cannot put off responsibility.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Language & life',
      goal: 'Discuss language and its role in life.',
      vocabulary: [
        ['언어', 'language'],
        ['의사소통', 'communication'],
        ['표현', 'expression'],
        ['번역', 'translation'],
        ['방언', 'dialect'],
        ['외국어', 'foreign language'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄴ/는/(으)ㄹ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['한국어를 배울 뿐만 아니라 문화도 이해해요.', 'I not only learn Korean but also understand the culture.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Modern people & health',
      goal: 'Discuss modern health issues.',
      vocabulary: [
        ['현대인', 'modern person'],
        ['스트레스', 'stress'],
        ['우울증', 'depression'],
        ['운동', 'exercise'],
        ['식습관', 'eating habits'],
        ['정신 건강', 'mental health'],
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
    {
      title: 'Ewha 5 · History & figures',
      goal: 'Talk about history and historical figures.',
      vocabulary: [
        ['역사', 'history'],
        ['인물', 'figure, person'],
        ['왕', 'king'],
        ['독립', 'independence'],
        ['운동', 'movement'],
        ['유산', 'heritage'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적에',
          gloss: 'when (at the time that)',
          note: 'Refers to a past time.',
          examples: [
            ['어렸을 적에 한국에 살았어요.', 'I lived in Korea when I was young.'],
            ['학생일 적에 여행을 많이 다녔어요.', 'I traveled a lot when I was a student.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뻔하다',
          gloss: 'almost (did something)',
          note: 'Indicates that something nearly happened but did not.',
          examples: [
            ['넘어질 뻔했어요.', 'I almost fell.'],
            ['큰일날 뻔했어요.', 'It almost became a big problem.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Science & technology',
      goal: 'Discuss science and technology.',
      vocabulary: [
        ['과학', 'science'],
        ['기술', 'technology'],
        ['발명', 'invention'],
        ['연구', 'research'],
        ['혁신', 'innovation'],
        ['디지털', 'digital'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 수 있다 / 없다',
          gloss: 'can / cannot',
          note: 'Expresses ability or possibility.',
          examples: [
            ['이 기술을 사용할 수 있어요.', 'We can use this technology.'],
            ['그 문제를 해결할 수 없어요.', 'We cannot solve that problem.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['연구할 만한 주제예요.', 'It is a topic worth researching.'],
            ['배울 만한 기술이에요.', 'It is a skill worth learning.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Modern society & individual',
      goal: 'Discuss the individual in modern society.',
      vocabulary: [
        ['개인', 'individual'],
        ['사회', 'society'],
        ['권리', 'right'],
        ['의무', 'duty'],
        ['자유', 'freedom'],
        ['책임', 'responsibility'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['힘들었을 뿐만 아니라 외로웠어요.', 'It was not only hard but also lonely.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Culture & symbols',
      goal: 'Talk about culture and symbols.',
      vocabulary: [
        ['문화', 'culture'],
        ['상징', 'symbol'],
        ['전통', 'tradition'],
        ['세시풍속', 'seasonal customs'],
        ['의례', 'ceremony'],
        ['유산', 'heritage'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적에',
          gloss: 'when (at the time that)',
          note: 'Refers to a past time.',
          examples: [
            ['어렸을 적에 한국에 살았어요.', 'I lived in Korea when I was young.'],
            ['학생일 적에 여행을 많이 다녔어요.', 'I traveled a lot when I was a student.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐이다',
          gloss: 'only, nothing but',
          note: 'Emphasizes that something is limited to what is stated.',
          examples: [
            ['할 수 있는 건 이것뿐이에요.', 'This is all I can do.'],
            ['기다릴 뿐이에요.', 'I can only wait.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Nature & environment',
      goal: 'Discuss nature and environmental issues.',
      vocabulary: [
        ['자연', 'nature'],
        ['환경', 'environment'],
        ['오염', 'pollution'],
        ['보호', 'protection'],
        ['자원', 'resource'],
        ['지구', 'Earth'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뻔하다',
          gloss: 'almost (did something)',
          note: 'Indicates that something nearly happened but did not.',
          examples: [
            ['넘어질 뻔했어요.', 'I almost fell.'],
            ['큰일날 뻔했어요.', 'It almost became a big problem.'],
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
    {
      title: 'Ewha 5 · Media & society',
      goal: 'Discuss media and its social impact.',
      vocabulary: [
        ['매체', 'media'],
        ['사회', 'society'],
        ['영향', 'influence'],
        ['정보', 'information'],
        ['소통', 'communication'],
        ['여론', 'public opinion'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['볼 만한 뉴스예요.', 'It is news worth watching.'],
            ['읽을 만한 기사예요.', 'It is an article worth reading.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Economy & consumer life',
      goal: 'Talk about economy and consumption.',
      vocabulary: [
        ['경제', 'economy'],
        ['소비', 'consumption'],
        ['물가', 'prices'],
        ['저축', 'savings'],
        ['투자', 'investment'],
        ['예산', 'budget'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 수 있다 / 없다',
          gloss: 'can / cannot',
          note: 'Expresses ability or possibility.',
          examples: [
            ['돈을 절약할 수 있어요.', 'We can save money.'],
            ['그 물건을 살 수 없어요.', 'We cannot buy that item.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 알다',
          gloss: 'I know whether',
          note: 'Expresses knowing a fact.',
          examples: [
            ['그 사람이 올지 알아요.', 'I know whether that person will come.'],
            ['어디에 있는지 알아요.', 'I know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 5 · Art & literature',
      goal: 'Discuss art and literature.',
      vocabulary: [
        ['예술', 'art'],
        ['문학', 'literature'],
        ['작품', 'work (of art)'],
        ['감상', 'appreciation'],
        ['창작', 'creation'],
        ['표현', 'expression'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['볼 만한 작품이에요.', 'It is a work worth seeing.'],
            ['읽을 만한 소설이에요.', 'It is a novel worth reading.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['무엇을 읽어야 할지 고민이에요.', 'I am worried about what to read.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Individual & society',
      goal: 'Discuss the individual in society.',
      vocabulary: [
        ['개인', 'individual'],
        ['사회', 'society'],
        ['공동체', 'community'],
        ['권리', 'right'],
        ['의무', 'duty'],
        ['책임', 'responsibility'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['힘들었을 뿐만 아니라 외로웠어요.', 'It was not only hard but also lonely.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Creative thinking',
      goal: 'Discuss creative thinking and innovation.',
      vocabulary: [
        ['창의성', 'creativity'],
        ['사고', 'thinking'],
        ['발상', 'idea'],
        ['혁신', 'innovation'],
        ['문제 해결', 'problem solving'],
        ['상상력', 'imagination'],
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
    {
      title: 'Ewha 6 · Korean taste & style',
      goal: 'Talk about Korean aesthetics and taste.',
      vocabulary: [
        ['맛', 'taste'],
        ['멋', 'style, elegance'],
        ['미', 'beauty'],
        ['전통', 'tradition'],
        ['감각', 'sense'],
        ['조화', 'harmony'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적에',
          gloss: 'when (at the time that)',
          note: 'Refers to a past time.',
          examples: [
            ['어렸을 적에 한국에 살았어요.', 'I lived in Korea when I was young.'],
            ['학생일 적에 여행을 많이 다녔어요.', 'I traveled a lot when I was a student.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뻔하다',
          gloss: 'almost (did something)',
          note: 'Indicates that something nearly happened but did not.',
          examples: [
            ['넘어질 뻔했어요.', 'I almost fell.'],
            ['큰일날 뻔했어요.', 'It almost became a big problem.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · School & education',
      goal: 'Discuss education and schooling.',
      vocabulary: [
        ['교육', 'education'],
        ['학교', 'school'],
        ['학생', 'student'],
        ['교사', 'teacher'],
        ['입시', 'entrance exam'],
        ['학력', 'academic background'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 수 있다 / 없다',
          gloss: 'can / cannot',
          note: 'Expresses ability or possibility.',
          examples: [
            ['이 문제를 해결할 수 있어요.', 'We can solve this problem.'],
            ['그 시험을 통과할 수 없어요.', 'We cannot pass that exam.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['배울 만한 과목이에요.', 'It is a subject worth learning.'],
            ['들어볼 만한 강의예요.', 'It is a lecture worth listening to.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Korean language & writing',
      goal: 'Discuss the Korean language and writing.',
      vocabulary: [
        ['한글', 'Hangeul'],
        ['문자', 'characters'],
        ['언어', 'language'],
        ['표기', 'notation'],
        ['철자', 'spelling'],
        ['표준어', 'standard language'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['한글은 아름다울 뿐만 아니라 과학적이에요.', 'Hangeul is not only beautiful but also scientific.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['무엇을 써야 할지 고민이에요.', 'I am worried about what to write.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Management strategy',
      goal: 'Discuss business strategy.',
      vocabulary: [
        ['경영', 'management'],
        ['전략', 'strategy'],
        ['기업', 'enterprise'],
        ['시장', 'market'],
        ['경쟁', 'competition'],
        ['수익', 'profit'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 테니(까)',
          gloss: 'since it is likely that',
          note: 'Expresses an assumption and gives a reason based on it.',
          examples: [
            ['비가 올 테니 우산을 가져가세요.', 'Since it will probably rain, take an umbrella.'],
            ['바쁘실텐데 죄송해요.', 'I am sorry, I know you are busy.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['투자할 만한 가치가 있어요.', 'It is worth investing in.'],
            ['도전할 만한 목표예요.', 'It is a goal worth challenging.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Korean life',
      goal: 'Discuss Korean lifestyle.',
      vocabulary: [
        ['일생', 'lifetime'],
        ['생활', 'life, living'],
        ['습관', 'habit'],
        ['가치관', 'values'],
        ['세대', 'generation'],
        ['문화', 'culture'],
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
          pattern: '-(으)ㄹ/는/(으)ㄴ지 모르다',
          gloss: 'I don\'t know whether',
          note: 'Expresses not knowing a fact.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['어디에 있는지 몰라요.', 'I don\'t know where it is.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Environment & energy',
      goal: 'Discuss environment and energy issues.',
      vocabulary: [
        ['환경', 'environment'],
        ['에너지', 'energy'],
        ['자원', 'resource'],
        ['오염', 'pollution'],
        ['보존', 'conservation'],
        ['지속 가능', 'sustainable'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뻔하다',
          gloss: 'almost (did something)',
          note: 'Indicates that something nearly happened but did not.',
          examples: [
            ['넘어질 뻔했어요.', 'I almost fell.'],
            ['큰일날 뻔했어요.', 'It almost became a big problem.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['무엇을 해야 할지 고민이에요.', 'I am worried about what to do.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Housing & living',
      goal: 'Discuss housing and living conditions.',
      vocabulary: [
        ['주거', 'housing'],
        ['아파트', 'apartment'],
        ['전세', 'jeonse (key money)'],
        ['월세', 'monthly rent'],
        ['매매', 'purchase'],
        ['입주', 'move-in'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 적에',
          gloss: 'when (at the time that)',
          note: 'Refers to a past time.',
          examples: [
            ['어렸을 적에 한국에 살았어요.', 'I lived in Korea when I was young.'],
            ['학생일 적에 여행을 많이 다녔어요.', 'I traveled a lot when I was a student.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 만하다',
          gloss: 'to be worth doing',
          note: 'Indicates that something is worth the effort.',
          examples: [
            ['살 만한 집이에요.', 'It is a house worth living in.'],
            ['투자할 만한 가치가 있어요.', 'It is worth investing in.'],
          ],
        },
      ],
    },
    {
      title: 'Ewha 6 · Creation & art',
      goal: 'Discuss creation and artistic expression.',
      vocabulary: [
        ['창작', 'creation'],
        ['예술', 'art'],
        ['표현', 'expression'],
        ['감상', 'appreciation'],
        ['작품', 'work (of art)'],
        ['영감', 'inspiration'],
      ],
      grammar: [
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ 뿐만 아니라',
          gloss: 'not only ... but also',
          note: 'Connects two facts, emphasizing that the second adds to the first.',
          examples: [
            ['재미있을 뿐만 아니라 유익해요.', 'It is not only fun but also useful.'],
            ['아름다울 뿐만 아니라 의미도 있어요.', 'It is not only beautiful but also meaningful.'],
          ],
        },
        {
          pattern: '-(으)ㄹ/는/(으)ㄴ지',
          gloss: 'whether / if',
          note: 'Used in indirect questions and wondering about facts.',
          examples: [
            ['그 사람이 올지 모르겠어요.', 'I don\'t know if that person will come.'],
            ['무엇을 만들어야 할지 고민이에요.', 'I am worried about what to create.'],
          ],
        },
      ],
    },
  ],
}
