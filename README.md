# SATURN Chaos Panel — Drop‑in

Painel HTML com **topbar padrão SATURN** (`.topbar-center` / `.topbar-right`), configurável e com **config central** em `config/`.
Dispara efeitos do ChaosMod via HTTP local.

## Estrutura
```
saturn_chaos_panel/
├── app.py
├── requirements.txt
├── config/
│   ├── panel.json      # host, port, endpoint, name_default
│   └── effects.json    # lista de efeitos (amostra)
├── templates/
│   ├── _layout.html    # topbar padrão SATURN
│   └── index.html      # conteúdo da página
└── static/
    ├── css/app.css
    ├── js/app.js
    └── img/saturn.svg
```

## Executar standalone
```bash
python -m pip install -r requirements.txt
python app.py
# abre em http://127.0.0.1:5055
```

## Endpoints
- `GET  /api/config` — lê `config/panel.json`
- `POST /api/config` — salva host/port/name_default
- `GET  /api/effects` — lê `config/effects.json`
- `POST /api/effects` — substitui a lista inteira de efeitos
- `GET  /api/probe?host&port` — testa conexão
- `GET  /api/scan?start&end&host` — scan de portas
- `POST /api/trigger` — body `{"effect","name","host","port"}`

## Integrar no seu projeto
- Copie a pasta `saturn_chaos_panel/` para dentro do seu repositório (ex.: `tools/saturn_chaos_panel/`).
- Se já usa Flask, você pode rodar como micro‑app separado em outra porta **ou** importar o `app` deste módulo e montar em um blueprint.
- A topbar já segue o padrão aprovado: `.topbar-center` para a área de formulário e `.topbar-right` para ações.

## Observações
- O painel **não** acessa a 8081 diretamente do browser; tudo passa pelo Flask para evitar CORS.
- Se o log do ChaosMod mostra “tenta iniciar em 8081” mas não há “listening”, execute o jogo e o mod como **Administrador** e confira o firewall.
