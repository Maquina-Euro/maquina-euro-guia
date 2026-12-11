// Guia: gera o painel da loja (painel.html) a partir do loja.md. Página única, sem depender de outro arquivo.
// Uso: node painel.mjs --loja <subpasta> [--pasta <pasta-das-lojas>] [--abrir]
//      node painel.mjs --todas [--pasta <pasta-das-lojas>]
import { basename, join, resolve } from "node:path";
import { platform } from "node:os";
import { spawn } from "node:child_process";
import {
  acharLojas, agora, argumentos, classeModulo, escaparHtml as h, gravar, ler, raizPlugin, sair, situarPasta, versaoPlugin,
} from "./lib/comum.mjs";
import { coletarLoja } from "./coleta.mjs";
// O mapa da loja entra por importação protegida: se o arquivo dele faltar ou quebrar, o painel sai sem a seção.
let mapaSeguro = null;
let secaoMapa = null;
try {
  ({ mapaSeguro } = await import("./mapa.mjs"));
  ({ secaoMapa } = await import("./lib/mapa-pagina.mjs"));
} catch {
  mapaSeguro = secaoMapa = null;
}

const ROTULO = { "pronta": "Pronta", "em andamento": "Em andamento", "não começou": "A seguir", "pulada": "Pulada" };

// Estilo só do painel (o molde é comum com os manuais): o bloco do estado mais enxuto e a trilha em estações.
// Nenhuma cor aqui: só as variáveis de identidade/tema.css.
const ESTILO_PAINEL = `
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.estado { display: flex; flex-direction: column; gap: 14px; }
.estado .cabeca { gap: 4px; }
.estado .peca { gap: 10px; padding: 14px 18px; }
a.trilha { text-decoration: none; }
a.trilha:hover span { box-shadow: inset 0 0 0 1px var(--destaque); }
.atual { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; }
.atual .rotulo { flex-basis: 100%; }

.tr { list-style: none; margin: 4px 0 0; padding: 0; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 0; }
.tr li { position: relative; display: flex; flex-direction: column; align-items: center; min-width: 0; }
.tr li::after { content: ""; position: absolute; top: 13px; left: calc(50% + 15px); right: calc(-50% + 15px); height: 2px;
  background: repeating-linear-gradient(90deg, var(--linha) 0 6px, transparent 6px 10px); }
.tr li:last-child::after { display: none; }
.tr li.tr-ok::after { background: var(--mod, var(--apagado)); opacity: .55; }
.tr-bt { display: flex; flex-direction: column; align-items: center; gap: 6px; background: none; border: 0; padding: 0 3px 4px; color: inherit; font: inherit; cursor: pointer; text-align: center; border-radius: var(--canto-minimo); width: 100%; }
.tr-pt { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; flex: none; background: var(--cartao); border: 2px solid var(--mod, var(--apagado)); }
.tr-pt svg { width: 14px; height: 14px; fill: none; stroke: var(--fundo); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.tr-ok .tr-pt { background: var(--mod, var(--apagado)); }
.tr-at .tr-pt { background: var(--mod, var(--apagado)); box-shadow: 0 0 0 3px var(--cartao), 0 0 0 5px var(--destaque); }
.tr-and .tr-pt { background: radial-gradient(circle, var(--mod, var(--apagado)) 0 4px, var(--cartao) 4.5px); }
.tr-pulada .tr-pt { border-style: dashed; border-color: var(--apagado); opacity: .7; }
.tr-tx { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; }
.tr-n { font-family: var(--letra-maquina); font-size: .7rem; font-weight: 600; color: var(--destaque); }
.tr-nome { font-size: .8rem; line-height: 1.25; overflow-wrap: break-word; }
.tr-sit { font-family: var(--letra-maquina); font-size: .6rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--apagado); }
.tr-sit.agora { background: var(--amarelo); color: var(--sobre-amarelo); border-radius: var(--canto-minimo); padding: 0 6px; }
.tr-falta .tr-nome, .tr-pulada .tr-nome { color: var(--apagado); }
.tr-pulada .tr-nome { text-decoration: line-through; }
.tr-bt:hover .tr-nome, .tr-bt:focus-visible .tr-nome, .tr li.escolhida .tr-nome { color: var(--texto); }
.tr li.escolhida .tr-pt { box-shadow: 0 0 0 3px var(--cartao), 0 0 0 5px var(--mod, var(--apagado)); }
.tr-at.escolhida .tr-pt { box-shadow: 0 0 0 3px var(--cartao), 0 0 0 5px var(--destaque); }
.tr-pq:not(.sr) { display: none; }
.tr-detalhe { min-height: 3em; border-top: 1px solid var(--linha); padding-top: 10px; }
.tr-detalhe b { color: var(--texto); font-weight: 600; }

@media (max-width: 720px) {
  .tr { grid-template-columns: 1fr; gap: 0; }
  .tr li { display: grid; grid-template-columns: 26px minmax(0, 1fr); column-gap: 12px; align-items: start; padding-bottom: 14px; }
  .tr-bt { display: grid; grid-template-columns: 26px minmax(0, 1fr); column-gap: 12px; grid-column: 1 / -1; align-items: start; text-align: left; padding: 0 0 2px; }
  .tr li::after { top: 30px; bottom: 2px; left: 12px; right: auto; width: 2px; height: auto;
    background: repeating-linear-gradient(180deg, var(--linha) 0 6px, transparent 6px 10px); }
  .tr-tx { align-items: flex-start; text-align: left; flex-direction: row; flex-wrap: wrap; gap: 2px 10px; padding-top: 3px; }
  .tr-nome { font-size: .9rem; }
  .tr-pq:not(.sr) { grid-column: 2; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; grid-column: 2; font-size: .8rem; color: var(--apagado); margin-top: 2px; }
  .tr li.escolhida .tr-pq { -webkit-line-clamp: unset; }
  .tr-detalhe { display: none; }
}
@media print {
  .tr-detalhe { display: none; }
  .tr li { break-inside: avoid; }
}
`;

