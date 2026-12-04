# TechnoMonster — integração Arcade

## Estado e limites

A integração Arcade está incorporada à `main`. Execução offline por `index.html`, recursos locais e integração independente dos outros jogos. Teclado/mouse continuam funcionando para desenvolvimento, mas as instruções do jogador são sempre de fliperama. F8 abre a manutenção.

O usuário confirmou K1–K4 no Windows e forneceu em 04/12/2026 a calibração de L1 e das quatro direções; o perfil completo está incluído no arquivo do jogo. Relato anterior da ARC-968: Generic USB Joystick, Vendor 0079 / Product 0006, 12 botões, 10 eixos, nove sinais e simultaneidade funcionando por file://. A9 repousa em aproximadamente 3,285714. **O gabinete Linux Mint e o painel completo ainda precisam de validação física.**

## Painel oficial

| Posição | Comando técnico | Símbolo | Referência Windows | Ação |
|---|---|---|---|---|
| Inferior esquerdo | K1 | △ Triângulo | B0 | Coletar reciclável |
| Superior esquerdo | K2 | × X | B1 | Pausar / retomar / confirmar |
| Inferior central | K3 | ★ Estrela | B2 | Armazenar eletrônico |
| Superior direito | K4 | □ Quadrado | B3 | Plantar |
| Último à direita | L1 (antigo K5) | ○ Círculo | B6 | Pular / pulo duplo |
| À esquerda | Joystick | Verde | A0 / A1 | Navegar |

Botão branco isolado: **alimentação elétrica**, sem função no software. Não presumir índices Windows no Linux.

A representação Canvas (`panel-art.js`) conserva essa posição, com superfícies claras e símbolos pretos vetoriais. Símbolos, bordas e marcadores identificam ações sem depender só da cor. Suporta múltiplos destaques, direções e dois acionamentos. Os brilhos de acessibilidade dos objetos permanecem azul/recicláveis, vermelho/perigo, laranja/eletrônicos e verde/sementes/canteiros.

## Calibrar e salvar permanentemente — caminho principal

1. Abra o `index.html` do jogo, conecte a controladora e pressione uma botoeira para o navegador expor o dispositivo. Pressione **F8**.
2. Selecione o controle USB. Solte todas as botoeiras e centralize o joystick. Clique em **Registrar repouso**; aguarde meio segundo estável.
3. Use **Calibrar os nove comandos** ou calibre cada linha individualmente. Aguarde a instrução, acione somente o comando pedido por cerca de meio segundo, solte e aguarde a confirmação. Pode pular comandos ausentes; calibração parcial é válida.
4. Para testar sem salvar, use **Aplicar no jogo**. Essa opção continua temporária.
5. Para manter o perfil, clique em **Autorizar pasta e salvar permanentemente**. Selecione a pasta **deste TechnoMonster**, que contém `index.html` e `arcade/`, e autorize a escrita quando o navegador solicitar. Não selecione apenas a pasta `arcade` nem uma cópia antiga do projeto.
6. Aguarde **GRAVAÇÃO PERMANENTE CONCLUÍDA** com o destino. O sistema valida, grava `arcade/arcade-config.js.bak` com o conteúdo anterior, grava o novo `arcade/arcade-config.js` e verifica a leitura. Nenhum arquivo precisa ser movido manualmente.
7. Volte ao jogo. Solte as botoeiras antes de usar. Feche e abra novamente o `index.html` **da pasta escolhida**, sem importar JSON: o perfil será carregado pelo script local. F8 informa a origem do perfil.

Para atualizar um comando, abra F8, calibre sua linha e salve novamente. Os outros vínculos são preservados. Registrar repouso novamente no mesmo dispositivo atualiza os centros sem apagar vínculos individuais; selecionar outro dispositivo ao registrar repouso limpa o mapa incompatível. O perfil só é gravado após validação.

O navegador não permite comparar de forma confiável o caminho absoluto do diretório autorizado com o da página. A interface verifica a estrutura do projeto, mas o responsável deve selecionar a cópia correta. Não há garantia de restauração após falha física do disco; a cópia `.bak` preserva o arquivo anterior para recuperação. Em erros de permissão/escrita/fechamento, a operação não informa sucesso.

