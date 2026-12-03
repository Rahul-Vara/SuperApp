import { Controller, Get, Header, NotFoundException, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { buildOpenApiSpec } from './openapi.spec';

@Controller('docs')
export class DocsController {
  constructor(private readonly configService: ConfigService) {}

  private ensureEnabled() {
    const enabled = this.configService.get<boolean>('SWAGGER_ENABLED') ?? true;
    if (!enabled) {
      throw new NotFoundException('API documentation endpoint is disabled in this environment');
    }
  }

  @Get('openapi.json')
  getOpenApiJson() {
    this.ensureEnabled();
    const appUrl = this.configService.get<string>('APP_URL') ?? 'http://localhost:4000';
    return buildOpenApiSpec(appUrl);
  }

  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  getSwaggerExplorer(@Res() res: Response) {
    this.ensureEnabled();
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AllinOne SuperApp — API Explorer</title>
  <style>
    :root { --bg:#0f172a; --card:#1e293b; --muted:#94a3b8; --text:#f8fafc; --accent:#f97316; --border:#334155; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background:var(--bg); color:var(--text); }
    header { padding:20px 28px; border-bottom:1px solid var(--border); display:flex; flex-wrap:wrap; gap:12px; justify-content:space-between; align-items:center; background:#111827; }
    h1 { margin:0; font-size:20px; }
    .sub { color:var(--muted); font-size:13px; margin-top:4px; }
    main { max-width:1100px; margin:24px auto; padding:0 20px 48px; }
    .bar { display:flex; gap:10px; margin-bottom:20px; flex-wrap:wrap; }
    input { flex:1; min-width:240px; background:var(--card); border:1px solid var(--border); color:var(--text); padding:10px 12px; border-radius:8px; }
    button { background:var(--accent); color:#111827; font-weight:700; border:0; padding:10px 16px; border-radius:8px; cursor:pointer; }
    .endpoint { background:var(--card); border:1px solid var(--border); border-radius:10px; margin-bottom:12px; overflow:hidden; }
    .ep-head { display:flex; align-items:center; gap:10px; padding:12px 16px; cursor:pointer; }
    .method { font-size:12px; font-weight:800; padding:3px 8px; border-radius:6px; text-transform:uppercase; }
    .GET { background:#065f46; color:#a7f3d0; }
    .POST { background:#1d4ed8; color:#bfdbfe; }
    .PATCH { background:#92400e; color:#fde68a; }
    .DELETE { background:#991b1b; color:#fecaca; }
    .path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight:600; font-size:14px; }
    .summary { color:var(--muted); font-size:13px; margin-left:auto; }
    .ep-body { display:none; padding:14px 16px; border-top:1px solid var(--border); background:#0b1220; }
    .ep-body.open { display:block; }
    pre { margin:10px 0 0; padding:12px; background:#020617; border:1px solid var(--border); border-radius:8px; overflow:auto; max-height:280px; font-size:12px; color:#e2e8f0; }
    a { color:#fb923c; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>AllinOne SuperApp — OpenAPI 3.0.3 Explorer</h1>
      <div class="sub">Offline-ready interactive contract viewer • <a href="/api/v1/docs/openapi.json">Download openapi.json</a></div>
    </div>
    <div id="spec-meta" class="sub">Loading schema...</div>
  </header>
  <main>
    <div class="bar">
      <input id="filter" placeholder="Filter endpoints by path, method, or tag..." />
      <input id="bearer" placeholder="Optional Bearer JWT token..." />
    </div>
    <div id="list"></div>
  </main>
  <script>
    (async function () {
      const res = await fetch('/api/v1/docs/openapi.json');
      const spec = await res.json();
      document.getElementById('spec-meta').textContent = 'v' + spec.info.version + ' • ' + Object.keys(spec.paths).length + ' paths';
      const list = document.getElementById('list');
      const filterInput = document.getElementById('filter');
      const bearerInput = document.getElementById('bearer');

      function render(q) {
        list.innerHTML = '';
        const term = (q || '').toLowerCase();
        for (const [pathKey, methods] of Object.entries(spec.paths)) {
          for (const [method, op] of Object.entries(methods)) {
            const hay = (method + ' ' + pathKey + ' ' + (op.summary || '') + ' ' + (op.tags || []).join(' ')).toLowerCase();
            if (term && !hay.includes(term)) continue;
            const el = document.createElement('div');
            el.className = 'endpoint';
            const head = document.createElement('div');
            head.className = 'ep-head';
            head.innerHTML = '<span class="method ' + method.toUpperCase() + '">' + method.toUpperCase() + '</span>' +
              '<span class="path">/api/v1' + pathKey + '</span>' +
              '<span class="summary">' + (op.summary || '') + '</span>';
            const body = document.createElement('div');
            body.className = 'ep-body';
            const btn = document.createElement('button');
            btn.textContent = method.toUpperCase() === 'GET' ? 'Try GET Request' : 'View Operation Spec';
            const pre = document.createElement('pre');
            pre.textContent = JSON.stringify(op, null, 2);
            btn.onclick = async () => {
              if (method.toUpperCase() !== 'GET' || pathKey.includes('{')) {
                pre.textContent = JSON.stringify(op, null, 2);
                return;
              }
              const headers = {};
              if (bearerInput.value.trim()) headers['Authorization'] = 'Bearer ' + bearerInput.value.trim();
              const r = await fetch('/api/v1' + pathKey, { headers, credentials: 'include' });
              const txt = await r.text();
              try { pre.textContent = 'HTTP ' + r.status + '\\n' + JSON.stringify(JSON.parse(txt), null, 2); }
              catch { pre.textContent = 'HTTP ' + r.status + '\\n' + txt; }
            };
            head.onclick = () => body.classList.toggle('open');
            body.appendChild(btn);
            body.appendChild(pre);
            el.appendChild(head);
            el.appendChild(body);
            list.appendChild(el);
          }
        }
      }
      filterInput.addEventListener('input', (e) => render(e.target.value));
      render('');
    })();
  </script>
</body>
</html>`;
    res.send(html);
  }
}

