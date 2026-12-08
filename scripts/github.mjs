// Guia: cópia privada da pasta das lojas no GitHub. O login é sempre do usuário (gh auth login).
// Uso:
//   node github.mjs situacao [--pasta <pasta-das-lojas>]
//   node github.mjs criar --nome <nome-do-repositorio> [--pasta ...]     cria o repositório PRIVADO e envia (só depois do sim do usuário)
//   node github.mjs guardar --mensagem "..." [--so <caminho>[,<caminho>...]] [--tudo] [--mostrar] [--pasta ...]
//        commit do que mudou e envio, se houver cópia no GitHub (puxa antes de enviar). Com mais de LIMITE_SEM_ESCOLHA
//        arquivos mudados, só guarda com --so (o que a conversa mexeu, mais os arquivos do produto) ou --tudo (com o sim
//        do usuário); --mostrar só lista o que entraria. Alarme falso da varredura de segredos: o caminho do arquivo
//        numa linha de .segredos-liberados, na pasta das lojas, com o sim do usuário.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve, basename, sep } from "node:path";
import { argumentos, registrarInstalacao, rodar, sair, situarPasta, programa } from "./lib/comum.mjs";
import { ARQUIVOS_DO_PRODUTO, gitDisponivel } from "./instalar.mjs";
import { varrer } from "./lib/varrer.mjs";

const a = argumentos();
const modo = a._[0];
const onde = situarPasta(resolve(a.pasta && a.pasta !== true ? a.pasta : process.cwd()));
if (!onde.pastaLojas) sair("Esta pasta não é uma pasta das lojas preparada (falta _sistema/). Rode a instalação do Guia primeiro.");
const pasta = onde.pastaLojas;
const git = (...x) => rodar("git", ["-C", pasta, ...x], { timeout: 120000 });

const achaGh = () => programa("gh");

function conta(gh) {
  const r = rodar(gh, ["api", "user", "--jq", ".login + \" \" + (.id|tostring)"]);
  if (!r.ok) return null;
  const [login, id] = r.saida.split(" ");
  return login ? { login, id } : null;
}

function situacao() {
  const gh = achaGh();
  const s = { git: gitDisponivel(), repositorio: false, gh: Boolean(gh), login: "", remoto: "", semCommit: 0 };
  if (s.git) {
    const topo = git("rev-parse", "--show-toplevel");
    // Compara o caminho real: o git devolve /private/var/... onde a pasta pode ter vindo como /var/... (macOS).
    s.repositorio = topo.ok && real(topo.saida) === real(pasta);
    if (s.repositorio) {
      s.remoto = git("remote", "get-url", "origin").saida;
      s.semCommit = git("status", "--porcelain").saida.split("\n").filter(Boolean).length;
    }
  }
  if (gh) s.login = (conta(gh) || {}).login || "";
  return s;
}

const LIMITE_SEM_ESCOLHA = 20;
const real = (p) => {
  try {
    return realpathSync(resolve(p));
  } catch {
    return resolve(p);
  }
};
const LIBERADOS = ".segredos-liberados";

