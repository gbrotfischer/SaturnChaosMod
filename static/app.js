function getHost() {
  return localStorage.getItem("chaos_host") || document.getElementById("host").value || "127.0.0.1";
}
function getPort() {
  return parseInt(localStorage.getItem("chaos_port") || document.getElementById("port").value || "8081", 10);
}
function setHP(host, port) {
  localStorage.setItem("chaos_host", host);
  localStorage.setItem("chaos_port", String(port));
  document.getElementById("host").value = host;
  document.getElementById("port").value = String(port);
}
async function fetchJSON(url, opts) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status, data });
  return data;
}
function log(msg) {
  const pre = document.getElementById("log");
  const line = `[${new Date().toLocaleTimeString()}] ${msg}\n`;
  pre.textContent += line;
  pre.scrollTop = pre.scrollHeight;
}
function setStatus(ok) {
  const dot = document.getElementById("status-dot");
  dot.style.background = ok ? "var(--ok)" : "var(--danger)";
}
async function probe() {
  const host = document.getElementById("host").value.trim() || "127.0.0.1";
  const port = parseInt(document.getElementById("port").value || "8081", 10);
  setHP(host, port);
  try {
    const { ok } = await fetchJSON(`/api/probe?host=${encodeURIComponent(host)}&port=${port}`);
    setStatus(ok);
    log(ok ? `Conectado ao ChaosMod em ${host}:${port}` : `ChaosMod indisponível em ${host}:${port}`);
  } catch (e) {
    setStatus(false);
    log(`Falha no probe ${host}:${port}: ${e.message || e}`);
  }
}
async function scan() {
  log("Fazendo scan em 127.0.0.1/localhost/::1 portas 8079–8091...");
  try {
    const { results } = await fetchJSON("/api/scan");
    const open = results.filter(r => r.ok);
    if (open.length) {
      const best = open.find(r => r.port === 8081) || open[0];
      setHP(best.host, best.port);
      setStatus(true);
      log(`Encontrado listener em ${best.host}:${best.port}`);
    } else {
      log("Nenhuma porta aberta encontrada no intervalo.");
    }
  } catch (e) {
    log("Scan falhou: " + (e.message || e));
  }
}
async function loadEffects() {
  try {
    const { effects } = await fetchJSON("/api/effects");
    const dl = document.getElementById("effectsList");
    dl.innerHTML = "";
    for (const e of effects) {
      const opt = document.createElement("option");
      opt.value = e;
      dl.appendChild(opt);
    }
    const grid = document.getElementById("quickGrid");
    grid.innerHTML = "";
    for (const e of effects.slice(0, 24)) {
      const btn = document.createElement("div");
      btn.className = "quick";
      btn.textContent = e;
      btn.onclick = () => trigger(e);
      grid.appendChild(btn);
    }
    log(`Carregados ${effects.length} efeitos (amostra).`);
  } catch (e) {
    log("Não foi possível carregar effects.json: " + (e.message || e));
  }
}
async function trigger(effect) {
  const name = document.getElementById("nameInput").value || "PanelUser";
  const host = getHost();
  const port = getPort();
  try {
    const res = await fetchJSON("/api/trigger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ effect, name, host, port })
    });
    setHP(res.host || host, res.port || port);
    log(`Disparo '${effect}' por '${name}' → HTTP ${res.status} (${res.ok ? "OK" : "Falha"})`);
    if (res.body) log("Resposta: " + res.body.slice(0, 500));
  } catch (e) {
    log(`Erro ao disparar '${effect}' em ${host}:${port}: ${e.message || e}`);
  }
}
window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("probeBtn").addEventListener("click", probe);
  document.getElementById("scanBtn").addEventListener("click", scan);
  document.getElementById("triggerForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const effect = document.getElementById("effectInput").value.trim();
    if (!effect) return;
    trigger(effect);
  });
  loadEffects();
  const h = localStorage.getItem("chaos_host"); const p = localStorage.getItem("chaos_port");
  if (h) document.getElementById("host").value = h;
  if (p) document.getElementById("port").value = p;
  probe();
});
