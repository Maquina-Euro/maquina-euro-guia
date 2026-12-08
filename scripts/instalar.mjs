// Guia: prepara a pasta das lojas. Não fala com a internet e não mexe em nenhuma loja.
// Uso: node instalar.mjs <pasta-das-lojas> [--plano] [--so-pasta] [--so-base] [--sem-git]
//   --plano     só diz o que a instalação gravaria nesta pasta (arquivo por arquivo) e o que rodaria; não grava nada
//   --so-pasta  grava só dentro da pasta: sem conferir as ferramentas (gh, shopify) e sem ler os plugins instalados
//               (os padrões por tipo de loja chegam pelo gancho da base na conversa seguinte). Para ensaio e migração.
//   --so-base   grava de novo só a base e as regras (usado na atualização e pelo gancho de início). Nunca faz commit:
//               o arquivo de regras vai para o git junto com o próximo "guardar" (D257)
//   --sem-git   não inicia o git nem faz commit
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { basename, join, resolve, dirname, sep } from "node:path";
import { homedir, userInfo, platform } from "node:os";
import {
  CATALOGO, CATALOGO_ANTIGO, ARQUIVO_REGRAS, ARQUIVO_REGRAS_ANTIGO, COLUNAS_USO, argumentos, gravar, ler, linhaTabela, pastaClaude, raizPlugin,
  registrarInstalacao, rodar, versaoPlugin,
} from "./lib/comum.mjs";
import { varrer } from "./lib/varrer.mjs";

const MARCA_INI = "# >>> maquina-euro (bloco do produto; a atualização grava de novo)";
const MARCA_FIM = "# <<< maquina-euro";
// O bloco gravado antes da troca de nome começa e termina com o nome antigo; é trocado pelo novo no lugar (D252).
const MARCAS_ANTIGAS = [`# >>> ${CATALOGO_ANTIGO} (bloco do produto; a atualização grava de novo)`, `# <<< ${CATALOGO_ANTIGO}`];
const IGNORAR = [
  "# Mídia fica no computador, não no git",
  "*.jpg", "*.jpeg", "*.png", "*.webp", "*.gif", "*.avif", "*.heic", "*.mp4", "*.mov", "*.webm", "*.wav", "*.mp3", "*.m4a",
  "*.pdf", "*.zip", "*.psd",
  "# Segredos",
  ".env", ".env.*", "!.env.example", ".dev.vars", "*.pem",
  "# Gerado ou trazido pelo produto",
  "_sistema/", "*/painel.html", "*/candidatos/painel.html", "*/tema/", "node_modules/", ".DS_Store", "*.log",
];

/** Grava a parte aberta da base e o arquivo de regras. Devolve a versão gravada. */
export function gravarBase(pastaLojas) {
  const raiz = raizPlugin();
  const versao = versaoPlugin(raiz);
  const sistema = join(pastaLojas, "_sistema");
  mkdirSync(join(sistema, "base"), { recursive: true });
  cpSync(join(raiz, "base"), join(sistema, "base"), { recursive: true, force: true });
  gravar(join(pastaLojas, ARQUIVO_REGRAS), ler(join(raiz, "base", "regras.md")));
  // O arquivo de regras de antes da troca de nome sai: com os dois, as regras valeriam duas vezes.
  rmSync(join(pastaLojas, ARQUIVO_REGRAS_ANTIGO), { force: true });
  gravar(join(sistema, "versao-guia.txt"), versao + "\n");
  return versao;
}

/** Arquivos do produto que ficam no git da pasta e entram em todo "guardar" (D257). */
export const ARQUIVOS_DO_PRODUTO = [ARQUIVO_REGRAS, ARQUIVO_REGRAS_ANTIGO, ".gitignore"];