A página independente `arcade/calibration.html` também calibra e grava em pasta, mas o armazenamento de navegador deve ser feito **dentro do jogo**.

## Três níveis diferentes de persistência

| Opção | Onde salva | Reabertura |
|---|---|---|
| Aplicar no jogo | Memória da sessão | Perdido ao recarregar |
| Salvar neste navegador | localStorage da própria página do jogo | Carrega no mesmo navegador/página enquanto os dados existirem; não transfere com a pasta |
| Autorizar pasta / auxiliar local | `arcade/arcade-config.js` | Carrega da pasta, offline, inclusive em outro navegador |

Armazenamento do navegador pode ser bloqueado, apagado ou variar entre URLs file://; não equivale a arquivo permanente. Seu perfil prevalece apenas enquanto o arquivo de base não mudar. Uma gravação permanente limpa o override local da página que salvou. Se o arquivo mudar em outra página, overrides baseados no arquivo antigo são ignorados.

JSON continua disponível para importação/exportação manual, mas não é necessário para salvar em pasta. O relatório de diagnóstico não é um perfil. Importações inválidas mantêm a configuração anterior. O feedback fica junto ao seletor e funciona mesmo sem foco.

## Quando o navegador não permite gravar a pasta

A [File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) exige ação do usuário, contexto permitido e autorização. A disponibilidade e a permissão em file:// dependem do navegador. Não são contornadas as proteções do navegador. Se a seleção for cancelada ou recusada, nada é anunciado como salvo.

Alternativa offline incluída, sem pacotes externos: `arcade/local-save.py`, que usa somente a biblioteca padrão do **Python 3.8 ou superior**. Python precisa estar disponível no computador; essa é uma preparação inicial adicional se a API de pasta não funcionar.

No Linux Mint, abra um terminal na raiz deste TechnoMonster:

```sh
python3 arcade/local-save.py
```

No Windows com Python instalado:

```powershell
python arcade/local-save.py
```

Mantenha o processo aberto e abra:

```text
http://127.0.0.1:8765/index.html#arcade-config
```

Calibre nessa página e clique em **Salvar pelo auxiliar local**. Aguarde a confirmação. O auxiliar grava o mesmo `arcade-config.js`, com backup e substituição atômica. Depois, encerre-o com Ctrl+C. O jogo pode voltar a ser aberto normalmente por **file://**, já com a configuração salva. Não é necessário usar o servidor para jogar depois.

O servidor atende somente 127.0.0.1, valida Host, origem de navegação e token de sessão para gravação, limita tamanho, valida o perfil e só grava o destino fixo deste jogo. Não habilita CORS, não permite caminhos de destino enviados pelo navegador e não altera outros jogos. Porta 8765 ocupada: encerre a outra instância antes de iniciar.

**Nenhuma alteração no launcher foi feita.** A alternativa exige abrir o auxiliar e a URL local para manutenção. Caso o gabinete precise abrir essa manutenção por um atalho, esse atalho pode executar o comando acima; isso deve ser configurado especificamente para TechnoMonster no SENAI. Não há instalação de serviço nem mudança automática no menu do Gomes.

## Persistência automática de pontuações

O arquivo principal é `data/scores.json`, criado automaticamente na primeira leitura. A cópia anterior fica em `data/scores.json.bak`. O formato é versionado (`version: 1`) e mantém o ranking atual de até cinco registros, ordenados por pontuação, mais um ledger de IDs processados para idempotência (sem guardar um histórico de placares). Corridas novas incluem um `runId` estável para impedir duplicação em tentativas repetidas. O conteúdo é dado de execução e `/data/` está no `.gitignore`.

O mesmo armazenamento alimenta o quadro de recordes e a tela final. Uma corrida encerrada por perda de vidas ou voluntariamente no ecoponto é registrada automaticamente uma única vez; saídas do tutorial não são pontuadas. Pontuações antigas do `localStorage` são migradas na primeira sincronização, sem repetir entradas já encontradas no arquivo. A pontuação/ranking existente continua limitado aos cinco melhores.

