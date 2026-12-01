# Integração arcade — TechnoMonster

Desenvolvimento na branch **Arcade**. Funciona offline com scripts locais e abertura direta de `index.html`. Nenhum merge com `main` e nenhuma comunicação com o menu externo.

## Resultados físicos informados pelo responsável

A ARC-968 foi testada **pelo responsável, no Windows**, usando o diagnóstico: Generic USB Joystick, Vendor 0079 / Product 0006, 12 botões e 10 eixos, nove entradas respondendo e acionamentos simultâneos funcionando via `file://`. O repouso de A9 é aproximadamente **3,285714**. Esses resultados não comprovam ainda a integração nova nem o funcionamento no Linux Mint.

| Comando | Posição | Referência Windows | Função |
|---|---|---|---|
| K1 | Inferior esquerdo | B0 | Coletar, mesma ação de C |
| K2 | Superior esquerdo | B1 | Armazenar eletrônico, mesma ação de X |
| K3 | Inferior central | B2 | Plantar, mesma ação de Y |
| K4 | Superior direito | B3 | Pulo / pulo duplo / confirmar |
| L1 (antigo K5) | Último à direita | A calibrar | Start / Pausar / confirmar fora da partida |
| UP, DOWN, LEFT, RIGHT | Joystick | A calibrar | Navegação das interfaces; não pula durante a partida |

O botão branco **isolado** alimenta eletricamente o fliperama: não existe comando para ele. A cor branca de K2 em um painel de teste não altera essa distinção.

## Testar agora com quatro botoeiras

1. Abra `arcade/calibration.html` no navegador, conecte a controladora, mantenha a janela em foco e acione uma botoeira para o navegador expor o dispositivo.
2. Selecione o controle. Solte tudo e centralize o joystick, se conectado. Clique em **Registrar repouso** e aguarde a confirmação (meio segundo estável). A ferramenta não consegue adivinhar se um eixo está fisicamente centralizado: essa posição precisa ser fornecida corretamente.
3. Clique em **Calibrar K1**, aguarde a instrução, pressione somente K1 por cerca de meio segundo e solte. Repita individualmente K2, K3 e K4. L1 e as quatro direções podem ficar como **Não configurado**. A calibração individual não apaga os outros comandos.
4. Exporte **JSON**. Abra `index.html#arcade-config` ou abra o jogo normalmente e pressione **F8**. Importe esse JSON e clique em **Aplicar no jogo**, depois **Voltar ao jogo**. Solte todas as botoeiras antes de testar. Abrir a manutenção durante a partida a coloca em pausa.
5. Com apenas as quatro botoeiras, use teclado/mouse para navegar e P para pausar. K4 confirma a opção selecionada, pula a introdução e executa pulo/pulo duplo durante a partida. Teste K1 perto de um reciclável, K2 perto de um eletrônico e K3 com semente perto de um canteiro. Teste K2 + K4 juntos: ambos devem agir imediatamente.
6. Para manter a configuração ao fechar o navegador ou transferir o jogo, clique em **Exportar arcade-config.js** e substitua **somente** o arquivo `arcade/arcade-config.js` pelo exportado. Não deixe o download apenas com outro nome na pasta Downloads. Recarregue o jogo; mantenha toda a pasta do projeto junta ao transferi-la.

A importação no jogo vale nesta sessão. Não depende de `localStorage`, de compartilhamento de origem entre arquivos nem de rede. O arquivo JS exportado é a opção portátil permanente; é carregado por uma tag de script local. JSON importado passa por validação e não é executado como código. Importe JSON apenas pelo seletor próprio; não cole JSON dentro de um script manualmente.

Sem perfil instalado, existe uma referência parcial K1=B0, K2=B1, K3=B2, K4=B3 **somente para um único controle com nome Generic USB Joystick ou ID contendo 0079 e 0006**. L1 e joystick nunca são presumidos. No Linux, refaça a calibração antes de usar o gabinete. Um perfil calibrado exige nome USB e quantidades de botões/eixos compatíveis; o índice de conexão pode mudar. Dois dispositivos que correspondam ao mesmo perfil suspendem a entrada até restar um, em vez de escolher arbitrariamente.

## Calibração completa, eixos e POV

