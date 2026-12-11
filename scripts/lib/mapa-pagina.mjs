// Guia: a seção "Mapa da loja" do painel. Devolve o HTML da seção com o estilo, os dados e o código embutidos,
// para o painel continuar uma página única que abre com dois cliques. Nenhuma cor aqui: o desenho lê as variáveis
// de identidade/tema.css (--m-guia, --texto, --fundo...) e desenha de novo quando o usuário troca o tema.

const ESTILO = `
.mp { position: relative; border: 1px solid var(--linha); border-radius: var(--canto); overflow: hidden; height: min(72vh, 680px); min-height: 500px;
  background: radial-gradient(120% 90% at 50% 42%, var(--cartao) 0%, var(--fundo) 100%); user-select: none; -webkit-user-select: none; }
.mp.cheio { position: fixed; inset: 0; height: auto; min-height: 0; z-index: 50; border-radius: 0; border: 0; }
.mp canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: pan-y; cursor: grab; }
.mp.cheio canvas { touch-action: none; }
.mp canvas.mao { cursor: pointer; } .mp canvas.pega { cursor: grabbing; }
.mp-cab { position: absolute; left: 18px; top: 16px; right: 18px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; pointer-events: none; }
.mp-cab > * { pointer-events: auto; }
.mp-num { display: flex; gap: 22px; margin: 8px 0 0; }
.mp-num div { display: flex; flex-direction: column; }
.mp-num b { font-family: var(--letra-titulo); font-weight: var(--peso-titulo); font-size: 1.9rem; line-height: 1; font-variant-numeric: tabular-nums; }
.mp-num span { font-family: var(--letra-maquina); font-size: .66rem; letter-spacing: .06em; text-transform: uppercase; color: var(--apagado); }
.mp-acoes { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.mp-bt { font-family: var(--letra-maquina); font-size: .7rem; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--apagado); cursor: pointer;
  background: color-mix(in srgb, var(--fundo) 90%, transparent); border: 1px solid var(--linha); border-radius: var(--canto-pequeno); padding: 7px 10px; min-width: 34px; }
.mp-bt:hover, .mp-bt[aria-pressed="true"] { color: var(--texto); border-color: var(--destaque); }
.mp-pe { position: absolute; left: 18px; right: 18px; bottom: 14px; display: flex; flex-direction: column; gap: 10px; pointer-events: none; }
.mp-pe > * { pointer-events: auto; }
.mp-leg { display: flex; gap: 6px; flex-wrap: wrap; }
.mp-chip { display: inline-flex; align-items: center; gap: 7px; font-family: var(--letra-maquina); font-size: .7rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--apagado);
  background: color-mix(in srgb, var(--fundo) 90%, transparent); border: 1px solid var(--linha); border-radius: 999px; padding: 5px 10px 5px 8px; cursor: pointer; transition: color .2s, border-color .2s, opacity .2s; }
.mp-chip i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); box-shadow: 0 0 10px var(--c); }
.mp-chip b { color: var(--texto); font-weight: 600; font-variant-numeric: tabular-nums; }
.mp-chip[aria-pressed="true"] { color: var(--texto); border-color: var(--c); }
.mp-leg.filtra .mp-chip[aria-pressed="false"] { opacity: .45; }
.mp-tempo { display: flex; align-items: center; gap: 12px; background: color-mix(in srgb, var(--fundo) 90%, transparent); border: 1px solid var(--linha); border-radius: var(--canto); padding: 8px 12px; }
.mp-play { width: 34px; height: 34px; flex: none; border-radius: 50%; border: 0; background: var(--amarelo); color: var(--sobre-amarelo); cursor: pointer; display: grid; place-items: center; }
.mp-play svg { width: 14px; height: 14px; fill: currentColor; }
.mp-tempo input[type=range] { flex: 1; min-width: 0; accent-color: var(--amarelo); }
.mp-dia { font-family: var(--letra-maquina); font-size: .7rem; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--apagado); white-space: nowrap; min-width: 150px; text-align: right; }
.mp-dia b { color: var(--texto); }
.mp-nota { position: absolute; right: 18px; top: 92px; width: min(320px, calc(100% - 36px)); max-height: calc(100% - 210px); overflow: auto; background: color-mix(in srgb, var(--cartao) 97%, transparent);
  border: 1px solid var(--linha); border-top: 3px solid var(--c, var(--amarelo)); border-radius: var(--canto); padding: 14px 16px 16px; opacity: 0; transform: translateY(6px); pointer-events: none;
  visibility: hidden; transition: opacity .22s ease, transform .22s ease, visibility 0s linear .22s; }
.mp-nota.aberta { opacity: 1; transform: none; pointer-events: auto; visibility: visible; transition: opacity .22s ease, transform .22s ease; }
.mp-nota .mp-tipo { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.mp-nota .mp-tipo span { font-family: var(--letra-maquina); font-size: .66rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--c); }
.mp-nota .mp-x { background: none; border: 0; color: var(--apagado); font-size: 1.2rem; line-height: 1; cursor: pointer; padding: 2px 6px; }
.mp-nota h3 { font-size: 1.3rem; margin: 8px 0 6px; }
.mp-nota p { margin: 0 0 10px; color: var(--apagado); font-size: .88rem; line-height: 1.45; }
.mp-nota dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0 0 12px; font-size: .82rem; }
.mp-nota dt { font-family: var(--letra-maquina); font-size: .66rem; letter-spacing: .06em; text-transform: uppercase; color: var(--apagado); padding-top: 2px; }
.mp-nota dd { margin: 0; overflow-wrap: anywhere; }
.mp-nota dd a { font-family: var(--letra-maquina); font-size: .74rem; }
.mp-nota h4 { font-family: var(--letra-maquina); font-size: .66rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--apagado); margin: 0 0 6px; }
.mp-nota ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.mp-nota li button { width: 100%; display: flex; align-items: center; gap: 8px; text-align: left; background: none; border: 0; color: var(--texto); font: inherit; font-size: .85rem; padding: 5px 6px; border-radius: var(--canto-minimo); cursor: pointer; }
.mp-nota li button:hover { background: var(--relevo); }
.mp-nota li i { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--c); }
.mp-nota li small { margin-left: auto; font-family: var(--letra-maquina); font-size: .62rem; color: var(--apagado); text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; }
.mp-nota .mp-mais { padding: 4px 6px; color: var(--apagado); font-size: .8rem; }
html.mp-travada { overflow: hidden; }
html { scroll-behavior: smooth; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
.mp-topo { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
a.botao { text-decoration: none; display: inline-block; }
#mapa-loja { scroll-margin-top: 16px; }
@media (max-width: 640px) {
  .mp { height: 78vh; min-height: 460px; }
  .mp-cab { flex-direction: column; } .mp-acoes { justify-content: flex-start; }
  .mp-num { gap: 14px; } .mp-num b { font-size: 1.5rem; } .mp-dia { min-width: 0; }
  .mp-nota { top: auto; bottom: 120px; max-height: 46%; }
}
@media print {
  .mp { height: 520px; min-height: 0; break-inside: avoid; background: none; }
  .mp canvas { object-fit: contain; }
  .mp-acoes, .mp-pe, .mp-nota { display: none !important; }
}
`;

