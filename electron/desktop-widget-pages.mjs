const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
export const WIDGET_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'";

/** Imported widgets are single-file, offline pages with no app bridge or local-file access. */
export function customWidgetPage(html) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${WIDGET_CSP}"></head><body>${html}</body></html>`;
}

export function builtinWidgetPage(kind, t) {
  const title = escape(t(`native.desktopWidgets.${kind}`));
  const words = key => escape(t(`native.desktopWidgets.${key}`));
  const content = kind === "clock"
    ? '<div id="time" class="time" aria-live="off"></div><div id="date" class="date"></div>'
    : kind === "notes"
      ? `<textarea maxlength="50000" id="notes" aria-label="${title}" placeholder="${words("notesHint")}"></textarea><span id="saved" role="status"></span>`
      : `<form id="form"><input id="task" maxlength="300" aria-label="${words("taskHint")}" placeholder="${words("taskHint")}"><button>${words("add")}</button></form><ul id="tasks"></ul><span id="saved" role="status"></span>`;
  const saved = JSON.stringify(t("native.desktopWidgets.saved")).replaceAll("<", "\\u003c");
  const storageError = JSON.stringify(t("native.desktopWidgets.storageError")).replaceAll("<", "\\u003c");
  const removeLabel = JSON.stringify(t("native.desktopWidgets.remove")).replaceAll("<", "\\u003c");
  const script = kind === "clock" ? `
    function tick(){const now=new Date();document.getElementById('time').textContent=new Intl.DateTimeFormat(navigator.language,{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(now);document.getElementById('date').textContent=new Intl.DateTimeFormat(navigator.language,{weekday:'long',month:'short',day:'numeric'}).format(now)}tick();setInterval(tick,1000);`
    : kind === "notes" ? `
    const notes=document.getElementById('notes');try{notes.value=localStorage.getItem('notes')||''}catch{}notes.addEventListener('input',()=>{try{localStorage.setItem('notes',notes.value);document.getElementById('saved').textContent=${saved}}catch{document.getElementById('saved').textContent=${storageError}}});`
    : `
    let tasks=[];try{const value=JSON.parse(localStorage.getItem('tasks')||'[]');if(Array.isArray(value))tasks=value.filter(t=>typeof t.text==='string').slice(0,100)}catch{}
    const list=document.getElementById('tasks');function save(){try{localStorage.setItem('tasks',JSON.stringify(tasks));document.getElementById('saved').textContent=${saved}}catch{document.getElementById('saved').textContent=${storageError}}}
    function draw(){list.textContent='';tasks.forEach((task,index)=>{const row=document.createElement('li'),label=document.createElement('label'),check=document.createElement('input'),text=document.createElement('span'),remove=document.createElement('button');check.type='checkbox';check.checked=!!task.done;check.addEventListener('change',()=>{task.done=check.checked;save();draw()});text.textContent=task.text;text.style.textDecoration=task.done?'line-through':'';label.append(check,text);remove.textContent='×';remove.setAttribute('aria-label',${removeLabel}+' '+task.text);remove.addEventListener('click',()=>{tasks.splice(index,1);save();draw()});row.append(label,remove);list.append(row)})}
    document.getElementById('form').addEventListener('submit',event=>{event.preventDefault();const input=document.getElementById('task');if(!input.value.trim()||tasks.length>=100)return;tasks.push({text:input.value.trim(),done:false});input.value='';save();draw()});draw();`;
  return customWidgetPage(`<style>
    :root{color-scheme:light dark;font:14px system-ui,sans-serif;color:#34151b;background:#fff5f6}*{box-sizing:border-box}body{margin:0;padding:18px}h1{margin:0 0 14px;font-size:13px;color:#ba2442;letter-spacing:.03em}.time{font-size:clamp(24px,9vw,38px);font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-1px}.date{margin-top:8px;opacity:.7}textarea{width:100%;height:calc(100vh - 100px);resize:none;border:0;background:transparent;color:inherit;font:inherit;line-height:1.6;padding:0}textarea:focus{outline:0}form{display:flex;gap:6px}input:not([type=checkbox]){min-width:0;flex:1;padding:8px;border:1px solid #dbb8bf;border-radius:8px;background:transparent;color:inherit}button{border:0;border-radius:8px;background:#d93251;color:white;padding:8px;cursor:pointer}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid #df3556;outline-offset:3px}ul{padding:0;list-style:none}li{display:flex;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid #dca6b033}label{display:flex;align-items:center;gap:8px;flex:1;min-width:0;overflow-wrap:anywhere}li button{background:transparent;color:inherit}#saved{font-size:11px;opacity:.65}@media(prefers-color-scheme:dark){:root{color:#f9e9ee;background:#211317}h1{color:#ff8fa5}input:not([type=checkbox]){border-color:#69434d}}
    </style><h1>${title}</h1>${content}<script>${script}</script>`);
}
