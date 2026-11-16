/* GN Hub · Grupo Norte — app v1.0 */
"use strict";
const VERSION = "1.0.0";

const ICONS = ["map","box","users","smile","shield","calcheck","grid","cloud","chart","file","tool","folder","link","mail","cal","chat"];
const COLORS = ["#1E4F8C","#0B1F3A","#C9A227","#2E8B57","#E07B24","#3AA7D8","#7A4FB5","#C0392B","#16877A","#5D6D7E"];
const CATS = ["Gerencia","Proyectos y Condominios","Logística","Personal","Atención al Afiliado","Experiencias","Prevención y Emergencias","Reportes"];

/* Unidades y su logotipo (carpeta logos/). Las que no tienen logo muestran sus iniciales. */
const UNITS = [
  {code:"GN (Corporativo)", name:"Grupo Norte", logo:"GN"},
  {code:"ABC", name:"Aucallama Beach Club", logo:"ABC"},
  {code:"CCC", name:"Calango Country Club", logo:"CCC"},
  {code:"CLC", name:"Cieneguilla Country Club", logo:"CLC"},
  {code:"PGN", name:"Condominio Huanchuy", logo:"PGN"},
  {code:"QVC", name:"Sunsol Vacation Club", logo:"QVC"},
  {code:"PC",  name:"Calango Condominio", logo:"PC"},
  {code:"PCL", name:"Cieneguilla Condominio", logo:"PCL"},
  {code:"ALT", name:"Altos del Country", logo:"ALT"},
  {code:"TDC", name:"Terrazas del Country", logo:"TDC"},
  {code:"ADC", name:"Alameda del Country", logo:"ADC"},
  {code:"SUI", name:"Suite", logo:null}
];
const unitOf = c => UNITS.find(u => u.code === c) || {code:c, name:c, logo:null};
const logoImg = (c, alt) => { const u = unitOf(c); return u.logo ? `<img src="logos/${u.logo}.webp" alt="${esc(alt || u.name)}" loading="lazy">` : `<b>${esc((u.code||"?").slice(0,3))}</b>`; };

const PANEL_SUPER = {h1:"#0B1F3A",h2:"#13305A",h3:"#1E4F8C",acc:"#C9A227",acc2:"#E3C565"};
const PANEL_COLAB = [
  {id:"teal",name:"Verde azulado",h1:"#0C3B38",h2:"#125C56",h3:"#1A8478",acc:"#F2C14E",acc2:"#F7D98A"},
  {id:"vino",name:"Vino",h1:"#3A0F1E",h2:"#5E1A33",h3:"#8A2A4C",acc:"#F0C987",acc2:"#F7DEB0"},
  {id:"grafito",name:"Grafito",h1:"#1C1F24",h2:"#2D323A",h3:"#4A525E",acc:"#F28C38",acc2:"#F7B27A"},
  {id:"azul",name:"Azul cielo",h1:"#0D3A5C",h2:"#155A8A",h3:"#2386C8",acc:"#FFFFFF",acc2:"#DCEFFC"}
];

/* ---------- Estado ---------- */
const LS = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} }
};
let API = (window.GNHUB_CONFIG && window.GNHUB_CONFIG.API_URL || "").trim() || LS.get("gnhub_api", "");
let token = LS.get("gnhub_token", null);
let D = LS.get("gnhub_cache", null);          // última data recibida
let theme = LS.get("gnhub_theme", "light");
let view = "home", cat = "Todas", query = "", editing = false, activity = null;

const $ = s => document.querySelector(s);
const ic = (n, st) => `<svg class="i"${st ? ` style="${st}"` : ""}><use href="#i-${n}"/></svg>`;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const me = () => D && D.me;
const isSuper = () => me() && me().role === "super";
const initials = n => String(n||"").split(/\s+/).map(w => w[0]).slice(0,2).join("").toUpperCase();
const norm = s => String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const prefsKey = () => "gnhub_prefs_" + (me() ? me().id : "x");
const P = () => { const p = LS.get(prefsKey(), null) || {favs: isSuper() ? ["ecn","fen"] : [], recent: [], skip: false}; return p; };
const saveP = p => LS.set(prefsKey(), p);

/* ---------- API ---------- */
function busy(on){ const b = $("#bar"); if(on){ b.className = "on"; } else { b.className = "done"; setTimeout(() => b.className = "", 350); } }
async function api(action, payload){
  if(!API) throw new Error("GN Hub no está conectado a su servicio de datos.");
  busy(true);
  try{
    const r = await fetch(API, {method:"POST", body: JSON.stringify(Object.assign({action, token}, payload || {}))});
    const j = await r.json();
    if(!j.ok){
      if(j.code === "AUTH"){ endSession(); showLogin(j.error); }
      const e = new Error(j.error || "Error"); e.handled = j.code === "AUTH"; throw e;
    }
    document.body.classList.remove("isoff");
    return j;
  }catch(e){
    if(e instanceof TypeError){ document.body.classList.add("isoff"); throw new Error("Sin conexión con el servicio. Revisa tu internet."); }
    throw e;
  }finally{ busy(false); }
}
function setData(j){
  D = {me: j.me, apps: j.apps || [], quick: j.quick || [], panel: j.panel || "teal", users: j.users || null};
  LS.set("gnhub_cache", D);
}
async function refresh(){
  try{ const j = await api("data"); setData(j); start(); }
  catch(e){ if(!e.handled && D) toast(e.message); }
}

