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
  const text = document.getElementById("status-text");
  dot.style.background = ok ? "var(--ok)" : "var(--danger)";
  text.textContent = ok ? "online" : "offline";
}
async function loadConfig() {
  const cfg = await fetchJSON("/api/config");
  document.getElementById("host").value = cfg.host;
  document.getElementById("port").value = cfg.port;
  document.getElementById("nameInput").value = cfg.name_default || "SATURN";
  return cfg;
}
async function saveConfig() {
  const host = document.getElementById("host").value.trim() || "127.0.0.1";
  const port = parseInt(document.getElementById("port").value || "8081", 10);
  const name_default = document.getElementById("nameInput").value || "SATURN";
  const cfg = await fetchJSON("/api/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ host, port, name_default })
  });
  log("Config salva: " + JSON.stringify(cfg.config));
}
async function probe() {
  const host = document.getElementById("host").value.trim() || "127.0.0.1";
  const port = parseInt(document.getElementById("port").value || "8081", 10);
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
  log("Scan 127.0.0.1/localhost/::1 portas 8079–8091...");
  try {
    const { results } = await fetchJSON("/api/scan");
    const open = results.filter(r => r.ok);
    if (open.length) {
      const best = open.find(r => r.port === 8081) || open[0];
      document.getElementById("host").value = best.host;
      document.getElementById("port").value = best.port;
      setStatus(true);
      log(`Encontrado listener em ${best.host}:${best.port}`);
    } else {
      log("Nenhuma porta aberta encontrada.");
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
    for (const e of effects.slice(0, 30)) {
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
  const name = document.getElementById("nameInput").value || "SATURN";
  const host = document.getElementById("host").value.trim() || "127.0.0.1";
  const port = parseInt(document.getElementById("port").value || "8081", 10);
  try {
    const res = await fetchJSON("/api/trigger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ effect, name, host, port })
    });
    log(`Disparo '${effect}' por '${name}' → HTTP ${res.status} (${res.ok ? "OK" : "Falha"})`);
    if (res.body) log("Resposta: " + res.body.slice(0, 500));
  } catch (e) {
    log(`Erro ao disparar '${effect}' em ${host}:${port}: ${e.message || e}`);
  }
}
window.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("probeBtn").addEventListener("click", probe);
  document.getElementById("scanBtn").addEventListener("click", scan);
  document.getElementById("saveCfg").addEventListener("click", saveConfig);
  document.getElementById("triggerForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const effect = document.getElementById("effectInput").value.trim();
    if (!effect) return;
    trigger(effect);
  });
  await loadConfig();
  await loadEffects();
  probe();
});
