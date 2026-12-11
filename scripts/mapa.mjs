// Guia: levanta o mapa da loja, as notas que os módulos gravaram na pasta da loja e as ligações entre elas.
// Só lê, e nunca lança erro: arquivo que falta, JSON quebrado, tabela em formato antigo ou pasta vazia ficam de fora.
// Uso: node mapa.mjs --loja <subpasta> [--pasta <pasta-das-lojas>] [--json]
//
// Cada nota leva só: id, tipo (t), módulo (m), nome (n), arquivo (f, relativo à pasta da loja), data (d, AAAA-MM-DD),
// peso (w: 3 a loja, 2 as notas centrais, 1 as do meio, 0 as folhas) e uma linha curta (s). Nada de identificador de
// conta, token, e-mail nem endereço de quem comprou: os textos passam por limpeza antes de entrar.
// Cada ligação é [de, para, tipo]: "tem" (a nota de cima tem a de baixo) ou "cita" (uma nota cita outra).
//
// Data de cada nota, sem depender de git (a pasta do usuário pode não ser um repositório), nesta ordem:
//   1. a data escrita no conteúdo ou no nome do arquivo ("Pesquisa feita em:", "Anotado em", "criado" do plano,
//      a data no nome da revisão, do lançamento, da cotação, do lote ou do código do conjunto de peças);
//   2. a primeira linha do historico.md da skill que grava a nota (ou que cita o produto);
//   3. a data de criação do arquivo (a mais antiga entre criação e modificação: uma cópia muda a criação, não a modificação);
//   4. a primeira data do historico.md.
// Toda data fica entre a primeira data do histórico e hoje: o mapa começa com a loja.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { acharLojas, argumentos, hoje, ler, limpar, sair, secao, situarPasta } from "./lib/comum.mjs";

const DATA = /\d{4}-\d{2}-\d{2}/;

/** Linhas das tabelas Markdown de um trecho (todas as tabelas, cada uma com o seu cabeçalho). */
export function tabelas(trecho) {
  const fora = [];
  let cab = null;
  for (const l of String(trecho || "").split(/\r?\n/)) {
    if (!l.trim().startsWith("|")) {
      cab = null;
      continue;
    }
    const c = l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((x) => x.trim());
    if (!cab) {
      cab = c;
      continue;
    }
    if (c.every((x) => /^:?-*:?$/.test(x))) continue;
    const o = {};
    cab.forEach((nome, i) => (o[nome] = c[i] ?? ""));
    fora.push(o);
  }
  return fora;
}

function lista(pasta) {
  try {
    return readdirSync(pasta).filter((n) => !n.startsWith(".")).sort();
  } catch {
    return [];
  }
}

