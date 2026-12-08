// Guia: atualização do produto, conduzida pelo Guia.
// 0. se os módulos ainda estão pelo catálogo de antes da troca de nome, troca para o catálogo novo (D251);
// 1. atualiza o catálogo; 2. atualiza cada plugin do catálogo que está instalado;
// 3. grava de novo a base e as regras desta pasta com a versão nova do Guia.
// A versão nova só passa a valer nas conversas abertas depois da atualização.
// Uso: node atualizar.mjs [--pasta <pasta-das-lojas>] [--so-ver] [--automatico] [--espera <segundos>]
//   --automatico: chamado em segundo plano pelo início da conversa (no máximo uma vez por dia, D223).
//                 Não escreve na tela; grava o resultado em _sistema/atualizacao.json, que o início da conversa seguinte lê.
//   --espera:     espera antes de começar (a troca de catálogo chamada pela atualização antiga espera ela terminar).
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  CATALOGO, CATALOGO_ANTIGO, ENDERECO_CATALOGO, argumentos, gravarAtualizacao, ler, lerAtualizacao, registrarInstalacao, rodar, situarPasta, versaoPlugin, programa,
} from "./lib/comum.mjs";

const a = argumentos();
const onde = situarPasta(resolve(a.pasta && a.pasta !== true ? a.pasta : process.cwd()));
const pasta = onde.pastaLojas;
const linhas = [];
const diz = (t) => linhas.push(t);
const automatico = Boolean(a.automatico);
const TRAVA_MIN = 15;
let resumo = { mudou: false, versoes: [] };
let troca = null; // { ok, erro } quando houve troca de catálogo nesta rodada
let travou = false;
const fim = (codigo = 0) => {
  if (pasta && travou) gravarAtualizacao(pasta, { andando: null });
  if (automatico) {
    if (pasta) {
      const agora = new Date().toISOString();
      const erro = codigo ? linhas.filter((l) => /^FALHOU|^AVISO/.test(l)).join(" ").slice(0, 400) : "";
      const antesAt = lerAtualizacao(pasta);
      gravarAtualizacao(pasta, {
        fim: agora,
        ok: !codigo,
        erro,
        primeiraFalha: codigo ? antesAt.primeiraFalha || agora : null,
        ...(codigo ? {} : { ultimoSucesso: agora }),
        ...(resumo.mudou ? { mudou: agora, versoes: resumo.versoes } : {}),
        ...(troca ? { troca: { fim: agora, ...troca } } : {}),
      });
    }
    process.exit(codigo);
  }
  if (pasta && troca) gravarAtualizacao(pasta, { troca: { fim: new Date().toISOString(), ...troca } });
  process.stdout.write(linhas.join("\n") + "\n");
  process.exit(codigo);
};

const nome = (p) => String(p.id || "").split("@")[0];
const doCatalogo = (lista, cat) => lista.filter((p) => String(p.id || "").endsWith("@" + cat));

function lista(claude) {
  const r = rodar(claude, ["plugin", "list", "--json"], { timeout: 60000 });
  if (!r.ok) return null;
  try {
    return JSON.parse(r.saida);
  } catch {
    return null;
  }
}

function catalogos(claude) {
  const r = rodar(claude, ["plugin", "marketplace", "list", "--json"], { timeout: 60000 });
  try {
    return r.ok ? JSON.parse(r.saida).map((m) => m.name) : null;
  } catch {
    return null;
  }
}

// As duas saídas: o claude escreve o progresso numa e o erro na outra.
const ultimas = (r) => [r.saida, r.erro].join("\n").split("\n").map((l) => l.trim()).filter(Boolean).slice(-2).join(" ");

/**
 * Troca de catálogo (D251): registra o catálogo novo, instala por ele cada plugin que estava pelo antigo e, só com todos
 * instalados, tira o catálogo antigo (o Claude Code desinstala junto os plugins dele). Se algo falha no meio, desfaz o que
 * esta rodada instalou e deixa tudo como estava: ou troca tudo, ou nada.
 */
