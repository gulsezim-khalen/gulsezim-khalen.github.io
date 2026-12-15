import sys
sys.path.insert(0, "/home/claude/work")
import build_pages_lib as bp
bp.CSS += ".dt{border-collapse:collapse;width:100%;margin:8px 0 12px;font-size:15px;background:#fff}.dt th,.dt td{border:1px solid #e0d3ea;padding:7px 10px;text-align:center}.dt th{background:#f5eff8;color:#5b2384;font-weight:700}.dt td:first-child,.dt th:first-child{text-align:left}"
def table(caption, head, rows, unit=""):
    h = "".join(f"<th>{x}</th>" for x in head)
    r = "".join("<tr>"+"".join(f"<td>{c}</td>" for c in row)+"</tr>" for row in rows)
    return f'<p style="margin:0 0 4px"><b>{caption}</b>{f" <span class=small>({unit})</span>" if unit else ""}</p><table class="dt"><tr>{h}</tr>{r}</table>'
T1 = table("International students in five countries, 2000–2020", ["Country","2000","2010","2020"],
  [["USA","475","690","860"],["UK","222","390","550"],["Australia","105","271","460"],["Canada","94","180","500"],["Germany","187","245","320"]], "thousands")
T2 = table("How people travel to work in one city, 1990–2020", ["Transport","1990","2005","2020"],
  [["Car","45%","52%","41%"],["Bus","25%","18%","14%"],["Train / metro","10%","14%","19%"],["Walking","12%","10%","11%"],["Bicycle","8%","6%","15%"]])
TASK = "The table below shows the number of international students in five countries in 2000, 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant."
SLIDES = [
 dict(eyebrow="Lesson plan", title="Today you will", blocks=[("steps",["Learn how a table task is different from a graph","Select and group the most important numbers","Write a clear overview without numbers","Practise writing a full table report"])]),
 dict(eyebrow="Warm-up", title="What makes a table different?", blocks=[
   ("cards",[("Graphs",["show trends visually","easy to see the biggest change","fewer exact numbers"]),("Tables",["lots of exact numbers","no picture — you must find the pattern yourself","you CAN'T describe every number"])]),
   ("box","The golden rule","<p style='margin:0'>A table report is about <b>selecting</b>: choose the biggest, the smallest, the biggest change and any exception — and group similar items together.</p>")]),
 dict(eyebrow="The task", title="International students", blocks=[("q",TASK),("p",T1),("p","<span class='small'>Practice data. You should spend about 20 minutes on this task. Write at least 150 words.</span>")]),
 dict(eyebrow="Step by step", title="How to read a table in 2 minutes", blocks=[("steps",[
   "<b>Units and time:</b> thousands of students · three years (past → use past tenses).",
   "<b>Overall direction:</b> did most numbers go up or down? → all five countries increased.",
   "<b>Biggest and smallest:</b> the USA was the highest every year; Germany was the lowest in 2020.",
   "<b>Biggest change:</b> Canada rose more than fivefold (94 → 500) and overtook Australia and Germany.",
   "<b>Groups:</b> fast growth (UK, Australia, Canada) vs slow growth (USA, Germany)."])]),
 dict(eyebrow="Structure", title="4 paragraphs", blocks=[("cards",[
   ("Introduction",["Paraphrase the task","table = shows / gives information about / compares","number of → figures for"]),
   ("Overview",["2 main features","NO numbers","Overall, … / It is clear that …"]),
   ("Body paragraph 1",["Group 1 with numbers","e.g. the USA and the UK"]),
   ("Body paragraph 2",["Group 2 with numbers","e.g. Australia, Canada, Germany"])])]),
 dict(eyebrow="Sample answer for Band 7+", title="Model answer", blocks=[
   ("essay","The table compares the number of international students in five countries — the USA, the UK, Australia, Canada and Germany — in 2000, 2010 and 2020."),
   ("essay","Overall, all five countries attracted more international students over the period. The USA remained the most popular destination throughout, while Canada experienced by far the most dramatic growth."),
   ("essay","In 2000, the USA had 475,000 international students, more than twice as many as the UK (222,000). Both figures rose steadily, reaching 860,000 and 550,000 respectively in 2020. Germany, which was the third most popular country at the start of the period with 187,000 students, grew much more slowly, and by 2020 it had the lowest figure of the five, at 320,000."),
   ("essay","Australia and Canada started with similar, relatively small numbers of around 100,000 students. Australia's figure more than quadrupled to 460,000, whereas Canada's rose more than fivefold, from 94,000 to 500,000, overtaking both Australia and Germany."),
   ("p","<span class='small'>151 words</span>")]),
 dict(eyebrow="Useful language", title="Comparing and selecting", blocks=[("cards",[
   ("Comparing",["the highest / lowest figure","more than twice as many as","by contrast, … / whereas …","followed by …","… respectively"]),
   ("Describing change",["rose from … to …","more than doubled / tripled","a fivefold increase","grew much more slowly","overtook …"]),
   ("Moving between groups",["As for …","In terms of …","With regard to …","Turning to …"])])]),
 dict(eyebrow="Practice", title="Group the data", blocks=[
   ("p","Look at the practice table below. Which items would you put together in one body paragraph, and why?"),
   ("p",T2),
   ("box","Possible answer","<p style='margin:0'>Body 1: car and bus (the two biggest in 1990, both lower in 2020). Body 2: train/metro and bicycle (both grew), with walking stable. Overview: the car stayed the most popular, while public transport changed from bus to train/metro.</p>")]),
 dict(eyebrow="Common mistakes", title="Avoid these", blocks=[("list",[
   "Describing every number one by one — select!",
   "No overview, or numbers in the overview",
   "Giving your opinion or reasons (“because students like…”) — just report the data",
   "Forgetting the units: thousands, %, millions",
   "Using the wrong tense: past data → past simple"])]),
 dict(eyebrow="Practice time", title="Write your own report", dark=True, blocks=[
   ("q","The table shows how people travelled to work in one city in 1990, 2005 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant."),
   ("p","Use the practice table from slide 08. 20 minutes · at least 150 words · Introduction → Overview → Body 1 → Body 2.")]),
 dict(eyebrow="Summary", title="Summary: Table", blocks=[("steps",[
   "<b>Introduction:</b> paraphrase the task (table = compares / gives information about).",
   "<b>Overview:</b> 2 main features, no numbers.",
   "<b>Body paragraphs:</b> group similar items and support them with the key numbers.",
   "<b>Select, don't list:</b> highest, lowest, biggest change, exceptions."])]),
]
open("/home/claude/work/pages/t1_table.html","w").write(bp.slides_page("Table", "Week 11 · Writing Task 1", ["20 minutes","150+ words","Academic"],
  "Learning objectives: understand how a table task is different from a graph; select and group the most important data; write a clear overview and compare figures accurately.", SLIDES))
open("/home/claude/work/t1/table_task.html","w").write('<p>You should spend about 20 minutes on this task.</p><p><b>The table below shows how people travelled to work in one city in 1990, 2005 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.</b></p>'+T2.replace('class="dt"','style="border-collapse:collapse"').replace("<td>","<td style='border:1px solid #ccc;padding:4px 10px'>").replace("<th>","<th style='border:1px solid #ccc;padding:4px 10px'>")+'<p>Write at least 150 words.</p>')