// As estações da trilha: passar o mouse, focar ou tocar mostra a etapa e o que a deixa pronta.
const CODIGO_TRILHA = `(function () {
  var lista = document.querySelector(".tr"), det = document.querySelector(".tr-detalhe");
  if (!lista || !det) return;
  var esc = function (t) { var d = document.createElement("span"); d.textContent = t; return d.innerHTML; };
  function mostrar(li, fixa) {
    Array.prototype.forEach.call(lista.children, function (x) { x.classList.toggle("escolhida", x === li && fixa); });
    var d = li.dataset;
    det.innerHTML = "<b>Etapa " + esc(d.n) + ". " + esc(d.nome) + "</b> · Módulo " + esc(d.mod) + " · " + esc(d.sit) + (d.desde ? " desde " + esc(d.desde) : "") +
      (d.pq ? "<br>Pronta quando: " + esc(d.pq) : "");
  }
  Array.prototype.forEach.call(lista.children, function (li) {
    var b = li.querySelector("button");
    b.addEventListener("mouseenter", function () { mostrar(li, false); });
    b.addEventListener("focus", function () { mostrar(li, false); });
    b.addEventListener("click", function () { mostrar(li, !li.classList.contains("escolhida")); });
  });
})();`;

function estilos() {
  const raiz = raizPlugin();
  const tema = ler(join(raiz, "identidade", "tema.css"));
  const molde = ler(join(raiz, "identidade", "molde.css"));
  if (!tema || !molde) sair("Faltam os arquivos de identidade no Guia (identidade/tema.css e molde.css).");
  return tema + "\n" + molde;
}

/** O mapa da loja (seção do painel). Qualquer falha tira só a seção: o painel sai inteiro sem ela. */
function blocoMapa(pastaLoja) {
  if (!pastaLoja || !mapaSeguro || !secaoMapa) return "";
  try {
    const mapa = mapaSeguro(pastaLoja);
    return mapa ? secaoMapa(mapa) : "";
  } catch {
    return "";
  }
}