/** O que a instalação gravaria, sem gravar nada (--plano). */
function plano(pastaLojas, a) {
  const l = [];
  const st = (rel) => (existsSync(join(pastaLojas, rel)) ? "regrava (é do produto)" : "cria");
  const mantem = (rel) => (existsSync(join(pastaLojas, rel)) ? "mantém como está" : "cria");
  l.push(`Pasta: ${pastaLojas}`);
  l.push(`- _sistema/base/: ${st(join("_sistema", "base"))} (regras, estrutura, trilha)`);
  l.push(`- ${ARQUIVO_REGRAS}: ${st(ARQUIVO_REGRAS)}${existsSync(join(pastaLojas, ARQUIVO_REGRAS_ANTIGO)) ? `; apaga ${ARQUIVO_REGRAS_ANTIGO}` : ""}`);
  l.push(`- _sistema/versao-guia.txt e _sistema/registro/instalacao.md: ${st(join("_sistema", "versao-guia.txt"))}`);
  l.push(`- _sistema/registro/uso.md: ${mantem(join("_sistema", "registro", "uso.md"))}`);
  l.push(`- .gitignore: ${existsSync(join(pastaLojas, ".gitignore")) ? "acrescenta ou troca só o bloco do produto; o resto fica" : "cria"}`);
  l.push(`- candidatos.md: ${mantem("candidatos.md")}`);
  const ehRepo = existsSync(join(pastaLojas, ".git"));
  if (a["sem-git"]) l.push("- Git: nada (--sem-git)");
  else if (ehRepo) {
    const pendentes = gitDisponivel() ? rodar("git", ["-C", pastaLojas, "status", "--porcelain"]).saida.split("\n").filter(Boolean).length : 0;
    l.push(`- Git: a pasta já é repositório; nenhum commit nem envio${pendentes ? ` (há ${pendentes} arquivo(s) com mudança de antes, que ficam como estão)` : ""}`);
  } else l.push("- Git: inicia o repositório e faz o primeiro commit com o que está na pasta (sem mídia nem segredos)");
  l.push(a["so-pasta"] ? "- Fora da pasta: nada (--so-pasta)" : "- Fora da pasta: confere as ferramentas (git, gh e a conta do GitHub, shopify) e copia os padrões do plugin de base, se instalado");
  l.push("Nada foi gravado.");
  return l.join("\n") + "\n";
}

/** O git de verdade está instalado? No macOS, o atalho da Apple abre uma janela se as ferramentas faltam. */
export function gitDisponivel() {
  if (platform() === "darwin" && !rodar("xcode-select", ["-p"]).ok && !existsSync("/opt/homebrew/bin/git") && !existsSync("/usr/local/bin/git")) return false;
  return rodar("git", ["--version"]).ok;
}

function recusar(pasta) {
  if (pasta === resolve(homedir()) || pasta === resolve(sep)) {
    return "Esta é a pasta pessoal do computador inteira. Crie uma pasta só para as lojas (por exemplo, minhas-lojas) e abra o Claude nela.";
  }
  if (existsSync(join(pasta, "loja.md"))) {
    return "Esta é a pasta de uma loja. Abra o Claude na pasta das lojas, um nível acima.";
  }
  const acima = dirname(pasta);
  if (acima !== pasta && existsSync(join(acima, "_sistema"))) {
    return `A pasta das lojas já existe um nível acima (${acima}). Abra o Claude nela.`;
  }
  return "";
}

export function gravarIgnorar(pastaLojas) {
  const arquivo = join(pastaLojas, ".gitignore");
  const bloco = [MARCA_INI, ...IGNORAR, MARCA_FIM].join("\n");
  const atual = ler(arquivo);
  let [ini, fim] = [MARCA_INI, MARCA_FIM];
  if (!atual.includes(MARCA_INI) && atual.includes(MARCAS_ANTIGAS[0])) [ini, fim] = MARCAS_ANTIGAS;
  const i = atual.indexOf(ini);
  const f = atual.indexOf(fim, i);
  let novo;
  if (i >= 0 && f > i) novo = atual.slice(0, i) + bloco + atual.slice(f + fim.length);
  else novo = (atual.trim() ? atual.replace(/\s*$/, "\n\n") : "") + bloco + "\n";
  gravar(arquivo, novo);
}

