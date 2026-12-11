---
name: painel
description: Gera e abre o painel da loja (painel.html), a página que mostra a trilha, a etapa atual, os próximos passos, o que espera o usuário, a Ficha e o mapa da loja (as notas que os módulos gravaram e as ligações entre elas). Use para "abre o painel", "atualize o painel da loja", "quero ver a minha loja", "abre o mapa da loja", "quero ver o mapa".
allowed-tools: Bash(node *)
---

# Painel da loja

O painel é uma página que fica na pasta da loja e abre no navegador com dois cliques. Ele é gerado do `loja.md` e das folhas que os módulos gravam na pasta da loja: mostra o que está gravado, nada além.

No alto do painel, logo abaixo do quadro da etapa atual, fica o **mapa da loja**: cada folha que os módulos gravaram (Ficha, tema, produtos, fichas de oferta, pesquisas, peças, campanhas, revisões, cotações...) é uma nota, e as notas se ligam pelo que uma tem ou cita da outra. Ele abre completo e parado; o botão da linha do tempo mostra o mapa crescendo dia a dia. Clicar numa nota mostra o arquivo dela e as ligações; os botões de módulo filtram; há tela cheia. Loja nova mostra só uma frase: o mapa cresce conforme a loja é trabalhada. Mais abaixo, "A trilha inteira" mostra as etapas como um caminho de estações: pronta, atual, em andamento, a seguir ou pulada; passar o mouse ou tocar numa etapa mostra o que a deixa pronta. Os scripts do Guia atualizam o painel a cada gravação; esta skill serve para abrir, ou para gerar de novo depois de uma edição feita à mão.

> Comandos: rode cada script como está escrito aqui, com o caminho completo. **Nunca guarde o caminho numa variável** (`M=...`): o aplicativo recusa o comando. Escritos assim, os scripts do Guia rodam sem pedir permissão ao usuário a cada vez.

## O que lê

O `loja.md` da loja e a trilha, pelo script. Para o mapa, só lê o que os módulos já gravaram na pasta da loja (o `historico.md`, `candidatos.md`, `particularidades.md`, `produtos/`, `criativos/`, `marketing/`, `dados/` e `atendimento/`), sem mudar nada. Do que lê, o mapa leva só o nome da nota, o tipo, o módulo, a data, o arquivo e uma linha curta: nunca identificador de conta, token nem e-mail.

## O que grava

`<loja>/painel.html` e a linha no registro de uso.

## O que fica com o usuário

Nada: é só olhar. Se algo no painel estiver errado, o que se corrige é o `loja.md` (pela skill da etapa, ou pela `ficha-da-loja`), e o painel é gerado de novo.

## Como trabalha

1. Uma loja:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/painel.mjs" --loja <subpasta> --abrir
   ```

   Todas as lojas, sem abrir:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/painel.mjs" --todas
   ```

   Sem dizer a loja, o script lista as que existem: com uma só, use-a; com várias, pergunte.

2. Diga onde o arquivo ficou e que ele abriu no navegador. Se não abriu, diga para abrir o arquivo `painel.html` da pasta da loja com dois cliques.
3. Diga em duas linhas o que o painel mostra hoje: a etapa atual e quantos itens esperam por ele. O painel tem um botão para a versão clara, boa para ler e imprimir.
4. Se ele pediu o mapa, diga quantas notas e ligações o mapa tem e como usar: clicar numa nota, filtrar por módulo, o botão de ver crescer e a tela cheia. Os números, sem abrir o painel:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/mapa.mjs" --loja <subpasta>
   ```

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/registro.mjs" uso --skill painel --loja <subpasta> --pedido "<o que ele pediu>" --fez "painel gerado" --sim "-" --erro "<mensagem exata, ou ->" --proximo "-"
```

## Modos

| O usuário diz | O que fazer |
|---|---|
| "abre o painel", "atualize o painel" | Gerar e abrir |
| "abre o mapa da loja", "quero ver o mapa" | Gerar e abrir; o mapa fica no alto do painel |
| "atualize os painéis" | Gerar de todas as lojas |

## O que não faz

- Não muda o `loja.md`.
- Não publica o painel em lugar nenhum: é um arquivo no computador do usuário.
- Não mostra nada que não esteja gravado na pasta da loja.

## Próximo passo

O que o próprio painel mostra em "Próximos passos". Para decidir entre eles: "o que faço agora" (skill `situacao`).

## Erros já corrigidos

Nenhum registrado nesta versão.