- **Calibrar os nove comandos** orienta K1, K2, K3, K4, L1, UP, DOWN, LEFT e RIGHT. **Pular etapa** deixa aquele comando sem vínculo. **Cancelar** preserva os vínculos já concluídos. Cada linha oferece recalibração individual e remoção.
- Cada captura exige repouso, um sinal estável por 180 ms e retorno ao repouso por 200 ms. Pressionar vários controles não atribui arbitrariamente o primeiro sinal.
- Se a controladora emitir representações redundantes (por exemplo botão e eixo para a mesma direção), selecione explicitamente um **Sinal a capturar**, identificado no diagnóstico. Use essa seleção para calibração individual. O modo automático exige um único sinal candidato.
- Eixos analógicos usam o centro registrado, ativação a 0,40 e liberação a 0,18 de distância na direção calibrada, evitando oscilações. Valores nunca são truncados para [-1,1].
- **POV / Hat** usa comparação com valores discretos, não com o sinal do eixo. Em Automático, repousos fora da faixa normal, como A9=3,285714, selecionam essa interpretação. Se o hat tiver outro neutro, escolha POV explicitamente.
- Para hats normalizados de oito posições (-1 até 1 em passos de 2/7), a direção calibrada também aceita as duas diagonais adjacentes. Outros formatos preservam o valor exato observado; diagonais não padronizadas precisam ser validadas na bancada. Calibre as quatro direções cardinais, não as diagonais.
- Vínculos idênticos são recusados. Trocar de dispositivo ao registrar repouso limpa o mapa anterior. Registrar novamente o repouso invalida vínculos de eixos, que precisam ser recalibrados; mantém botoeiras do mesmo dispositivo.
- Perder foco, desconectar ou interromper a amostragem cancela a captura. Reinicie a etapa; uma leitura interrompida não conta como acionamento contínuo.

## Funcionamento dentro do jogo

`game-input.js` lê a Gamepad API por frame e chama a mesma função `handleGameKey` usada pelo teclado. Não duplica coleta, pontuação, plantio ou física. K4 confirma nos menus e pula durante a partida; L1 pausa/retoma na partida e confirma nas outras interfaces. O joystick opera convite inicial, menu, teclado de nickname, painéis, pausa, ecoponto, Game Over e conclusão do tutorial.

Cada comando age na transição solto → pressionado. Manter uma botoeira não gera pulos nem confirmações repetidas, como o teclado original, que ignora repetição. Direções opostas simultâneas se neutralizam. Pressionamentos de ações diferentes podem acontecer no mesmo frame.

Conexão, reconexão, troca de tela/etapa, abertura da calibração, foco, visibilidade e intervalos de amostragem maiores que 250 ms reiniciam a entrada. É necessário soltar os comandos configurados por 150 ms antes de rearmar. Se uma ação muda o contexto, outros comandos do mesmo frame não atravessam para a tela seguinte. Nenhum evento de teclado artificial é disparado no DOM: teclado e mouse originais permanecem independentes.

A música continua no sistema existente. A chamada de reprodução pode ser recusada pela política de autoplay do navegador; a integração não desativa essas políticas. Verifique o áudio no navegador e launcher finais. O polling não garante a captura de pulsos inteiramente entre dois frames, e o jogo exige janela visível e com foco.

## Combinação de retorno

K2 + K4 tem detector de retenção com tempo configurável e disparo único até liberar/rearmar. A duração padrão continua **indefinida** (`null`). O campo de manutenção permite testar entre 0,1 e 60 segundos.

**Retorno externo DESATIVADO em todos os casos.** O estado `ArcadeGame.lastState.combo` informa a detecção com `externalReturnEnabled: false`. Nenhuma navegação, callback de saída, fechamento de janela ou comando de launcher foi instalado. As ações de armazenar e pular continuam imediatas, inclusive na combinação breve. Falta definir a duração definitiva e o mecanismo externo.

## Diagnóstico preservado

Abra `arcade/gamepad-diagnostic.html`. A leitura real e o laboratório simulado continuam separados, com estados brutos, identificação, botões/eixos, simultaneidade, eventos, cópia e exportação JSON. O simulador não sobrescreve a API real. Não aciona o jogo.

Valores de eixo fora da faixa normal são tratados como sentinelas de repouso POV, incluindo A9=3,285714. **Registrar repouso dos eixos** permite fornecer outros centros; solte tudo e centralize antes de usar. Os valores brutos e os neutros observados continuam no relatório. O destaque usa distância ao repouso (ativação 0,20, retorno 0,15). Um hat pode aparecer com sinal negativo para várias posições no diagnóstico bruto: a calibração funcional distingue seus valores exatos.