function prepararGit(pastaLojas) {
  if (!gitDisponivel()) return ["adiado", "git não está instalado neste computador"];
  const git = (...a) => rodar("git", ["-C", pastaLojas, ...a]);
  const jaEra = git("rev-parse", "--is-inside-work-tree").ok;
  if (jaEra) {
    const topo = git("rev-parse", "--show-toplevel").saida;
    if (realpathSync(resolve(topo)) !== realpathSync(pastaLojas)) return ["adiado", `a pasta está dentro de outro repositório (${topo}); nada foi iniciado`];
    return ["ok", "a pasta já era um repositório; nenhum commit feito pela instalação"];
  }
  const ini = git("init", "-b", "main");
  if (!ini.ok) return ["falhou", ini.erro || ini.saida];
  if (!git("config", "user.name").saida) {
    const nome = (platform() === "darwin" && rodar("id", ["-F"]).saida) || userInfo().username;
    git("config", "user.name", nome);
    git("config", "user.email", `${userInfo().username}@sem-email.invalid`);
  }
  git("add", "-A");
  const lista = git("diff", "--cached", "--name-only").saida.split("\n").filter(Boolean);
  const achados = varrer(lista.map((a) => join(pastaLojas, a)));
  if (achados.length) {
    git("reset");
    return ["falhou", "possível segredo em: " + achados.map((a) => `${a.arquivo.replace(pastaLojas + sep, "")} (${a.tipo})`).join("; ") + ". Nada foi gravado no git."];
  }
  const c = git("commit", "-m", "Pasta das lojas preparada pelo Guia");
  if (!c.ok) return ["falhou", c.erro || c.saida];
  return ["ok", `repositório iniciado, ${lista.length} arquivos no primeiro commit`];
}

/**
 * Troca de nome (D251). Quem tinha o produto com o catálogo antigo recebe esta versão pela atualização antiga, que chama
 * este script com --so-base logo depois de atualizar os plugins. Se este Guia está instalado pelo catálogo antigo, a
 * atualização desta versão (que troca os módulos para o catálogo novo) começa em segundo plano, sem esperar o pedido
 * seguinte. Devolve o que disse, ou "" quando não havia troca a fazer.
 */
export function trocaDeCatalogo(pastaLojas) {
  if (!raizPlugin().split(/[\\/]/).includes(CATALOGO_ANTIGO)) return "";
  const filho = spawn(process.execPath, [join(raizPlugin(), "scripts", "atualizar.mjs"), "--automatico", "--pasta", pastaLojas, "--espera", "8"], { cwd: pastaLojas, detached: true, stdio: "ignore" });
  filho.on("error", () => {});
  filho.unref();
  return "começou em segundo plano; leva um ou dois minutos";
}

/** Conforto (D85): se o plugin de base está instalado, roda a cópia dele agora. O caminho que vale é o gancho da base. */
function baseReservada(pastaLojas) {
  const registro = join(pastaClaude(), "plugins", "installed_plugins.json");
  let caminho = "";
  try {
    const plugins = JSON.parse(readFileSync(registro, "utf8")).plugins || {};
    for (const [nome, valor] of Object.entries(plugins)) {
      if (nome !== `base@${CATALOGO}`) continue;
      const entradas = Array.isArray(valor) ? valor : [valor];
      const achada = entradas.find((e) => e && e.installPath && existsSync(join(e.installPath, "scripts", "copiar.mjs")));
      if (achada) caminho = achada.installPath;
    }
  } catch {
    /* registro ausente ou em outro formato: segue sem ele */
  }
  if (!caminho) return ["pulado", "nenhum módulo instalado; os padrões por tipo de loja e por país chegam junto com o primeiro módulo"];
  const r = rodar(process.execPath, [join(caminho, "scripts", "copiar.mjs"), pastaLojas]);
  return r.ok ? ["ok", r.saida] : ["falhou", r.erro || r.saida];
}

