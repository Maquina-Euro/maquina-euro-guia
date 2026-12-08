// Guia: gancho de início de conversa. Roda antes da primeira mensagem.
// Entrega um resumo curto (bem abaixo de 10.000 caracteres): onde está o Guia, se a pasta está
// preparada, e uma linha por loja. Se a base desta pasta está atrás do Guia instalado, grava de novo.
// Nunca falha a conversa: qualquer erro vira uma linha de aviso.
import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { join } from "node:path";
import {
  ALERTA_SEM_SUCESSO_DIAS, resumoParticularidades, ARQUIVO_REGRAS, ARQUIVO_REGRAS_ANTIGO, CATALOGO_ANTIGO, INTERVALO_CONFERENCIA_H, acharLojas, compararVersao, gravarAtualizacao, ler, lerAtualizacao, lerCandidatos, lerLoja, raizPlugin, registrarInstalacao, situarPasta, tabela, versaoPlugin,
} from "./lib/comum.mjs";
import { gravarBase, gravarIgnorar } from "./instalar.mjs";

const LIMITE_LOJAS = 12;
const linhas = [];

try {
  let entrada = {};
  try {
    entrada = JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    /* sem entrada: segue com a pasta atual */
  }
  const pasta = entrada.cwd || process.cwd();
  const raiz = raizPlugin();
  const versao = versaoPlugin(raiz);
  const onde = situarPasta(pasta);

  linhas.push(`[Máquina Euro] Guia ${versao} instalado.`);
  linhas.push(`Pasta do Guia: ${raiz} (os scripts ficam em ${join(raiz, "scripts")}).`);

  if (onde.tipo === "fora") {
    linhas.push("Esta pasta não é uma pasta das lojas preparada. Se o usuário quer usar esta pasta para as lojas dele, a skill guia:instalar prepara. Se a conversa é sobre outro assunto, ignore este aviso.");
  } else {
    const pl = onde.pastaLojas;
    if (onde.tipo === "subpasta") {
      linhas.push(`ATENÇÃO: a conversa abriu numa subpasta. A pasta das lojas é ${pl}. Diga ao usuário para abrir o Claude nela; daqui a base e as outras lojas não são alcançadas.`);
    } else {
      linhas.push(`Pasta das lojas: ${pl}.`);
      linhas.push("Idioma: tudo o que o usuário lê nesta conversa é em português do Brasil, inclusive o resumo final de cada resposta, os títulos da lista de tarefas e a caixa de próximo passo.");
    }

    const marca = join(pl, "_sistema", "versao-guia.txt");
    const gravada = ler(marca).trim();
    // Pasta de antes da troca de nome: o arquivo de regras antigo sai quando o novo é gravado (D252).
    const faltaRegras = !existsSync(join(pl, ARQUIVO_REGRAS)) || existsSync(join(pl, ARQUIVO_REGRAS_ANTIGO));
    const faltaBase = !existsSync(join(pl, "_sistema", "base", "regras.md"));
    const cmp = compararVersao(gravada, versao);
    if (cmp < 0 || faltaRegras || faltaBase) {
      try {
        // Sem commit aqui (D257): o arquivo de regras entra no git com o próximo "guardar".
        gravarBase(pl);
        gravarIgnorar(pl);
        const motivo = cmp < 0 ? `de ${gravada || "(sem versão)"} para ${versao}` : faltaRegras ? "o arquivo de regras faltava" : "a base faltava";
        registrarInstalacao(pl, "Base e regras gravadas de novo pelo início da conversa", "ok", motivo);
        linhas.push(`Base e regras do Guia gravadas de novo nesta pasta (${motivo}).${faltaRegras ? " As regras valem a partir da próxima conversa." : ""}`);
      } catch (e) {
        linhas.push(`AVISO: a base do Guia nesta pasta está ${cmp < 0 ? "atrás do Guia instalado" : "incompleta"} e não consegui gravar de novo (${e.message}). Use a skill guia:atualizar.`);
      }
    } else if (cmp > 0) {
      linhas.push(`AVISO: a base do Guia nesta pasta (${gravada}) é mais nova que o Guia deste computador (${versao}). Este computador precisa da atualização: skill guia:atualizar.`);
    } else {
      linhas.push(`Base e regras do Guia em dia (Guia ${versao}).`);
    }

    // Versão nova sem o usuário pedir (D223): no máximo uma conferência por dia, em segundo plano.
    // O início da conversa não espera por ela; o resultado aparece no início da conversa seguinte.
    try {
      const at = lerAtualizacao(pl);
      const dia = (iso) => new Date(iso).toLocaleDateString("pt-BR");
      if (at.mudou && at.mudou !== at.avisado) {
        linhas.push(`O produto foi atualizado sozinho em ${dia(at.mudou)} (${(at.versoes || []).join(", ")}); esta conversa já usa a versão nova. Não precisa contar ao usuário, a não ser que ele pergunte pela versão.`);
        gravarAtualizacao(pl, { avisado: at.mudou });
      }
      const dias = at.primeiraFalha ? (Date.now() - Date.parse(at.primeiraFalha)) / 864e5 : 0;
      if (at.ok === false && dias >= ALERTA_SEM_SUCESSO_DIAS) {
        linhas.push(`A conferência automática de versão nova falha desde ${dia(at.primeiraFalha)} (${String(at.erro || "sem detalhe").slice(0, 200)}). Na primeira resposta, diga isso ao usuário em uma linha e ofereça a atualização (skill guia:atualizar), sem travar o que ele pediu.`);
      }
      if (at.troca && at.troca.ok === false) {
        linhas.push(`A troca dos módulos para o catálogo novo (o produto agora se chama Máquina Euro) falhou em ${dia(at.troca.fim)} (${String(at.troca.erro || "sem detalhe").slice(0, 200)}); os módulos continuam funcionando como estavam. Na primeira resposta, diga isso ao usuário em uma linha e ofereça a atualização (skill guia:atualizar), sem travar o que ele pediu.`);
      }
      // Guia instalado pelo catálogo de antes da troca de nome (D251): a troca começa já, sem esperar o intervalo.
      const pendenteTroca = raiz.split(/[\\/]/).includes(CATALOGO_ANTIGO);
      const andando = Date.now() - (Date.parse(at.andando || "") || 0) < 15 * 6e4;
      const ultima = Date.parse(at.tentativa || "") || 0;
      const conferir = !process.env.MAQUINA_EURO_SEM_ATUALIZACAO && !andando && (pendenteTroca || Date.now() - ultima >= INTERVALO_CONFERENCIA_H * 36e5);
      if (pendenteTroca) {
        const fase = andando ? "estão passando para o catálogo novo em segundo plano" : conferir ? "ainda estão pelo catálogo antigo; a troca para o catálogo novo começou agora, em segundo plano" : "ainda estão pelo catálogo antigo; a troca para o catálogo novo acontece na próxima atualização";
        linhas.push(`Os módulos ${fase} (o produto agora se chama Máquina Euro; leva um ou dois minutos). Se o usuário perguntar pela versão ou pelos módulos, diga isso e que vale abrir uma conversa nova em seguida.`);
      }
      if (conferir) {
        gravarAtualizacao(pl, { tentativa: new Date().toISOString() });
        const filho = spawn(process.execPath, [join(raiz, "scripts", "atualizar.mjs"), "--automatico", "--pasta", pl], { cwd: pl, detached: true, stdio: "ignore" });
        filho.on("error", () => {});
        filho.unref();
      }
    } catch {
      /* a conferência automática nunca atrapalha o início da conversa */
    }

    const instalacao = tabela(ler(join(pl, "_sistema", "registro", "instalacao.md")));
    const ultimo = new Map();
    for (const l of instalacao) ultimo.set(l["Passo"], l);
    // A troca de catálogo que falhou já tem aviso próprio (acima) e não é passo que a instalação retome.
    const falhas = [...ultimo.values()].filter((l) => l["Resultado"] === "falhou" && !String(l["Passo"]).startsWith("Troca para o catálogo novo"));
    if (falhas.length) linhas.push(`A instalação tem ${falhas.length} passo(s) que falharam: ${falhas.map((l) => l["Passo"]).join("; ").slice(0, 300)}. A skill guia:instalar retoma de onde parou.`);

    const lojas = acharLojas(pl).map(lerLoja).filter(Boolean);
    if (!lojas.length) {
      linhas.push("Lojas: nenhuma ainda. Se o usuário pedir para começar, iniciar ou montar a loja, é um caminho só, nesta mesma conversa: a Ficha primeiro (skill guia:ficha-da-loja) e, com ela mostrada, a montagem (skill loja:montar-loja, se ela está na lista de skills desta conversa). Não peça a ele para dizer outra frase entre uma e outra. Se a skill loja:montar-loja não está na lista, o módulo Loja não está instalado: diga logo na primeira resposta que a montagem é do módulo Loja, gratuito para quem tem o curso, com o comando para o Terminal (claude plugin install curso@maquina-euro, que instala de uma vez a Loja e os Produtos) e uma conversa nova depois; ofereça fazer a Ficha agora, que fica gravada (skill guia:situacao, seção Módulo que falta). A Ficha precisa só do país de venda (e dos produtos, se ele já souber): não diga que ela precisa do nome da loja nem dos dados da empresa, que entram depois.");
      const c = lerCandidatos(pl);
      if (c.total) {
        const dito = [c.pais ? `país pretendido: ${c.pais}` : "", c.tipo ? `tipo de loja pretendido: ${c.tipo}` : ""].filter(Boolean).join(", ");
        linhas.push(`Etapa 0 (antes da loja): ${c.total} produto(s) analisado(s) em candidatos.md, ${c.escolhidos.length ? "escolhido(s): " + c.escolhidos.map((x) => x.slice(0, 60)).join("; ") : "nenhum escolhido ainda"}${dito ? ` (${dito})` : ""}.${c.escolhidos.length ? " A Ficha da loja parte daí." : ""}`);
      }
    } else {
      linhas.push(`Lojas (${lojas.length}):`);
      for (const j of lojas.slice(0, LIMITE_LOJAS)) {
        const e = j.etapaAtual;
        const paralelas = j.paralelas.length ? ` (em paralelo, sem travar: ${j.paralelas.map((p) => `etapa ${p.n} ${p.nome}, ${p.situacao}`).join("; ")})` : "";
        const etapa = (e ? `etapa ${e.n} ${e.nome}, ${e.situacao}` : "todas as etapas prontas") + paralelas;
        const pend = `${j.aFazer.length} pendência(s) a fazer, ${j.esperaUsuario.length} espera(m) o usuário`;
        const ficha = j.faltaMinima.length ? " · Ficha mínima incompleta" : "";
        const prox = j.estado.proximo ? ` · próximo: ${j.estado.proximo.slice(0, 140)}` : "";
        const part = j.particularidades.length ? ` · particularidades.md (${j.particularidades.length}): ${resumoParticularidades(j.particularidades)}` : "";
        linhas.push(`- ${j.slug} (${j.nome.slice(0, 60)}): ${etapa} · ${pend}${ficha}${prox}${part}`);
      }
      if (lojas.length > LIMITE_LOJAS) linhas.push(`- e mais ${lojas.length - LIMITE_LOJAS} loja(s).`);
      linhas.push("Quadro completo de uma loja: skill guia:situacao. Sem a Ficha mínima, nada é feito na loja.");
      if (lojas.some((j) => j.particularidades.length)) linhas.push("Loja com particularidades.md: leia o arquivo dela antes de alterar algo que ele cita, e avise o usuário antes se o pedido mexe nisso.");
    }
  }
} catch (e) {
  linhas.push(`[Máquina Euro] O resumo de início do Guia não pôde ser montado (${e.message}). As skills continuam funcionando.`);
}

process.stdout.write(linhas.join("\n").slice(0, 6000) + "\n");