function trocarCatalogo(claude, velhos, todos) {
  diz(`Troca de catálogo: os módulos estavam pelo catálogo antigo (${CATALOGO_ANTIGO}); passam para o catálogo ${CATALOGO}.`);
  const cats = catalogos(claude);
  if (!cats) return { ok: false, erro: "não consegui ler a lista de catálogos (claude plugin marketplace list --json)" };
  const novoCatalogo = !cats.includes(CATALOGO);
  if (novoCatalogo) {
    const r = rodar(claude, ["plugin", "marketplace", "add", ENDERECO_CATALOGO], { timeout: 180000 });
    diz(`${r.ok ? "OK     " : "FALHOU "} Catálogo novo registrado (${ENDERECO_CATALOGO}): ${ultimas(r)}`);
    if (!r.ok) return { ok: false, erro: `registrar o catálogo novo: ${ultimas(r)}` };
  } else {
    const r = rodar(claude, ["plugin", "marketplace", "update", CATALOGO], { timeout: 180000 });
    diz(`${r.ok ? "OK     " : "AVISO  "} Catálogo novo já estava registrado; atualizado: ${ultimas(r)}`);
  }
  // Pacotes por último: eles só trazem os módulos, que a essa altura já estão instalados.
  const ordem = (p) => (nome(p) === "guia" ? 0 : nome(p) === "base" ? 1 : ["curso", "completo"].includes(nome(p)) ? 3 : 2);
  const instaladosAgora = [];
  for (const p of [...velhos].sort((x, y) => ordem(x) - ordem(y))) {
    const id = `${nome(p)}@${CATALOGO}`;
    if (todos.some((q) => q.id === id)) {
      diz(`OK      ${nome(p)}: já estava pelo catálogo novo.`);
      continue;
    }
    const r = rodar(claude, ["plugin", "install", id, "--scope", p.scope || "user"], { timeout: 180000 });
    diz(`${r.ok ? "OK     " : "FALHOU "} ${nome(p)} pelo catálogo novo: ${ultimas(r)}`);
    if (!r.ok) {
      for (const x of instaladosAgora.reverse()) rodar(claude, ["plugin", "uninstall", x.id, "--scope", x.scope], { timeout: 120000 });
      if (novoCatalogo) rodar(claude, ["plugin", "marketplace", "remove", CATALOGO], { timeout: 120000 });
      diz("AVISO   Nada foi trocado: o que esta rodada instalou pelo catálogo novo foi desfeito, e os módulos continuam como estavam.");
      return { ok: false, erro: `${nome(p)}: ${ultimas(r)}` };
    }
    instaladosAgora.push({ id, scope: p.scope || "user" });
  }
  const r = rodar(claude, ["plugin", "marketplace", "remove", CATALOGO_ANTIGO], { timeout: 180000 });
  diz(`${r.ok ? "OK     " : "FALHOU "} Catálogo antigo retirado (os módulos dele saem junto): ${ultimas(r)}`);
  if (!r.ok) return { ok: false, erro: `retirar o catálogo antigo: ${ultimas(r)}` };
  return { ok: true, erro: "" };
}

const espera = Number(a.espera) || 0;
if (espera > 0) await new Promise((ok) => setTimeout(ok, Math.min(espera, 120) * 1000));

// Uma rodada por vez: o início da conversa e a troca de catálogo podem chamar este script quase juntos.
if (pasta) {
  const at = lerAtualizacao(pasta);
  const desde = Date.parse(at.andando || "") || 0;
  if (Date.now() - desde < TRAVA_MIN * 6e4) {
    if (automatico) process.exit(0);
    diz(`AVISO   Uma atualização já está rodando neste computador (começou ${new Date(desde).toLocaleTimeString("pt-BR")}). Espere um ou dois minutos e peça de novo.`);
    fim(1);
  }
  gravarAtualizacao(pasta, { andando: new Date().toISOString() });
  travou = true;
}

const claude = programa("claude");
if (!claude) {
  diz("FALHOU  O comando claude não foi encontrado neste computador. Sem ele o Guia não consegue atualizar o produto.");
  diz("        Instale o Claude Code (manual de instalação, passo do comando claude) e peça a atualização de novo.");
  fim(1);
}

const todosAntes = lista(claude);
if (!todosAntes) {
  diz("FALHOU  Não consegui ler a lista de plugins (claude plugin list --json).");
  fim(1);
}
const velhos = doCatalogo(todosAntes, CATALOGO_ANTIGO);
let antes = doCatalogo(todosAntes, CATALOGO);
if (!antes.length && !velhos.length) {
  diz(`FALHOU  Nenhum plugin do catálogo ${CATALOGO} está instalado no alcance do usuário.`);
  fim(1);
}
const descrever = (l) => l.map((p) => `${nome(p)} ${p.version}`).join(", ");
diz(`Instalados antes: ${descrever([...velhos, ...antes])}${velhos.length ? ` (${velhos.length} pelo catálogo antigo)` : ""}`);
if (a["so-ver"]) fim(0);