/* ---------- Sesión ---------- */
function showLogin(msg){
  $("#login").classList.remove("hide");
  $("#lerr").textContent = msg || "";
  setTimeout(() => { const u = $("#fLogin [name=u]"); if(u && !u.value) u.focus(); }, 60);
}
function endSession(){ token = null; LS.del("gnhub_token"); LS.del("gnhub_cache"); D = null; editing = false; document.body.classList.remove("editing"); view = "home"; }
$("#fLogin").onsubmit = async e => {
  e.preventDefault();
  const f = new FormData(e.target), b = $("#bLogin");
  b.disabled = true; b.innerHTML = `<span class="spin"></span> Ingresando…`; $("#lerr").textContent = "";
  try{
    const j = await api("login", {usuario: f.get("u"), clave: f.get("p")});
    token = j.token; LS.set("gnhub_token", token); setData(j);
    e.target.reset(); $("#login").classList.add("hide"); start();
    if(j.me.mustChange) passForm(true);
  }catch(err){ $("#lerr").textContent = err.message; }
  finally{ b.disabled = false; b.textContent = "Ingresar"; }
};
async function logout(){
  const t = token;
  endSession(); showLogin();
  if(t && API){ try{ await fetch(API, {method:"POST", body: JSON.stringify({action:"logout", token: t})}); }catch(e){} }
}

function applyPanel(override){
  const p = override || (isSuper() ? PANEL_SUPER : (PANEL_COLAB.find(x => x.id === D.panel) || PANEL_COLAB[0]));
  const r = document.documentElement.style;
  ["h1","h2","h3","acc","acc2"].forEach(k => r.setProperty("--"+k, p[k]));
  document.querySelector("meta[name=theme-color]").content = p.h1;
}

function start(){
  if(!me()){ showLogin(); return; }
  $("#login").classList.add("hide");
  applyPanel(); greet();
  const u = me(), unit = unitOf(u.unit);
  const hl = $("#hLogo");
  if(isSuper() || !unit.logo || unit.logo === "GN"){ hl.className = "blogo"; hl.innerHTML = `<picture><source media="(min-width:700px)" srcset="logos/GN_H.webp"><img src="logos/GN.webp" alt="Grupo Norte"></picture>`; }
  else { hl.className = "blogo"; hl.innerHTML = logoImg(u.unit); }
  $("#sub").textContent = isSuper() ? "Grupo Norte · Gerencia Corporativa de Operaciones" : `Panel de Colaboradores · ${unit.name}`;
  $("#role").innerHTML = isSuper() ? `${ic("key","width:13px;height:13px")}Superadministrador` : `${ic("user","width:13px;height:13px")}Colaborador · ${esc(u.unit)}`;
  $("#nEdit").style.display = isSuper() ? "" : "none";
  if(!isSuper() && editing){ editing = false; document.body.classList.remove("editing"); }
  navOn();
  render();
}
function greet(){
  const h = new Date().getHours();
  const g = h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
  $("#hello").textContent = `${g}, ${String(me().name).split(" ")[0]}`;
  const d = new Date().toLocaleDateString("es-PE", {weekday:"long", day:"numeric", month:"long", year:"numeric"});
  $("#today").textContent = d[0].toUpperCase() + d.slice(1);
}
function navOn(){ document.querySelectorAll("nav.bottom button").forEach(b => b.classList.toggle("on", b.dataset.v === (editing ? "edit" : view))); }