O relatório bruto não é um perfil de jogo: para gerar o perfil, use **Calibração guiada para o jogo**. O formulário antigo de índices no diagnóstico é apenas um teste simples por botoeiras; o novo calibrador suporta também eixos/POV.

O log retém 1.000 eventos por origem, mostra 120 e registra descarte. Combinações são limitadas a 100 por dispositivo. Exportação por Blob, cópia pela Clipboard API e seleção manual caso a cópia seja bloqueada. Não há envio de dados nem persistência automática.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `input-core.js` | Perfis, validação, leitura lógica, captura guiada e proteção de estados |
| `game-input.js` | Adaptador do painel para as ações existentes do jogo |
| `arcade-config.js` | Perfil portátil opcional carregado localmente |
| `calibration.html`, `calibration-ui.js`, `calibration.css` | Manutenção offline independente e diálogo F8 no jogo |
| `gamepad-diagnostic*` | Diagnóstico bruto, agora com tratamento de repouso |
| `panel-input.js` | Detector simples anterior, preservado para o diagnóstico |
| `tests/` | Testes automatizados sem equipamento físico |

Fora de `arcade/`, somente `index.html` (carregamento local) e `js/controls.js` (handler compartilhado e bloqueio durante manutenção) são alterados. Arte, textos/ilustrações do tutorial, regras, física, dificuldade e pontuação não foram reformulados.

## Validação — 01/12/2026

**Automatizada, com entradas simuladas:**

- Lógica: calibração completa/parcial, round-trip JSON, validação, botões, eixos, hats/diagonais, neutro A9, histerese, sinais simultâneos, duração/disparo único, foco, desconexão e transições.
- Navegador: Microsoft Edge 158.0.4370.45, Windows, headless, rede bloqueada, abertura `file://`. Calibração parcial pelo formulário, exportação/importação dentro do jogo, introdução/convite sem comando residual, navegação/nickname/start, pulo duplo, coleta/armazenamento/plantio, pausa/retomada, reconexão/foco, teclado/mouse, Game Over/ecoponto/conclusão do tutorial, créditos e manutenção em 390×844.
- Diagnóstico: simulação, API ausente/bloqueada, hotplug injetado, múltiplos dispositivos, JSON, cópia e fallback, layout e separação de origem. Nenhum erro JavaScript nem solicitação HTTP/HTTPS nos testes de navegador.
- Regressão do tutorial existente: rota completa em 1280×720, 390×844, 844×390 e 1920×1080; convite, pausa, repetição, mar tóxico e circuito.

**Ainda físico:** testar esta implementação com as quatro botoeiras; calibrar L1 e joystick no gabinete; verificar diagonais e sinais redundantes, latência, pulsos curtos, áudio, foco, desconexão/reconexão e abertura pelo launcher no Linux Mint. Os nove sinais relatados anteriormente como funcionais no Windows não substituem esses testes de integração.

### Reexecutar

Na raiz do repositório:

```sh
node arcade/tests/input-core.test.cjs
node arcade/tests/panel-input.test.cjs
node arcade/tests/gamepad-diagnostic.test.cjs
node scripts/test-tutorial.cjs
node arcade/tests/game-input.browser.cjs
node arcade/tests/gamepad-diagnostic.browser.cjs
```

Os dois últimos exigem Playwright e um navegador já instalados **na máquina de desenvolvimento**, não no fliperama. `PLAYWRIGHT_MODULE` pode indicar o pacote local e `TEST_BROWSER_CHANNEL` pode selecionar `msedge`. O aplicativo não possui dependências externas de execução.

## Limitações de file://

A [Gamepad API](https://www.w3.org/TR/gamepad/) exige contexto seguro e pode ocultar dispositivos até uma interação física. O [W3C](https://www.w3.org/TR/secure-contexts/#is-origin-trustworthy) trata `file` como potencialmente confiável, mas admite políticas mais restritivas. O diagnóstico informa disponibilidade, foco, visibilidade e erros. Os testes em Edge/Windows e o relato físico confirmam esse ambiente, não todos os navegadores Linux.

Se o navegador final bloquear a API, será necessário ajustar o ambiente de execução; a configuração importada não contorna bloqueios do navegador. Um servidor em localhost é uma alternativa de diagnóstico sem internet, mas não é requisito nem foi acrescentado ao launcher.