let falhas = 0;
if (velhos.length) {
  troca = trocarCatalogo(claude, velhos, todosAntes);
  if (pasta) registrarInstalacao(pasta, "Troca para o catálogo novo", troca.ok ? "ok" : "falhou", troca.erro);
  if (!troca.ok) {
    diz(`FALHOU  Troca de catálogo: ${troca.erro}`);
    fim(1);
  }
  // As versões de antes, para o resumo, são as do catálogo antigo.
  antes = velhos.map((p) => ({ ...p, id: `${nome(p)}@${CATALOGO}` }));
} else {
  const cat = rodar(claude, ["plugin", "marketplace", "update", CATALOGO], { timeout: 180000 });
  diz(cat.ok ? "OK      Catálogo atualizado." : `FALHOU  Catálogo: ${(cat.erro || cat.saida).split("\n").slice(-2).join(" ")}`);
  if (pasta && !automatico) registrarInstalacao(pasta, "Atualização: catálogo", cat.ok ? "ok" : "falhou", cat.ok ? "" : cat.erro || cat.saida);
  if (!cat.ok) falhas++;
  for (const p of antes) {
    const r = rodar(claude, ["plugin", "update", p.id, "--scope", p.scope || "user"], { timeout: 180000 });
    const texto = ultimas(r);
    diz(`${r.ok ? "OK     " : "FALHOU "} ${nome(p)}: ${texto}`);
    if (pasta && !automatico) registrarInstalacao(pasta, `Atualização: ${nome(p)}`, r.ok ? "ok" : "falhou", texto);
    if (!r.ok) falhas++;
  }
}

const todosDepois = lista(claude) || [];
const depois = doCatalogo(todosDepois, CATALOGO);
const sobra = doCatalogo(todosDepois, CATALOGO_ANTIGO);
diz(`Instalados depois: ${descrever(depois)}`);
if (sobra.length) {
  diz(`FALHOU  Ainda há plugins pelo catálogo antigo: ${descrever(sobra)}.`);
  falhas++;
}

if (pasta) {
  const guia = depois.find((p) => p.id === `guia@${CATALOGO}`);
  const script = guia && guia.installPath ? join(guia.installPath, "scripts", "instalar.mjs") : "";
  if (script && existsSync(script)) {
    const r = rodar(process.execPath, [script, pasta, "--so-base"]);
    diz(r.ok ? `OK      Base e regras desta pasta gravadas de novo (Guia ${guia.version}).` : `FALHOU  Gravar a base: ${r.erro || r.saida}`);
    if (!r.ok) falhas++;
  } else {
    diz("AVISO   Não achei a pasta da versão nova do Guia; a base desta pasta se grava sozinha no início da próxima conversa.");
  }
  const gravada = ler(join(pasta, "_sistema", "versao-guia.txt")).trim();
  diz(`Base desta pasta: ${gravada || "(sem marca)"}`);
} else {
  diz("Esta pasta não é uma pasta das lojas: só os plugins foram atualizados.");
}

const mudou = Boolean(troca) || depois.some((p) => {
  const x = antes.find((q) => q.id === p.id);
  return !x || x.version !== p.version;
});
resumo = {
  mudou,
  versoes: depois
    .map((p) => {
      const x = antes.find((q) => q.id === p.id);
      return !x || x.version !== p.version ? `${nome(p)} ${x ? x.version : "(novo)"} -> ${p.version}` : null;
    })
    .filter(Boolean),
};
if (troca && !resumo.versoes.length) resumo.versoes = [`módulos passados para o catálogo ${CATALOGO}`];
// No modo automático, o registro da instalação só ganha uma linha quando algo mudou; falha fica em _sistema/atualizacao.json.
if (pasta && automatico && mudou) registrarInstalacao(pasta, "Atualização automática", "ok", (resumo.versoes.join("; ") || "troca de catálogo") + (falhas ? " (com falha em parte; ver _sistema/atualizacao.json)" : ""));
if (troca) diz("\nO produto agora se chama Máquina Euro, e os módulos vêm do catálogo novo. Abra uma conversa nova para usar a versão nova.");
else diz(mudou ? "\nHouve versão nova. Ela passa a valer nas conversas abertas a partir de agora: abra uma conversa nova." : `\nNada novo: tudo já estava na última versão (Guia ${versaoPlugin()}).`);
fim(falhas ? 1 : 0);