### Chrome / Edge: arquivo autorizado

1. Abra `index.html` por `file://` e pressione **F8**.
2. Em **Persistência das pontuações**, clique **Autorizar pasta para pontuações** e escolha a pasta que contém o `index.html` do TechnoMonster. O jogo cria `data/scores.json` automaticamente.
3. O jogo verifica a permissão guardada em IndexedDB ao abrir. Se ela não continuar válida após fechar o navegador, volte ao F8 e autorize de novo. A autorização nunca é solicitada após cada partida.
4. Enquanto o arquivo estiver acessível, o fim da corrida grava automaticamente e verifica o resultado. A gravação nativa serializa abas concorrentes com Web Locks. O F8 informa método, disponibilidade, número de registros, última gravação confirmada, pendências, recuperação de backup e erros.

Enquanto o arquivo não estiver disponível, corridas ainda não confirmadas ficam na fila do armazenamento local do navegador, quando permitido, e são sincronizadas sem duplicação assim que o arquivo voltar a estar acessível. Essa contingência não substitui o arquivo permanente. Não é exibida confirmação de gravação permanente antes de uma resposta bem-sucedida.

### Firefox / Chrome / Edge: auxiliar Python e script Linux

No Linux Mint, execute a partir da pasta do jogo:

```sh
sh iniciar-technomonster.sh
```

O script identifica sua própria pasta, verifica Python 3.8+, inicia ou reutiliza o auxiliar local dessa mesma cópia e abre o navegador padrão. Para escolher um navegador instalado, defina `TECHNOMONSTER_BROWSER` com o nome/caminho do executável antes do comando, por exemplo:

```sh
TECHNOMONSTER_BROWSER=firefox sh iniciar-technomonster.sh
```

O jogo será servido em `http://127.0.0.1:8765/index.html`. Mantenha o auxiliar em execução enquanto joga; ele grava cada corrida em `data/scores.json`, cria backup, sincroniza o arquivo em disco e usa substituição atômica sob bloqueio concorrente. Ao reiniciar o auxiliar, os recordes são carregados do arquivo. O script guarda o log em `~/.cache/technomonster/local-save.log`. Fechar o navegador não encerra o auxiliar: ele permanece disponível para a próxima partida. Novas execuções reutilizam a mesma instância; outra cópia ou serviço ocupando a porta não é encerrado nem substituído.

Também é possível iniciar o auxiliar manualmente:

```sh
python3 arcade/local-save.py
```

Depois abra a URL local acima. Em manutenção, F8 mostra **Auxiliar Python (localhost)** quando a API local está respondendo. Não use a URL de outro jogo: o servidor só atende loopback e recusa requisições que não pertençam à origem local autorizada. Os arquivos de pontuação não são publicados como conteúdo HTTP estático.

### Argumentos opcionais do navegador

`TECHNOMONSTER_BROWSER` contém somente o executável, nunca uma linha de comando. Passe os argumentos depois do nome do script; cada argumento é preservado com `"$@"`, sem `eval` ou divisão de texto. A URL local é adicionada ao final. Sem configuração, permanece a abertura pelo navegador padrão com `xdg-open`.

```sh
TECHNOMONSTER_BROWSER=firefox sh iniciar-technomonster.sh
TECHNOMONSTER_BROWSER=firefox sh iniciar-technomonster.sh --kiosk
TECHNOMONSTER_BROWSER=google-chrome sh iniciar-technomonster.sh --new-window
TECHNOMONSTER_BROWSER=microsoft-edge sh iniciar-technomonster.sh --new-window
TECHNOMONSTER_BROWSER=firefox sh iniciar-technomonster.sh --profile "/caminho/perfil do fliperama"
```

Use o nome real do navegador instalado. Argumentos exigem um navegador explícito; não são repassados ao `xdg-open`. O separador opcional `--` permite encaminhar um primeiro argumento que coincida com uma opção do script. Quiosque é opcional: o launcher compartilhado não é alterado.

### Encerramento manual seguro

Na pasta da cópia que deseja encerrar:

```sh
sh iniciar-technomonster.sh --stop
# Alternativa direta, inclusive no Windows (use python se necessário):
python3 arcade/local-save.py --stop
```

