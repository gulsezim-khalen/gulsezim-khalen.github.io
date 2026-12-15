"""Speaking lessons for weeks 3–12, in the same format as Julie's Lesson 1 · Hometown."""
SRC_NOTE = "Questions based on topics reported by candidates from real IELTS Speaking tests (see ieltsliz.com and ielts-blog.com)."

def plan(pron):
    return dict(eyebrow="Lesson plan", title="Today you will", blocks=[("steps",[
        "Review and practise using topic-specific vocabulary", f"Practise pronunciation: {pron}", "Take a mock IELTS Speaking test"])])

def mock(p1a, p1b, card, says, explain, p3):
    return [
     dict(eyebrow="Mock test · Part 1", title="Part 1", blocks=[("cards",[(p1a[0],p1a[1]),(p1b[0],p1b[1])]),("p",f"<span class='small'>{SRC_NOTE}</span>")]),
     dict(eyebrow="Mock test · Part 2", title=card, blocks=[
        ("box","You should say:","<ul>"+"".join(f"<li>{s}</li>" for s in says)+f"</ul><p style='margin:0'>and {explain}</p>"),
        ("p","<span class='small'>1 minute to prepare · speak for 1–2 minutes · try to use at least 5 words from this lesson</span>")]),
     dict(eyebrow="Mock test · Part 3", title="Discussion questions", blocks=[("list",p3)]),
     dict(eyebrow="Last step", title="Feedback & reflection", dark=True, blocks=[("q","What are your key takeaways from today’s lesson?"),("p","Which 5 new words did you use today? Which pronunciation point do you want to work on this week?")]),
    ]

LESSONS = {}