async function principal() {
  const a = argumentos();
  const pastaLojas = resolve(a._[0] || process.cwd());
  const linhas = [];
  const passo = (nome, resultado, detalhe = "") => {
    registrarInstalacao(pastaLojas, nome, resultado, detalhe);
    linhas.push(`${resultado.toUpperCase().padEnd(7)} ${nome}${detalhe ? ": " + detalhe : ""}`);
  };

  if (!existsSync(pastaLojas)) {
    process.stderr.write(`A pasta ${pastaLojas} não existe.\n`);
    process.exit(2);
  }
  const motivo = recusar(pastaLojas);
  if (motivo) {
    process.stderr.write(motivo + "\n");
    process.exit(2);
  }

  if (a.plano) {
    process.stdout.write(plano(pastaLojas, a));
    return;
  }

  if (a["so-base"]) {
    const v = gravarBase(pastaLojas);
    passo("Base e regras gravadas de novo", "ok", `Guia ${v}`);
    if (existsSync(join(pastaLojas, ".gitignore"))) gravarIgnorar(pastaLojas);
    const t = trocaDeCatalogo(pastaLojas);
    if (t) passo("Troca para o catálogo novo", "ok", t);
    process.stdout.write(linhas.join("\n") + "\n");
    return;
  }

  mkdirSync(join(pastaLojas, "_sistema", "registro"), { recursive: true });
  passo("Pasta das lojas", "ok", pastaLojas);
  // As ferramentas do computador entram no registro, para quem for ajudar depois saber o que havia na hora.
  if (a["so-pasta"]) passo("Ferramentas do computador", "pulado", "--so-pasta: gh e shopify não foram conferidos");
  else try {
    const { conferir } = await import("./conferir.mjs");
    for (const i of conferir()) registrarInstalacao(pastaLojas, `Ferramenta: ${i.nome}`, i.situacao === "ok" ? "ok" : i.nome === "Git" ? "falhou" : "adiado", i.detalhe);
  } catch {
    // a conferência é só um retrato; a instalação segue sem ela
  }
  if (pastaLojas.includes("Mobile Documents")) passo("Aviso", "ok", "esta pasta fica no iCloud Drive; o git e o iCloud juntos costumam dar conflito. Prefira uma pasta fora do iCloud.");

  try {
    const v = gravarBase(pastaLojas);
    passo("Base do produto em _sistema/base", "ok", `Guia ${v}`);
    passo(`Regras em ${ARQUIVO_REGRAS}`, "ok");
  } catch (e) {
    passo("Base do produto em _sistema/base", "falhou", e.message);
    process.stdout.write(linhas.join("\n") + "\n");
    process.exit(1);
  }

  const uso = join(pastaLojas, "_sistema", "registro", "uso.md");
  if (!existsSync(uso)) {
    gravar(uso, `# Registro de uso\n\nFica neste computador. Só sai daqui se você mandar.\n\n${linhaTabela(COLUNAS_USO)}\n${linhaTabela(COLUNAS_USO.map(() => "---"))}\n`);
  }
  passo("Registro em _sistema/registro", "ok");

  gravarIgnorar(pastaLojas);
  passo("Arquivo .gitignore", "ok", "mídia, segredos e arquivos gerados ficam fora do git");

  const candidatos = join(pastaLojas, "candidatos.md");
  if (!existsSync(candidatos)) {
    gravar(candidatos, "# Candidatos\n\nProdutos analisados antes de existir loja.\n\n| Produto | Link | País | Tipo de loja | Analisado em | Folha | Decisão |\n|---|---|---|---|---|---|---|\n");
    passo("Arquivo candidatos.md", "ok");
  }

  if (a["sem-git"]) passo("Git", "pulado", "pedido na chamada");
  else passo("Git", ...prepararGit(pastaLojas));

  if (a["so-pasta"]) passo("Padrões por tipo de loja e por país", "pulado", "--so-pasta: chegam pelo gancho da base na próxima conversa, se houver módulo instalado");
  else passo("Padrões por tipo de loja e por país", ...baseReservada(pastaLojas));

  process.stdout.write(linhas.join("\n") + "\n");
  process.stdout.write(`\nRegistro: ${join(pastaLojas, "_sistema", "registro", "instalacao.md")}\n`);
  if (linhas.some((l) => l.startsWith("FALHOU"))) process.exit(1);
}

if (process.argv[1] && basename(process.argv[1]) === "instalar.mjs") principal();