O comando confere a identidade do projeto, a instância ativa e uma credencial local exclusiva em `data/.local-server.json`. Solicita o encerramento por loopback; não procura nem mata processos por nome, PID ou porta. O token usado pelo navegador para salvar pontuações/calibração não permite encerrar o servidor. A pasta `data/` não é servida como arquivo estático, nem versionada. No Linux, o arquivo de controle é criado com acesso somente ao usuário.

Arquivo de controle ausente, inválido, antigo ou pertencente a outra instância causa recusa segura. Nenhum processo de outro jogo é encerrado. Instâncias antigas, iniciadas antes deste mecanismo, precisam ser fechadas manualmente no terminal que as iniciou; não há tentativa de matar processos automaticamente. Feche o jogo antes do encerramento manual para evitar novas corridas enquanto o arquivo estiver indisponível. Pontuações, backup e calibração são preservados.

### Integração com o menu externo

Sem alterar o launcher compartilhado, configure apenas a entrada do TechnoMonster para executar `sh "/caminho/para/technomonster/iniciar-technomonster.sh"`. Se o launcher aceitar somente uma URL, configure-o para `http://127.0.0.1:8765/index.html`, garantindo que o auxiliar tenha sido iniciado antes; o script é a opção recomendada pois inicia e verifica o serviço. A URL `file://.../index.html` continua disponível quando o armazenamento nativo de pasta funcionar.

Em caso de JSON principal inválido, o sistema tenta recuperar a cópia `.bak` válida. Se ambas forem inválidas, não as substitui por uma lista vazia: mantém os arquivos intactos e reporta o erro no F8/terminal. Falhas de permissão ou disco mantêm a corrida na fila local quando o navegador permite. A disponibilidade de File System Access e a persistência de permissões variam por navegador; no Firefox, use o auxiliar.

## Operação do jogo

- Joystick escolhe; × confirma. No nickname, selecione letras, apagar e OK.
- ○ pula; solte e pressione de novo para pulo duplo.
- △ coleta, ★ armazena, □ planta.
- × inicia, pausa e confirma a opção selecionada na pausa. Pausa oferece Continuar, Sair para o menu e Reiniciar corrida; durante tutorial, a terceira opção é Repetir etapa.
- Na introdução, × pula a abertura e ★ alterna o som. ○ só atua durante a partida. O navegador ainda pode bloquear áudio por sua política de autoplay; validar no gabinete.
- Saída do treino ocorre pelas opções de pausa. O tutorial mantém suas dez etapas, objetos, checkpoints, física e conclusão originais.
- Teclas originais e mouse continuam ativos internamente. F8 é exclusivo de manutenção; não é apresentado como instrução ao jogador.

As instruções foram auditadas em introdução, menus, guia, controles, nickname, início, HUD, itens, tutorial, pausa, ecoponto, Game Over e conclusão. Não alternam para teclado conforme a última entrada. O painel usa posição/símbolo, não expõe K1–K4 ao jogador como se fossem legendas físicas.

## Leitura e calibração

`input-core.js` trata perfis, captura e estados. `game-input.js` usa o mesmo handler das ações de teclado, sem duplicar regras de coleta/plantio/pontuação. Direções físicas não pulam durante a partida.

Cada comando age na transição solto → pressionado. Troca de contexto, foco, visibilidade, conexão e gaps acima de 250 ms reiniciam a entrada. Exige 150 ms com comandos liberados para rearmar. Mantidos não confirmam telas sucessivas. Acionamentos diferentes continuam simultâneos. Direções opostas se neutralizam.

A captura exige repouso, acionamento estável por 180 ms e liberação por 200 ms. Eixos analógicos usam centro registrado e histerese (ativação 0,40, liberação 0,18). POV usa valores discretos e aceita neutro fora da faixa; A9=3,285714 não é uma direção. Hats normalizados de oito posições incluem diagonais adjacentes; outras codificações precisam ser verificadas fisicamente.

Representações redundantes podem ser escolhidas em **Sinal a capturar** (botão ou eixo específico). No modo automático, vários candidatos não são atribuídos arbitrariamente. Perda de foco/desconexão cancela captura.

