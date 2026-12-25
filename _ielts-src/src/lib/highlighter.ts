/**
 * A script added to library web pages so each person can highlight text for themselves.
 * The page runs in a sandboxed frame; it talks to the platform only with postMessage,
 * and the platform saves the highlights to the reader's own account.
 */
export const HIGHLIGHTER = String.raw`
<style>
mark.hl-mark{background:#fde68a;color:inherit;border-radius:2px;cursor:pointer;padding:0 1px}
mark.hl-mark.hl-on{background:#f9d65b;box-shadow:0 0 0 2px #e9b949}
.hl-ui{font-family:Manrope,system-ui,sans-serif}
.hl-pop{position:fixed;z-index:50;display:none;gap:4px;background:#24142f;color:#fff;padding:5px;border-radius:8px;box-shadow:0 10px 30px rgba(36,20,47,.35)}
.hl-pop button{all:unset;cursor:pointer;font:600 12px Manrope,sans-serif;padding:7px 11px;border-radius:5px;letter-spacing:.04em}
.hl-pop button:hover{background:rgba(255,255,255,.14)}
.hl-open{position:fixed;z-index:40;top:12px;right:14px;all:unset;cursor:pointer;font:700 11px Manrope,sans-serif;letter-spacing:.12em;text-transform:uppercase;background:#fff;color:#5b2384;border:1px solid #dccbe6;padding:8px 12px;border-radius:999px;box-shadow:0 6px 20px -10px rgba(36,20,47,.4)}
.hl-open{position:fixed;top:12px;right:14px;z-index:40}
.hl-panel{position:fixed;z-index:45;top:52px;right:14px;width:min(340px,calc(100vw - 28px));max-height:70vh;overflow:auto;background:#fff;border:1px solid #e6dcec;box-shadow:0 20px 50px -20px rgba(36,20,47,.45);padding:14px 16px;display:none}
.hl-panel h4{margin:0 0 8px;font:700 11px Manrope,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#b2328f}
.hl-panel .it{display:block;width:100%;text-align:left;border:0;border-left:3px solid #f9d65b;background:#fdfaf0;padding:8px 10px;margin:0 0 8px;font:14px/1.45 Georgia,serif;color:#24142f;cursor:pointer}
.hl-panel .it small{display:block;font:600 10px Manrope,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7d6e89;margin-top:4px}
.hl-panel .empty{font:13px/1.5 Manrope,sans-serif;color:#7d6e89}
/* full screen: every page is enlarged to fill the screen and stands in the middle */
body.fs .page{padding:20px 0;overflow-x:hidden;display:flex;flex-direction:column}
body.fs .page>*{flex:none;width:820px;margin:auto}
body.fs .bar{padding:12px 4vw}
body.fs .bar button{font-size:14px;padding:12px 22px}
body.fs .count{font-size:14px}
body.fs .hl-open:not(:hover):not(:focus-visible) .hl-lab{display:none}
</style>
<script>
(function(){
  // The platform tells the page when it is shown on the whole screen.
  var COL = 820, on = false, timer;
  function fit(){
    var stage = document.querySelector(".stage"); if (!stage) return;
    [].forEach.call(stage.querySelectorAll(".page"), function(p){
      var el = p.firstElementChild; if (!el) return;
      el.style.zoom = ""; if (!on) return;
      var byWidth = stage.clientWidth * 0.92 / COL, byHeight = (stage.clientHeight - 40) / el.offsetHeight;
      // a long page keeps a readable size and scrolls
      el.style.zoom = Math.max(1, Math.min(byWidth, Math.max(byHeight, 1.25))).toFixed(3);
    });
  }
  function later(){ clearTimeout(timer); timer = setTimeout(fit, 60); }
  window.addEventListener("message", function(e){
    if (!e.data || !e.data.__hl || e.data.type !== "full") return;
    on = !!e.data.on; document.body.classList.toggle("fs", on); fit();
  });
  window.addEventListener("resize", later);
  document.addEventListener("load", function(e){ if (on && e.target.tagName === "IMG") later(); }, true);
  if (document.fonts) document.fonts.ready.then(later);
})();
(function(){
  var items = [], pages = [], pop, panel, openBtn, cur = null;
  function send(m){ m.__hl = 1; parent.postMessage(m, "*"); }
  function getPages(){ var p = [].slice.call(document.querySelectorAll(".page")); return p.length ? p : [document.querySelector(".wrap") || document.body]; }
  function pageOf(node){ for (var i = 0; i < pages.length; i++) if (pages[i].contains(node)) return i; return -1; }
  function texts(root){
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), a = [], n;
    while ((n = w.nextNode())) a.push(n);
    return a;
  }
  function wrap(h){
    var root = pages[h.p]; if (!root) return;
    var c = 0, list = texts(root);
    for (var i = 0; i < list.length; i++){
      var t = list[i], a = c, b = c + t.length; c = b;
      if (b <= h.s || a >= h.e || !t.nodeValue.trim()) continue;
      var from = Math.max(h.s, a) - a, to = Math.min(h.e, b) - a, node = t;
      if (from > 0) node = node.splitText(from);
      if (to - from < node.length) node.splitText(to - from);
      var m = document.createElement("mark"); m.className = "hl-mark"; m.setAttribute("data-id", h.id);
      node.parentNode.insertBefore(m, node); m.appendChild(node);
    }
  }
  function unwrap(id){
    [].forEach.call(document.querySelectorAll('mark.hl-mark[data-id="' + id + '"]'), function(m){
      var p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize();
    });
  }
  function save(){ send({ type: "save", items: items }); render(); }
  function render(){
    openBtn.innerHTML = "★<span class=\"hl-lab\"> My highlights" + (items.length ? " (" + items.length + ")" : "") + "</span>"; openBtn.setAttribute("aria-label", "My highlights");
    var sorted = items.slice().sort(function(a, b){ return a.p - b.p || a.s - b.s; });
    panel.innerHTML = "<h4>My highlights</h4>" + (sorted.length ? "" : '<div class="empty">Select any text on a page and press “Highlight”. Only you can see your highlights.</div>');
    sorted.forEach(function(h){
      var b = document.createElement("button"); b.className = "it";
      b.textContent = h.t; var sm = document.createElement("small"); sm.textContent = "Page " + (h.p + 1); b.appendChild(sm);
      b.onclick = function(){ goTo(h); };
      panel.appendChild(b);
    });
  }
  function goTo(h){
    var dots = document.querySelectorAll(".dots i");
    if (dots[h.p]) dots[h.p].click();
    setTimeout(function(){ var m = document.querySelector('mark.hl-mark[data-id="' + h.id + '"]'); if (m) m.scrollIntoView({ block: "center", behavior: "smooth" }); }, 750);
    panel.style.display = "none";
  }
  function showPop(x, y, html){ pop.innerHTML = html; pop.style.display = "flex"; pop.style.left = Math.max(8, Math.min(x, innerWidth - pop.offsetWidth - 8)) + "px"; pop.style.top = Math.max(8, y) + "px"; }
  function hidePop(){ pop.style.display = "none"; cur = null; [].forEach.call(document.querySelectorAll(".hl-on"), function(m){ m.classList.remove("hl-on"); }); }
  function onSelect(){
    var sel = getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    var r = sel.getRangeAt(0), p = pageOf(r.commonAncestorContainer), text = r.toString();
    if (p < 0 || !text.trim()) return;
    var pre = document.createRange(); pre.selectNodeContents(pages[p]); pre.setEnd(r.startContainer, r.startOffset);
    var s = pre.toString().length;
    cur = { id: String(Date.now()), p: p, s: s, e: s + text.length, t: text.replace(/\s+/g, " ").trim().slice(0, 280) };
    var rect = r.getBoundingClientRect();
    showPop(rect.left + rect.width / 2 - 50, rect.top - 46 < 8 ? rect.bottom + 8 : rect.top - 46, '<button data-a="add">✦ Highlight</button>');
  }
  function init(saved){
    pages = getPages(); items = Array.isArray(saved) ? saved : [];
    items.forEach(wrap);
    pop = document.createElement("div"); pop.className = "hl-ui hl-pop"; document.body.appendChild(pop);
    openBtn = document.createElement("button"); openBtn.className = "hl-ui hl-open"; document.body.appendChild(openBtn);
    panel = document.createElement("div"); panel.className = "hl-ui hl-panel"; document.body.appendChild(panel);
    openBtn.onclick = function(){ panel.style.display = panel.style.display === "block" ? "none" : "block"; };
    render();
    pop.addEventListener("mousedown", function(e){ e.preventDefault(); });
    pop.addEventListener("click", function(e){
      var a = e.target.getAttribute && e.target.getAttribute("data-a");
      if (a === "add" && cur){ items.push(cur); wrap(cur); getSelection().removeAllRanges(); save(); }
      if (a === "del" && cur){ unwrap(cur.id); var id = cur.id; items = items.filter(function(h){ return h.id !== id; }); save(); }
      hidePop();
    });
    document.addEventListener("mouseup", function(e){ if (e.target.closest && e.target.closest(".hl-ui")) return; setTimeout(onSelect, 10); });
    document.addEventListener("touchend", function(){ setTimeout(onSelect, 300); });
    document.addEventListener("mousedown", function(e){ if (!(e.target.closest && e.target.closest(".hl-ui"))) hidePop(); });
    document.addEventListener("click", function(e){
      var m = e.target.closest && e.target.closest("mark.hl-mark"); if (!m || !getSelection().isCollapsed) return;
      var id = m.getAttribute("data-id"); cur = items.filter(function(h){ return h.id === id; })[0] || null; if (!cur) return;
      [].forEach.call(document.querySelectorAll('mark.hl-mark[data-id="' + id + '"]'), function(x){ x.classList.add("hl-on"); });
      var rect = m.getBoundingClientRect(); showPop(rect.left, rect.top - 46 < 8 ? rect.bottom + 8 : rect.top - 46, '<button data-a="del">Remove highlight</button>');
    });
  }
  window.addEventListener("message", function(e){ if (e.data && e.data.__hl && e.data.type === "init") init(e.data.items); });
  send({ type: "ready" });
})();
</script>`;

/** Put the highlighter into a page's HTML (after the page's own scripts, so the book pages already exist). */
export function withHighlighter(html: string) {
  return html.includes("</body>") ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, HIGHLIGHTER + "</body>") : html + HIGHLIGHTER;
}