function ehPasta(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function json(arquivo) {
  try {
    const v = JSON.parse(readFileSync(arquivo, "utf8"));
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

function dataLocal(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Texto curto e sem nada sensível: segredo, e-mail, identificador longo de conta ou da loja. */
function seguro(texto, max = 110) {
  let t = limpar(texto)
    .replace(/gid:\/\/\S+/g, "")
    .replace(/https?:\/\/\S+/g, (u) => dominio(u))
    .replace(/\b\d[\d -]{6,}\d\b/g, "…")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (t.length > max) t = t.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return t;
}

function dominio(u) {
  return String(u || "").replace(/^https?:\/\//, "").split(/[/?#]/)[0].toLowerCase().replace(/^www\./, "");
}

/**
 * Levanta o mapa de uma loja. Devolve { loja, nos, ligacoes }. Nunca lança: o que não der para ler fica de fora.
 * @param {string} pastaLoja pasta da loja (a que tem loja.md)
 */
export function levantarMapa(pastaLoja) {
  const P = resolve(String(pastaLoja || "."));
  const nos = [];
  const ligacoes = [];
  const ids = new Map();
  const pares = new Set();
  const rel = (a) => relative(P, a).split("\\").join("/");
  const txt = (r) => ler(join(P, r));
  const existe = (r) => {
    try {
      statSync(join(P, r));
      return true;
    } catch {
      return false;
    }
  };

  // Histórico: a fonte das datas que o conteúdo não diz.
  const hist = [];
  for (const l of txt("historico.md").split(/\r?\n/)) {
    const m = l.match(/^- (\d{4}-\d{2}-\d{2}): (.*)$/);
    if (m) hist.push([m[1], m[2]]);
  }
  const HOJE = hoje();
  const PRIMEIRO = hist.reduce((a, [d]) => (!a || d < a ? d : a), "");
  const dataHist = (...chaves) => {
    const ks = chaves.filter(Boolean).map((k) => String(k).toLowerCase());
    let menor = "";
    for (const [d, l] of hist) if (ks.some((k) => l.toLowerCase().includes(k)) && (!menor || d < menor)) menor = d;
    return menor;
  };
  const dataSkill = (...skills) => {
    let menor = "";
    for (const [d, l] of hist) if (skills.some((s) => l.startsWith(s + ":")) && (!menor || d < menor)) menor = d;
    return menor;
  };
  const dataArquivo = (r) => {
    try {
      const s = statSync(join(P, r));
      const nasc = s.birthtimeMs > 0 ? s.birthtimeMs : s.mtimeMs;
      return dataLocal(Math.min(nasc, s.mtimeMs));
    } catch {
      return "";
    }
  };
  const dataNoNome = (r) => {
    const m = basename(String(r || "")).match(/(\d{4})-?(\d{2})-?(\d{2})/);
    if (!m) return "";
    const d = `${m[1]}-${m[2]}-${m[3]}`;
    return /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d) ? d : "";
  };
  const fixar = (d) => {
    let x = DATA.test(String(d || "")) ? String(d).match(DATA)[0] : "";
    if (!x) return "";
    if (PRIMEIRO && x < PRIMEIRO) x = PRIMEIRO;
    if (x > HOJE) x = HOJE;
    return x;
  };
  const datar = (arq, ...candidatas) => {
    for (const c of candidatas) {
      const d = fixar(c);
      if (d) return d;
    }
    return fixar(arq && dataArquivo(arq)) || PRIMEIRO || HOJE;
  };

  const no = (id, t, m, n, f, d, w = 1, s = "") => {
    if (ids.has(id)) return id;
    const nota = { id, t, m, n: seguro(n, 80) || t, f: String(f || ""), d: datar(f, d), w, s: seguro(s) };
    ids.set(id, nota);
    nos.push(nota);
    return id;
  };
  const liga = (a, b, k = "tem") => {
    if (!a || !b || a === b || !ids.has(a) || !ids.has(b)) return;
    const chave = a < b ? a + "\n" + b : b + "\n" + a;
    if (pares.has(chave)) return;
    pares.add(chave);
    ligacoes.push([a, b, k]);
  };
  // Cada parte vai num bloco próprio: o que quebrar numa parte não leva o resto junto.
  const parte = (fn) => {
    try {
      fn();
    } catch {
      /* fica de fora */
    }
  };

  // A loja
  const lojaMd = txt("loja.md");
  const ficha = {};
  for (const l of tabelas(secao(lojaMd, "Ficha"))) if (l["Campo"]) ficha[l["Campo"]] = l["Valor"] || "";
  const vale = (v) => v && !/^\(.*\)$/.test(v) && !/^<.*>$/.test(v);
  const nomeLoja = (vale(ficha["Nome da loja"]) && ficha["Nome da loja"]) || (lojaMd.match(/^# (.+)$/m) || [])[1] || basename(P);
  no("loja", "loja", "guia", nomeLoja, "loja.md", PRIMEIRO || dataArquivo("loja.md"), 3, [ficha["Tipo de loja"], ficha["País de venda"]].filter(vale).join(" · "));

  // Notas fixas, uma por arquivo, ligadas à loja
  const fixos = [
    ["assets/identidade/propostas.json", "identidade", "loja", "Identidade visual", () => dataSkill("montar-loja"), 1],
    ["dados/tema.json", "tema", "loja", "Tema", () => dataSkill("tema", "montar-loja"), 1],
    ["textos-legais", "legal", "loja", "Textos legais", () => dataSkill("montar-loja"), 1],
    ["candidatos.md", "candidatos", "minerador", "Candidatos", () => dataSkill("analisar-produto"), 1],
    ["particularidades.md", "particular", "guia", "Particularidades", () => dataHist("particularidade"), 1],
    ["dados/rastreamento/contas.md", "medicao", "trafego", "Medição", () => dataSkill("rastreamento"), 1],
    ["marketing/estrategia.md", "plano-mes", "trafego", "Plano do mês", () => dataSkill("plano-do-mes"), 2],
    ["marketing/aprendizados.md", "aprendizado", "trafego", "Aprendizados", () => dataSkill("revisao-dos-anuncios", "plano-do-mes"), 1],
    ["criativos/_marca/feedback.md", "marca", "criativos", "Estilo da marca", () => dataSkill("criativos"), 1],
    ["dados/fornecedor/condicoes.md", "fornecedor", "operacao", "Fornecedor", () => dataSkill("cotacao-e-envios"), 1],
  ];
  for (const [arq, tipo, mod, nome, data, peso] of fixos) {
    parte(() => {
      if (!existe(arq)) return;
      no(tipo, tipo, mod, nome, arq, data(), peso);
      liga("loja", tipo);
    });
  }
  // A identidade aparece no tema e no estilo das peças
  liga("identidade", "tema", "cita");
  liga("identidade", "marca", "cita");

  // Atendimento: as regras e o que vem com elas
  parte(() => {
    const partes = [["atendimento/regras.md", "Regras de atendimento"], ["atendimento/respostas.md", "Respostas prontas"], ["atendimento/registro.md", "Registro do atendimento"]].filter(([a]) => existe(a));
    if (!partes.length) return;
    const d = dataSkill("atender-clientes");
    no("atendimento", "atendimento", "operacao", partes[0][1], partes[0][0], d, 1);
    liga("loja", "atendimento");
    for (const [a, nome] of partes.slice(1)) {
      no("at:" + basename(a, ".md"), "atendimento-parte", "operacao", nome, a, d, 0);
      liga("atendimento", "at:" + basename(a, ".md"));
    }
  });

  // Textos legais, um por arquivo
  parte(() => {
    const andar = (pasta) => {
      for (const n of lista(join(P, pasta))) {
        const r = pasta + "/" + n;
        if (ehPasta(join(P, r))) andar(r);
        else if (/\.html?$/i.test(n)) {
          const b = n.replace(/\.html?$/i, "");
          const nome = b.replace(/[_-]+/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
          no("lg:" + b, "texto-legal", "loja", nome, r, dataSkill("montar-loja"), 0);
          liga("legal", "lg:" + b);
        }
      }
    };
    if (ids.has("legal")) andar("textos-legais");
  });

  // Conferências de lançamento
  parte(() => {
    for (const n of lista(join(P, "dados", "lancamento"))) {
      if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(n)) continue;
      const d = n.slice(0, 10);
      no("lanc:" + d, "lancamento", "loja", "Conferência de lançamento", "dados/lancamento/" + n, d, 1);
      liga("loja", "lanc:" + d);
    }
  });

  // Particularidades: cada uma é uma nota (as que já saíram ficam de fora)
  parte(() => {
    if (!ids.has("particular")) return;
    const linhas = txt("particularidades.md").split(/\r?\n/);
    linhas.forEach((l, i) => {
      const t = l.match(/^### (.+)$/);
      if (!t || /^<.*>$/.test(t[1].trim())) return;
      const fim = linhas.findIndex((x, k) => k > i && /^#{2,3} /.test(x));
      const corpo = linhas.slice(i + 1, fim < 0 ? linhas.length : fim).join("\n");
      if (/^- Saiu em /mi.test(corpo)) return;
      const desde = (corpo.match(/(?:desde|anotad[ao] em|em)\W{0,3}(\d{4}-\d{2}-\d{2})/i) || [])[1];
      no("pt:" + i, "particularidade", "guia", t[1].trim(), "particularidades.md", desde || dataHist(t[1].trim().slice(0, 30)) || ids.get("particular").d, 0);
      liga("particular", "pt:" + i);
    });
  });

  // Medição: as contas anotadas (só o nome da conta; o id nunca entra)
  parte(() => {
    for (const l of tabelas(txt("dados/rastreamento/contas.md"))) {
      const nome = l["Conta"] || "";
      const idc = l["Id"] || l["ID"] || "";
      if (!nome || !idc || /preencher|^-$/i.test(idc)) continue;
      const id = "ct:" + nome;
      no(id, "conta-anuncio", "trafego", nome, "dados/rastreamento/contas.md", l["Anotado em"] || dataSkill("rastreamento"), 0);
      liga("medicao", id);
    }
    if (existe("dados/rastreamento/conferencia.md") && ids.has("medicao")) {
      no("med:conferencia", "conferencia", "trafego", "Conferência da medição", "dados/rastreamento/conferencia.md", dataSkill("rastreamento"), 0);
      liga("medicao", "med:conferencia");
    }
    if (ehPasta(join(P, "rastreamento")) && lista(join(P, "rastreamento")).length) {
      no("rastreamento", "rastreamento", "trafego", "Rastreamento próprio", "rastreamento", dataSkill("rastreamento"), 1);
      liga(ids.has("medicao") ? "medicao" : "loja", "rastreamento");
    }
  });

  // Candidatos: cada produto analisado; o que foi cadastrado aponta para o produto
  const candidatosCadastrados = [];
  parte(() => {
    if (!ids.has("candidatos")) return;
    tabelas(txt("candidatos.md")).forEach((l, i) => {
      const nome = (l["Produto"] || "").trim();
      if (!nome || /^<.*>$/.test(nome)) return;
      const decisao = (l["Decisão"] || "").trim();
      const id = "cand:" + i;
      no(id, "candidato", "minerador", nome, "candidatos.md", l["Analisado em"], 0, decisao.split(/[:;]/)[0]);
      liga("candidatos", id);
      const h = (decisao.match(/produtos\/([a-z0-9-]+)/) || [])[1];
      if (h) candidatosCadastrados.push([id, h]);
    });
  });

  // Produtos, coleções, referência, ficha de oferta, conta do produto, ângulos e ofertas ativas
  const prods = new Map();
  for (const h of lista(join(P, "produtos"))) {
    parte(() => {
      const arq = `produtos/${h}/cadastro.json`;
      const of = `produtos/${h}/oferta.md`;
      const c = json(join(P, arq));
      const tOferta = txt(of);
      if (!c && !tOferta) return;
      const handle = (c && typeof c.handle === "string" && c.handle) || h;
      const titulo = (c && typeof c.titulo === "string" && c.titulo) || (tOferta.match(/^# (?:Ficha de oferta:\s*)?(.+)$/m) || [])[1] || handle;
      prods.set(handle, { titulo, pasta: h });
      const lote = lista(join(P, "dados", "lotes")).find((n) => n.includes("produto-" + handle));
      const dp = datar(c ? arq : of, lote && dataNoNome(lote), dataHist(handle, titulo), dataSkill("cadastrar-produto"));
      const moeda = vale(ficha["Moeda"]) ? ficha["Moeda"] : "";
      const preco = c && c.preco ? `${c.preco}${moeda ? " " + moeda : ""}` : "";
      const pid = "p:" + handle;
      no(pid, "produto", "produtos", titulo, c ? arq : of, dp, 2, [preco, c && c.tipo].filter(Boolean).join(" · "));
      liga("loja", pid);
      if (c && typeof c.colecao === "string" && c.colecao) {
        no("col:" + c.colecao, "colecao", "loja", "Coleção " + c.colecao, "loja.md", dp, 0);
        liga("loja", "col:" + c.colecao);
        liga("col:" + c.colecao, pid);
      }
      if (c && typeof c.referencia === "string" && c.referencia) {
        const pr = typeof c.pastaDaReferencia === "string" && c.pastaDaReferencia ? `dados/produtos/${c.pastaDaReferencia}/referencia.json` : arq;
        no("ref:" + handle, "referencia", "produtos", dominio(c.referencia), pr, dp, 0, "Página de referência");
        liga(pid, "ref:" + handle);
      }
      if (!tOferta) return;
      const loteDesconto = lista(join(P, "dados", "lotes")).find((n) => n.includes("desconto-" + handle));
      const dOf = datar(of, loteDesconto && dataNoNome(loteDesconto), dp);
      const oid = "o:" + handle;
      no(oid, "oferta", "produtos", "Ficha de oferta", of, dOf, 1);
      liga(pid, oid);
      if (/^## Conta do produto/m.test(tOferta)) {
        no("c:" + handle, "conta", "produtos", "Conta do produto", of, dOf, 1);
        liga(oid, "c:" + handle);
      }
      [...secao(tOferta, "Ângulos").matchAll(/^[-*] (.+)$/gm)].forEach((m, i) => {
        const a = m[1].replace(/\*\*/g, "");
        const nome = a.split(/:\s/)[0].trim();
        no(`an:${handle}:${i}`, "angulo", "produtos", nome, of, dOf, 0, a.slice(nome.length).replace(/^:\s*/, ""));
        liga(oid, `an:${handle}:${i}`);
      });
      for (const l of tabelas(secao(tOferta, "Ofertas ativas"))) {
        const nome = String(l["Oferta"] || "").replace(/^Desconto por quantidade:\s*/i, "").replace(/^"|"$/g, "").trim();
        if (!nome) continue;
        const regra = l["Regra"] || "";
        // O cupom do pedido de teste (quase 100%) não é oferta da loja.
        const pct = parseFloat((regra.match(/(\d+(?:[.,]\d+)?)\s*%/) || [])[1]?.replace(",", ".") || "0");
        if (/test/i.test(nome) || pct >= 90) continue;
        if (/loja inteira/i.test(l["Onde vale"] || "")) {
          no("cup:" + nome, "desconto", "produtos", nome, of, PRIMEIRO || dOf, 0, regra);
          liga("loja", "cup:" + nome);
          liga(oid, "cup:" + nome, "cita");
        } else {
          no(`dsc:${handle}:${nome}`, "desconto", "produtos", nome, of, dOf, 0, regra);
          liga(oid, `dsc:${handle}:${nome}`);
        }
      }
    });
  }
  for (const [cid, h] of candidatosCadastrados) liga(cid, "p:" + h, "cita");

  // Pesquisa do concorrente, concorrentes e anúncios lidos
  const conc = new Map();
  const chaveConc = (nome) => {
    const t = String(nome || "").trim();
    const k = (t.includes(".") ? dominio(t) : t.toLowerCase()).replace(/\.(com|de|shop|net|store|co\.uk|fr|it|es|nl|at)$/, "").trim();
    return !k || /^(nenhum|nenhuma|-|—|\(.*\))$/.test(k) ? "" : k;
  };
  const concorrente = (nome, arq, d) => {
    const k = chaveConc(nome);
    if (!k) return "";
    if (!conc.has(k)) conc.set(k, no("cc:" + k, "concorrente", "criativos", String(nome).trim(), arq, d, 1, "Concorrente"));
    return "cc:" + k;
  };
  for (const n of lista(join(P, "criativos", "pesquisa"))) {
    parte(() => {
      if (!n.endsWith(".md")) return;
      const h = n.slice(0, -3);
      const r = "criativos/pesquisa/" + n;
      const t = txt(r);
      const dq = datar(r, (t.match(/Pesquisa feita em:\s*(\d{4}-\d{2}-\d{2})/) || [])[1], dataSkill("criativos"));
      const qid = "q:" + h;
      no(qid, "pesquisa", "criativos", "Pesquisa do concorrente", r, dq, 1);
      liga(ids.has("p:" + h) ? "p:" + h : "loja", qid);
      const direto = t.match(/Concorrente direto[^:\n]*:\s*([^\s(,;]+)/);
      if (direto) liga(qid, concorrente(direto[1], r, dq));
      for (const l of tabelas(secao(t, "Anúncios lidos"))) {
        const cid = concorrente(l["Destino"], r, dq);
        if (cid) liga(qid, cid);
        const num = l["#"] || String(nos.length);
        const aid = no(`ad:${h}:${num}`, "anuncio-lido", "criativos", "Anúncio " + num, r, dq, 0, l["Gancho"] || l["Ângulo"] || "");
        liga(cid || qid, aid);
      }
      const ref = ids.get("ref:" + h);
      if (ref) {
        const k = chaveConc(ref.n);
        if (conc.has(k)) liga("ref:" + h, "cc:" + k, "cita");
      }
      if (/plano do mês/i.test(t)) liga(qid, "plano-mes", "cita");
    });
  }

  // Conjuntos de peças e cada peça
  const pecas = new Map();
  for (const cod of lista(join(P, "criativos"))) {
    parte(() => {
      if (cod.startsWith("_") || cod === "pesquisa" || !ehPasta(join(P, "criativos", cod))) return;
      const tm = txt(`criativos/${cod}/matriz.md`);
      if (!tm) return;
      const m = cod.match(/^(.+)-(google|meta)-(\d{4})(\d{2})(\d{2})$/);
      const h = m ? m[1] : cod;
      const plat = m ? m[2].replace(/^./, (c) => c.toUpperCase()) : "";
      const dk = datar(`criativos/${cod}/matriz.md`, m && `${m[3]}-${m[4]}-${m[5]}`, dataSkill("criativos"));
      const kid = "k:" + cod;
      no(kid, "pecas", "criativos", plat ? "Peças " + plat : "Peças", `criativos/${cod}`, dk, 1, "Conjunto de peças");
      liga(ids.has("o:" + h) ? "o:" + h : ids.has("p:" + h) ? "p:" + h : "loja", kid);
      liga("q:" + h, kid, "cita");
      liga("marca", kid, "cita");
      for (const l of tabelas(secao(tm, "Peças"))) {
        const pn = (l["Peça"] || "").trim();
        if (!pn || /^<.*>$/.test(pn)) continue;
        const pid = no(`pc:${cod}:${pn}`, "peca", "criativos", pn, `criativos/${cod}/matriz.md`, dk, 0, l["Ângulo"] || l["Gancho"] || "");
        liga(kid, pid);
        pecas.set(pn, pid);
        const refer = String(l["Referência"] || "").toLowerCase();
        for (const [k, cid] of conc) if (refer.includes(k)) liga(pid, cid, "cita");
      }
    });
  }

  // Testes de campanha e cada campanha
  const comJson = new Set();
  for (const n of lista(join(P, "marketing", "campanhas"))) {
    parte(() => {
      if (!n.endsWith(".json")) return;
      const c = json(join(P, "marketing", "campanhas", n));
      if (!c) return;
      const cod = typeof c.codigo === "string" && c.codigo ? c.codigo : n.slice(0, -5);
      comJson.add(n.slice(0, -5));
      const r = `marketing/campanhas/${n.slice(0, -5)}.md`;
      const plat = String(c.plataforma || "");
      const h = typeof c.produto === "string" ? c.produto : "";
      const dt = datar(existe(r) ? r : `marketing/campanhas/${n}`, c.criado, c.criada, dataNoNome(cod), dataSkill("plano-de-campanha"));
      const tid = "t:" + cod;
      no(tid, "teste", "trafego", plat ? "Teste " + plat.replace(/^./, (x) => x.toUpperCase()) : "Teste de campanha", existe(r) ? r : `marketing/campanhas/${n}`, dt, 2, c.situacao || "");
      if (typeof c.pecas === "string" && ids.has("k:" + c.pecas)) liga("k:" + c.pecas, tid);
      else liga(ids.has("p:" + h) ? "p:" + h : "loja", tid);
      liga("c:" + h, tid, "cita");
      if (typeof c.base === "string" && c.base) liga("t:" + c.base, tid);
      for (const cp of Array.isArray(c.campanhas) ? c.campanhas : []) {
        if (!cp || typeof cp !== "object") continue;
        const pub = cp.publico && typeof cp.publico === "object" ? cp.publico : {};
        const nomeCp = String(cp.nome || "").split("|")[0].trim();
        const codCp = String(cp.codigo || cp.nome || "");
        if (!codCp) continue;
        const mid = no("m:" + codCp, "campanha", "trafego", [nomeCp, pub.nome].filter(Boolean).join(" · ") || "Campanha", r, dt, 1, pub.descricao || "");
        liga(tid, mid);
        // As peças que a campanha usa
        const usadas = new Set();
        for (const pu of Array.isArray(cp.pecasUsadas) ? cp.pecasUsadas : []) usadas.add(typeof pu === "string" ? pu : pu && (pu["Peça"] || pu.nome));
        for (const an of Array.isArray(cp.anuncios) ? cp.anuncios : []) {
          if (!an || typeof an !== "object") continue;
          usadas.add(an.nome);
          for (const a of Array.isArray(an.arquivos) ? an.arquivos : []) for (const pn of pecas.keys()) if (String(a).startsWith(pn)) usadas.add(pn);
        }
        for (const pn of usadas) if (pn && pecas.has(pn)) liga(mid, pecas.get(pn), "cita");
        // O concorrente no público e a conta de anúncio da plataforma
        const desc = String(pub.descricao || "").toLowerCase();
        for (const [k, cid] of conc) if (desc.includes(k)) liga(mid, cid, "cita");
        for (const x of nos) {
          if (x.t !== "conta-anuncio") continue;
          if ((plat === "meta" && /^meta: conta/i.test(x.n)) || (plat === "google" && /^google ads/i.test(x.n))) liga(mid, x.id, "cita");
        }
      }
    });
  }
  // Plano de campanha de formato antigo: só o .md, sem o .json
  for (const n of lista(join(P, "marketing", "campanhas"))) {
    parte(() => {
      if (!n.endsWith(".md") || comJson.has(n.slice(0, -3))) return;
      const cod = n.slice(0, -3);
      const r = "marketing/campanhas/" + n;
      no("t:" + cod, "teste", "trafego", "Plano de campanha", r, datar(r, dataNoNome(cod), dataSkill("plano-de-campanha")), 2);
      liga("loja", "t:" + cod);
    });
  }

  // Plano do mês: cita os produtos e os testes que nomeia
  parte(() => {
    if (!ids.has("plano-mes")) return;
    const tm = txt("marketing/estrategia.md").toLowerCase();
    for (const [h, p] of prods) if (tm.includes(h) || tm.includes(String(p.titulo).toLowerCase())) liga("plano-mes", "p:" + h, "cita");
    for (const x of nos) if (x.t === "teste" && (tm.includes(x.id.slice(2)) || [...prods.keys()].some((h) => x.id.includes(h) && tm.includes(h)))) liga("plano-mes", x.id, "cita");
  });

  // Revisões dos anúncios (o ensaio com dados de exemplo fica de fora)
  for (const n of lista(join(P, "marketing", "resumos"))) {
    parte(() => {
      if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(n)) return;
      const d = n.slice(0, 10);
      const r = "marketing/resumos/" + n;
      const t = txt(r);
      const vid = "v:" + d;
      no(vid, "revisao", "trafego", "Revisão dos anúncios", r, d, 2);
      let achou = false;
      for (const x of [...nos]) {
        if ((x.t === "campanha" || x.t === "teste") && t.includes(x.id.slice(2))) {
          liga(x.id, vid);
          achou = true;
        }
      }
      if (!achou) liga("loja", vid);
      if (ids.has("aprendizado") && txt("marketing/aprendizados.md").includes(d)) liga(vid, "aprendizado", "cita");
    });
  }

  // Fornecedor: custos, ficha de cotação e cada cotação (ligada ao produto quando o nome do arquivo ou o texto o diz)
  parte(() => {
    const base = "dados/fornecedor";
    if (!ehPasta(join(P, base))) return;
    const pai = ids.has("fornecedor") ? "fornecedor" : "loja";
    const d0 = dataSkill("cotacao-e-envios");
    if (existe(base + "/custos.md")) {
      no("forn:custos", "custos", "operacao", "Custos reais", base + "/custos.md", d0, 1);
      liga(pai, "forn:custos");
      for (const h of prods.keys()) if (txt(base + "/custos.md").includes(h)) liga("forn:custos", "p:" + h, "cita");
    }
    if (existe(base + "/ficha-cotacao.md")) {
      no("forn:ficha", "ficha-cotacao", "operacao", "Ficha de cotação", base + "/ficha-cotacao.md", d0, 0);
      liga(pai, "forn:ficha");
    }
    const cotacao = (r, n) => {
      const t = txt(r);
      const fid = "f:" + n.replace(/\.md$/, "");
      no(fid, "cotacao", "operacao", "Cotação", r, datar(r, dataNoNome(n), d0), 1);
      let lig = false;
      for (const [h, p] of prods) {
        if (n.includes(h) || t.includes(h) || (p.titulo && t.includes(p.titulo))) {
          liga("p:" + h, fid);
          lig = true;
        }
      }
      liga(pai, fid, lig ? "cita" : "tem");
    };
    for (const n of lista(join(P, base, "cotacoes"))) if (n.endsWith(".md")) parte(() => cotacao(`${base}/cotacoes/${n}`, n));
    // Formato antigo: a cotação direto na pasta do fornecedor
    for (const n of lista(join(P, base))) {
      if (!n.endsWith(".md") || ["condicoes.md", "custos.md", "ficha-cotacao.md"].includes(n)) continue;
      parte(() => cotacao(`${base}/${n}`, n));
    }
  });

  return { loja: ids.get("loja").n, nos, ligacoes };
}

/** O mapa, ou null se a leitura falhar por qualquer motivo. Para quem não pode parar por causa do mapa (o painel). */
export function mapaSeguro(pastaLoja) {
  try {
    return levantarMapa(pastaLoja);
  } catch {
    return null;
  }
}

function principal() {
  const a = argumentos();
  const onde = situarPasta(resolve(a.pasta && a.pasta !== true ? a.pasta : process.cwd()));
  if (!onde.pastaLojas) sair("Esta pasta não é uma pasta das lojas preparada (falta _sistema/). Rode a instalação do Guia primeiro.");
  const pastas = acharLojas(onde.pastaLojas).filter((p) => !a.loja || a.loja === true || basename(p) === a.loja);
  if (!pastas.length) sair(a.loja && a.loja !== true ? `Não achei a loja "${a.loja}" em ${onde.pastaLojas}.` : "Ainda não há loja nesta pasta.");
  for (const p of pastas) {
    const inicio = performance.now();
    const m = levantarMapa(p);
    if (a.json) {
      process.stdout.write(JSON.stringify(m) + "\n");
      continue;
    }
    const dias = new Set(m.nos.map((n) => n.d)).size;
    process.stdout.write(`${basename(p)}: ${m.nos.length} notas, ${m.ligacoes.length} ligações, ${dias} dia(s) de uso (${Math.round(performance.now() - inicio)} ms)\n`);
  }
}

if (process.argv[1] && basename(process.argv[1]) === "mapa.mjs") principal();