/** Caminhos que o usuário liberou como alarme falso da varredura (um por linha; # comenta). */
function liberados() {
  try {
    return new Set(readFileSync(join(pasta, LIBERADOS), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
  } catch {
    return new Set();
  }
}

function varrerRastreados(lista = git("ls-files", "--cached", "--others", "--exclude-standard").saida.split("\n").filter(Boolean)) {
  const livres = liberados();
  return varrer(lista.filter((f) => !livres.has(f)).map((f) => join(pasta, f)).filter((f) => existsSync(f))).map((x) => `${x.arquivo.replace(pasta + sep, "")} (${x.tipo})`);
}

const comoLiberar = () => `Se é segredo de verdade: tire-o do arquivo, ou ponha o arquivo no .gitignore. Se é alarme falso (por exemplo, uma imagem embutida no texto), com o sim do usuário, acrescente o caminho do arquivo, como aparece acima sem o que está entre parênteses, numa linha do arquivo ${LIBERADOS}, na pasta das lojas, e rode de novo.`;

/** Arquivos mudados (relativos à pasta), como o git status mostra. */
function mudados() {
  // -z: sem aspas nem espaço cortado no começo; num arquivo renomeado, o nome antigo vem no item seguinte.
  const r = spawnSync("git", ["-C", pasta, "status", "--porcelain", "-z", "--untracked-files=all"], { encoding: "utf8", timeout: 120000 });
  const partes = String(r.stdout || "").split("\0");
  const lista = [];
  for (let i = 0; i < partes.length; i++) {
    const x = partes[i];
    if (!x) continue;
    lista.push(x.slice(3));
    if (/^R|^C/.test(x)) i++;
  }
  return lista;
}

/** Os mudados agrupados pela primeira pasta, para o usuário ver o que entraria. */
function agrupar(lista) {
  const g = new Map();
  for (const f of lista) {
    const k = f.includes("/") ? f.split("/")[0] + "/" : f;
    g.set(k, (g.get(k) || 0) + 1);
  }
  return [...g].sort((x, y) => y[1] - x[1]).map(([k, n]) => `- ${k}${n > 1 || k.endsWith("/") ? ` (${n} arquivo(s))` : ""}`).join("\n");
}

if (modo === "situacao") {
  const s = situacao();
  process.stdout.write([
    `Git: ${s.git ? "instalado" : "NÃO instalado"}`,
    `Pasta das lojas é repositório: ${s.repositorio ? "sim" : "não"}`,
    `gh (GitHub): ${s.gh ? "instalado" : "NÃO instalado"}`,
    `Conta do GitHub conectada: ${s.login || "nenhuma (o usuário precisa entrar: gh auth login)"}`,
    `Cópia no GitHub: ${s.remoto || "não há"}`,
    `Arquivos sem commit: ${s.semCommit}`,
  ].join("\n") + "\n");
} else if (modo === "criar") {
  const s = situacao();
  if (!s.git || !s.repositorio) sair("A pasta das lojas ainda não é um repositório git. Rode a instalação do Guia (ela inicia o git) e tente de novo.");
  if (!s.gh) sair("O gh (GitHub) não está instalado neste computador.");
  const gh = achaGh();
  const c = conta(gh);
  if (!c) sair("Nenhuma conta do GitHub conectada. O usuário entra com: gh auth login (GitHub.com, Login with a web browser, HTTPS e Yes, respondendo pelo texto de cada pergunta).");
  if (s.remoto) sair(`Esta pasta já tem cópia no GitHub: ${s.remoto}. Nada foi criado.`, 0);
  const nome = String(a.nome && a.nome !== true ? a.nome : basename(pasta)).toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!nome) sair("Falta --nome.");

  const achados = varrerRastreados();
  if (achados.length) {
    registrarInstalacao(pasta, "Cópia no GitHub", "falhou", "possível segredo em: " + achados.join("; "));
    sair("Parei antes de enviar: há arquivo com cara de segredo.\n" + achados.map((x) => "- " + x).join("\n") + "\n" + comoLiberar());
  }
  rodar(gh, ["auth", "setup-git"]);
  git("config", "user.email", `${c.id}+${c.login}@users.noreply.github.com`);
  if (git("status", "--porcelain").saida) {
    git("add", "-A");
    git("commit", "-m", "Pasta das lojas: estado antes da cópia no GitHub");
  }
  const r = rodar(gh, ["repo", "create", `${c.login}/${nome}`, "--private", `--source=${pasta}`, "--remote=origin", "--push", "--description", "Pasta das lojas (cópia privada)"], { timeout: 180000 });
  if (!r.ok) {
    const erro = (r.erro || r.saida).split("\n").slice(-3).join(" ");
    registrarInstalacao(pasta, "Cópia no GitHub", "falhou", erro);
    sair(`O GitHub não criou o repositório: ${erro}`);
  }
  const v = rodar(gh, ["repo", "view", `${c.login}/${nome}`, "--json", "visibility,url", "--jq", ".url + \" \" + .visibility"]);
  registrarInstalacao(pasta, "Cópia no GitHub", /PRIVATE/.test(v.saida) ? "ok" : "falhou", v.saida || "criado; não consegui conferir se é privado");
  process.stdout.write(`Repositório criado e pasta enviada: ${v.saida || `${c.login}/${nome}`}\n`);
  if (!/PRIVATE/.test(v.saida)) process.stdout.write("ATENÇÃO: não confirmei que o repositório é privado. Confira no site do GitHub.\n");
} else if (modo === "guardar") {
  const s = situacao();
  if (!s.git || !s.repositorio) sair("A pasta das lojas não é um repositório git; nada a guardar.", 0);
  const todos = mudados();
  const so = a.so && a.so !== true ? String(a.so).split(",").map((x) => x.trim().replace(/^\.\//, "").replace(/\/+$/, "")).filter(Boolean) : null;
  if (so && so.some((x) => x === "." || x === "")) sair("--so . é a pasta inteira: para guardar tudo, use --tudo, só com o sim do usuário.");
  const dentro = (f) => so.some((p) => f === p || f.startsWith(p + "/")) || ARQUIVOS_DO_PRODUTO.some((p) => f === p.split(sep).join("/"));
  const entram = so ? todos.filter(dentro) : todos;
  if (a.mostrar) {
    process.stdout.write(entram.length ? `Entrariam ${entram.length} arquivo(s):\n${agrupar(entram)}\n` : "Nada a guardar.\n");
    if (so && todos.length > entram.length) process.stdout.write(`Ficariam de fora ${todos.length - entram.length} arquivo(s) mudados fora de --so.\n`);
    process.exit(0);
  }
  if (!so && !a.tudo && todos.length > LIMITE_SEM_ESCOLHA) {
    sair(`Não guardei nada: há ${todos.length} arquivos mudados na pasta das lojas, mais do que uma conversa costuma mexer. Podem ser de outras conversas ou de outra ferramenta.\n${agrupar(todos)}\nMostre a lista ao usuário. Para guardar só o que esta conversa mexeu, rode de novo com --so <pasta ou arquivo>[,<outro>] (os arquivos do produto entram junto). Para guardar tudo, só com o sim dele: --tudo.`, 2);
  }
  if (!entram.length) {
    process.stdout.write(todos.length ? `Nada mudou dentro de ${so.join(", ")}; nada foi guardado.\n` : "Nada mudou desde o último commit.\n");
  } else {
    const achados = varrerRastreados(entram);
    if (achados.length) sair("Parei antes do commit: há arquivo com cara de segredo.\n" + achados.map((x) => "- " + x).join("\n") + "\n" + comoLiberar());
    const c0 = so ? git("add", "-A", "--", ...entram) : git("add", "-A");
    if (!c0.ok) sair(`Não consegui preparar o commit: ${c0.erro || c0.saida}`);
    const msg = String(a.mensagem && a.mensagem !== true ? a.mensagem : "Atualização da pasta das lojas").replace(/\r?\n+/g, " ").slice(0, 200);
    // Com --so, o commit leva só esses caminhos, mesmo se havia outra coisa já preparada para commit.
    const c = so ? git("commit", "-m", msg, "--", ...entram) : git("commit", "-m", msg);
    if (!c.ok) sair(`O commit falhou: ${c.erro || c.saida}`);
    process.stdout.write(`Commit feito (${entram.length} arquivo(s)${so && todos.length > entram.length ? `; ${todos.length - entram.length} mudados fora de --so ficaram de fora` : ""}).\n`);
  }
  if (s.remoto) {
    // Puxa antes de enviar (D256): outro computador, sessão ou gancho pode ter enviado algo antes.
    const temRamo = git("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}").ok;
    if (temRamo) {
      const p = git("pull", "--rebase", "--autostash");
      if (!p.ok) {
        if (existsSync(join(pasta, ".git", "rebase-merge")) || existsSync(join(pasta, ".git", "rebase-apply"))) git("rebase", "--abort");
        sair(`Não enviei: o GitHub tem mudanças que não se juntam sozinhas com as daqui (${(p.erro || p.saida).split("\n").slice(-2).join(" ")}). O commit ficou neste computador; nada se perdeu. Mostre ao usuário e resolva com ele antes de enviar.`);
      }
    }
    const p = temRamo ? git("push") : git("push", "-u", "origin", "HEAD");
    process.stdout.write(p.ok ? "Enviado ao GitHub.\n" : `Não consegui enviar ao GitHub: ${(p.erro || p.saida).split("\n").slice(-2).join(" ")}\n`);
  } else {
    process.stdout.write("Esta pasta ainda não tem cópia no GitHub; o commit ficou só neste computador.\n");
  }
} else {
  sair("Uso: node github.mjs situacao|criar|guardar ...");
}