Perfis calibrados exigem identificação e quantidades de botões/eixos correspondentes, mas não fixam o índice da conexão USB. Dois controles indistinguíveis suspendem a leitura para evitar escolha arbitrária. Sem arquivo, há referência parcial Windows somente para Generic USB Joystick / 0079:0006; L1 e direções não são presumidos. Perfil inválido bloqueia o mapa em vez de executar comandos errados. API ausente, dispositivo incompatível ou sem foco não geram entradas.

## Retorno externo — ainda desativado

Retenção conjunta de ★ (K3) + △ (K1), duração `holdMs` configurável; padrão `null`. Soltar qualquer um, perder foco, desconectar ou interromper a leitura reinicia a contagem. Um disparo por retenção, preservado nas mudanças de contexto, inclusive pausa. Pressões breves continuam coletando recicláveis e armazenando eletrônicos. × (K2) apenas pausa ou confirma e não participa do retorno. O retorno ao launcher continua desativado. A calibração elétrica permanece idêntica; só as funções mudaram.

A futura ativação está centralizada em `ArcadeGame.externalReturn` (`enabled:false`, `handler:null`). A duração é parte do perfil. Não existe mecanismo de saída instalado. **Manter desativado até Gomes definir tempo e contrato do launcher.** Não presumir caminho, fechar janela ou atribuir função ao botão branco.

## Diagnóstico independente

`gamepad-diagnostic.html` preserva estados brutos, metadados, eventos, simultaneidade, laboratório separado e relatórios. Seu formulário antigo de índices é apenas um teste de botoeiras; o calibrador novo suporta eixos e POV. Valores fora da faixa são tratados como sentinelas de repouso, com registro manual de outros centros. Relatório mantém valores brutos e centros. Limites: 1.000 eventos por origem, 120 exibidos, 100 combinações por dispositivo. Pulsos entre frames não podem ser garantidos.

## Arquivos principais

- `input-core.js`, `game-input.js`: entrada e integração.
- `profile-storage.js`, `arcade-config.js`, `local-save.py`: persistência da calibração.
- `../js/score-storage.js`: ranking, arquivo, contingência e sincronização.
- `../iniciar-technomonster.sh`: inicialização do auxiliar no Linux Mint.
- `calibration.html`, `calibration-ui.js`, `calibration.css`: manutenção.
- `panel-art.js`: desenho compartilhado do painel e opções adicionais de pausa.
- `gamepad-diagnostic*`, `panel-input.js`: diagnóstico preservado.
- `tests/`: testes simulados; Python/Playwright são ferramentas de desenvolvimento ou manutenção opcional, nunca dependências do jogo por file://.

## Validação remota desta rodada

Testes de lógica: calibração completa/parcial, sinais redundantes, POV/diagonais, A9, histerese, simultaneidade, detector, foco/desconexão/contexto; persistência validada, backups, atualizações, permissão recusada, falha em escrita/fechamento, armazenamento bloqueado e precedência arquivo/navegador.

Auxiliar Python: gravação real em diretório temporário, backup, payload inválido e falha de disco simulada preservando arquivo anterior. Pontuações: criação e leitura reais em diretório temporário, múltiplos jogadores/corridas, ranking de cinco, ID duplicado, corrupção/backup, concorrência por threads e processos, reinício do servidor e endpoints HTTP autenticados; a validação de falha física de disco e permissões do navegador é simulada.

Edge 158.0.4370.45 / Windows / headless / offline: fluxo de jogo, calibração parcial, importação, pulo duplo, coleta/armazenamento/plantio, pausa, menus, nickname, Game Over/ecoponto/conclusão, teclado/mouse, foco/hotplug, armazenamento e reabertura. Seleção/gravação de pasta com APIs simuladas para conceder/recusar/indisponibilidade; carregamento de um arquivo JS salvo real em nova página file://. As permissões nativas do usuário **não** foram automatizadas nem constituem teste físico de gravação no gabinete.

Auditoria de textos renderizados e capturas em 1280×720, 390×844 e 844×390. Regressão do tutorial completo em 1280×720, 390×844, 844×390 e 1920×1080. Diagnóstico offline e fallback de cópia preservados. Nenhuma requisição à internet nos testes.