/* ---------- Vista ---------- */
const myApps = () => D.apps || [];
function chips(){
  const used = [...new Set(myApps().map(a => a.cat))];
  const list = ["Todas", ...CATS.filter(c => used.includes(c)), ...used.filter(c => c && !CATS.includes(c))];
  $("#chips").style.display = view === "account" ? "none" : "";
  $(".search").style.display = view === "account" ? "none" : "";
  $("#chips").innerHTML = list.map(c => `<button class="chip ${c === cat ? "on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
}
function match(a){
  if(!editing && !a.active) return false;
  if(cat !== "Todas" && a.cat !== cat) return false;
  if(!query) return true;
  const t = norm(a.name + " " + a.desc + " " + a.cat + " " + (a.tags || ""));
  return query.split(/\s+/).every(w => t.includes(w));
}
function tile(a, extra){
  const fav = P().favs.includes(a.id);
  const nUsers = D.users ? D.users.filter(u => u.role === "colab" && u.apps.includes(a.id)).length : 0;
  const badges = [
    extra || "",
    a.access === "lock" ? `<span class="badge lock">${ic("lock","width:12px;height:12px")}Con clave</span>` : `<span class="badge free">Libre acceso</span>`,
    a.url ? "" : `<span class="badge pend">Enlace pendiente</span>`,
    editing ? `<span class="badge">${ic("users","width:12px;height:12px")}${nUsers} colaboradores</span>` : "",
    !a.active ? `<span class="badge">Oculta</span>` : ""
  ].join("");
  return `<div class="tile ${a.active ? "" : "off"}" data-open="${esc(a.id)}">
    <button class="star ${fav ? "on" : ""}" data-fav="${esc(a.id)}" title="Favorita">${ic("star")}</button>
    <div class="tile-h">
      <div class="ico" style="background:${esc(a.color)}">${ic(a.icon)}</div>
      <div style="padding-right:30px"><div class="tname">${esc(a.name)}</div><div class="tcat">${esc(a.cat)}</div></div>
    </div>
    <div class="tdesc">${esc(a.desc)}</div>
    <div class="tfoot">${badges}</div>
    <div class="edit-bar">
      <button class="ebtn" data-ed="${esc(a.id)}" title="Editar">${ic("edit")}</button>
      <button class="ebtn" data-mv="${esc(a.id)}|-1" title="Subir">${ic("up")}</button>
      <button class="ebtn" data-mv="${esc(a.id)}|1" title="Bajar">${ic("down")}</button>
      <button class="ebtn" data-hide="${esc(a.id)}" title="${a.active ? "Ocultar" : "Mostrar"}">${ic(a.active ? "eyeoff" : "eye")}</button>
    </div>
  </div>`;
}
function userRow(u){
  const n = u.role === "super" ? "Todas" : u.apps.length;
  const st = !u.hasPass ? `<span class="badge nopass">Sin acceso generado</span>` : !u.active ? `<span class="badge">Inactivo</span>` : u.mustChange ? `<span class="badge lock">Clave temporal</span>` : "";
  return `<div class="urow" style="${u.active ? "" : "opacity:.55"}">
    <div class="ulogo">${logoImg(u.unit)}</div>
    <div class="meta"><b>${esc(u.name)}</b><small>${esc(u.user)} · ${esc(u.cargo || "")} · ${esc(u.unit)} · ${n} plataformas${u.lastLogin ? " · último ingreso " + ago(u.lastLogin).toLowerCase() : ""}</small><div style="margin-top:4px">${st}</div></div>
    <button class="ebtn" style="flex:none;width:38px" data-ue="${esc(u.id)}" title="Editar">${ic("edit")}</button>
  </div>`;
}

function render(){
  if(!me()) return;
  chips();
  let html = "";
  const mine = myApps();
  if(view === "home"){
    const favs = P().favs.map(id => mine.find(a => a.id === id)).filter(a => a && match(a));
    const all = mine.filter(match);
    if(favs.length && !editing && cat === "Todas" && !query)
      html += `<div class="sec"><h3>Favoritas</h3><span>${favs.length}</span></div><div class="grid">${favs.map(a => tile(a)).join("")}</div>`;
    html += `<div class="sec"><h3>${editing ? "Editar plataformas" : isSuper() ? "Plataformas" : "Mis plataformas"}</h3><span>${all.length}</span></div>`;
    html += all.length || editing
      ? `<div class="grid">${all.map(a => tile(a)).join("")}<button class="tile add" id="bAdd">${ic("plus")}<b>Agregar plataforma</b></button></div>`
      : `<div class="empty">${query ? `No hay coincidencias para “${esc(query)}”.` : "Aún no tienes plataformas asignadas. Consulta con la Gerencia de Operaciones."}</div>`;
    if(!editing && cat === "Todas" && !query && (D.quick || []).length)
      html += `<div class="sec"><h3>Accesos rápidos</h3></div><div class="quick">${D.quick.map(q => `<a class="q" href="${esc(q.url)}" target="_blank" rel="noopener"><span class="ico" style="background:${esc(q.color)}">${ic(q.icon)}</span>${esc(q.name)}</a>`).join("")}</div>`;
    if(editing && D.users){
      const colab = D.users.filter(u => u.role === "colab");
      html += `<div class="sec"><h3>Usuarios</h3><span>${colab.filter(u => u.active && u.hasPass).length} de ${colab.length} con acceso</span></div>
        ${D.users.map(userRow).join("")}
        <button class="tile add" id="bAddU" style="min-height:56px;flex-direction:row;gap:8px;width:100%">${ic("plus")}<b>Agregar colaborador</b></button>
        <div class="sec"><h3>Color del panel de colaboradores</h3></div>
        <div class="list-opt">${PANEL_COLAB.map(p => `<button data-panel="${p.id}" style="${D.panel === p.id ? "border-color:" + p.h3 + ";border-width:2px" : ""}"><span class="av" style="background:linear-gradient(135deg,${p.h1},${p.h3});width:34px;height:34px;border:3px solid ${p.acc}"></span><div>${p.name}<small>${D.panel === p.id ? "En uso" : "Toca para aplicarlo"}</small></div></button>`).join("")}</div>
        <div class="sec"><h3>Actividad reciente</h3><span><button class="chip" id="bAct">${activity ? "Actualizar" : "Ver"}</button></span></div>
        ${activity ? `<div class="actbox">${activity.length ? activity.map(x => `<div class="act">${ic(x.action === "abrir" ? "open" : x.action === "ingreso" ? "user" : "edit","width:16px;height:16px;color:var(--muted)")}<div><b>${esc(x.user)}</b> · ${esc(actLabel(x))}<small>${new Date(x.t).toLocaleString("es-PE",{dateStyle:"medium",timeStyle:"short"})}</small></div></div>`).join("") : `<div class="empty">Sin actividad aún.</div>`}</div>` : ""}`;
    }
  }else if(view === "fav"){
    const favs = P().favs.map(id => mine.find(a => a.id === id)).filter(a => a && match(a));
    html += `<div class="sec"><h3>Favoritas</h3><span>${favs.length}</span></div>`;
    html += favs.length ? `<div class="grid">${favs.map(a => tile(a)).join("")}</div>` : `<div class="empty">Marca una plataforma con ★ para tenerla aquí.</div>`;
  }else if(view === "recent"){
    const rec = P().recent.map(r => ({a: mine.find(x => x.id === r.id), t: r.t})).filter(r => r.a && match(r.a));
    html += `<div class="sec"><h3>Abiertas recientemente en este equipo</h3><span>${rec.length}</span></div>`;
    html += rec.length ? `<div class="grid">${rec.map(r => tile(r.a, `<span class="badge">${ic("clock","width:12px;height:12px")}${ago(r.t)}</span>`)).join("")}</div>` : `<div class="empty">Aún no has abierto plataformas desde GN Hub.</div>`;
  }else if(view === "account"){
    const u = me(), unit = unitOf(u.unit);
    html += `<div class="sec"><h3>Mi cuenta</h3></div>
      <div class="urow"><div class="ulogo" style="width:72px;height:56px">${logoImg(u.unit)}</div>
      <div class="meta"><b style="font-size:16px">${esc(u.name)}</b><small>${esc(u.cargo || "")} · ${esc(unit.name)}<br>Usuario: ${esc(u.user)} · ${isSuper() ? "Superadministrador" : "Colaborador"}</small></div></div>
      <div class="list-opt">
        <button id="bPass">${ic("key")}<div>Cambiar mi clave de GN Hub<small>Las claves de cada plataforma se gestionan dentro de ella</small></div></button>
        <button id="bNotice">${ic("lock")}<div>Aviso de acceso con clave<small>${P().skip ? "Desactivado · toca para activarlo" : "Activado · se muestra antes de abrir una plataforma con clave"}</small></div></button>
        <button id="bInst2">${ic("download")}<div>Instalar GN Hub en este equipo<small>Celular, laptop o PC</small></div></button>
        <button id="bRef">${ic("clock")}<div>Actualizar datos<small>Trae los cambios más recientes</small></div></button>
        <button id="bOut2">${ic("logout")}<div>Cerrar sesión</div></button>
      </div>`;
  }
  $("#view").innerHTML = html;
}
function actLabel(x){
  if(x.action === "abrir") return "abrió " + x.detail;
  if(x.action === "ingreso") return "ingresó a GN Hub";
  if(x.action === "clave") return "cambió su clave";
  return x.detail || x.action;
}
function ago(t){ const m = Math.round((Date.now() - t) / 60000); if(m < 1) return "Ahora"; if(m < 60) return `Hace ${m} min`; const h = Math.round(m / 60); if(h < 24) return `Hace ${h} h`; return `Hace ${Math.round(h / 24)} d`; }
function toast(t){ const e = $("#toast"); e.textContent = t; e.classList.add("show"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("show"), 2800); }
function openModal(h){ $("#modal").innerHTML = h; $("#ov").classList.add("show"); }
function closeModal(){ if($("#ov").dataset.lock) return; $("#ov").classList.remove("show"); }
const mhead = t => `<div class="mh"><h4>${t}</h4><button class="hbtn" style="background:var(--bg);border-color:var(--line)" data-close>${ic("x")}</button></div>`;
async function run(btn, fn){
  const old = btn ? btn.innerHTML : null;
  if(btn){ btn.disabled = true; btn.innerHTML = `<span class="spin"></span>`; }
  try{ return await fn(); }
  catch(e){ if(!e.handled) toast(e.message); }
  finally{ if(btn && document.body.contains(btn)){ btn.disabled = false; btn.innerHTML = old; } }
}

/* ---------- Abrir plataforma ---------- */
function go(a){
  const p = P(); p.recent = [{id: a.id, t: Date.now()}, ...p.recent.filter(r => r.id !== a.id)].slice(0, 8); saveP(p);
  const l = document.createElement("a"); l.href = a.url; l.target = "_blank"; l.rel = "noopener"; document.body.appendChild(l); l.click(); l.remove();
  if(API && token) fetch(API, {method:"POST", body: JSON.stringify({action:"logOpen", token, appId: a.id})}).catch(() => {});
}
function openApp(id){
  const a = myApps().find(x => x.id === id); if(!a) return;
  if(!a.url){ toast(isSuper() ? "Enlace pendiente: cárgalo en Editar" : "Enlace aún no disponible"); return; }
  if(a.access === "lock" && !P().skip){
    openModal(`${mhead("Acceso con clave")}
      <div class="tile-h" style="margin-bottom:14px"><div class="ico" style="background:${esc(a.color)}">${ic(a.icon)}</div><div><div class="tname">${esc(a.name)}</div><div class="tcat">${esc(a.cat)}</div></div></div>
      <div class="msg">Esta plataforma te pedirá <b>tu usuario y clave</b> al abrirse.\nUsa las credenciales que te asignaron para <b>${esc(a.name)}</b>.\n\nSi no las tienes o las olvidaste, solicítalas a la Gerencia de Operaciones.</div>
      <label style="display:flex;gap:8px;align-items:center;font-size:13px;color:var(--muted);margin-top:12px"><input type="checkbox" id="cSkip"> No volver a mostrar este aviso</label>
      <div class="mbtns"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="bGo">${ic("open","width:16px;height:16px;vertical-align:-3px")} Continuar</button></div>`);
    $("#bGo").onclick = () => { if($("#cSkip").checked){ const p = P(); p.skip = true; saveP(p); } closeModal(); go(a); };
    return;
  }
  go(a);
}

/* ---------- Formularios (superadministrador) ---------- */
function editForm(a){
  const isNew = !a;
  a = a || {id: "p" + Date.now().toString(36), name: "", cat: CATS[0], desc: "", icon: "link", color: COLORS[0], access: "lock", url: "", active: true, tags: ""};
  const colab = (D.users || []).filter(u => u.role === "colab");
  openModal(`${mhead(isNew ? "Nueva plataforma" : "Editar plataforma")}
  <form id="fe">
    <div class="f"><label>Nombre</label><input name="name" required value="${esc(a.name)}" placeholder="Ej. GN Mantenimiento"></div>
    <div class="f"><label>Enlace (URL /exec de Apps Script u otro)</label><input name="url" type="url" value="${esc(a.url)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
    <div class="f"><label>Descripción corta</label><textarea name="desc" rows="2">${esc(a.desc)}</textarea></div>
    <div class="row">
      <div class="f"><label>Categoría</label><select name="cat">${[...new Set([...CATS, a.cat])].map(c => `<option ${c === a.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="f"><label>Acceso</label><select name="access"><option value="lock" ${a.access === "lock" ? "selected" : ""}>Con clave</option><option value="free" ${a.access === "free" ? "selected" : ""}>Libre acceso</option></select></div>
    </div>
    <div class="f"><label>Colaboradores con acceso <a href="#" id="selAll" style="float:right;font-weight:500">Marcar todos</a></label><div class="checks">${colab.map(u => `<label><input type="checkbox" name="cu" value="${esc(u.id)}" ${u.apps.includes(a.id) ? "checked" : ""}>${esc(u.name)}</label>`).join("")}</div></div>
    <div class="f"><label>Palabras clave para el buscador</label><input name="tags" value="${esc(a.tags)}" placeholder="unidades, módulos…"></div>
    <div class="f"><label>Ícono</label><div class="pick" id="pIcon">${ICONS.map(i => `<button type="button" data-i="${i}" class="${i === a.icon ? "on" : ""}">${ic(i)}</button>`).join("")}</div></div>
    <div class="f"><label>Color</label><div class="pick" id="pColor">${COLORS.map(c => `<button type="button" class="sw ${c === a.color ? "on" : ""}" data-co="${c}" style="background:${c}"></button>`).join("")}</div></div>
    <div class="mbtns">${isNew ? "" : `<button type="button" class="btn danger" id="bDel">Eliminar</button>`}<button type="submit" class="btn pri" id="bSave">Guardar</button></div>
  </form>`);
  let icon = a.icon, color = a.color;
  $("#selAll").onclick = e => { e.preventDefault(); const cs = [...document.querySelectorAll("#fe [name=cu]")]; const all = cs.every(c => c.checked); cs.forEach(c => c.checked = !all); };
  $("#pIcon").onclick = e => { const b = e.target.closest("[data-i]"); if(!b) return; icon = b.dataset.i; [...$("#pIcon").children].forEach(x => x.classList.toggle("on", x === b)); };
  $("#pColor").onclick = e => { const b = e.target.closest("[data-co]"); if(!b) return; color = b.dataset.co; [...$("#pColor").children].forEach(x => x.classList.toggle("on", x === b)); };
  $("#fe").onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    const o = Object.assign({}, a, {name: f.get("name").trim(), url: f.get("url").trim(), desc: f.get("desc").trim(), cat: f.get("cat"), access: f.get("access"), tags: f.get("tags").trim(), icon, color});
    run($("#bSave"), async () => { const j = await api("saveApp", {app: o, users: f.getAll("cu")}); setData(j); closeModal(); render(); toast(isNew ? "Plataforma agregada" : "Cambios guardados"); });
  };
  const d = $("#bDel");
  if(d) d.onclick = () => {
    if(!d.dataset.sure){ d.dataset.sure = 1; d.textContent = "¿Confirmar?"; return; }
    run(d, async () => { const j = await api("deleteApp", {id: a.id}); setData(j); closeModal(); render(); toast("Plataforma eliminada"); });
  };
}

function credMsg(u, pass, isNew){
  const names = (D.apps || []).filter(a => u.apps.includes(a.id)).map(a => "• " + a.name).join("\n");
  const link = location.origin + location.pathname.replace(/index\.html$/, "");
  return `Hola ${String(u.name).split(" ")[0]},\n\n${isNew ? "Se habilitó tu acceso a GN Hub" : "Se restableció tu clave de GN Hub"}, la app de plataformas de Grupo Norte.\n\nIngresa aquí: ${link}\nUsuario: ${u.user}\nClave temporal: ${pass}\n\nAl ingresar se te pedirá crear tu propia clave. Puedes instalar GN Hub en tu celular o computadora desde la opción "Instalar".\n\nPlataformas asignadas:\n${names || "• (ninguna aún)"}\n\nLas plataformas con clave te pedirán además tu usuario y clave propios de cada una.\n\nGerencia Corporativa de Operaciones · Grupo Norte`;
}
function showMsg(u, pass, isNew){
  const m = credMsg(u, pass, isNew);
  const wa = "https://wa.me/?text=" + encodeURIComponent(m);
  openModal(`${mhead(isNew ? "Acceso generado" : "Clave restablecida")}
    <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Envía este mensaje a <b>${esc(u.name)}</b>. La clave temporal solo se muestra ahora.</p>
    <div class="msg" id="mtxt">${esc(m)}</div>
    <div class="mbtns"><a class="btn" style="display:grid;place-items:center;text-decoration:none" href="${wa}" target="_blank" rel="noopener">WhatsApp</a><button class="btn pri" id="bCp">Copiar mensaje</button></div>`);
  $("#bCp").onclick = async () => { try{ await navigator.clipboard.writeText(m); toast("Mensaje copiado"); }catch(e){ const r = document.createRange(); r.selectNodeContents($("#mtxt")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Texto seleccionado: cópialo"); } };
}
function userForm(u){
  const isNew = !u;
  u = u || {id: "", name: "", user: "", unit: "ABC", cargo: "", role: "colab", apps: [], active: true, hasPass: false};
  const sup = u.role === "super";
  openModal(`${mhead(isNew ? "Nuevo colaborador" : sup ? "Superadministrador" : "Editar colaborador")}
  <form id="fu">
    <div class="f"><label>Nombre completo</label><input name="name" required value="${esc(u.name)}"></div>
    <div class="row">
      <div class="f"><label>Usuario</label><input name="user" required value="${esc(u.user)}" autocapitalize="none" spellcheck="false" placeholder="ej. mpastor"></div>
      <div class="f"><label>Unidad</label><select name="unit" id="sUnit">${UNITS.map(x => `<option value="${esc(x.code)}" ${x.code === u.unit ? "selected" : ""}>${esc(x.code)}</option>`).join("")}</select></div>
    </div>
    <div class="unitpv"><div class="ulogo" id="uPv">${logoImg(u.unit)}</div><small style="color:var(--muted)" id="uNm">${esc(unitOf(u.unit).name)}</small></div>
    <div class="f" style="margin-top:12px"><label>Cargo</label><input name="cargo" value="${esc(u.cargo)}" placeholder="Ej. Administrador, Adjunto, Logística…"></div>
    ${sup ? `<p style="font-size:13px;color:var(--muted);margin-bottom:12px">Tiene acceso a todas las plataformas y a la edición de GN Hub.</p>` : `
    <div class="f"><label>Plataformas asignadas</label><div class="checks">${(D.apps || []).map(a => `<label><input type="checkbox" name="ap" value="${esc(a.id)}" ${u.apps.includes(a.id) ? "checked" : ""}>${esc(a.name)}</label>`).join("")}</div></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin:4px 0 6px"><input type="checkbox" name="active" ${u.active ? "checked" : ""}> Acceso activo</label>`}
    <div class="mbtns">${isNew ? "" : `<button type="button" class="btn" id="bRp">${ic("key","width:16px;height:16px;vertical-align:-3px")} ${u.hasPass ? "Restablecer clave" : "Generar acceso"}</button>`}<button class="btn pri" id="bSaveU">${isNew ? "Crear y generar acceso" : "Guardar"}</button></div>
    ${isNew || sup ? "" : `<div class="mbtns" style="margin-top:8px"><button type="button" class="btn danger" id="bDu">Eliminar colaborador</button></div>`}
  </form>`);
  $("#sUnit").onchange = e => { $("#uPv").innerHTML = logoImg(e.target.value); $("#uNm").textContent = unitOf(e.target.value).name; };
  $("#fu").onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    const o = {id: u.id, name: f.get("name").trim(), user: f.get("user").trim().toLowerCase(), unit: f.get("unit"), cargo: f.get("cargo").trim()};
    if(!sup){ o.apps = f.getAll("ap"); o.active = !!f.get("active"); }
    run($("#bSaveU"), async () => {
      const j = await api("saveUser", {user: o}); setData(j); render();
      if(j.temp){ showMsg(D.users.find(x => x.id === j.userId), j.temp, true); } else { closeModal(); toast("Colaborador actualizado"); }
      if(o.id === me().id) start();
    });
  };
  const rp = $("#bRp");
  if(rp) rp.onclick = () => run(rp, async () => { const first = !u.hasPass; const j = await api("resetPass", {id: u.id}); setData(j); render(); showMsg(D.users.find(x => x.id === j.userId), j.temp, first); });
  const du = $("#bDu");
  if(du) du.onclick = () => {
    if(!du.dataset.sure){ du.dataset.sure = 1; du.textContent = "¿Confirmar eliminación?"; return; }
    run(du, async () => { const j = await api("deleteUser", {id: u.id}); setData(j); closeModal(); render(); toast("Colaborador eliminado"); });
  };
}
function passForm(forced){
  openModal(`${forced ? `<div class="mh"><h4>Crea tu nueva clave</h4></div><p style="font-size:13px;color:var(--muted);margin-bottom:12px">Por seguridad, cambia la clave temporal antes de continuar.</p>` : mhead("Cambiar mi clave")}
  <form id="fp">
    ${forced ? "" : `<div class="f"><label>Clave actual</label><input name="o" type="password" autocomplete="current-password" required></div>`}
    <div class="f"><label>Nueva clave (mínimo 6 caracteres)</label><input name="n" type="password" minlength="6" autocomplete="new-password" required></div>
    <div class="f"><label>Repetir nueva clave</label><input name="r" type="password" autocomplete="new-password" required></div>
    <div class="mbtns"><button class="btn pri" id="bSp">Guardar clave</button></div>
  </form>`);
  if(forced) $("#ov").dataset.lock = 1;
  $("#fp").onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    if(f.get("n") !== f.get("r")){ toast("Las claves no coinciden"); return; }
    run($("#bSp"), async () => {
      const j = await api("changePass", {actual: f.get("o") || "", nueva: f.get("n")});
      setData(j); delete $("#ov").dataset.lock; closeModal(); toast("Clave actualizada"); start();
    });
  };
}

/* ---------- Instalación ---------- */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; });
window.addEventListener("appinstalled", () => { deferredPrompt = null; toast("GN Hub instalado"); });
function installHelp(){
  if(deferredPrompt){ deferredPrompt.prompt(); deferredPrompt.userChoice.finally(() => deferredPrompt = null); return; }
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  openModal(`${mhead("Instalar GN Hub")}
  <div class="steps">
    ${standalone ? `<div><b>Ya estás usando GN Hub instalado.</b></div>` : ""}
    <div><b>Android (Chrome)</b><br>Menú ⋮ → <i>Instalar aplicación</i> o <i>Agregar a pantalla de inicio</i>.</div>
    <div><b>iPhone / iPad (Safari)</b><br>Botón Compartir <span style="font-size:15px">⎋</span> → <i>Agregar a inicio</i>.</div>
    <div><b>Laptop / PC (Chrome o Edge)</b><br>Ícono de instalar en la barra de dirección, o menú → <i>Instalar GN Hub</i>.</div>
  </div>`);
}

/* ---------- Eventos ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  if(t.closest("[data-close]") || t.id === "ov"){ closeModal(); return; }
  if(!me()) return;
  const fav = t.closest("[data-fav]");
  if(fav){ e.stopPropagation(); const id = fav.dataset.fav, p = P(); p.favs = p.favs.includes(id) ? p.favs.filter(x => x !== id) : [...p.favs, id]; saveP(p); render(); toast(p.favs.includes(id) ? "Agregada a favoritas" : "Quitada de favoritas"); return; }
  const ed = t.closest("[data-ed]"); if(ed){ editForm(myApps().find(a => a.id === ed.dataset.ed)); return; }
  const ue = t.closest("[data-ue]"); if(ue){ userForm(D.users.find(u => u.id === ue.dataset.ue)); return; }
  const pn = t.closest("[data-panel]");
  if(pn){ const p = PANEL_COLAB.find(x => x.id === pn.dataset.panel);
    applyPanel(p); toast(`Panel de colaboradores: ${p.name}`); setTimeout(() => applyPanel(), 2400);
    run(null, async () => { const j = await api("setPanel", {panel: p.id}); setData(j); render(); }); return; }
  const mv = t.closest("[data-mv]");
  if(mv){ const [id, d] = mv.dataset.mv.split("|"); run(mv, async () => { const j = await api("moveApp", {id, dir: +d}); setData(j); render(); }); return; }
  const hd = t.closest("[data-hide]");
  if(hd){ run(hd, async () => { const j = await api("toggleApp", {id: hd.dataset.hide}); setData(j); render(); }); return; }
  if(t.closest("#bAdd")){ editForm(); return; }
  if(t.closest("#bAddU")){ userForm(); return; }
  if(t.closest("#bAct")){ run(t.closest("#bAct"), async () => { const j = await api("activity"); activity = j.items; render(); }); return; }
  if(t.closest("#bPass")){ passForm(false); return; }
  if(t.closest("#bNotice")){ const p = P(); p.skip = !p.skip; saveP(p); render(); toast(p.skip ? "Aviso desactivado" : "Aviso activado"); return; }
  if(t.closest("#bInst2")){ installHelp(); return; }
  if(t.closest("#bRef")){ refresh().then(() => toast("Datos actualizados")); return; }
  if(t.closest("#bOut2")){ logout(); return; }
  const op = t.closest("[data-open]"); if(op && !editing){ openApp(op.dataset.open); return; }
  const ch = t.closest("[data-c]"); if(ch){ cat = ch.dataset.c; render(); return; }
  const nv = t.closest("nav.bottom button");
  if(nv){
    const v = nv.dataset.v;
    if(v === "edit"){ editing = !editing; document.body.classList.toggle("editing", editing); view = "home"; if(editing){ toast("Modo edición activo"); refresh(); } }
    else { view = v; editing = false; document.body.classList.remove("editing"); }
    navOn(); render(); window.scrollTo({top: 0, behavior: "smooth"}); return;
  }
});
$("#q").addEventListener("input", e => { query = norm(e.target.value.trim()); render(); });
document.addEventListener("keydown", e => {
  if(e.key === "/" && !["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName) && me()){ e.preventDefault(); $("#q").focus(); }
  if(e.key === "Escape") closeModal();
});
$("#bInstall").onclick = installHelp;
$("#bOut").onclick = logout;
function applyTheme(){ document.documentElement.dataset.theme = theme; $("#bTheme").innerHTML = ic(theme === "dark" ? "sun" : "moon"); }
$("#bTheme").onclick = () => { theme = theme === "dark" ? "light" : "dark"; LS.set("gnhub_theme", theme); applyTheme(); };
window.addEventListener("online", () => { document.body.classList.remove("isoff"); if(token) refresh(); });
window.addEventListener("offline", () => document.body.classList.add("isoff"));
document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible" && token && D && Date.now() - (window._lastRef || 0) > 300000){ window._lastRef = Date.now(); refresh(); } });

/* ---------- Conexión inicial ---------- */
function setupScreen(){
  $("#login").classList.remove("hide");
  $("#fLogin").innerHTML = `<div class="lcard"><img src="logos/GN.webp" alt="Grupo Norte"></div>
    <h2>Conectar GN Hub</h2><p>Pega la URL del servicio de datos (Apps Script) que termina en <b>/exec</b>.</p>
    <div class="f"><label>URL del servicio</label><input name="api" placeholder="https://script.google.com/macros/s/…/exec" required></div>
    <button class="btn gold">Conectar</button><div class="lerr" id="lerr"></div>
    <p style="text-align:center;font-size:12px;opacity:.6;margin-top:18px">Para que todos los equipos se conecten solos, pega también esta URL en el archivo config.js.</p>`;
  $("#fLogin").onsubmit = async e => {
    e.preventDefault(); const url = new FormData(e.target).get("api").trim();
    try{ const r = await fetch(url, {method:"POST", body: JSON.stringify({action:"ping"})}); const j = await r.json(); if(!j.ok) throw 0;
      LS.set("gnhub_api", url); location.reload(); }
    catch(err){ $("#lerr").textContent = "No se pudo conectar. Revisa la URL y que la implementación sea para “Cualquier usuario”."; }
  };
}

$("#ver").textContent = VERSION;
applyTheme();
if("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
if(!API) setupScreen();
else if(token && D){ start(); window._lastRef = Date.now(); refresh(); }
else showLogin();