/** O código que roda na página. Fica numa função de verdade (o Node confere a sintaxe) e vai para o HTML como texto. */
function cliente() {
  var dadosEl = document.getElementById("mapa-dados");
  var mapa = document.getElementById("mapa-loja");
  if (!dadosEl || !mapa) return;
  var D = JSON.parse(dadosEl.textContent);
  var tela = mapa.querySelector("canvas"), c = tela.getContext("2d");
  var $ = function (q) { return mapa.querySelector(q); };
  var MOD = { guia: "Guia", loja: "Loja", produtos: "Produtos", operacao: "Operação", criativos: "Criativos", trafego: "Tráfego", minerador: "Minerador" };
  var TIPO = { loja: "Ficha da loja", identidade: "Identidade", tema: "Tema", legal: "Textos legais", "texto-legal": "Texto legal", lancamento: "Lançamento", candidatos: "Candidatos",
    candidato: "Produto analisado", particular: "Particularidades", particularidade: "Particularidade", medicao: "Medição", "conta-anuncio": "Conta", conferencia: "Conferência",
    rastreamento: "Rastreamento", "plano-mes": "Plano do mês", aprendizado: "Aprendizados", marca: "Estilo da marca", atendimento: "Atendimento", "atendimento-parte": "Atendimento",
    produto: "Produto", colecao: "Coleção", referencia: "Página de referência", oferta: "Ficha de oferta", conta: "Conta do produto", angulo: "Ângulo", desconto: "Oferta ativa",
    pesquisa: "Pesquisa", concorrente: "Concorrente", "anuncio-lido": "Anúncio do concorrente", pecas: "Conjunto de peças", peca: "Peça", teste: "Teste de campanha",
    campanha: "Campanha", revisao: "Revisão dos anúncios", fornecedor: "Fornecedor", custos: "Custos reais", "ficha-cotacao": "Ficha de cotação", cotacao: "Cotação" };
  var RAIO = [3.4, 6.2, 10.5, 20];
  var PASSO = 230; // ms entre uma nota e a seguinte ao ver crescer
  var calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var br = function (d) { return d.slice(8) + "/" + d.slice(5, 7); };

  // Cores: só as variáveis de tema.css, lidas da página. Na impressão, as da versão clara.
  var P = {}, sprites = {}, norm = document.createElement("canvas").getContext("2d");
  function lerCor(nome, padrao) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
    norm.fillStyle = padrao || "black"; norm.fillStyle = v || padrao || "black";
    return norm.fillStyle;
  }
  function lerPaleta(impressao) {
    var p = impressao ? "--c-" : "--";
    P = { mod: {}, fundo: lerCor(impressao ? "--c-cartao" : "--fundo"), texto: lerCor(p + "texto"), sobre: lerCor(p + "sobre-amarelo") };
    for (var m in MOD) P.mod[m] = lerCor(impressao ? "--c-" + m : "--m-" + m, P.texto);
    P.letraTitulo = getComputedStyle(document.documentElement).getPropertyValue("--letra-titulo").trim() || "sans-serif";
    P.letraTexto = getComputedStyle(document.documentElement).getPropertyValue("--letra-texto").trim() || "sans-serif";
    P.letraLogo = getComputedStyle(document.documentElement).getPropertyValue("--letra-logo").trim() || "sans-serif";
    sprites = {};
  }
  function alfa(cor, a) {
    if (!/^#[0-9a-f]{6}$/i.test(cor)) return cor;
    var x = Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16);
    return cor + (x.length < 2 ? "0" + x : x);
  }
  // Brilho em volta das notas maiores: desenhado uma vez por cor e reaproveitado (barato com muitas notas)
  function brilho(m, forte) {
    var k = m + (forte ? "2" : "1");
    if (sprites[k]) return sprites[k];
    var s = document.createElement("canvas"), R = 64; s.width = s.height = R * 2;
    var g = s.getContext("2d"), fim = forte ? 1 : 2.6 / 3.4, gr = g.createRadialGradient(R, R, R * 0.6 / 3.4, R, R, R * fim);
    gr.addColorStop(0, alfa(P.mod[m], forte ? 0.3 : 0.16)); gr.addColorStop(1, alfa(P.mod[m], 0));
    g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2);
    return (sprites[k] = s);
  }

  function preparar(d) {
    var idx = {}, dias = [], vistos = {};
    d.nos.forEach(function (n) { if (!vistos[n.d]) { vistos[n.d] = 1; dias.push(n.d); } });
    dias.sort();
    var nos = d.nos.map(function (n, i) {
      return { id: n.id, t: n.t, m: MOD[n.m] ? n.m : "guia", n: n.n, f: n.f, d: n.d, w: n.w, s: n.s, i: i, r: RAIO[n.w] || RAIO[1], x: 0, y: 0, vx: 0, vy: 0,
        on: false, a: 0, nasc: 0, viz: [], fase: Math.random() * 6.28, di: dias.indexOf(n.d) };
    });
    nos.forEach(function (n) { idx[n.id] = n; });
    var lig = [];
    d.ligacoes.forEach(function (l) { var a = idx[l[0]], b = idx[l[1]]; if (a && b && a !== b) { lig.push({ a: a, b: b, k: l[2] }); a.viz.push(b); b.viz.push(a); } });
    var ordem = nos.slice().sort(function (p, q) { return p.di - q.di || p.i - q.i; });
    return { nos: nos, lig: lig, dias: dias, ordem: ordem, loja: d.loja || "" };
  }
  var G = preparar(D);
  var ultimoDia = G.dias.length - 1;
  var pulsar = !calmo && G.dias.length > 1 && G.nos.filter(function (n) { return n.di === ultimoDia; }).length <= 25;

  var W = 0, H = 0, dpr = 1, cam = { x: 0, y: 0, z: 1 }, alvoCam = null, livre = false, calor = 1;
  var foco = null, sel = null, soMod = null, revelados = 0, tocando = false, ultimoPasso = 0, arr = null, posAtual = new Map();
  var noAr = [];

  function medir() {
    var b = mapa.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2); W = Math.max(1, b.width); H = Math.max(1, b.height);
    tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
  }
  function paraTela(n, t) {
    var bx = calmo ? 0 : Math.sin(t * 0.0005 + n.fase) * 1.8, by = calmo ? 0 : Math.cos(t * 0.0004 + n.fase * 1.7) * 1.8;
    return { x: (n.x + bx - cam.x) * cam.z + W / 2, y: (n.y + by - cam.y) * cam.z + H / 2 };
  }
  function paraMundo(x, y) { return { x: (x - W / 2) / cam.z + cam.x, y: (y - H / 2) / cam.z + cam.y }; }

  function acender(n, agora) {
    if (n.on) return;
    var pai = null; for (var i = 0; i < n.viz.length; i++) if (n.viz[i].on) { pai = n.viz[i]; break; }
    if (pai) { var ang = Math.random() * 6.28, d = pai.r + n.r + 14; n.x = pai.x + Math.cos(ang) * d; n.y = pai.y + Math.sin(ang) * d; }
    else { n.x = (Math.random() - 0.5) * 40; n.y = (Math.random() - 0.5) * 40; }
    n.vx = n.vy = 0; n.on = true; n.a = 0; n.nasc = agora; calor = Math.max(calor, 0.55);
  }
  function revelarAte(k, agora, jaPronto) {
    k = Math.max(0, Math.min(G.ordem.length, k));
    for (var i = 0; i < G.ordem.length; i++) {
      var n = G.ordem[i];
      if (i < k) {
        if (calmo && !n.on && n.fixo) { n.on = true; n.x = n.fx; n.y = n.fy; n.a = 1; n.nasc = -1e9; }
        else acender(n, agora);
        if (jaPronto || calmo) { n.a = 1; n.nasc = -1e9; }
      } else if (n.on) { n.on = false; n.a = 0; if (sel === n) fechar(); }
    }
    noAr = G.nos.filter(function (n) { return n.on; });
    revelados = k; contar();
  }

  // Física: repulsão entre notas próximas (por quadrados da grade), mola nas ligações, puxão para o centro.
  function fisica() {
    var ns = noAr, k = calor, C = 450, grade = new Map(), i, p, q;
    for (i = 0; i < ns.length; i++) {
      p = ns[i]; p.gx = Math.floor(p.x / C); p.gy = Math.floor(p.y / C);
      var ch = p.gx * 100003 + p.gy, cel = grade.get(ch); if (!cel) grade.set(ch, (cel = [])); cel.push(p);
    }
    for (i = 0; i < ns.length; i++) {
      p = ns[i];
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        var cel2 = grade.get((p.gx + ox) * 100003 + p.gy + oy); if (!cel2) continue;
        for (var j = 0; j < cel2.length; j++) {
          q = cel2[j]; if (q.i <= p.i) continue;
          var dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
          if (d2 > 200000) continue;
          if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
          var d = Math.sqrt(d2), min = p.r + q.r + 9, f = (p.r + 8) * (q.r + 8) * 3.4 / d2;
          if (d < min) f += (min - d) * 0.22;
          var fx = dx / d * f * k, fy = dy / d * f * k; p.vx -= fx; p.vy -= fy; q.vx += fx; q.vy += fy;
        }
      }
    }
    for (i = 0; i < G.lig.length; i++) {
      var l = G.lig[i]; if (!l.a.on || !l.b.on) continue;
      var ex = l.b.x - l.a.x, ey = l.b.y - l.a.y, dl = Math.sqrt(ex * ex + ey * ey) || 1;
      var folha = Math.min(l.a.w, l.b.w) === 0, alvo = l.k === "cita" ? 190 : (folha ? 24 : 78) + (l.a.r + l.b.r) * 1.5, forca = l.k === "cita" ? 0.004 : 0.07;
      var fl = (dl - alvo) * forca * k, gx = ex / dl * fl, gy = ey / dl * fl, ma = l.b.r / (l.a.r + l.b.r), mb = 1 - ma;
      l.a.vx += gx * ma * 2; l.a.vy += gy * ma * 2; l.b.vx -= gx * mb * 2; l.b.vy -= gy * mb * 2;
    }
    for (i = 0; i < ns.length; i++) {
      p = ns[i]; p.vx -= p.x * 0.0022 * k; p.vy -= p.y * 0.0062 * k;
      if (p === arr) { p.vx = p.vy = 0; continue; }
      p.vx *= 0.8; p.vy *= 0.8;
      var v = Math.hypot(p.vx, p.vy); if (v > 22) { p.vx *= 22 / v; p.vy *= 22 / v; }
      p.x += p.vx; p.y += p.vy;
    }
    calor = Math.max(0.01, calor * 0.992);
  }
  function assentar(passos) { for (var i = 0; i < passos; i++) { calor = Math.max(0.08, 1 - i / passos); fisica(); } calor = 0.012; }

  function enquadrar(instante) {
    if (!noAr.length) return;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    noAr.forEach(function (n) { x0 = Math.min(x0, n.x - n.r); x1 = Math.max(x1, n.x + n.r); y0 = Math.min(y0, n.y - n.r); y1 = Math.max(y1, n.y + n.r); });
    var estreito = W < 640, mx = 40, topo = estreito ? 150 : 96, base = 128;
    var z = Math.min(2.2, Math.max(0.12, Math.min((W - mx * 2) / Math.max(x1 - x0, 60), (H - topo - base) / Math.max(y1 - y0, 60))));
    alvoCam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + (base - topo) / 2 / z, z: z };
    if (instante) cam = { x: alvoCam.x, y: alvoCam.y, z: z };
  }

  function ativo(n) { var f = foco || sel; if (soMod && n.m !== soMod) return 0.1; if (!f) return 1; return n === f || f.viz.indexOf(n) >= 0 ? 1 : 0.13; }

  function desenhar(t) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var f = foco || sel, pos = new Map(), i, n, p;
    // Com muitas notas, as pequenas só aparecem quando se aproxima
    var esconde = noAr.length > 450 && cam.z < 0.5;
    for (i = 0; i < noAr.length; i++) { n = noAr[i]; if (esconde && n.w === 0 && n !== f && n !== sel && !(f && f.viz.indexOf(n) >= 0)) continue; pos.set(n, paraTela(n, t)); }
    var nLig = 0; for (i = 0; i < G.lig.length; i++) if (G.lig[i].a.on && G.lig[i].b.on) nLig++;
    var muitas = Math.pow(Math.min(1, 240 / Math.max(1, nLig)), 0.22);
    // Ligações, agrupadas por estilo: um traço por grupo
    var grupos = new Map();
    c.lineCap = "round";
    for (i = 0; i < G.lig.length; i++) {
      var l = G.lig[i]; if (!pos.has(l.a) || !pos.has(l.b)) continue;
      var nasc = Math.min(l.a.a, l.b.a); if (nasc <= 0) continue;
      var quente = f && (l.a === f || l.b === f), frio = (f && !quente) || (soMod && (l.a.m !== soMod || l.b.m !== soMod));
      var a = nasc * (quente ? 0.85 : frio ? 0.045 : (l.k === "cita" ? 0.16 : 0.26) * muitas);
      var cor = P.mod[(l.b.w <= l.a.w ? l.b : l.a).m], lw = (quente ? 1.5 : l.k === "cita" ? 0.8 : 1) * Math.max(0.7, Math.min(1.5, cam.z));
      var chave = cor + "|" + Math.round(a * 50) + "|" + l.k + "|" + lw.toFixed(2), g = grupos.get(chave);
      if (!g) grupos.set(chave, (g = { cor: cor, a: Math.round(a * 50) / 50, k: l.k, lw: lw, itens: [] }));
      g.itens.push(l);
    }
    grupos.forEach(function (g) {
      c.strokeStyle = alfa(g.cor, g.a); c.lineWidth = g.lw; c.setLineDash(g.k === "cita" ? [1.5, 5] : []);
      var curva = g.k === "cita" ? 0.16 : 0.05;
      c.beginPath();
      g.itens.forEach(function (l) { var p1 = pos.get(l.a), q1 = pos.get(l.b), mx = (p1.x + q1.x) / 2, my = (p1.y + q1.y) / 2, dx = q1.x - p1.x, dy = q1.y - p1.y; c.moveTo(p1.x, p1.y); c.quadraticCurveTo(mx - dy * curva, my + dx * curva, q1.x, q1.y); });
      c.stroke();
    });
    c.setLineDash([]);
    // Notas
    var rot = [];
    pos.forEach(function (p2, n2) {
      var at = ativo(n2), cor2 = P.mod[n2.m], idade = t - n2.nasc;
      n2.a = Math.min(1, n2.a + 0.035);
      var e = 1 - Math.pow(1 - n2.a, 3), r = Math.max(1.3, n2.r * Math.pow(cam.z, cam.z < 1 ? 0.8 : 0.85)) * e;
      if (!calmo && idade < 1600) { var k = idade / 1600; c.strokeStyle = alfa(cor2, (1 - k) * 0.7); c.lineWidth = 1.2; c.beginPath(); c.arc(p2.x, p2.y, r + 4 + k * 26, 0, 6.2832); c.stroke(); }
      else if (pulsar && !tocando && n2.di === ultimoDia && revelados === G.ordem.length) {
        var kp = ((t + n2.fase * 500) % 2800) / 2800; c.strokeStyle = alfa(cor2, (1 - kp) * 0.45 * at); c.lineWidth = 1.1; c.beginPath(); c.arc(p2.x, p2.y, r + 3 + kp * 18, 0, 6.2832); c.stroke();
      }
      if (n2.w >= 1 && at > 0.5) { var R = r * 3.4; c.drawImage(brilho(n2.m, n2.w >= 2), p2.x - R, p2.y - R, R * 2, R * 2); }
      c.globalAlpha = at * (n2.w === 0 ? 0.82 : 1); c.fillStyle = cor2; c.beginPath(); c.arc(p2.x, p2.y, r, 0, 6.2832); c.fill();
      if (n2.w === 3) {
        c.globalAlpha = at; c.strokeStyle = alfa(cor2, 0.55); c.lineWidth = 1.5; c.beginPath(); c.arc(p2.x, p2.y, r + 6, 0, 6.2832); c.stroke();
        c.fillStyle = P.sobre; c.font = "700 " + Math.round(r * 0.95) + "px " + P.letraLogo; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText((G.loja[0] || "").toUpperCase(), p2.x, p2.y + 1);
      }
      if (n2 === sel) { c.globalAlpha = 1; c.strokeStyle = P.texto; c.lineWidth = 1.5; c.beginPath(); c.arc(p2.x, p2.y, r + 3.5, 0, 6.2832); c.stroke(); }
      c.globalAlpha = 1;
      var perto = f && (n2 === f || f.viz.indexOf(n2) >= 0);
      var mostra = n2 === f || n2 === sel || (perto && (n2.w > 0 || f.viz.length < 14 || n2 === f)) ||
        (!f && !soMod && (n2.w >= 2 || (n2.w === 1 && cam.z > 0.72) || (n2.w === 0 && cam.z > 1.55))) || (soMod && n2.m === soMod && (n2.w >= 1 || cam.z > 1.4));
      if (mostra && e > 0.6) rot.push([n2, p2, r, at]);
    });
    // Rótulos, sem sobreposição: os mais importantes primeiro
    c.textAlign = "center"; c.textBaseline = "top"; c.lineJoin = "round";
    var peso = function (x) { return (x === f || x === sel ? 9 : 0) + x.w * 2 + (f && f.viz.indexOf(x) >= 0 ? 1 : 0); };
    rot.sort(function (a1, b1) { return peso(b1[0]) - peso(a1[0]); });
    var postos = [], fonteForte = "600 13.5px " + P.letraTitulo, fonteFraca = "500 11.5px " + P.letraTexto;
    rot.forEach(function (x) {
      var n3 = x[0], p3 = x[1], r3 = x[2], at3 = x[3], forte = n3.w >= 2 || n3 === f || n3 === sel;
      var fonte = forte ? fonteForte : fonteFraca; c.font = fonte;
      var tx = n3.n.length > 30 ? n3.n.slice(0, 28) + "…" : n3.n;
      if (n3.lf !== fonte) { n3.lf = fonte; n3.lw = c.measureText(tx).width; }
      var cx = { x0: p3.x - n3.lw / 2 - 5, x1: p3.x + n3.lw / 2 + 5, y0: p3.y + r3 + 3, y1: p3.y + r3 + (forte ? 22 : 19) };
      var livreDeConferir = n3 === sel || (n3 === f && !sel);
      if (!livreDeConferir && postos.some(function (o) { return cx.x0 < o.x1 && cx.x1 > o.x0 && cx.y0 < o.y1 && cx.y1 > o.y0; })) return;
      postos.push(cx);
      c.globalAlpha = Math.max(0, Math.min(1, at3 + (forte ? 0 : -0.1)));
      c.lineWidth = 4; c.strokeStyle = alfa(P.fundo, 0.88); c.strokeText(tx, p3.x, p3.y + r3 + 6);
      c.fillStyle = forte ? P.texto : alfa(P.texto, 0.78); c.fillText(tx, p3.x, p3.y + r3 + 6);
    });
    c.globalAlpha = 1;
    return pos;
  }

  // Laço de desenho: só roda com a seção na tela e a aba à vista
  var naTela = true, rodando = false, camAndando = false;
  function acordar() { if (!rodando && naTela && !document.hidden) { rodando = true; requestAnimationFrame(quadro); } }
  function quadro(t) {
    if (!naTela || document.hidden) { rodando = false; return; }
    if (tocando && t - ultimoPasso > PASSO) {
      var passo = ultimoPasso ? Math.min(30, Math.max(1, Math.round((t - ultimoPasso) / PASSO))) : 1; ultimoPasso = t;
      if (revelados >= G.ordem.length) pararPlay();
      else { revelarAte(revelados + passo, t); linha.value = G.ordem[Math.min(revelados, G.ordem.length) - 1].di; rotuloDia(); }
    }
    if (!calmo && (calor > 0.015 || arr)) { fisica(); if (calor > 0.05) fisica(); }
    if (!livre && (tocando || calor > 0.03)) enquadrar(false);
    camAndando = false;
    if (alvoCam && !livre) {
      var dz = alvoCam.z - cam.z, dx = alvoCam.x - cam.x, dy = alvoCam.y - cam.y;
      if (calmo) { cam = { x: alvoCam.x, y: alvoCam.y, z: alvoCam.z }; }
      else { cam.x += dx * 0.07; cam.y += dy * 0.07; cam.z += dz * 0.07; camAndando = Math.abs(dx) * cam.z > 0.3 || Math.abs(dy) * cam.z > 0.3 || Math.abs(dz) > 0.002; }
    }
    if (tocando) tweenNumeros();
    posAtual = desenhar(t);
    var animando = noAr.some(function (n) { return n.a < 1 || t - n.nasc < 1600; });
    if (!calmo || tocando || arr || pano || camAndando || animando) requestAnimationFrame(quadro); else rodando = false;
  }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { naTela = e[0].isIntersecting; if (naTela) acordar(); }).observe(mapa);
  document.addEventListener("visibilitychange", acordar);

  // Números, legenda e linha do tempo
  var linha = $(".mp-tempo input"), elDia = $(".mp-dia"), legenda = $(".mp-leg");
  var nums = { notas: $("[data-n=notas]"), lig: $("[data-n=lig]"), dias: $("[data-n=dias]") }, alvo = { notas: 0, lig: 0, dias: 0 }, atual = { notas: 0, lig: 0, dias: 0 };
  function contar() {
    alvo.notas = noAr.length; alvo.lig = G.lig.filter(function (l) { return l.a.on && l.b.on; }).length;
    var ds = {}; noAr.forEach(function (n) { ds[n.d] = 1; }); alvo.dias = Object.keys(ds).length;
    Array.prototype.forEach.call(legenda.children, function (ch) { ch.querySelector("b").textContent = noAr.filter(function (n) { return n.m === ch.dataset.m; }).length; });
    if (!tocando) for (var k in alvo) { atual[k] = alvo[k]; nums[k].textContent = alvo[k]; }
    tela.setAttribute("aria-label", "Mapa da loja: " + alvo.notas + " notas e " + alvo.lig + " ligações, em " + alvo.dias + " " + (alvo.dias === 1 ? "dia" : "dias") + " de uso.");
  }
  function tweenNumeros() {
    for (var k in alvo) if (atual[k] !== alvo[k]) { atual[k] += Math.sign(alvo[k] - atual[k]) * Math.max(1, Math.round(Math.abs(alvo[k] - atual[k]) / 5)); nums[k].textContent = atual[k]; }
  }
  function rotuloDia() { var i = +linha.value, d = G.dias[i] || ""; elDia.innerHTML = "Dia <b>" + (i + 1) + "</b> de " + G.dias.length + " · <b>" + br(d) + "</b>"; }
  Object.keys(MOD).forEach(function (m) {
    if (!G.nos.some(function (n) { return n.m === m; })) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "mp-chip"; b.dataset.m = m; b.style.setProperty("--c", "var(--m-" + m + ")"); b.setAttribute("aria-pressed", "false");
    b.innerHTML = "<i></i>" + MOD[m] + " <b>0</b>"; b.setAttribute("aria-label", "Mostrar só o módulo " + MOD[m]);
    b.onclick = function () {
      soMod = soMod === m ? null : m; legenda.classList.toggle("filtra", !!soMod);
      Array.prototype.forEach.call(legenda.children, function (o) { o.setAttribute("aria-pressed", String(o.dataset.m === soMod)); });
      acordar();
    };
    legenda.appendChild(b);
  });
  var bPlay = $(".mp-play"), icone = bPlay.querySelector("path");
  function pararPlay() { tocando = false; ultimoPasso = 0; icone.setAttribute("d", "M4 2.5v11l9-5.5z"); bPlay.setAttribute("aria-label", "Ver o mapa crescer"); for (var k in alvo) { atual[k] = alvo[k]; nums[k].textContent = alvo[k]; } }
  function tocar() {
    if (revelados >= G.ordem.length) { revelarAte(0, performance.now()); fechar(); }
    livre = false; tocando = true; ultimoPasso = 0;
    icone.setAttribute("d", "M3.5 2.5h3.2v11H3.5zM9.3 2.5h3.2v11H9.3z"); bPlay.setAttribute("aria-label", "Pausar");
    acordar();
  }
  bPlay.onclick = function () { if (tocando) pararPlay(); else tocar(); };
  linha.max = String(Math.max(0, G.dias.length - 1));
  linha.oninput = function () {
    pararPlay(); var i = +linha.value;
    revelarAte(G.ordem.filter(function (n) { return n.di <= i; }).length, performance.now()); rotuloDia(); livre = false; enquadrar(calmo); acordar();
  };

  // Cartão da nota
  var nota = $(".mp-nota");
  function fechar() { sel = null; nota.classList.remove("aberta"); acordar(); }
  function abrir(n, centrar) {
    sel = n; nota.style.setProperty("--c", "var(--m-" + n.m + ")");
    var viz = n.viz.filter(function (v) { return v.on; }).sort(function (a, b) { return b.w - a.w; }), extra = viz.length > 9 ? viz.length - 9 : 0;
    nota.innerHTML = '<div class="mp-tipo"><span></span><button type="button" class="mp-x" aria-label="Fechar o cartão">×</button></div><h3></h3><p></p>' +
      "<dl><dt>Módulo</dt><dd>" + MOD[n.m] + "</dd><dt>Desde</dt><dd>" + br(n.d) + "/" + n.d.slice(0, 4) + '</dd><dt>Arquivo</dt><dd><a></a></dd></dl><h4></h4><ul></ul>';
    nota.querySelector(".mp-tipo span").textContent = TIPO[n.t] || n.t;
    nota.querySelector("h3").textContent = n.n;
    var p = nota.querySelector("p"); if (n.s) p.textContent = n.s; else p.remove();
    var a = nota.querySelector("dd a"); a.textContent = n.f; a.href = encodeURI(n.f);
    nota.querySelector("h4").textContent = viz.length + (viz.length === 1 ? " ligação" : " ligações");
    var ul = nota.querySelector("ul");
    viz.slice(0, 9).forEach(function (v) {
      var li = document.createElement("li"), b = document.createElement("button"); b.type = "button";
      b.innerHTML = "<i></i><span></span><small></small>"; b.querySelector("i").style.setProperty("--c", "var(--m-" + v.m + ")");
      b.querySelector("span").textContent = v.n.length > 26 ? v.n.slice(0, 25) + "…" : v.n; b.querySelector("small").textContent = TIPO[v.t] || v.t;
      b.onclick = function () { abrir(v, true); }; li.appendChild(b); ul.appendChild(li);
    });
    if (extra) { var li = document.createElement("li"); li.className = "mp-mais"; li.textContent = "e mais " + extra; ul.appendChild(li); }
    nota.querySelector(".mp-x").onclick = fechar; nota.classList.add("aberta");
    if (centrar) {
      livre = true; alvoCam = null;
      var z = Math.max(cam.z, 1.05), destino = { x: n.x + (W > 640 ? 150 / z : 0), y: n.y + (W > 640 ? 0 : 80 / z), z: z }, t0 = performance.now(), de = { x: cam.x, y: cam.y, z: cam.z };
      if (calmo) { cam = destino; acordar(); }
      else (function ir(t) { var k = Math.min(1, (t - t0) / 420), e = 1 - Math.pow(1 - k, 3); cam.x = de.x + (destino.x - de.x) * e; cam.y = de.y + (destino.y - de.y) * e; cam.z = de.z + (destino.z - de.z) * e; if (k < 1 && sel === n) requestAnimationFrame(ir); })(t0);
    }
    acordar();
  }

  // Ponteiro: passar, clicar, arrastar, aproximar (roda com Ctrl, pinça ou os botões; na tela cheia, a roda sozinha)
  function achar(x, y) {
    var melhor = null, dm = 1e9;
    posAtual.forEach(function (p, n) { var r = Math.max(9, n.r * Math.min(1.4, cam.z) + 5), d = Math.hypot(p.x - x, p.y - y); if (d < r && d < dm) { dm = d; melhor = n; } });
    return melhor;
  }
  var pano = null, moveu = false, dedos = new Map(), pinca = null;
  function ponto(e) { var b = tela.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  function zoom(fator, x, y) {
    var antes = paraMundo(x, y); cam.z = Math.max(0.1, Math.min(4, cam.z * fator)); var depois = paraMundo(x, y);
    cam.x += antes.x - depois.x; cam.y += antes.y - depois.y; livre = true; acordar();
  }
  tela.addEventListener("pointermove", function (e) {
    var m = ponto(e);
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, m);
    if (pinca && dedos.size === 2) {
      var ps = Array.from(dedos.values()), d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      if (pinca.d > 0) zoom(d / pinca.d, (ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2); pinca.d = d; moveu = true; return;
    }
    if (arr) { var w = paraMundo(m.x, m.y); arr.x = w.x; arr.y = w.y; if (calmo) { arr.fx = w.x; arr.fy = w.y; } calor = Math.max(calor, 0.25); moveu = true; acordar(); return; }
    if (pano) { cam.x = pano.cx - (m.x - pano.x) / cam.z; cam.y = pano.cy - (m.y - pano.y) / cam.z; if (Math.hypot(m.x - pano.x, m.y - pano.y) > 3) { moveu = true; livre = true; } acordar(); return; }
    var antes = foco; foco = achar(m.x, m.y); tela.classList.toggle("mao", !!foco); if (foco !== antes) acordar();
  });
  tela.addEventListener("pointerdown", function (e) {
    var m = ponto(e); dedos.set(e.pointerId, m);
    if (dedos.size === 2) { arr = null; pano = null; pinca = { d: 0 }; return; }
    moveu = false; try { tela.setPointerCapture(e.pointerId); } catch (x) { /* sem captura */ }
    var n = achar(m.x, m.y);
    if (n) { arr = n; livre = true; } else { pano = { x: m.x, y: m.y, cx: cam.x, cy: cam.y }; tela.classList.add("pega"); }
    acordar();
  });
  function soltar(e, cancelado) {
    dedos.delete(e.pointerId); if (pinca) { if (!dedos.size) pinca = null; arr = null; pano = null; return; }
    var n = arr; arr = null; pano = null; tela.classList.remove("pega");
    if (!cancelado && !moveu) { if (n) abrir(n, false); else fechar(); }
  }
  tela.addEventListener("pointerup", function (e) { soltar(e, false); });
  tela.addEventListener("pointercancel", function (e) { soltar(e, true); });
  tela.addEventListener("pointerleave", function () { if (foco) { foco = null; acordar(); } });
  tela.addEventListener("wheel", function (e) {
    if (!e.ctrlKey && !e.metaKey && !mapa.classList.contains("cheio")) return; // sem Ctrl a roda rola a página
    e.preventDefault(); var m = ponto(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)), m.x, m.y);
  }, { passive: false });
  tela.addEventListener("dblclick", function () { livre = false; enquadrar(calmo); acordar(); });
  $("[data-acao=mais]").onclick = function () { zoom(1.3, W / 2, H / 2); };
  $("[data-acao=menos]").onclick = function () { zoom(1 / 1.3, W / 2, H / 2); };
  $("[data-acao=centro]").onclick = function () { livre = false; fechar(); enquadrar(calmo); acordar(); };
  var bCheio = $("[data-acao=cheio]");
  bCheio.onclick = function () {
    var on = mapa.classList.toggle("cheio"); document.documentElement.classList.toggle("mp-travada", on);
    bCheio.textContent = on ? "Voltar ao painel" : "Tela cheia"; bCheio.setAttribute("aria-pressed", String(on));
    medir(); livre = false; enquadrar(true); acordar();
  };
  addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (sel) fechar(); else if (mapa.classList.contains("cheio")) bCheio.click();
  });
  if ("ResizeObserver" in window) new ResizeObserver(function () { medir(); if (!livre) enquadrar(true); acordar(); }).observe(mapa);
  else addEventListener("resize", function () { medir(); if (!livre) enquadrar(true); acordar(); });

  // Tema: o botão do painel troca o atributo data-tema; o mapa lê as cores de novo e redesenha.
  new MutationObserver(function () { lerPaleta(false); acordar(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  // Impressão: um quadro parado, nas cores da versão clara.
  addEventListener("beforeprint", function () { lerPaleta(true); desenhar(performance.now()); });
  addEventListener("afterprint", function () { lerPaleta(false); acordar(); });

  // Partida: o mapa completo e parado. O crescimento só pelo botão.
  lerPaleta(false); medir();
  revelarAte(G.ordem.length, performance.now(), true);
  assentar(noAr.length > 300 ? 200 : 320);
  G.nos.forEach(function (n) { n.fixo = true; n.fx = n.x; n.fy = n.y; n.vx = n.vy = 0; });
  linha.value = String(Math.max(0, G.dias.length - 1)); rotuloDia(); enquadrar(true);
  posAtual = desenhar(performance.now());
  // A largura de cada rótulo é medida uma vez por letra; quando a letra de fora termina de carregar, mede-se de novo
  // (medida com a letra de reserva, mais estreita, deixava rótulos vizinhos um por cima do outro).
  var remedir = function () { G.nos.forEach(function (n) { n.lf = null; }); acordar(); };
  if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(remedir); if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", remedir); }
  acordar();
}

/** A seção do mapa no painel. Com uma nota ou nenhuma, só a frase de que o mapa cresce com o trabalho. */
export function secaoMapa(mapa) {
  const nos = (mapa && Array.isArray(mapa.nos) && mapa.nos) || [];
  if (nos.length <= 1) {
    return `<section class="peca" aria-label="Mapa da loja">
    <p class="rotulo">Mapa da loja</p>
    <p class="vazio">O mapa da loja cresce conforme a loja é trabalhada: cada folha que os módulos gravam vira uma nota aqui, ligada às outras.</p>
  </section>`;
  }
  const ligacoes = Array.isArray(mapa.ligacoes) ? mapa.ligacoes : [];
  const dias = new Set(nos.map((n) => n.d)).size;
  // Os dados vão como JSON num <script>; "<" vira \\u003c para nada fechar a tag antes da hora.
  const dados = JSON.stringify({ loja: mapa.loja || "", nos, ligacoes }).replace(/</g, "\\u003c");
  return `<style>${ESTILO}</style>
  <section class="mp" id="mapa-loja" aria-label="Mapa da loja">
    <canvas role="img" aria-label="Mapa da loja: ${nos.length} notas e ${ligacoes.length} ligações, em ${dias} ${dias === 1 ? "dia" : "dias"} de uso."></canvas>
    <div class="mp-cab">
      <div>
        <p class="rotulo">Mapa da loja</p>
        <div class="mp-num">
          <div><b data-n="notas">${nos.length}</b><span>notas</span></div>
          <div><b data-n="lig">${ligacoes.length}</b><span>ligações</span></div>
          <div><b data-n="dias">${dias}</b><span>dias de uso</span></div>
        </div>
      </div>
      <div class="mp-acoes">
        <button type="button" class="mp-bt" data-acao="menos" aria-label="Afastar">−</button>
        <button type="button" class="mp-bt" data-acao="mais" aria-label="Aproximar">+</button>
        <button type="button" class="mp-bt" data-acao="centro">Centralizar</button>
        <button type="button" class="mp-bt" data-acao="cheio" aria-pressed="false">Tela cheia</button>
      </div>
    </div>
    <aside class="mp-nota" aria-live="polite" aria-label="Nota escolhida"></aside>
    <div class="mp-pe">
      <div class="mp-leg" role="group" aria-label="Filtrar por módulo"></div>
      <div class="mp-tempo">
        <button type="button" class="mp-play" aria-label="Ver o mapa crescer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg></button>
        <input type="range" min="0" max="0" step="1" value="0" aria-label="Dia de uso">
        <span class="mp-dia" aria-live="off"></span>
      </div>
    </div>
  </section>
  <script type="application/json" id="mapa-dados">${dados}</script>
  <script>(${cliente.toString()})();</script>`;
}