Comandos na raiz do projeto:

```sh
node arcade/tests/input-core.test.cjs
node arcade/tests/storage.test.cjs
python3 arcade/tests/local-save.test.py
node arcade/tests/panel-input.test.cjs
node arcade/tests/gamepad-diagnostic.test.cjs
node scripts/test-tutorial.cjs
node arcade/tests/game-input.browser.cjs
node arcade/tests/final-arcade.browser.cjs
node arcade/tests/gamepad-diagnostic.browser.cjs
```

Testes de navegador exigem Playwright/navegador já instalados na máquina de desenvolvimento. `PLAYWRIGHT_MODULE` e `TEST_BROWSER_CHANNEL` podem apontar para a instalação existente. `ARCADE_SCREENSHOTS` define pasta opcional para capturas da auditoria final.

## Pendências reais no SENAI

1. Calibrar o painel completo no Linux, incluindo L1 e joystick; verificar diagonais e neutros.
2. Autorizar a pasta e conferir a gravação nativa; se indisponível, preparar Python e usar o auxiliar uma vez para manutenção.
3. Fechar/reabrir a cópia correta do jogo, verificar perfil e testar cada ação, simultaneidade, áudio, foco, latência, desconexão e abertura pelo launcher.
4. Avaliar ergonomia/legibilidade no monitor e painel montados.
5. Definir com Gomes a duração e o mecanismo de retorno externo; somente então ativá-lo.

O código integrado está na `main`; nenhuma alteração no launcher externo foi feita. O relato de funcionamento de quatro botoeiras no Windows é físico; as verificações desta rodada são remotas/simuladas e não substituem a validação Linux Mint.

## Verificações de manutenção

- `python scripts/check-references.py`: caminhos locais e capitalização exata.
- `python arcade/tests/server-lifecycle.test.py`: servidor isolado, reutilização e encerramento autenticado; recusa outra cópia/serviço.
- `python scripts/test-launcher.py`: inicializador real com navegador simulado, argumentos literais, aberturas simultâneas, logs e parada. Exige shell POSIX e porta 8765 livre; recusa testar se houver um serviço existente. No Windows, configure `TEST_SHELL` para o `sh.exe` do Git Bash.
- `node scripts/test-assets.cjs`: decodifica todas as imagens, fontes e trilhas de execução via `file://`, com rede bloqueada. Usa a mesma configuração Playwright dos demais testes de navegador.

Os testes existentes de tutorial, Arcade, calibração, pontuações e encerramentos permanecem necessários. Os estudos em `docs/arte/` não são dependências do jogo. `*.sh` mantém LF por `.gitattributes`, inclusive quando o checkout ocorre no Windows.

## Perfil físico confirmado em 04/12/2026

O arquivo `arcade-config.js` inclui os nove comandos: K1=B0, K2=B1, K3=B2, K4=B3, L1=B6; cima=A1 negativo, baixo=A1 positivo, esquerda=A0 negativo, direita=A0 positivo. O neutro de A0/A1 foi preservado com a precisão do JSON exportado: `-0.003921568393707275` (aproximadamente -0,004). A9 não é usado para navegar.

O export recebido continha K1–K4 vazios; esses campos foram preenchidos com as quatro ligações anteriormente confirmadas, sem apagar as funções existentes. O perfil identifica a controladora `Generic   USB  Joystick   (Vendor: 0079 Product: 0006)`, com 12 botões e 10 eixos. Não é necessário importar o JSON para usar este padrão. O joystick navega nas interfaces; ○ continua sendo o botão de pulo durante a partida.

A calibração F8 permanece disponível. Uma configuração antiga salva no navegador contra o arquivo anterior (`null`) deixa de prevalecer quando este novo arquivo é carregado; uma nova calibração pode ser salva normalmente. O perfil mantém `holdMs: null` e o retorno externo desativado. No Linux Mint, confirme rapidamente a detecção e as direções: se o identificador ou os sinais diferirem, use F8 para recalibrar, sem alterar o restante do jogo.