# ---------- Lesson 2 · Week 3 · Home & Accommodation
LESSONS["home"] = dict(n=2, week=3, title="Home &amp; <em>Accommodation</em>", name="Home & Accommodation",
 lede="Talk about where you live, describe homes in detail and discuss housing problems — with clear word stress.", slides=[
 plan("word stress"),
 dict(eyebrow="Warm-up", title="My dream home in 60 seconds", blocks=[
   ("steps",["Close your eyes and imagine your dream home.","Where is it? What does it look like? Who lives there?","Talk about it for 60 seconds without stopping.","Your partner asks you two follow-up questions."]),
   ("box","Useful start","<p style='margin:0'>My dream home would be a spacious, light and airy flat on the outskirts of the city…</p>")]),
 dict(eyebrow="Vocabulary review", title="Odd one out", blocks=[
   ("p","Which word does not belong? Explain why in a full sentence."),
   ("steps",["spacious · airy · cramped · light","cozy · homely · dilapidated · feel at home","take out a mortgage · afford a house · own a property · move house","urban area · suburban area · on the outskirts of the city · studio apartment"]),
   ("p","<span class='small'>There can be more than one correct answer — what matters is your reason.</span>")]),
 dict(eyebrow="Vocabulary list", title="Describing your home", blocks=[("cards",[
   ("Type & size",["studio apartment","four-storey","spacious","cramped"]),
   ("How it feels",["light","airy","cozy","homely","feel at home"]),
   ("Facilities",["fully furnished","fully fitted kitchen","refurbished","energy-efficient"]),
   ("Location",["urban area","suburban area","on the outskirts of the city","commute"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Housing problems & solutions", blocks=[("cards",[
   ("Money",["take out a mortgage","afford a house","own a property","live from paycheck to paycheck","money down the drain","long-term investment"]),
   ("Problems",["face a housing shortage","live in poor conditions","dilapidated building","tackle homelessness"]),
   ("Government solutions",["provide affordable housing","government subsidies","allocate public funds for housing","enforce housing regulations","protect tenants' rights"])])]),
 dict(eyebrow="Pronunciation", title="Word stress", blocks=[
   ("p","In every English word one syllable is <b>stronger</b>: longer, louder and higher. If you stress the wrong syllable, the listener may not understand you — even if every sound is correct."),
   ("box","Listen and repeat — the stress is in CAPITALS","<ul><li>aPARTment · ACcommodation (ac-COM-mo-DA-tion: main stress on DA)</li><li>afFORDable · PROperty · MORTgage (the t is silent)</li><li>REfurbished → re-FUR-bished · SUBurb → su-BUR-ban</li><li>INvestment → in-VEST-ment · REgulations → re-gu-LA-tions</li></ul>"),
   ("p","Watch out: stress can move inside a word family — <b>PHO</b>tograph, pho<b>TO</b>graphy, photo<b>GRA</b>phic.")]),
 dict(eyebrow="Pronunciation practice", title="Find the stress", blocks=[
   ("steps",["Mark the stressed syllable: <i>comfortable · neighbourhood · environment · convenient · facilities</i>","Check with a dictionary (Cambridge or Oxford show stress with ˈ).","Say each word three times, then use it in a sentence about your home."]),
   ("box","Answers","<p style='margin:0'>COM-for-ta-ble (3 syllables, not 4!) · NEIGH-bour-hood · en-VI-ron-ment · con-VE-ni-ent · fa-CI-li-ties</p>")]),
 dict(eyebrow="IELTS Speaking Part 2", title="Plan your talk in 1 minute", blocks=[
   ("p","Don't write sentences — write <b>key words</b> for each bullet point, and add one word for a story or example."),
   ("flow",[("Where","location + type"),("Details","size, rooms, feeling"),("Story","one memory"),("Why","your feelings")]),
   ("p","Use your notes as a map: look at them, speak, move to the next point.")]),
 *mock(("Home",["Do you live in a house or a flat?","What is your favourite room in your home? Why?","Is there anything you would like to change about your home?","Do you plan to live there for a long time?"]),
       ("Neighbours",["Do you know your neighbours well?","How often do you see them?","What makes a good neighbour?","Have your neighbours ever helped you?"]),
       "Describe a house or apartment you would like to live in",
       ["where it would be","what it would look like","who you would like to live there with"],"explain why you would like to live there.",
       ["Is it better to rent or to buy a home? Why?","Why do many young people find it hard to buy a home today?","Should the government provide affordable housing for young people?","How have homes in your country changed over the last thirty years?","Do you think people will live in smaller homes in the future?"]),
]);

# ---------- Lesson 3 · Week 4 · Education & Work
LESSONS["education"] = dict(n=3, week=4, title="Education &amp; <em>Work</em>", name="Education & Work",
 lede="Speak about your studies, your job and your future career — and make your key ideas stand out with sentence stress.", slides=[
 plan("sentence stress"),
 dict(eyebrow="Warm-up", title="Find someone who…", blocks=[
   ("p","Ask each other questions and find someone who:"),
   ("steps",["has had a part-time job","prefers to learn at their own pace","has worked to a tight deadline this month","wants to work abroad","thinks two heads are better than one"]),
   ("p","<span class='small'>Ask one follow-up question every time: Why? When? How did it go?</span>")]),
 dict(eyebrow="Vocabulary review", title="Collocation match", blocks=[
   ("p","Match the verbs with the endings, then make a true sentence about yourself."),
   ("cards",[("Verbs",["gain","develop","stay competitive","maintain","bounce","benefit"]),("Endings",["…in the job market","…ideas off each other","…a study-life balance","…from feedback","…transferable skills","…knowledge"])])]),
 dict(eyebrow="Vocabulary list", title="Studying & skills", blocks=[("cards",[
   ("Learning",["gain knowledge","develop skills","develop well-rounded knowledge","expand my horizons","learn at my own pace","benefit from feedback"]),
   ("Skills",["digital literacy","develop transferable skills","improve communication skills","critical thinking skills"]),
   ("Problems",["lack of motivation","burnout from overstudying","overwhelmed with coursework","tight deadlines","lack of practical application"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Work & careers", blocks=[("cards",[
   ("A good job",["financial stability","develop professionally","flexible schedule","have flexible hours","positive working environment","rewarding"]),
   ("A bad job",["monotonous","manual labor","lack of recognition","decline in demand"]),
   ("Education system",["tailor the curriculum to individual needs","focus on strengths and interests","broaden students' horizons","question the relevance of certain subjects","take responsibility for my learning"])])]),
 dict(eyebrow="Pronunciation", title="Sentence stress", blocks=[
   ("p","In English we stress the <b>important words</b> (nouns, main verbs, adjectives, numbers) and say the small words (a, the, to, of, and) quickly. A flat voice where every word is equal sounds memorised."),
   ("box","Example","<p style='margin:0'>I'm a <b>STUDENT</b> at the <b>UNIVERSITY</b> of <b>MESSINA</b>, and I'm <b>STUDYING</b> <b>DATA SCIENCE</b>.</p>"),
   ("p","Change the stressed word and you change the meaning: <i>I <b>LIKE</b> my job</i> (but I don't love it) · <i>I like <b>MY</b> job</i> (not yours).")]),
 dict(eyebrow="Pronunciation practice", title="Stress the key words", blocks=[
   ("steps",["Underline the words you would stress: <i>The best thing about my job is the flexible schedule.</i>","Now answer: <i>Why did you choose your subject?</i> Record yourself.","Listen back: can you hear 3–4 strong words in each sentence?"]),
   ("box","Answer","<p style='margin:0'>The <b>BEST</b> thing about my <b>JOB</b> is the <b>FLEXible SCHEDule</b>.</p>")]),
 dict(eyebrow="IELTS Speaking Part 1", title="Work or study? Answer naturally", blocks=[
   ("p","“Do you work or are you a student?” is in almost every test. Don't just say “I'm a student”."),
   ("flow",[("Answer","what you do"),("Detail","where / what exactly"),("Feeling","what you think about it")]),
   ("box","Example","<p style='margin:0'>I'm a full-time student — I'm doing a master's in data science, which I really enjoy because it's relevant to my future goals.</p>")]),
 *mock(("Work or studies",["Do you work or are you a student?","Why did you choose that job / subject?","What is the most difficult part of it?","What would you like to do in the future?"]),
       ("Teachers",["Did you have a favourite teacher at school?","What makes a good teacher?","Would you like to be a teacher?","Do you prefer to study alone or with others?"]),
       "Describe a teacher who has influenced you",
       ["who this teacher was","what he or she taught you","what was special about this teacher"],"explain how this teacher influenced you.",
       ["What qualities make a good teacher today?","Is it better to learn online or in a classroom?","Should schools teach practical life skills such as managing money?","What kinds of jobs will be popular in the future?","Is a high salary the most important thing when choosing a job?"]),
]);


# ---------- Lesson 4 · Week 4 · People & Personality
LESSONS["people"] = dict(n=4, week=5, title="People &amp; <em>Personality</em>", name="People & Personality",
 lede="Describe people's character, talk about friends and relationships, and pronounce phrasal verbs naturally.", slides=[
 plan("stress in phrasal verbs"),
 dict(eyebrow="Warm-up", title="Three words about me", blocks=[
   ("steps",["Write three adjectives that describe you.","Your partner guesses which one is the most true.","Explain each word with a short example: <i>I'm quite stubborn — once I decide something, I never change my mind.</i>"]),
   ("p","<span class='small'>Then: which adjective would your best friend use to describe you?</span>")]),
 dict(eyebrow="Vocabulary review", title="Opposites race", blocks=[
   ("p","Say the opposite as fast as you can, then use one pair in a sentence about someone you know."),
   ("steps",["outgoing ↔ …","reliable ↔ …","generous ↔ …","mature ↔ …","open-minded ↔ …","blunt ↔ …"]),
   ("box","Answers","<p style='margin:0'>shy / reserved · unreliable · stingy · immature · narrow-minded · tactful</p>")]),
 dict(eyebrow="Vocabulary list", title="Personality adjectives", blocks=[("cards",[
   ("Positive",["outgoing","good fun","open-minded","reliable","easy-going","well-behaved","flexible","humble / modest","cheerful","self-assured","ambitious","empathetic","generous","mature","respectful","tactful / polite","calm / relaxed","assertive","charming","sensible","well-liked"]),
   ("Negative",["boring / dull","narrow-minded","unreliable","spoilt","stubborn","arrogant","moody","insecure","unambitious","cold","stingy","immature","oversensitive","nosy","blunt","egotistical","gullible","cynical"]),
   ("It depends",["shy","reserved","competitive","thick-skinned","anxious","eccentric","indecisive","clumsy","apprehensive","self-conscious"])])]),
 dict(eyebrow="Vocabulary list", title="Relationships: phrasal verbs", blocks=[("cards",[
   ("Good relationships",["hit it off","get on (with)","look up to","take after","grow up together","be in touch","get together (with)"]),
   ("Problems",["fall out (with)","make up (with)","grow apart"])]),
   ("box","Example","<p style='margin:0'>My best friend and I <b>hit it off</b> on the first day of school. We sometimes <b>fall out</b>, but we always <b>make up</b> quickly.</p>")]),
 dict(eyebrow="Pronunciation", title="Stress in phrasal verbs", blocks=[
   ("p","In phrasal verbs we usually stress the <b>particle</b> (the small word), not the verb. If you stress only the verb, it can sound like a different meaning."),
   ("box","Listen and repeat","<ul style='margin-bottom:0'><li>We fell <b>OUT</b> last year, but we made <b>UP</b>.</li><li>I really look <b>UP</b> to my grandfather.</li><li>We hit it <b>OFF</b> straight away.</li><li>I get <b>ON</b> with everyone in my family.</li></ul>"),
   ("p","With two particles, stress the first: <i>I look <b>UP</b> to him · I get <b>ON</b> with her.</i>")]),
 dict(eyebrow="Pronunciation practice", title="Adjective word stress", blocks=[
   ("p","Long adjectives are easy to mispronounce. Mark the stress, then check:"),
   ("steps",["ambitious · generous · empathetic · eccentric · reliable","sensible · cynical · egotistical · apprehensive · indecisive"]),
   ("box","Answers","<p style='margin:0'>am-BI-tious · GE-ne-rous · em-pa-THE-tic · ec-CEN-tric · re-LI-able · SEN-si-ble · CY-ni-cal · e-go-TIS-ti-cal · ap-pre-HEN-sive · in-de-CI-sive</p>")]),
 dict(eyebrow="IELTS Speaking Part 2", title="Describing a person: show, don't just tell", blocks=[
   ("p","Don't give a list of adjectives — give each adjective an <b>example</b> from real life."),
   ("flow",[("Adjective","She's really generous"),("Example","she always pays for coffee"),("Effect","which makes everyone feel welcome")]),
   ("p","Useful: <i>What I admire most about him is… · She's the kind of person who… · He's always been…</i>")]),
 *mock(("Friends",["Do you have a lot of friends?","How did you meet your best friend?","What do you usually do with your friends?","Is it easy to make new friends as an adult?"]),
       ("Personality",["How would you describe your personality?","Are you more similar to your mother or your father?","Do you prefer spending time alone or with other people?","Has your personality changed since you were a child?"]),
       "Describe a person you admire",
       ["who this person is","how you know him or her","what this person is like"],"explain why you admire him or her.",
       ["What personality qualities are important for a leader?","Is personality something we are born with, or does it develop over time?","Why do some friendships last a lifetime while others end?","Do people judge others too quickly by their appearance?","Is it better to have many friends or a few close ones?"]),
]);

# ---------- Lesson 5 · Week 5 · Travel & Tourism
LESSONS["travel"] = dict(n=5, week=6, title="Travel &amp; <em>Tourism</em>", name="Travel & Tourism",
 lede="Tell travel stories, describe places vividly and discuss the impact of tourism — with natural rising and falling intonation.", slides=[
 plan("intonation in questions and lists"),
 dict(eyebrow="Warm-up", title="Where in the world?", blocks=[
   ("steps",["Think of a place you have visited.","Give three clues — no names! (the weather, the food, a landmark)","We guess the place.","The person who guesses gives the next clues."]),
   ("box","Example clues","<ul style='margin-bottom:0'><li>It's famous for its breathtaking scenery and mountains.</li><li>The local cuisine includes a lot of meat and bread.</li><li>In peak season it's overcrowded with tourists.</li></ul>")]),
 dict(eyebrow="Vocabulary review", title="Just a minute", blocks=[
   ("steps",["Pick a phrase from the list.","Talk about it for one minute: a story, a memory or an opinion.","No long pauses, no repeating — if you stop, the next person continues!"]),
   ("p","Try: <i>off the beaten track · jet lag · tourist trap · a trip of a lifetime · culture shock</i>")]),
 dict(eyebrow="Vocabulary list", title="Planning & travelling", blocks=[("cards",[
   ("Planning",["destination","itinerary","book in advance","accommodation","package holiday","travel insurance","visa requirements"]),
   ("Getting there",["budget airline","long-haul flight","layover","jet lag","road trip","hit the road"]),
   ("Travel styles",["backpacking","travel on a budget","travel light","peak season","off-season"])])]),
 dict(eyebrow="Vocabulary list", title="Experiences", blocks=[("cards",[
   ("Places",["tourist attraction","historical landmark","seaside resort","picturesque","breathtaking scenery","off the beaten track"]),
   ("Doing things",["go sightseeing","explore","make the most of","immerse myself in the local culture","local cuisine","souvenir"]),
   ("Feelings",["get away from it all","recharge my batteries","broaden my horizons","wanderlust","a trip of a lifetime","culture shock","language barrier"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="The impact of tourism", blocks=[("cards",[
   ("Positive",["boost the local economy","create jobs","preserve cultural heritage","hospitable"]),
   ("Negative",["mass tourism","overcrowded","tourist trap","damage the environment","carbon footprint"]),
   ("Solutions",["sustainable tourism","eco-tourism"])])]),
 dict(eyebrow="Pronunciation", title="Intonation: up or down?", blocks=[
   ("p","Intonation is the music of your voice. A flat voice sounds bored or memorised; good intonation makes you sound natural and confident."),
   ("cards",[("Voice goes DOWN ↘",["statements: I went to Italy last summer ↘","Wh-questions: Where did you go ↘?","the LAST item of a list"]),("Voice goes UP ↗",["yes/no questions: Have you been there ↗?","items in a list before the last one","when you are not finished: When I arrived ↗, …"])]),
   ("box","Lists","<p style='margin:0'>We visited Rome ↗, Florence ↗, Venice ↗ and Milan ↘.</p>")]),
 dict(eyebrow="Pronunciation practice", title="Say it with the right music", blocks=[
   ("steps",["Read aloud: <i>I packed my passport ↗, my phone ↗, some snacks ↗ and a good book ↘.</i>","Make your own list: <i>The best things about travelling are…</i>","Ask your partner two questions — one yes/no ↗, one Wh- ↘ — and listen to the difference."])]),
 dict(eyebrow="IELTS Speaking Part 2", title="Tell it like a story", blocks=[
   ("p","Past-experience cue cards are the easiest to make interesting. Use a simple story shape:"),
   ("flow",[("Set the scene","when, where, who"),("What happened","2–3 events"),("A detail","something you saw / felt"),("Ending","why you remember it")]),
   ("p","Useful: <i>It was back in… · What I remember most is… · Looking back, …</i>")]),
 *mock(("Travel",["Do you like travelling?","Where did you go on your last holiday?","Do you prefer to travel alone or with others?","Where would you like to travel in the future?"]),
       ("Public transport",["What kind of transport do you usually use?","Is public transport good in your city?","Do you prefer buses or trains for long journeys?","How could public transport be improved?"]),
       "Describe a trip you took that you really enjoyed",
       ["where you went","who you went with","what you did there"],"explain why you enjoyed this trip so much.",
       ["Why do people like to travel to other countries?","What are the advantages and disadvantages of tourism for local people?","Is it better to travel with a tour group or independently?","How can governments protect tourist sites from damage?","Will people travel more or less in the future? Why?"]),
]);

# ---------- Lesson 5 · Week 6 · Money & Shopping
LESSONS["money"] = dict(n=6, week=7, title="Money &amp; <em>Shopping</em>", name="Money & Shopping",
 lede="Discuss spending, saving and shopping habits — and speak more clearly by grouping words into chunks.", slides=[
 plan("chunking and pausing"),
 dict(eyebrow="Warm-up", title="Spend or save?", blocks=[
   ("p","You have just received 1,000 euros. Decide quickly:"),
   ("steps",["Would you spend it, save it or invest it?","What exactly would you buy, or why would you save it?","Compare with your partner — who is more careful with money?"]),
   ("p","<span class='small'>Try to use: essentials · non-essentials · set aside money for a rainy day · make impulse purchases</span>")]),
 dict(eyebrow="Vocabulary review", title="Opposites & pairs", blocks=[
   ("p","Explain the difference between each pair in your own words."),
   ("steps",["to lend / to borrow","to live on / to live off","essentials / luxury items","material possessions / meaningful experiences","to earn / to inherit"])]),
 dict(eyebrow="Vocabulary list", title="Money verbs", blocks=[("cards",[
   ("Getting money",["to earn","to inherit","to raise (money)","to be worth"]),
   ("Using money",["to save","to waste","to invest (in something)","to spend money on something","can't afford","to cost","to charge (for something)"]),
   ("Borrowing",["to lend","to borrow","to owe","a loan","a mortgage","to pay sb back","to get into debt"]),
   ("Paying",["to pay in cash","to pay by credit card","to live off","to live on"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Shopping & society", blocks=[("cards",[
   ("Shopping habits",["essentials","non-essentials","luxury items","make impulse purchases","shopping as a leisure activity","boost their mood","dopamine hit","instant gratification","lack self-control"]),
   ("Influences",["constant exposure","persuasive techniques","rise of e-commerce","shop from the comfort of home","brand loyalty","social status","a symbol of success"]),
   ("Being sensible",["try to cut down on expenses","set aside money for a rainy day","develop financial literacy skills","understand the value of money","ensure financial security","invest it wisely","practical over fashionable"])])]),
 dict(eyebrow="Pronunciation", title="Chunking: speak in groups of words", blocks=[
   ("p","Fluent speakers don't speak word … by … word. They group words into <b>chunks</b> (meaning units) and make short pauses between them. Each chunk usually has one stressed word."),
   ("box","Example","<p style='margin:0'>I try to <b>SAVE</b> some money / every <b>MONTH</b> / because I want to <b>TRAVEL</b> / next <b>SUMMER</b>.</p>"),
   ("p","Collocations are natural chunks — say them as one word: <i>set-aside-money · make-impulse-purchases · can't-afford-it</i>.")]),
 dict(eyebrow="Pronunciation practice", title="Mark the chunks", blocks=[
   ("steps",["Put / where you would pause: <i>Nowadays many young people get into debt because they make impulse purchases online and can't afford to pay back their loans.</i>","Read it aloud with short pauses.","Answer: <i>Do you prefer to save money or spend it?</i> — speak in chunks."]),
   ("box","Answer","<p style='margin:0'>Nowadays / many young people get into debt / because they make impulse purchases online / and can't afford / to pay back their loans.</p>")]),
 dict(eyebrow="IELTS Speaking Part 3", title="Give a full answer", blocks=[
   ("p","Part 3 answers should be longer than Part 1. A simple formula:"),
   ("flow",[("Opinion","I'd say that…"),("Reason","This is mainly because…"),("Example","For instance, …"),("Result","As a result, …")]),
   ("box","Q: Why do people buy things they don't need?","<p style='margin:0'>I'd say that advertising is the main reason. This is mainly because of constant exposure to persuasive techniques online. For instance, influencers make luxury items look essential. As a result, many people make impulse purchases and later regret them.</p>")]),
 *mock(("Shopping",["Do you like shopping?","Do you prefer shopping online or in shops?","What was the last thing you bought?","Is there anything you want to buy in the near future?"]),
       ("Money",["Do you think it's important to save money?","Did you get pocket money as a child?","What do you usually spend most money on?","Is it easy to save money where you live?"]),
       "Describe something expensive that you bought recently",
       ["what it was","where you bought it","why you bought it"],"explain how you felt about buying it.",
       ["Why do some people spend a lot of money on brands?","Should children learn how to manage money at school?","Is online shopping better than shopping in stores?","Do you think people are more materialistic now than in the past?","Is it better to spend money on things or on experiences?"]),
]);

# ---------- Lesson 6 · Week 7 · Crime & Punishment
LESSONS["crime"] = dict(n=7, week=8, title="Crime &amp; <em>Punishment</em>", name="Crime & Punishment",
 lede="Discuss rules, laws, crime and punishment — and sound polite and balanced with fall-rise intonation.", slides=[
 plan("intonation for opinions and balanced answers"),
 dict(eyebrow="Warm-up", title="Is it a crime?", blocks=[
   ("p","Rate each action from 1 (not serious) to 5 (very serious). Then compare and explain."),
   ("steps",["crossing the road on a red light","downloading films illegally","not paying for a bus ticket","shoplifting a chocolate bar","driving after one glass of wine"])]),
 dict(eyebrow="Vocabulary review", title="Define it", blocks=[
   ("p","Explain each phrase in your own words and give an example:"),
   ("steps",["serve as a deterrent","get off lightly","peer pressure","cycle of crime","wrongful conviction"])]),
 dict(eyebrow="Vocabulary list", title="Crime & punishment", blocks=[("cards",[
   ("Causes",["peer pressure","opportunistic","lack of guidance","limited job prospects","address root causes of crime"]),
   ("Punishment",["strict penalty","serve as a deterrent","harsh prison environment","capital punishment","risk of wrongful conviction","get off lightly"]),
   ("After prison",["lack of rehabilitation programs","have difficulty reintegrating into society","cycle of crime","shun"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Preventing crime", blocks=[("cards",[
   ("Government",["implement rehabilitation programs","offer training programs","support reintegration into society","invest in youth programs","social benefits","alleviate poverty"]),
   ("Police & community",["on the beat","guidance"])])]),
 dict(eyebrow="Pronunciation", title="Fall-rise intonation: “it depends…”", blocks=[
   ("p","When you are not 100% sure, or there is a “but” coming, your voice goes <b>down and then up</b> ↘↗. It sounds polite, thoughtful and unfinished — perfect for Part 3."),
   ("box","Examples","<ul style='margin-bottom:0'><li>Well ↘↗, it depends.</li><li>In theory ↘↗, prison should be a deterrent, but…</li><li>Some people ↘↗ believe in strict penalties.</li></ul>"),
   ("p","Then finish with a clear fall ↘ on your real opinion: <i>…but personally, I think rehabilitation works better ↘.</i>")]),
 dict(eyebrow="Pronunciation practice", title="Balance your answer", blocks=[
   ("steps",["Read with fall-rise ↘↗ then fall ↘: <i>Strict punishments ↘↗ may reduce crime, but education ↘ is more effective.</i>","Answer with the same pattern: <i>Should young offenders go to prison?</i>","Partner: did the voice “wait” before the but?"])]),
 dict(eyebrow="IELTS Speaking Part 3", title="Buying time politely", blocks=[
   ("p","Difficult questions are normal in Part 3. Don't stay silent — use a phrase while you think:"),
   ("list",["That's an interesting question — I've never really thought about it before…","Well, it's hard to say, but I suppose…","There are a few ways to look at this…"]),
   ("p","<span class='small'>Use them once or twice — not before every answer.</span>")]),
 *mock(("Rules",["Were there many rules at your school?","Do you think rules are important?","Have you ever broken a rule?","What rules do you have at home?"]),
       ("Safety",["Do you feel safe in your city?","Is your area safer now than in the past?","What do you do to stay safe when you travel?","Do you think the police do a good job in your country?"]),
       "Describe a law or rule in your country that you think is important",
       ["what the law or rule is","how you know about it","who it affects"],"explain why you think it is important.",
       ["Why do some young people commit crimes?","Is prison the best punishment for criminals?","Should people who commit crimes get a second chance?","How can communities help reduce crime?","Do you think the media makes crime seem more common than it is?"]),
]);

# ---------- Lesson 7 · Week 8 · The Environment
LESSONS["environment"] = dict(n=8, week=9, title="The <em>Environment</em>", name="The Environment",
 lede="Talk about nature, environmental problems and solutions — and sound smoother with connected speech.", slides=[
 plan("connected speech (linking words)"),
 dict(eyebrow="Warm-up", title="Green or not?", blocks=[
   ("p","Stand up if it's TRUE for you. Then explain!"),
   ("steps",["I use a reusable water bottle.","I have taken a plane this year.","I sort my rubbish for recycling.","I walk or cycle to class.","I have bought something I didn't need this month."])]),
 dict(eyebrow="Vocabulary review", title="Problem → solution", blocks=[
   ("p","Match each problem with a solution and make one sentence:"),
   ("cards",[("Problems",["greenhouse gas emissions","single-use plastics","loss of biodiversity","lack of green spaces"]),("Solutions",["switch to renewable energy sources","minimise single-use plastics","impose fines on polluting industries","implement stricter environmental regulations"])])]),
 dict(eyebrow="Vocabulary list", title="Environmental problems", blocks=[("cards",[
   ("Climate",["global warming","greenhouse gas emissions","melting ice caps","rising sea levels"]),
   ("Nature",["loss of biodiversity","lack of green spaces"]),
   ("Who is to blame",["main contributor to pollution","emit greenhouse gases on a much larger scale","mislead the public with false advertising","dismiss the existence of climate change","deny scientific evidence","perceive environmental threats as remote or intangible"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Solutions", blocks=[("cards",[
   ("Individuals",["reduce one's carbon footprint","minimise single-use plastics","change lifestyle habits to be more eco-friendly","develop a sense of responsibility towards nature"]),
   ("Governments",["implement stricter environmental regulations","impose fines on polluting industries","invest in renewable energy","government intervention","top-down approach","raise public awareness about environmental issues"]),
   ("Global",["sign international agreements on climate change","exchange technology and resources globally","accelerate the transition to renewable energy","promote sustainable development","move towards a green economy"])])]),
 dict(eyebrow="Pronunciation", title="Connected speech: link your words", blocks=[
   ("p","In natural English, words are joined together. The most useful rule: when a word ends in a <b>consonant</b> and the next word starts with a <b>vowel</b>, join them."),
   ("box","Examples","<ul style='margin-bottom:0'><li>global‿warming → no link · but: carbon‿emissions → “carbo-nemissions”</li><li>an‿important‿issue → “a-nim-portan-tissue”</li><li>switch‿off‿all‿appliances</li><li>lack‿of‿green spaces → “la-kof”</li></ul>")]),
 dict(eyebrow="Pronunciation practice", title="Join the words", blocks=[
   ("steps",["Mark the links: <i>We should invest in renewable energy and cut out plastic.</i>","Read it slowly with links, then at normal speed.","Answer: <i>What do you do to protect the environment?</i>"]),
   ("box","Answer","<p style='margin:0'>We should‿invest‿in renewable‿energy‿and cut‿out plastic.</p>")]),
 dict(eyebrow="IELTS Speaking Part 3", title="Talk about who is responsible", blocks=[
   ("p","Many environment questions ask <b>who should act</b>. Compare two sides before your opinion:"),
   ("list",["While individuals can…, governments are the ones who…","On a personal level, … On a global level, …","Ultimately, I believe the main responsibility lies with…"])]),
 *mock(("Weather",["What's the weather like where you live?","What kind of weather do you like most?","Has the weather in your country changed in recent years?","Does the weather affect your mood?"]),
       ("Nature",["Do you like spending time in nature?","How often do you go to parks or the countryside?","Did you spend a lot of time outdoors as a child?","Are there enough green spaces in your city?"]),
       "Describe a place in your country that has been affected by pollution",
       ["where it is","what the place is like","what kind of pollution there is"],"explain what could be done to improve it.",
       ["What are the biggest environmental problems in your country?","Should individuals or governments be responsible for protecting the environment?","Do you think people will change their habits to help the environment?","Are big companies doing enough to reduce pollution?","How can schools teach children to care about nature?"]),
]);

# ---------- Lesson 8 · Week 9 · Hobbies, Sports & Health
LESSONS["hobbies"] = dict(n=9, week=10, title="Hobbies, Sports &amp; <em>Health</em>", name="Hobbies, Sports & Health",
 lede="Speak about free time, sport and a healthy lifestyle — and keep talking smoothly with discourse markers.", slides=[
 plan("rhythm and fluency with linking phrases"),
 dict(eyebrow="Warm-up", title="Guess my hobby", blocks=[
   ("steps",["Think of a hobby or sport.","Answer yes/no questions from the group (max 10).","Is it physically demanding? Do you do it alone? Do you need special equipment?"]),
   ("p","<span class='small'>Then say in 2–3 sentences why you enjoy it.</span>")]),
 dict(eyebrow="Vocabulary review", title="Hot seat", blocks=[("steps",["Choose a phrase from the vocabulary list.","Explain it without saying it.","The group guesses — one point for a correct guess!","Then switch roles."])]),
 dict(eyebrow="Vocabulary list", title="Hobbies & free time", blocks=[("cards",[
   ("Why we do hobbies",["unwind after a long day","relieve stress","outlet for stress","personal fulfillment","a sense of achievement","keep one's mind engaged","mentally stimulating"]),
   ("Types",["cognitively demanding","physically demanding","pursue a hobby","streaming services","interactive gaming"]),
   ("Changes",["shift towards screen-based activities","lose interest in","competing priorities","demanding schedule","work-life balance"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Sport & health", blocks=[("cards",[
   ("Benefits of sport",["foster team spirit","foster discipline","develop motor skills","boost self-esteem","emotional well-being"]),
   ("Healthy habits",["maintain a balanced diet","stay hydrated","get enough sleep","take preventive measures","prevention is better than cure","consult a doctor","take over-the-counter medicine"]),
   ("Unhealthy habits",["lead a sedentary lifestyle","glued to the screen","screen time","give in to temptation"]),
   ("Role models",["set a good example","in the spotlight","media exposure","provide incentives"])])]),
 dict(eyebrow="Fluency", title="Linking phrases keep you talking", blocks=[
   ("p","Fluency is 25% of your score. Short linking phrases give your answer rhythm and buy you a second to think — without long silences or “ummm”."),
   ("cards",[("Adding",["On top of that, …","What's more, …"]),("Contrasting",["Having said that, …","On the other hand, …"]),("Explaining",["The thing is, …","What I mean is, …"]),("Examples",["For instance, …","Take… for example."])])]),
 dict(eyebrow="Fluency practice", title="Keep it going", blocks=[
   ("steps",["Your partner says a hobby. Talk about it for 30 seconds.","Every time your partner claps, you must add a linking phrase and continue.","Swap. Who used the most different phrases?"])]),
 dict(eyebrow="IELTS Speaking Part 2", title="Speak for the full 2 minutes", blocks=[
   ("p","If you finish early, extend with these questions to yourself:"),
   ("list",["How did I start? Who taught me?","How has it changed over time?","What would I like to do next with it?","What would I say to someone who wants to start?"])]),
 *mock(("Free time",["What do you like to do in your free time?","Do you have more free time now than when you were a child?","Do you prefer to spend free time alone or with friends?","Is there a new hobby you'd like to try?"]),
       ("Sport",["Do you play any sports?","What sports are popular in your country?","Did you do sport at school?","Do you prefer watching or playing sports?"]),
       "Describe a hobby you enjoy doing",
       ["what the hobby is","when and how you started it","how often you do it"],"explain why you enjoy it.",
       ["Why do some people not have any hobbies?","Are children less active today than in the past? Why?","Should the government encourage people to do more sport?","Do famous athletes have a responsibility to be good role models?","How can people be encouraged to lead a healthier lifestyle?"]),
]);

# ---------- Lesson 9 · Week 10 · Technology & Social Media
LESSONS["technology"] = dict(n=10, week=11, title="Technology &amp; <em>Social Media</em>", name="Technology & Social Media",
 lede="Discuss phones, the internet, AI and social media — and use contrastive stress to compare ideas clearly.", slides=[
 plan("contrastive stress"),
 dict(eyebrow="Warm-up", title="Screen time confession", blocks=[
   ("steps",["Check your phone's screen time for yesterday (or guess).","Which app did you use the most?","Was it useful, fun or a waste of time?","Who in the group is the most glued to their phone?"])]),
 dict(eyebrow="Vocabulary review", title="Positive or negative?", blocks=[
   ("p","Put each phrase in a column and add one more of your own."),
   ("cards",[("Positive",["boost productivity and efficiency","networking opportunities","stay up to date with current events"]),("Negative",["shorten attention spans","spread misinformation","fear of missing out (FOMO)"])])]),
 dict(eyebrow="Vocabulary list", title="Technology in daily life", blocks=[("cards",[
   ("My phone",["rely heavily on my phone","glued to my phone","send instant messages","stay connected with friends and family","browse the web","for entertainment purposes"]),
   ("Work & study",["attend online meetings","remote learning","work from home","carry out tasks remotely","boost productivity and efficiency","automate repetitive tasks","online payments"]),
   ("New technology",["artificial intelligence integration","introduce driverless cars","enhance virtual reality","create immersive experiences","increased personalization"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Social media & society", blocks=[("cards",[
   ("Uses",["keep up with trends","promote businesses","maintain an online presence","build a following","build a digital identity","networking opportunities"]),
   ("Problems",["become addicted to scrolling","create unrealistic expectations","negatively impact mental health","seek social validation","comparison is the thief of joy","lose interpersonal skills","suffer from digital addiction","shorten attention spans","face privacy concerns","face information overload"]),
   ("Information",["spread misinformation","verify sources","fall into echo chambers","content moderation","restrict harmful posts","freedom of expression vs. censorship","introduce stricter regulations"])])]),
 dict(eyebrow="Pronunciation", title="Contrastive stress", blocks=[
   ("p","When you compare two things, stress the words that show the <b>difference</b>. This makes your comparison crystal clear."),
   ("box","Examples","<ul style='margin-bottom:0'><li>I use my phone for <b>WORK</b>, not for <b>FUN</b>.</li><li><b>OLDER</b> people prefer <b>CALLS</b>, while <b>YOUNGER</b> people prefer <b>MESSAGES</b>.</li><li>It's not the <b>TECHNOLOGY</b> that's the problem — it's <b>HOW</b> we use it.</li></ul>")]),
 dict(eyebrow="Pronunciation practice", title="Compare and stress", blocks=[
   ("steps",["Finish and stress the contrast: <i>In the past people read newspapers, but now…</i>","<i>Social media is great for…, but terrible for…</i>","Answer: <i>Is online learning better than face-to-face learning?</i>"])]),
 dict(eyebrow="IELTS Speaking Part 3", title="Past, present, future", blocks=[
   ("p","Technology questions often ask about change. Show a range of tenses:"),
   ("flow",[("Past","used to / would"),("Present","nowadays / more and more"),("Future","I expect / is likely to")]),
   ("box","Example","<p style='margin:0'>People used to rely on maps. Nowadays almost everyone uses GPS, and in the future driverless cars are likely to do the navigating for us.</p>")]),
 *mock(("Mobile phones",["How often do you use your phone?","What do you mostly use it for?","Could you live without your phone for a week?","Do you think people use their phones too much?"]),
       ("Social media",["Which social media apps do you use?","What kind of posts do you like to see?","Do you ever post about your life?","Has social media changed the way you communicate?"]),
       "Describe a piece of technology (not a phone) that you find useful",
       ["what it is","when you got it","how often you use it"],"explain why it is useful to you.",
       ["How has technology changed the way people communicate?","Is social media more harmful than helpful for young people?","Should governments control what is posted online?","Will artificial intelligence replace many jobs in the future?","Do older people find it hard to keep up with technology?"]),
]);

# ---------- Lesson 10 · Week 11 · Childhood & Family
LESSONS["childhood"] = dict(n=11, week=12, title="Childhood &amp; <em>Family</em>", name="Childhood & Family",
 lede="Share childhood memories, talk about family and discuss parenting — and tell stories with expressive intonation.", slides=[
 plan("intonation in storytelling and -ed endings"),
 dict(eyebrow="Warm-up", title="Childhood photo", blocks=[
   ("steps",["Show (or describe) a photo from your childhood.","Where were you? How old were you? Who were you with?","Your partners ask three questions about it."]),
   ("p","<span class='small'>Useful: I have a vivid memory of… · It feels like it happened yesterday.</span>")]),
 dict(eyebrow="Vocabulary review", title="True for you?", blocks=[
   ("p","Make each sentence true for you and explain:"),
   ("steps",["I had a carefree childhood.","My parents were (not) overprotective.","I spent hours glued to the TV.","We often went on family outings.","I take after my mother / father."])]),
 dict(eyebrow="Vocabulary list", title="Childhood memories", blocks=[("cards",[
   ("Memories",["carefree childhood","cherish memories","a vivid memory of…","it feels like it happened yesterday","hold a special place","pivotal moment","rose-tinted view of childhood","ignorance is bliss"]),
   ("Activities",["adventurous spirit","explore nature","spend hours glued to the TV","family bonding time","go on family outings"]),
   ("Growing up",["grow up in a nurturing environment","shape one's character","form one's identity","nature vs. nurture"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Parenting & development", blocks=[("cards",[
   ("Parenting",["parental guidance","instill values","provide emotional security","overprotective parents","helicopter parenting","overly authoritarian vs. overly permissive parenting","strike the right balance between freedom and control"]),
   ("Development",["enhance cognitive development","develop fine and gross motor skills","develop interpersonal skills","promote teamwork and cooperation","promote critical thinking and problem-solving","nurture emotional intelligence"]),
   ("Screens",["improve digital literacy","cause digital dependency","excessive screen time","impair attention span","improve reflexes and concentration","provide escapism","replace real-world interaction","lose touch with nature"])])]),
 dict(eyebrow="Pronunciation", title="Bring your story to life", blocks=[
   ("p","A memory told in a flat voice sounds boring. Use a <b>wider range</b> of intonation: higher for exciting moments, slower and lower for important ones."),
   ("box","-ed endings: 3 sounds","<ul style='margin-bottom:0'><li>/t/ after p, k, s, sh, ch: walk<b>ed</b>, laugh<b>ed</b>, watch<b>ed</b></li><li>/d/ after voiced sounds: play<b>ed</b>, explor<b>ed</b>, cherish<b>ed</b> → /t/!</li><li>/ɪd/ only after t or d: want<b>ed</b>, visit<b>ed</b>, decid<b>ed</b></li></ul>"),
   ("p","Don't add an extra syllable: <i>played</i> is ONE syllable, not “play-ed”.")]),
 dict(eyebrow="Pronunciation practice", title="Tell it with feeling", blocks=[
   ("steps",["Sort into /t/ /d/ /ɪd/: <i>moved · started · jumped · loved · visited · stopped · planned · needed</i>","Tell a 30-second story that begins: <i>When I was about seven, …</i>","Listen to your partner: high and low voice? Clear -ed endings?"]),
   ("box","Answers","<p style='margin:0'>/t/ jumped, stopped · /d/ moved, loved, planned · /ɪd/ started, visited, needed</p>")]),
 dict(eyebrow="IELTS Speaking Part 2", title="Talking about the past", blocks=[
   ("p","Show grammar range when you describe your childhood:"),
   ("list",["used to / would for habits: <i>We would spend every summer at my grandparents'.</i>","past continuous for background: <i>The sun was shining and we were playing outside…</i>","I'll never forget… / Looking back, I realise…"])]),
 *mock(("Childhood",["Where did you grow up?","What did you enjoy doing as a child?","Did you prefer to play indoors or outdoors?","Do you think your childhood was different from children's today?"]),
       ("Family",["How many people are there in your family?","Who are you closest to in your family?","How often do you spend time with your family?","Do you look like anyone in your family?"]),
       "Describe a happy memory from your childhood",
       ["what happened","when and where it happened","who you were with"],"explain why you still remember it.",
       ["Is it better to grow up in a city or in the countryside?","Do parents today spend enough time with their children?","Are children today too dependent on screens?","How important are grandparents in raising children?","Should parents be strict with their children?"]),
]);

# ---------- Lesson 11 · Week 12 · Food, Restaurants & Buildings
LESSONS["food"] = dict(n=12, week=13, title="Food, Restaurants &amp; <em>Buildings</em>", name="Food, Restaurants & Buildings",
 lede="Talk about food, eating out and buildings — and sound natural with weak forms. Ends with a full mock test.", slides=[
 plan("weak forms and rhythm"),
 dict(eyebrow="Warm-up", title="Food in 3 words", blocks=[
   ("steps",["Describe your favourite dish in just 3 words.","The group guesses the dish.","Then tell us: where do you eat it and who cooks it?"])]),
 dict(eyebrow="Vocabulary review", title="Restaurant role-play", blocks=[
   ("p","One student is a restaurant critic, the other is the owner. Talk about a restaurant using at least 6 phrases:"),
   ("p","<i>intimate atmosphere · lively atmosphere · polite and professional service · freshly prepared to order · value for money · first impressions matter · wide selection · fine dining</i>")]),
 dict(eyebrow="Vocabulary list", title="Food & eating out", blocks=[("cards",[
   ("Healthy eating",["balanced diet","cut down on","cut out","adopt healthier choices","processed food","convenience food","ready-made meals","obesity epidemic","health risks"]),
   ("Habits",["break a habit","lack willpower","resist temptation","shift towards convenience","prefer convenience over tradition","delayed gratification"]),
   ("Restaurants",["casual dining","fine dining","intimate atmosphere","lively atmosphere","polite and professional service","freshly prepared to order","value for money","fixed price","paying per dish","social experience of dining out","variety of cuisines"])])]),
 dict(eyebrow="Vocabulary list · Advanced IELTS Part 3", title="Culture & buildings", blocks=[("cards",[
   ("Food & culture",["cultural identity","be exposed to international cuisine","the spread of fast-food chains","replace traditional meals","practical life skills","promote nutritional awareness","encourage self-reliance"]),
   ("Buildings",["aesthetically pleasing","embody history","preserve cultural heritage","attract tourists","poorly maintained","run-down","uniform architecture","not in harmony with surroundings"]),
   ("Modern design",["sustainable architecture","maximize natural light","provide aesthetic pleasure","impact productivity","psychological well-being"])])]),
 dict(eyebrow="Pronunciation", title="Weak forms", blocks=[
   ("p","Small grammar words are usually <b>unstressed</b> and pronounced with the short sound /ə/ (schwa). This gives English its rhythm."),
   ("cards",[("Strong (rare)",["to /tuː/","of /ɒv/","and /ænd/","can /kæn/","for /fɔː/"]),("Weak (normal)",["to /tə/","of /əv/","and /ən/","can /kən/","for /fə/"])]),
   ("box","Example","<p style='margin:0'>I'd <b>LOVE</b> /tə/ <b>TRY</b> a cup /əv/ <b>COFfee</b> /ən/ a piece /əv/ <b>CAKE</b>.</p>")]),
 dict(eyebrow="Pronunciation practice", title="Find the schwa", blocks=[
   ("steps",["Read with weak forms: <i>It's a great place for a meal with friends and family.</i>","Now say it with every word strong — hear how unnatural it sounds?","Answer: <i>What's your favourite restaurant?</i> — keep small words weak."])]),
 dict(eyebrow="Final mock test", title="Put it all together", dark=True, blocks=[
   ("p","This is your last speaking lesson. In the mock test, focus on everything we've practised:"),
   ("list",["topic vocabulary (collocations, not single words)","Answer → Reason → Example in Part 1","a clear plan in Part 2","full answers in Part 3","word stress, intonation, chunking and linking"])]),
 *mock(("Food",["What is your favourite food?","Do you like cooking?","Do you prefer eating at home or eating out?","Is there any food you didn't like as a child but like now?"]),
       ("Buildings",["What kind of buildings are there in your city?","Is there a building you like in your hometown?","Do you prefer old or modern buildings?","Would you like to live in a tall building?"]),
       "Describe a restaurant that you enjoyed going to",
       ["where it is","what kind of food it serves","who you went there with"],"explain why you enjoyed it.",
       ["Why do people like to eat out?","Has fast food changed the eating habits of people in your country?","Should children learn to cook at school?","Is it important to preserve old buildings?","What makes a building attractive?"]),
]);
