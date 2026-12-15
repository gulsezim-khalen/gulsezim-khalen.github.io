"""Rebuild Julie's PDF presentations as self-contained web pages for the platform library."""
import html, json, re, sys
from pathlib import Path

SRC = Path(sys.argv[1])          # folder with the extracted .txt files
OUT = Path(sys.argv[2]); OUT.mkdir(exist_ok=True)

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Manrope:wght@400;500;600;700&display=swap');
:root{--paper:#fcfafd;--paper2:#f5eff8;--ink:#24142f;--ink2:#4b3a58;--muted:#7d6e89;--line:#e6dcec;--plum:#5b2384;--violet:#7c3aa6;--magenta:#b2328f;--orchid:#d45bb0;--bad:#b42346}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--paper);color:var(--ink);font-family:Manrope,system-ui,sans-serif;font-size:16px;line-height:1.7;-webkit-font-smoothing:antialiased}
.wrap{max-width:860px;margin:0 auto;padding:0 28px 80px}
header{padding:56px 0 34px;border-bottom:1px solid var(--line);margin-bottom:34px;position:relative}
header::after{content:"";position:absolute;right:-60px;top:-40px;width:280px;height:280px;border-radius:50%;background:radial-gradient(closest-side,rgba(212,91,176,.18),transparent);pointer-events:none}
.eyebrow{font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:var(--magenta);font-weight:700;display:flex;align-items:center;gap:12px}
.eyebrow::before{content:"";width:30px;height:1px;background:currentColor}
h1{font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:clamp(40px,6vw,62px);line-height:1.02;margin:12px 0 10px;font-variant-numeric:lining-nums}
h1 em{font-style:italic;color:var(--violet)}
.meta{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0 18px}
.pill{font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;padding:5px 11px;border-radius:999px;background:var(--paper2);color:var(--plum)}
.lede{font-size:18px;color:var(--ink2);max-width:680px}
.by{margin-top:16px;font-size:13px;color:var(--muted)}
section{margin:0 0 30px;background:#fff;border:1px solid var(--line);padding:26px 28px;box-shadow:0 20px 50px -34px rgba(36,20,47,.35)}
h2{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;font-size:28px;line-height:1.15;margin-bottom:14px;display:flex;align-items:baseline;gap:12px;font-variant-numeric:lining-nums}
h2 .n{font-size:30px;color:var(--orchid);font-weight:500}
h3{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:var(--plum);margin:18px 0 8px}
h3:first-child{margin-top:0}
p{margin:0 0 .8em}
ul,ol{margin:0 0 .8em 1.3em}
li{margin:.25em 0}
.q{font-family:'Cormorant Garamond',Georgia,serif;font-size:22px;font-weight:600;line-height:1.35;color:var(--ink);border-left:3px solid var(--orchid);padding:4px 0 4px 16px;margin:4px 0 16px}
.essay p{font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.85;color:var(--ink)}
.note{color:var(--bad);font-family:Manrope,sans-serif;font-size:13.5px;font-weight:600;background:#fbe5ea;padding:1px 6px;border-radius:4px}
.formula{background:var(--paper2);border-left:3px solid var(--violet);padding:12px 16px;margin:6px 0 12px}
.formula b{color:var(--plum)}
details{border:1px dashed #cdb6dc;padding:12px 16px;margin-top:12px;background:#fdfaff}
summary{cursor:pointer;font-weight:700;color:var(--plum)}
details[open] summary{margin-bottom:12px}
.task{background:linear-gradient(135deg,#2e1248,#5b2384 60%,#9b2f97);color:#fff;border:0}
.task h2{color:#fff}.task .tip{color:#f3e7f8;border-color:rgba(255,255,255,.16)}.task .tip b{color:#fff}.task .tip .k{color:#f2a6d3}.task .q{color:#fff;border-color:#f2a6d3}.task p{color:#f3e7f8}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.card{border:1px solid var(--line);padding:14px 16px;background:var(--paper)}
.card b{display:block;margin-bottom:4px}
.tip{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)}
.tip:last-child{border-bottom:0}
.tip .k{font-family:'Cormorant Garamond',serif;font-size:24px;color:var(--orchid);line-height:1;min-width:34px;font-variant-numeric:lining-nums}
a{color:var(--magenta)}
/* book mode: one page at a time, flip with buttons, arrow keys or swipe */
html,body{height:100%}
body.book{overflow:hidden;background:radial-gradient(1200px 600px at 80% -10%,#f3e4f4,transparent),var(--paper)}
body.book .wrap{max-width:none;padding:0;height:100%;display:flex;flex-direction:column}
.stage{flex:1;position:relative;perspective:2200px;overflow:hidden}
.page{position:absolute;inset:0;overflow-y:auto;padding:34px max(28px,calc((100% - 820px)/2)) 40px;background:var(--paper);backface-visibility:hidden;transform-origin:left center;transition:transform .7s cubic-bezier(.3,.7,.2,1),opacity .7s,box-shadow .7s}
.page.cover{display:flex;flex-direction:column;justify-content:center}
.page.cover header{border:0;margin:0;padding:0}
.page section{box-shadow:none;margin:0}
.page.next{transform:translateX(30px);opacity:0;pointer-events:none}
.page.prev{transform:rotateY(-100deg);opacity:0;pointer-events:none;box-shadow:-30px 0 60px rgba(36,20,47,.25)}
.page.cur{transform:none;opacity:1;z-index:2}
.bar{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px max(16px,calc((100% - 820px)/2));border-top:1px solid var(--line);background:rgba(255,255,255,.92)}
.bar button{font:600 12px Manrope,sans-serif;letter-spacing:.14em;text-transform:uppercase;padding:10px 16px;border:1px solid var(--plum);background:#fff;color:var(--plum);cursor:pointer}
.bar button.go{background:var(--plum);color:#fff}
.bar button:disabled{opacity:.3;cursor:default}
.dots{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center}
.dots i{width:8px;height:8px;border-radius:50%;background:#e2d3ec;cursor:pointer;transition:all .3s}
.dots i.on{background:var(--magenta);width:22px;border-radius:5px}
.count{font-size:12px;color:var(--muted);min-width:44px;text-align:center}
@media (max-width:600px){.bar button{padding:9px 11px;letter-spacing:.06em}.dots{display:none}}
@media print{body.book{overflow:visible}.stage{overflow:visible}.page{position:static;transform:none!important;opacity:1!important;page-break-after:always}.bar{display:none}}

@media (max-width:700px){.grid{grid-template-columns:1fr}section{padding:20px}}
"""

def page(title_html, eyebrow, meta, lede, body):
    pills = "".join(f'<span class="pill">{html.escape(m)}</span>' for m in meta)
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{re.sub('<[^>]+>','',title_html)}</title><style>{CSS}</style></head><body><div class="wrap">
<header><div class="eyebrow">{eyebrow}</div><h1>{title_html}</h1><div class="meta">{pills}</div><p class="lede">{lede}</p>
<p class="by">Made by Gulsezim Khalen</p></header>{body}</div><script>
(function(){{
  var wrap=document.querySelector('.wrap'), parts=[].slice.call(wrap.children);
  if(parts.length<2) return;
  document.body.classList.add('book');
  var stage=document.createElement('div'); stage.className='stage';
  var pages=parts.map(function(el,i){{var p=document.createElement('div'); p.className='page'+(i===0?' cover':''); p.appendChild(el); stage.appendChild(p); return p;}});
  var bar=document.createElement('div'); bar.className='bar';
  bar.innerHTML='<button class="pv">&larr; Back</button><div class="dots"></div><span class="count"></span><button class="nx go">Next &rarr;</button>';
  wrap.appendChild(stage); wrap.appendChild(bar);
  var dots=bar.querySelector('.dots'), cnt=bar.querySelector('.count'), pv=bar.querySelector('.pv'), nx=bar.querySelector('.nx');
  pages.forEach(function(_,i){{var d=document.createElement('i'); d.onclick=function(){{go(i)}}; dots.appendChild(d);}});
  var cur=0;
  function go(n){{ if(n<0||n>=pages.length) return; cur=n;
    pages.forEach(function(p,i){{p.className=p.className.replace(/ (prev|cur|next)/g,'')+(i<n?' prev':i>n?' next':' cur'); if(i===n) p.scrollTop=0;}});
    [].forEach.call(dots.children,function(d,i){{d.className=i===n?'on':'';}});
    cnt.textContent=(n+1)+' / '+pages.length; pv.disabled=n===0; nx.disabled=n===pages.length-1;
    nx.innerHTML=n===0?'Start &rarr;':'Next &rarr;'; }}
  pv.onclick=function(){{go(cur-1)}}; nx.onclick=function(){{go(cur+1)}};
  document.addEventListener('keydown',function(e){{ if(e.key==='ArrowRight'||e.key==='PageDown') go(cur+1); if(e.key==='ArrowLeft'||e.key==='PageUp') go(cur-1); }});
  var x0=null; stage.addEventListener('touchstart',function(e){{x0=e.touches[0].clientX}},{{passive:true}});
  stage.addEventListener('touchend',function(e){{ if(x0===null) return; var dx=e.changedTouches[0].clientX-x0; if(Math.abs(dx)>60) go(cur+(dx<0?1:-1)); x0=null; }});
  go(0);
}})();
</script></body></html>"""

def paras(txt, skip_prefixes=()):
    out = []
    for block in re.split(r"\n\s*\n", txt):
        lines = [l.strip() for l in block.splitlines() if l.strip()]
        if not lines: continue
        t = re.sub(r"\s+", " ", " ".join(lines)).strip()
        t = re.sub(r"\.(?=[A-Z][a-z])", ". ", t)
        if any(t.upper().startswith(p.upper()) for p in skip_prefixes): continue
        out.append(t)
    return out

def annotate(t):
    t = html.escape(t)
    t = re.sub(r"\[([^\]]+)\]", r'<span class="note">\1</span>', t)
    t = re.sub(r"\(((?:position unclear|this §|no clear topic|too vague|unnecessary final)[^)]*)\)", r'<span class="note">\1</span>', t)
    return t

ESSAYS = {
 "opinion": dict(file="Opinion Essay.txt", title="Opinion <em>Essay</em>",
   lede="An opinion essay asks you to state your personal view on a topic clearly and support it with logical reasons and examples. Keep the same position all the way through and organise your ideas into clear paragraphs: introduction, two body paragraphs, conclusion.",
   questions=["To what extent do you agree or disagree?", "Is it a positive or a negative development?"],
   structure=[("Introduction", ["<b>Sentence 1:</b> paraphrase the task.", "<b>Sentence 2:</b> present your position — <i>I (strongly) agree / disagree that…</i> or <i>I believe this is positive / negative…</i> (answer the question directly).", "<b>Sentence 3:</b> outline your arguments — <i>This is because (argument 1) and (argument 2).</i>"]),
              ("Body paragraph 1", ["<b>Topic sentence:</b> <i>The main reason why (restate the position) is that (1st argument).</i>", "<b>Supporting details (2–3 sentences):</b> <i>This is because… As a result… For example, …</i>"]),
              ("Body paragraph 2", ["<b>Topic sentence:</b> <i>Another point to why I agree that… is (2nd argument).</i>", "<b>Supporting details (2–3 sentences):</b> <i>For this reason… As a consequence, … For instance, …</i>"]),
              ("Conclusion", ["<b>Restate the position:</b> <i>In conclusion, I (strongly) agree that…</i>", "<b>Summarise both arguments:</b> <i>This is because (1st argument) and (2nd argument).</i>"])],
   improve=[("Introduction", ["Outline the supporting arguments to support your position."]), ("Body paragraphs", ["Develop body paragraph 1 with 2–3 detailed supporting sentences.", "Add strong topic sentences that present a clear central idea.", "Replace vague examples with specific, relevant ones."]), ("Conclusion", ["Restate the position without contradiction.", "Summarise the key arguments without introducing new ideas."])],
   prompt="As computers translate quickly and accurately, learning languages is a waste of time. To what extent do you agree or disagree?"),
 "discussion": dict(file="Discussion Essay.txt", title="Discussion <em>Essay</em>",
   lede="A discussion essay presents two different views on a topic and, if the task asks, your own opinion. Present both sides clearly, support each with reasons and examples, and write in a balanced, formal style.",
   questions=["Discuss both views and give your opinion."],
   structure=[("Introduction", ["<i>Even though some people think that (paraphrased 1st view) because (1st side argument), I side with those who believe that (paraphrased 2nd view) because (2nd side argument).</i>"]),
              ("Body paragraph 1 — the side you don't support", ["<b>Topic sentence:</b> <i>Some believe that (1st view) because (1st side argument).</i>", "<b>3 supporting sentences:</b> <i>This perspective holds merit because… Consequently, … (result). For example, …</i>", "<i>However, in my opinion, this perspective overlooks… (explain the limitation).</i>"]),
              ("Body paragraph 2 — the side you support", ["<b>Topic sentence:</b> <i>Others believe that (2nd view) because (2nd side argument)… and I agree.</i>", "<b>3 supporting sentences:</b> <i>Their position is justified since… As a result, … (impact). For instance, … (example).</i>"]),
              ("Conclusion", ["<i>In conclusion, although some think that (1st view) because (1st side argument), I side with those who believe that (2nd view) because (2nd side argument).</i>"])],
   improve=[("Introduction", ["Clearly present both sides and the arguments that support each.", "Include your position."]), ("Body paragraphs", ["Add strong topic sentences that present a clear view: <i>Some people / Others believe that…</i>", "Start the second body paragraph with a contrasting transition: <i>On the other hand, others believe that…</i>"]), ("Conclusion", ["Clearly restate the position: <i>I side with…</i>"])],
   prompt="Some companies advertise themselves through funding sports events. Some people think it is good, while others think this is negative. Discuss both views and give your opinion."),
 "advantages": dict(file="Advantages&Disadvantages Essay.txt", title="Advantages &amp; <em>Disadvantages</em> Essay",
   lede="This essay discusses the positive and negative sides of a topic or development and gives your opinion on whether the advantages outweigh the disadvantages. Synonyms: advantages = positive sides, benefits; disadvantages = negative sides, drawbacks, downsides.",
   questions=["What are the advantages and disadvantages?", "Do the advantages outweigh the disadvantages?"],
   structure=[("Introduction", ["Paraphrase the topic.", "<i>I believe the advantages of (topic) outweigh the disadvantages because (argument)…</i>", "<i>While (main disadvantage), (main advantage) is more significant.</i>"]),
              ("Body paragraph 1 — the side you don't support", ["<i>A possible / potential disadvantage of (topic) is that…</i>", "<i>This is because… (detailed explanation)</i>", "<i>However, in my opinion, this concern is greatly outweighed by… (counterargument / reason it's less serious).</i>"]),
              ("Body paragraph 2", ["<i>A major advantage of (topic) is that (advantage), which greatly outweighs… because… (extend and support)</i>", "<i>This demonstrates why… (restate why the advantage matters more).</i>"]),
              ("Conclusion", ["<i>In conclusion, I believe that (a major advantage) carries greater weight than (disadvantage) because…</i>", "Restate the advantage and disadvantage, weakening the side you don't support."])],
   improve=[("Introduction", ["Present the position."]), ("Body paragraphs", ["Add strong topic sentences that present a clear central idea.", "Make sure each paragraph addresses risks in personal life too.", "Weaken the side you don't support."]), ("Conclusion", ["Restate the position without contradiction.", "Summarise the key arguments without introducing new ideas."])],
   prompt="It is important for people to take risks, both in professional and personal lives. Do you think the advantages of taking risks outweigh the disadvantages?"),
 "problem": dict(file="Problem&Solution Essay.txt", title="Problem &amp; <em>Solution</em> Essay",
   lede="A problem–solution essay asks you to discuss a problem, explain its causes or effects, and suggest possible solutions. Your ideas should be clear, relevant and supported with examples.",
   questions=["What are the problems? What can be done about this?", "Why is this happening? What measures can be taken?"],
   structure=[("Introduction", ["Paraphrase the topic and briefly present your main arguments for the specific question type.", "<b>Problem + solution:</b> <i>A major issue connected with… is… which can be addressed by…</i>", "<b>Cause + effect:</b> <i>The root cause(s) why this issue arises is (are)… which results in…</i>"]),
              ("Body paragraphs — the same formula for each", ["<b>1. Topic sentence:</b> <i>The primary (cause / problem / solution) is X, which leads to Y.</i>", "<b>2. Support:</b> explanation (<i>This occurs because…</i>), result (<i>Consequently, …</i>), example (<i>For example, …</i>)."]),
              ("Conclusion", ["<i>In summary, (cause / problem) stems from X, but Y can effectively address it.</i>"])],
   improve=[("Introduction", ["Clearly state the main problem / effect(s) / solution(s) you will discuss."]), ("Body paragraphs", ["Topic sentence: directly state the problem / effect / solution.", "Explain how / why it occurs (1–2 sentences).", "Support with a real-world case: where has this been seen or successfully implemented?"]), ("Conclusion", ["Restate the problem / effect(s) / solution(s).", "Avoid new ideas or examples."])],
   prompt="Many offenders commit more crimes after serving the first punishment. Why is this happening, and what measures can be taken to tackle this problem?"),
 "double": dict(file="Double Question Essay.txt", title="Double Question <em>Essay</em>",
   lede="A double-question (two-part) essay presents a topic followed by two separate questions. You must answer both questions fully and support your ideas with explanations and examples.",
   questions=["Why is this happening? What are the effects / consequences?", "Why is this happening? Is it a positive or negative development?", "What are the reasons? What solutions can you suggest?", "How does this affect individuals? How does it affect society?", "What problems does this cause? How can these problems be addressed?", "Why do people do this? Should this trend be encouraged?", "What are the causes? Which is the more important cause?", "What are the benefits? Do the benefits outweigh the drawbacks?", "What are the reasons? What can governments / individuals do about it?"],
   structure=[("Introduction", ["Paraphrase the task.", "Answer question 1 directly and briefly.", "Answer question 2 directly and briefly."]),
              ("Body paragraph 1 (question 1)", ["Topic sentence — a direct, full answer to Q1.", "Explanation — 2 sentences developing the idea (causes / effects / reasons).", "Example."]),
              ("Body paragraph 2 (question 2)", ["Topic sentence — a direct, full answer to Q2.", "Explanation — 2 sentences developing the idea.", "Example."]),
              ("Conclusion", ["Restate the arguments, addressing both questions."]),
              ("Useful topic-sentence starters", ["<b>Opinion:</b> <i>I strongly agree / disagree that…</i> or <i>I believe this is positive / negative because…</i>", "<b>Cause:</b> <i>The primary cause of X is…</i>", "<b>Disadvantage:</b> <i>One drawback of… is…</i>", "<b>Solution:</b> <i>This can be addressed by…</i>", "<b>Effect:</b> <i>This can lead to…</i>", "<b>Advantage:</b> <i>A major benefit can be…</i>"])],
   improve=[("Introduction", ["Paraphrase the prompt exactly.", "Address both parts of the question."]), ("Body paragraphs", ["Begin each paragraph with a specific topic sentence clearly stating either a cause or a disadvantage.", "Balance your coverage — give equal development to both parts of the question."]), ("Conclusion", ["Summarise both the causes and the disadvantages.", "Never introduce “fresh ideas”."])],
   prompt="Nowadays, many people choose to be self-employed, rather than to work for a company or an organisation. Why might this be the case? What could be the disadvantages of being self-employed?"),
}

def essay_page(key, d):
    pages = (SRC / d["file"]).read_text().split("\f")
    p0 = d["prompt"][:40].upper()
    skip = ("IDENTIFY MISTAKES", "ANSWERS", "IMPROVED ESSAY", d["prompt"][:35], "To what extent do you agree", "Do you think the advantages", "Discuss both views", "Why is this happening", "Why might this be", "this is negative.")
    sample = paras(pages[5], skip); answers = paras(pages[6], skip); improved = paras(pages[8], skip)
    timed = re.sub(r"\s+", " ", " ".join(l.strip() for l in pages[9].splitlines() if l.strip() and "TIMED WRITING" not in l)).strip()
    sec = []
    sec.append('<section><h2><span class="n">01</span>Question types</h2><ul>' + "".join(f"<li>{html.escape(q)}</li>" for q in d["questions"]) + "</ul></section>")
    sec.append('<section><h2><span class="n">02</span>Structure</h2>' + "".join(f"<h3>{t}</h3><div class='formula'>" + "<br>".join(items) + "</div>" for t, items in d["structure"]) + "</section>")
    sec.append('<section><h2><span class="n">03</span>Identify the mistakes</h2><p class="muted">Read the essay and find what could be better. Then open the answers.</p>'
               f'<div class="q">{html.escape(d["prompt"])}</div><div class="essay">' + "".join(f"<p>{html.escape(x)}</p>" for x in sample) + "</div>"
               '<details><summary>Show the answers</summary><div class="essay">' + "".join(f"<p>{annotate(x)}</p>" for x in answers) + "</div></details></section>")
    sec.append('<section><h2><span class="n">04</span>How to improve it</h2>' + "".join(f"<h3>{t}</h3><ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>" for t, items in d["improve"]) + "</section>")
    sec.append('<section><h2><span class="n">05</span>Improved essay</h2><div class="essay">' + "".join(f"<p>{html.escape(x)}</p>" for x in improved) + "</div></section>")
    sec.append(f'<section class="task"><h2><span class="n">06</span>Timed writing · 40 minutes</h2><div class="q">{html.escape(timed)}</div><p>Write at least 250 words. Plan for 5 minutes, write for 30, check for 5.</p></section>')
    return page(d["title"], "IELTS Writing Task 2", ["40 minutes", "250+ words"], html.escape(d["lede"]) if "<" not in d["lede"] else d["lede"], "".join(sec))

TIPS = [
 ("The basics — what to expect", [("Time", "Exactly 60 minutes."), ("Questions", "40 questions in total."), ("Format", "3 reading passages."), ("The golden rule", "There is NO extra transfer time! Write your answers on the answer sheet as you go.")]),
 ("Time management lifehack ⏱️", [("The mistake", "Spending 20 minutes on each passage."), ("The strategy", "The “15 – 20 – 25” rule: Passage 1 (easiest) — 15 minutes; Passage 2 (medium) — 20 minutes; Passage 3 (the boss fight) — 25 minutes.")]),
 ("Core skill 1 — Skimming 👀", [("What is it?", "Reading super fast to get the main idea."), ("How to do it", "Think of it like scrolling your social media feed. You don't read every word; you look for the vibe."), ("The strategy", "Read the title and subtitle. Read the introduction. Read the first and last sentence of every paragraph.")]),
 ("Core skill 2 — Scanning 🔍", [("What is it?", "Searching for specific information without reading the whole text."), ("How to do it", "Like looking for a friend in a crowded room. You aren't looking at everyone, just searching for their face."), ("What to scan for", "Names (e.g. John Smith), dates & numbers (e.g. 1999, 45%), CAPITAL LETTERS (e.g. Paris, NASA).")]),
 ("The ultimate secret weapon 🕵️", [("Fact", "IELTS Reading is actually a vocabulary test in disguise."), ("The rule of synonyms", "The words in the question will almost never be the exact words in the text."), ("Example", "Question says: “Children need to sleep.” Text says: “Adequate rest is crucial for adolescents.”"), ("Lifehack", "Always look for the paraphrase, not the exact matching word!")]),
 ("Approaching the 3 passages", [("Passage 1 (factual)", "Usually about history, animals or inventions. Strategy: go fast! Use scanning."), ("Passage 2 (discursive)", "Explores an issue (e.g. the environment, technology). Strategy: focus on understanding paragraph structures."), ("Passage 3 (argumentative)", "Complex, abstract ideas (e.g. psychology, linguistics). Strategy: slow down. Pay attention to the writer's opinions.")]),
 ("True / False / Not Given", [("True (or Yes)", "The statement perfectly matches the text (usually paraphrased)."), ("False (or No)", "The statement says the exact opposite of the text."), ("Not Given", "The text doesn't tell you the answer. It might be true in real life, but if it's not in the text, it's Not Given!")]),
 ("Lifehacks for T / F / NG", [("Lifehack 1: beware of “extreme words”", "Words like always, never, all, only, strictly, entirely. If the question has an extreme word, it is very often False."), ("Lifehack 2: the “ghost” rule", "If you are searching for an answer for more than 2 minutes and can't find it… it's probably Not Given. Move on!")]),
 ("Matching headings 🗺️", [("What is it?", "Choosing the correct title for each paragraph."), ("The rule", "If a passage has “Matching Headings”, do this question FIRST."), ("Why?", "It forces you to skim the whole text, giving you a map of the passage. This makes all the other questions for that passage much easier.")]),
 ("Strategy for matching headings", [("Don't", "Read the headings first. You will get confused."), ("Do", "1. Read paragraph A (focus on the first/last sentences). 2. Summarise it in your head in one word. 3. Look at the headings and pick the best match. 4. Cross it off the list so you don't read it again!")]),
 ("Fill in the blanks", [("Rule #1: read the instructions!", "“NO MORE THAN TWO WORDS” means exactly that. If you write three, you get zero points."), ("Strategy: predict the answer before you read", "Read the sentence with the blank. Ask yourself: do I need a noun? A verb? A number? Use grammar to help you guess!")]),
 ("Multiple choice questions 🎯", [("The trap", "IELTS will put words from the text into the wrong options to trick you."), ("The strategy", "1. Read the question (ignore A, B, C, D for a second). 2. Scan the text to find where the topic is. 3. Read that paragraph carefully. 4. Now look at A, B, C, D and eliminate the wrong ones.")]),
 ("Matching information & features 🧩", [("What is it?", "Usually matching a statement to a specific scientist, researcher or year."), ("Lifehack", "Find all the names / years in the text FIRST and draw a big box around them."), ("Warning", "Some names might be used more than once — the instructions will tell you: “You may use any letter more than once”.")]),
 ("Diagrams, flow-charts & short answers ⚙️", [("The good news", "These are usually the easiest questions to get right!"), ("Strategy", "The answers almost always come from just one or two paragraphs, not the whole text. Scan for the title of the diagram in the text. Copy the spelling exactly as it appears in the text.")]),
 ("The rule of order 📏", [("Fact", "Most question types follow the order of the text (question 1 is near the top, question 5 near the bottom)."), ("In order", "True/False/Not Given, Multiple choice, Fill in the blanks."), ("NOT in order", "Matching headings, Matching information (which paragraph contains specific info).")]),
 ("The “never leave a blank” rule 🚫📝", [("Fact", "IELTS does not deduct points for wrong answers!"), ("The rule", "If you have 1 minute left and 5 empty spaces on your answer sheet… GUESS!"), ("How", "Write down a logical word, guess “C” for multiple choice, or guess “Not Given”. A 25% chance of being right is better than 0%.")]),
 ("Common traps to avoid 🛑", [("Trap 1: reading every single word", "You don't have time. Skim and scan!"), ("Trap 2: outside knowledge", "You might know a lot about black holes, but if the text doesn't say it, don't use your own brain. Use the text!"), ("Trap 3: panicking over one hard word", "Skip it! You can usually understand the sentence without knowing every single word.")]),
 ("Practice", [("Where", "Every week on the platform you get one Cambridge Academic Reading test (and one Listening test). Open it, do the full test, then enter your score — the platform turns it into a band."), ("Website", "engnovate.com → IELTS Reading Tests → Cambridge Academic. Take full tests one by one.")]),
]

def reading_page():
    body = []
    for i, (title, items) in enumerate(TIPS, 1):
        body.append(f'<section><h2><span class="n">{i:02d}</span>{html.escape(title)}</h2>' + "".join(
            f'<div class="tip"><span class="k">·</span><div><b>{html.escape(k)}</b><br>{html.escape(v)}</div></div>' for k, v in items) + "</section>")
    return page("IELTS Reading <em>Strategies</em>", "IELTS Reading", ["60 minutes", "40 questions", "3 passages"],
                "Everything you need before your first Cambridge practice test: timing, skimming and scanning, and a lifehack for every question type.", "".join(body))

LISTEN = [
 ("The basics — what to expect", [("Time", "About 30 minutes of audio. You hear each recording ONLY ONCE."), ("Questions", "40 questions in 4 parts, 10 questions in each part."), ("The 4 parts", "Part 1 — a conversation about everyday life. Part 2 — one speaker about everyday life. Part 3 — a conversation in an academic setting. Part 4 — an academic lecture."), ("Transfer time", "Paper test: 10 extra minutes to copy your answers to the answer sheet. Computer test: 2 minutes to check your answers.")]),
 ("Completion tasks (filling gaps) — strategy ✍️", [("1", "Read the instructions carefully (word limit)."), ("2", "Understand the task, look through all the questions."), ("3", "While looking through the questions, underline key words and think of their meanings."), ("4", "While looking through the text, predict the type of information which is needed (word type — nouns, adjectives, numbers etc.).")]),
 ("Completion tasks — tips 💡", [("1", "Look at two questions at once while listening."), ("2", "While listening, look only at the underlined key words. Do not read everything."), ("3", "Stay focused."), ("4", "Answers always come in order."), ("5", "Titles are useful for understanding the topic of the speech."), ("6", "Write the answer in the same way as in the audio.")]),
 ("Multiple choice tasks 🎯", [("1", "LOOK THROUGH all questions and options."), ("2", "While looking through, underline KEYWORDS in questions and options that possibly contain the meaning of the sentence and think of their translations. Also try to think of possible paraphrases and synonyms."), ("3", "Understand the difference between options."), ("4", "Then move back to the first question and try to keep in mind the question (the meaning of the question) and the options (try to remember the options by keywords). At the same time, keep an eye on the next question."), ("5", "If you hear an answer, put a tick, but listen to the end of the fragment."), ("6", "Almost everything is paraphrased."), ("7", "Technical and academic vocabulary are not usually paraphrased.")]),
 ("Map labelling tasks 🗺️ — before you listen", [("1", "Read the instructions carefully — this is so you know what you need to do and the maximum number of words and / or numbers you can use (for example, no more than two words)."), ("2", "Know the vocabulary of location — you need to know words commonly used to describe where things are located."), ("3", "Identify where the numbers start and finish. The numbers will follow the order of the listening."), ("4", "Understand the context — listen carefully at the beginning, as the speaker will give you the context (where you are, for example), which will help you follow the talk. Also, look over the map: this will help you identify exactly what you are labelling. Note the things that are already labelled to get a feel for where things are.")]),
 ("Map labelling tasks 🧭 — while you listen", [("5", "Pay particular attention to things close by — for example, if number 15 is by the ‘station’, it is quite likely (though not definite) that the station will be mentioned just before number 15."), ("6", "Pay attention to any other clues in the map — for example, a compass icon in the corner shows where North, South, East and West are. This means these words are likely to be used to direct you. Listen carefully at the beginning of the audio to see where the description starts."), ("7", "Look at two questions at once — always do this in the listening test. If you hear the answer to question 16, you know you missed 15. Forget about it and move on. If you only look at 15, you could miss both and get lost.")]),
 ("Summary 📌", [("Three task types", "Completion, Multiple Choice and Map Labelling all require strong focus, prediction skills and the ability to understand paraphrased information."), ("What each one tests", "Completion — filling gaps with accurate words. Multiple Choice — finding the correct answer among similar options. Map Labelling — understanding directions and locations with the help of visual clues."), ("The key to success", "Careful reading, attention to keywords and staying focused during the audio.")]),
]

def listening_page():
    body = []
    for i, (title, items) in enumerate(LISTEN, 1):
        body.append(f'<section><h2><span class="n">{i:02d}</span>{html.escape(title)}</h2>' + "".join(
            f'<div class="tip"><span class="k">{html.escape(k) if k.isdigit() else "·"}</span><div>{"" if k.isdigit() else "<b>"+html.escape(k)+"</b><br>"}{html.escape(v)}</div></div>' for k, v in items) + "</section>")
    n = len(LISTEN) + 1
    body.append(f"""<section class="task"><h2><span class="n">{n:02d}</span>Now practise on Engnovate 🎧</h2>
<p class="q">Do one full Cambridge Listening test every week — and use the strategies from this guide.</p>
<div class="tip"><span class="k">1</span><div>Open <b>engnovate.com</b> → <b>IELTS Listening Tests</b> → choose a <b>Cambridge IELTS Academic</b> test (for example Cambridge IELTS 20 Academic Listening Test 1).</div></div>
<div class="tip"><span class="k">2</span><div>Do the whole test in one go, like the real exam: all 4 parts, play the audio only once and don't pause it.</div></div>
<div class="tip"><span class="k">3</span><div>Before each part, use the time to underline key words and predict the answers — exactly as in this guide.</div></div>
<div class="tip"><span class="k">4</span><div>Check your answers and count how many are correct out of 40 (your raw score).</div></div>
<div class="tip"><span class="k">5</span><div>Back on our platform, open <b>My course</b> → this week → <b>Cambridge practice</b> and enter your score. The platform turns it into a band and your teacher sees your result.</div></div>
<div class="tip"><span class="k">6</span><div>Look at every mistake: read the transcript, find the place where the answer was, and write new words into <b>My words</b>.</div></div>
<p style="margin-top:18px"><a href="https://engnovate.com/ielts-listening-tests/" target="_blank" rel="noopener" style="display:inline-block;background:#fff;color:#5b2384;font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:12px;padding:12px 18px;text-decoration:none">Open Engnovate Listening tests ↗</a></p>
</section>""")
    return page("IELTS Listening <em>Strategies</em>", "IELTS Listening", ["30 minutes", "40 questions", "4 parts"],
                "Learning objective: understand the structure of IELTS Listening and use a strategy for every task type — completion, multiple choice and map labelling.", "".join(body))

meta = {}
for key, d in ESSAYS.items():
    (OUT / f"{key}.html").write_text(essay_page(key, d)); meta[key] = re.sub("<[^>]+>", "", d["title"]).replace("&amp;", "&")
(OUT / "reading.html").write_text(reading_page()); meta["reading"] = "IELTS Reading Strategies"
(OUT / "listening.html").write_text(listening_page()); meta["listening"] = "IELTS Listening Strategies"
print(json.dumps(meta, indent=1))
