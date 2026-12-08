---
name: atualizar
description: Atualiza a Máquina Euro neste computador. Busca a versão nova do catálogo, do Guia e de cada módulo instalado, e grava de novo a base e as regras na pasta das lojas. Use para "atualize a Máquina Euro", "atualize o Guia", "tem versão nova?", "atualize os módulos".
allowed-tools: Bash(node *)
---

# Atualizar

A atualização do produto é conduzida por aqui, e também acontece sozinha (veja "Conferência automática"). Ela troca os arquivos do produto (os plugins e a pasta `_sistema/base/`); não toca nas lojas, na Ficha nem no histórico.

> Comandos: rode cada script como está escrito aqui, com o caminho completo. **Nunca guarde o caminho numa variável** (`M=...`): o aplicativo recusa o comando. Escritos assim, os scripts do Guia rodam sem pedir permissão ao usuário a cada vez.

## O que lê

A lista de plugins instalados e a versão gravada na pasta das lojas, pelo script.

## O que grava

- Os plugins do catálogo, na versão nova (quem grava é o Claude Code).
- `_sistema/base/` e `.claude/rules/maquina-euro.md`, de novo, com a versão nova.
- Nenhum commit: o arquivo de regras regravado entra no git junto com o próximo "guardar" (o início da conversa e a atualização automática também não fazem commit).
- Linhas no registro da instalação e a linha no registro de uso.

## O que fica com o usuário

Abrir uma conversa nova depois da atualização: a versão nova só vale nas conversas abertas depois dela.

## Como trabalha

1. Para só ver o que está instalado, sem mudar nada:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/atualizar.mjs" --so-ver
   ```

2. Diga em uma frase o que vai acontecer e rode:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/atualizar.mjs"
   ```

   Pode levar um ou dois minutos. Repasse o resultado linha a linha: a versão de antes e a de depois de cada plugin.

3. Se houve versão nova, diga para ele abrir uma conversa nova. Se nada mudou, diga que já estava na última versão.

   Se a saída começa com "Troca de catálogo", os módulos estavam instalados pelo catálogo de antes da troca de nome do produto. O script registra o catálogo novo, instala por ele cada módulo que a pessoa tinha e, com todos instalados, tira o catálogo antigo; a pasta das lojas não é tocada. Diga em uma linha que o produto agora se chama Máquina Euro, que os módulos são os mesmos, na versão nova, e que é para abrir uma conversa nova. Se a troca falhou, o script desfaz o que instalou e tudo continua como estava: mostre a mensagem exata e ofereça tentar de novo mais tarde.

4. Mensagens que podem aparecer, e o que cada uma quer dizer:

   | Mensagem | O que é | O que fazer |
   |---|---|---|
   | `Repository not found` ou `Failed to clone repository` num módulo | A conta do GitHub conectada neste computador não tem acesso ao repositório daquele módulo | Conferir se o convite do módulo foi aceito no GitHub e se a conta conectada (`gh auth status`) é a da compra. O Guia e os outros módulos seguem funcionando |
   | `Dependency "base@maquina-euro" is not installed` | Falta aceitar o convite da base, que chega junto com os do curso (Base, Loja, Produtos e o pacote do curso) | Aceitar o convite da base no GitHub e pedir a atualização de novo |
   | "O comando claude não foi encontrado" | O Claude Code de linha de comando não está instalado | Passo do comando `claude` no manual "Instalar no Mac" |
   | Falha de rede | Sem internet ou GitHub fora do ar | Tentar de novo mais tarde; nada foi mudado |
   | "Uma atualização já está rodando neste computador" | A conferência automática (ou a troca de catálogo) está rodando em segundo plano | Esperar um ou dois minutos e pedir de novo |

   Mostre sempre a mensagem exata, como veio.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/registro.mjs" uso --skill atualizar --loja - --pedido "<o que ele pediu>" --fez "<plugin: versão antes -> depois, para cada um>" --sim "-" --erro "<mensagem exata, ou ->" --proximo "abrir uma conversa nova"
```

### Conferência automática

O início de cada conversa na pasta das lojas confere, no máximo uma vez por dia, se há versão nova, e atualiza em segundo plano, sem pedir nada ao usuário e sem atrasar a conversa (`atualizar.mjs --automatico`). O resultado fica em `_sistema/atualizacao.json`, deste computador, e o início da conversa seguinte diz o que mudou; a versão nova vale a partir daí. Se a conferência falhar por uma semana seguida, o início da conversa pede para você avisar o usuário em uma linha e oferecer a atualização por aqui. Não conte ao usuário as atualizações que deram certo, a não ser que ele pergunte pela versão.

## Modos

| O usuário diz | O que fazer |
|---|---|
| "atualize" | O caminho inteiro |
| "tem versão nova?", "que versão eu tenho?" | Só o passo 1 |

## O que não faz

- Não instala módulo novo nem desinstala nada. A exceção é a troca de catálogo, que instala pelo catálogo novo os mesmos módulos que a pessoa já tinha e tira os do catálogo antigo.
- Não mexe em loja, Ficha, histórico nem registro.
- Não resolve acesso a repositório: convite e login são do usuário.

## Próximo passo

Abrir uma conversa nova. O resumo de início dela mostra a versão do Guia e se a base está em dia.

## Erros já corrigidos

Nenhum registrado nesta versão.
