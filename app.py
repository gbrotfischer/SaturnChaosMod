# app.py — SATURN Chaos Panel (drop-in)
import json
import socket
from pathlib import Path
from urllib import request as urlrequest, error as urlerror
from flask import Flask, jsonify, request, render_template

APP_DIR = Path(__file__).parent.resolve()
CONFIG_DIR = APP_DIR / "config"
CONFIG_DIR.mkdir(exist_ok=True)
EFFECTS_FILE = CONFIG_DIR / "effects.json"
PANEL_FILE = CONFIG_DIR / "panel.json"

DEFAULTS = {
    "host": "127.0.0.1",
    "port": 8081,
    "endpoint": "/trigger",
    "name_default": "SATURN",
}

def ensure_defaults():
    if not EFFECTS_FILE.exists():
        EFFECTS_FILE.write_text(json.dumps([
            "spawn_angry_chimp","spawn_angry_chimp_hammer","player_transform_seagull",
            "give_all_weapons","explode_nearby_vehicles","random_vehicle_explosion",
            "forcefield","flip_controls","low_gravity","ramp_jump","spawn_clown_car",
            "spawn_tank","spawn_meteor_shower","foggy_weather","snowy_weather","drunk_effects"
        ], ensure_ascii=False, indent=2), encoding="utf-8")
    if not PANEL_FILE.exists():
        PANEL_FILE.write_text(json.dumps(DEFAULTS, ensure_ascii=False, indent=2), encoding="utf-8")

def load_json(path: Path, fallback):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return fallback

def save_json(path: Path, data: dict):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

def probe_port(host: str, port: int, timeout: float = 1.5) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False

def post_json(url: str, payload: dict, timeout: float = 3.5):
    data = json.dumps(payload).encode("utf-8")
    req = urlrequest.Request(url, data=data, headers={"Content-Type": "application/json"})
    try:
        with urlrequest.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            return resp.status, body
    except urlerror.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace") if hasattr(e, "read") else str(e)
        return e.code, body
    except Exception as e:
        return None, str(e)

ensure_defaults()
app = Flask(__name__)

@app.get("/")
def index():
    cfg = load_json(PANEL_FILE, DEFAULTS)
    return render_template("index.html", cfg=cfg)

# ---- Config APIs ----
@app.get("/api/config")
def api_cfg_get():
    cfg = load_json(PANEL_FILE, DEFAULTS)
    return jsonify(cfg)

@app.post("/api/config")
def api_cfg_set():
    data = request.get_json(silent=True) or {}
    cfg = load_json(PANEL_FILE, DEFAULTS)
    for key in ("host","port","endpoint","name_default"):
        if key in data and data[key] not in (None,""):
            cfg[key] = data[key]
    save_json(PANEL_FILE, cfg)
    return jsonify({"ok": True, "config": cfg})

# ---- Effects APIs ----
@app.get("/api/effects")
def api_effects_get():
    effects = load_json(EFFECTS_FILE, [])
    return jsonify({"effects": effects})

@app.post("/api/effects")
def api_effects_set():
    data = request.get_json(silent=True) or {}
    effects = data.get("effects")
    if not isinstance(effects, list) or not all(isinstance(x, str) for x in effects):
        return jsonify({"ok": False, "error": "Body deve conter {'effects': [<str>, ...]}"}), 400
    save_json(EFFECTS_FILE, effects)
    return jsonify({"ok": True, "count": len(effects)})

# ---- Proxy / Diagnostics ----
@app.get("/api/probe")
def api_probe():
    cfg = load_json(PANEL_FILE, DEFAULTS)
    host = request.args.get("host", cfg["host"])
    try:
        port = int(request.args.get("port", cfg["port"]))
    except Exception:
        port = cfg["port"]
    ok = probe_port(host, port)
    return jsonify({"ok": ok, "host": host, "port": port})

@app.get("/api/scan")
def api_scan():
    hosts = [request.args.get("host")] if request.args.get("host") else ["127.0.0.1", "localhost", "::1"]
    start = int(request.args.get("start", 8079))
    end = int(request.args.get("end", 8091))
    results = []
    for h in hosts:
        for p in range(start, end+1):
            results.append({"host": h, "port": p, "ok": probe_port(h, p)})
    return jsonify({"results": results})

@app.post("/api/trigger")
def api_trigger():
    cfg = load_json(PANEL_FILE, DEFAULTS)
    data = request.get_json(silent=True) or {}
    effect = data.get("effect")
    name = data.get("name") or cfg.get("name_default","SATURN")
    host = data.get("host") or cfg["host"]
    try:
        port = int(data.get("port") or cfg["port"])
    except Exception:
        port = cfg["port"]
    endpoint = cfg.get("endpoint","/trigger")

    if not effect or not isinstance(effect, str):
        return jsonify({"ok": False, "error": "Missing 'effect' string"}), 400

    url = f"http://{host}:{port}{endpoint}"
    status, body = post_json(url, {"effect": effect, "name": name}, timeout=3.5)

    if status is None:
        return jsonify({"ok": False, "error": body}), 502
    ok = 200 <= status < 300
    return jsonify({"ok": ok, "status": status, "body": body, "host": host, "port": port})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5055, debug=False)