/** A página do painel. Com a pasta da loja, traz também o mapa da loja. */
export function paginaPainel(j, pastaLoja = "") {
  const f = j.ficha;
  const tem = (c) => f[c] && !/^\(.*\)$/.test(f[c]);
  const atual = j.etapaAtual;
  const sub = [tem("Tipo de loja") ? f["Tipo de loja"] : "", tem("Largura") && f["Largura"] !== "não se aplica" ? f["Largura"] : "", tem("País de venda") ? f["País de venda"] : "", atual ? `etapa ${atual.n} de 10` : "trilha completa"].filter(Boolean).join(" · ");

  const barra = j.trilha.map((e) => {
    const c = e.situacao === "pronta" ? "ok" : e.situacao === "pulada" ? "pulada" : atual && e.n === atual.n ? "at" : "";
    return `<span${c ? ` class="${c}"` : ""}></span>`;
  }).join("");
  const prontas = j.trilha.filter((e) => e.situacao === "pronta").map((e) => e.n);
  const descBarra = `Etapas prontas: ${prontas.length ? prontas.join(", ") : "nenhuma"}. ${atual ? `Etapa atual: ${atual.n}.` : ""}`;

  // A trilha inteira como um caminho de estações, na linguagem do mapa: pronta cheia com marca, a atual com anel,
  // em andamento com miolo, as que faltam vazadas, pulada tracejada. A situação vai também em texto (não só na forma).
  const estacoes = j.trilha.map((e) => {
    const agoraE = atual && e.n === atual.n;
    const tipo = agoraE ? "at" : e.situacao === "pronta" ? "ok" : e.situacao === "pulada" ? "pulada" : e.situacao === "em andamento" ? "and" : "falta";
    const rot = agoraE ? "Agora" : ROTULO[e.situacao] || e.situacao || "A seguir";
    const pq = String(e.prontaQuando || "").replace(/`/g, "");
    const desde = e.desde && /^\d{4}-\d{2}-\d{2}$/.test(e.desde) && tipo !== "falta" ? e.desde : "";
    const id = `tr-pq-${e.n}`;
    return `<li class="tr-${tipo} ${classeModulo(e.modulo)}" data-n="${e.n}" data-nome="${h(e.nome)}" data-mod="${h(e.modulo)}" data-sit="${h(rot)}" data-desde="${h(desde)}" data-pq="${h(pq)}">` +
      `<button type="button" class="tr-bt" aria-describedby="${id}">` +
      `<span class="tr-pt" aria-hidden="true">${tipo === "ok" ? `<svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.6"/></svg>` : ""}</span>` +
      `<span class="tr-tx"><span class="tr-n">${String(e.n).padStart(2, "0")}</span><span class="tr-nome">${h(e.nome)}</span>` +
      `<span class="tr-sit${agoraE ? " agora" : ""}">${h(rot)}</span><span class="sr">Módulo ${h(e.modulo)}.</span></span></button>` +
      (pq && tipo !== "ok" ? `<span class="tr-pq" id="${id}">Pronta quando: ${h(pq)}</span>` : `<span class="tr-pq sr" id="${id}">${desde ? `Pronta desde ${h(desde)}.` : ""}${pq ? ` Pronta quando: ${h(pq)}` : ""}</span>`) +
      `</li>`;
  }).join("\n");

  const doAgente = j.aFazer.filter((p) => p.espera !== "usuário").slice(0, 3);
  const proximos = doAgente.length
    ? `<ol class="lista">${doAgente.map((p, i) => `<li><b>${i + 1}</b><span>${h(p.item)}</span></li>`).join("")}</ol>`
    : "";
  const lead = j.estado.proximo ? `<p>${h(j.estado.proximo)}</p>` : (doAgente.length ? "" : `<p class="vazio">Nenhum passo anotado. Peça ao Claude: “onde estou?”.</p>`);

  const espera = j.esperaUsuario.length
    ? `<ol class="lista">${j.esperaUsuario.slice(0, 8).map((p, i) => `<li><b>${i + 1}</b><span>${h(p.item)}</span></li>`).join("")}</ol>` +
      (j.esperaUsuario.length > 8 ? `<p class="miudo">e mais ${j.esperaUsuario.length - 8}; a lista inteira está no loja.md.</p>` : "")
    : `<p class="vazio">Nada espera por você agora.</p>`;

  const preenchidos = Object.entries(f).filter(([c]) => tem(c));
  const ficha = preenchidos.length
    ? `<div class="rolagem"><table class="tabela"><tbody>${preenchidos.map(([c, v]) => `<tr><th scope="row">${h(c)}</th><td>${h(v)}</td></tr>`).join("")}</tbody></table></div>`
    : `<p class="vazio">A Ficha ainda está vazia.</p>`;
  const produtos = (j.produtos || []).length
    ? `<div class="rolagem"><table class="tabela"><tbody>${j.produtos.map((x) => `<tr><th scope="row">${h(x.nome)}</th><td>${h(x.preco || "")}</td><td>${x.oferta ? `<a href="${h(encodeURI(`produtos/${x.handle}/oferta.md`))}">ficha de oferta</a>` : "sem ficha de oferta"}</td></tr>`).join("")}</tbody></table></div>`
    : `<p class="vazio">Nenhum produto cadastrado ainda.</p>`;
  const falta = j.faltaMinima.length
    ? `<p><b>Falta para destravar o trabalho na loja:</b> ${h(j.faltaMinima.join(", "))}.</p>`
    : "";

  const folhas = j.folhas.length
    ? `<ul class="lista">${j.folhas.map((x) => `<li><b>›</b><a href="${h(encodeURI(x.arquivo))}">${h(x.rotulo)}</a></li>`).join("")}</ul>`
    : `<p class="vazio">As folhas aparecem aqui conforme as etapas avançam.</p>`;

  const mapa = blocoMapa(pastaLoja);

  const etapaTxt = atual
    ? `<div class="atual"><p class="rotulo">Etapa atual</p><h2>${h(String(atual.n))}. ${h(atual.nome)}</h2><span class="etq ${classeModulo(atual.modulo)}"><i></i>Módulo ${h(atual.modulo)}</span></div><p class="miudo">Pronta quando: ${h(String(atual.prontaQuando || "").replace(/`/g, ""))}</p>`
    : `<div class="atual"><p class="rotulo">Etapa atual</p><h2>Trilha completa</h2></div>`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${h(j.nome)} · Painel da loja</title>
<style>
${estilos()}
${ESTILO_PAINEL}
</style>
</head>
<body>
<div class="pagina larga">
  <div class="topo">
    <div class="marca"><b>Código Euro</b><span class="rota">Máquina Euro · BR <i>EU</i></span></div>
    <button class="botao" type="button" id="tema" aria-label="Trocar entre escuro e claro">Versão clara</button>
  </div>

  <div class="estado">
    <header class="cabeca">
      <p class="rotulo">Painel da loja</p>
      <h1>${h(j.nome)}</h1>
      <p class="resumo">${h(sub)}</p>
    </header>

    <section class="peca" aria-label="Trilha">
      <div class="ptopo"><span>${h([j.nome, tem("País de venda") ? f["País de venda"] : ""].filter(Boolean).join(" · "))}</span><span>${atual ? `${atual.n} / 10` : "10 / 10"}</span></div>
      <a class="trilha" href="#trilha" aria-label="${h(descBarra)} Ver a trilha inteira.">${barra}</a>
      ${etapaTxt}
    </section>
  </div>

  ${mapa}

  <div class="grade">
    <section class="peca">
      <p class="rotulo">Próximos passos</p>
      ${lead}
      ${proximos}
    </section>
    <section class="peca">
      <p class="rotulo">Espera você</p>
      ${espera}
    </section>
  </div>

  <section class="peca" id="trilha" aria-label="A trilha inteira">
    <p class="rotulo">A trilha inteira</p>
    <ol class="tr" style="--n: ${j.trilha.length || 1}">
${estacoes}
    </ol>
    <p class="tr-detalhe miudo" aria-live="polite">Passe o mouse ou toque numa etapa para ver o que a deixa pronta.</p>
  </section>

  <section class="peca">
    <p class="rotulo">Produtos</p>
    ${produtos}
  </section>

  <div class="grade">
    <section class="peca">
      <p class="rotulo">Ficha da loja</p>
      ${falta}
      ${ficha}
    </section>
    <section class="peca">
      <p class="rotulo">Folhas</p>
      ${folhas}
    </section>
  </div>

  <p class="rodape">Gerado em ${h(agora())} a partir do arquivo loja.md, pelo Guia ${h(versaoPlugin())}. Para atualizar esta página, peça ao Claude: “atualize o painel da loja”.</p>
</div>
<script>
${CODIGO_TRILHA}
(function () {
  var raiz = document.documentElement, botao = document.getElementById("tema");
  function aplicar(claro) {
    if (claro) raiz.setAttribute("data-tema", "claro"); else raiz.removeAttribute("data-tema");
    botao.textContent = claro ? "Versão escura" : "Versão clara";
  }
  var guardado = null;
  try { guardado = localStorage.getItem("maquina-euro-tema"); } catch (e) {}
  aplicar(guardado === "claro");
  botao.addEventListener("click", function () {
    var claro = raiz.getAttribute("data-tema") !== "claro";
    aplicar(claro);
    try { localStorage.setItem("maquina-euro-tema", claro ? "claro" : "escuro"); } catch (e) {}
  });
})();
</script>
</body>
</html>
`;
}

function abrir(arquivo) {
  if (process.env.ROTA_SEM_ABRIR) return false; // para testes: gera o painel sem abrir navegador
  const [cmd, args] = platform() === "darwin" ? ["open", [arquivo]] : platform() === "win32" ? ["cmd", ["/c", "start", "", arquivo]] : ["xdg-open", [arquivo]];
  try {
    spawn(cmd, args, { stdio: "ignore", detached: true }).unref();
    return true;
  } catch {
    return false;
  }
}

function principal() {
  const a = argumentos();
  const onde = situarPasta(resolve(a.pasta && a.pasta !== true ? a.pasta : process.cwd()));
  if (!onde.pastaLojas) sair("Esta pasta não é uma pasta das lojas preparada (falta _sistema/). Rode a instalação do Guia primeiro.");
  let pastas = acharLojas(onde.pastaLojas);
  if (!a.todas) {
    if (!a.loja || a.loja === true) sair(pastas.length ? `Diga qual loja: --loja <subpasta>. Lojas: ${pastas.map((p) => p.split(/[\\/]/).pop()).join(", ")}.` : "Ainda não há loja nesta pasta. Crie a Ficha da loja primeiro.");
    pastas = pastas.filter((p) => p.split(/[\\/]/).pop() === a.loja);
    if (!pastas.length) sair(`Não achei a loja "${a.loja}" em ${onde.pastaLojas}.`);
  }
  if (!pastas.length) sair("Ainda não há loja nesta pasta. Crie a Ficha da loja primeiro.");
  for (const p of pastas) {
    const j = coletarLoja(p);
    const destino = join(p, "painel.html");
    gravar(destino, paginaPainel(j, p));
    process.stdout.write(`Painel gravado: ${destino}\n`);
    if (a.abrir) process.stdout.write(abrir(destino) ? "Abrindo o painel no navegador.\n" : "Não consegui abrir sozinho; abra o arquivo acima com dois cliques.\n");
  }
}

if (process.argv[1] && basename(process.argv[1]) === "painel.mjs") principal();
