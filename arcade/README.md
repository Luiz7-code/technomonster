# Diagnóstico offline da controladora — TechnoMonster

Ferramenta independente para a primeira etapa de integração do fliperama. Abra **`gamepad-diagnostic.html`** no navegador. Mantenha os arquivos `gamepad-diagnostic*` e `panel-input.js` juntos; nenhum arquivo do jogo precisa ser alterado.

## Painel confirmado e combinação de retorno

| Posição | Botoeira | Índice informado no Windows | Ação lógica |
|---|---|---|---|
| Superior esquerdo | K2 | B1 | Armazenar eletrônico |
| Superior direito | K4 | B3 | Pular, pulo duplo / confirmar |
| Inferior esquerdo | K1 | B0 | Coletar reciclável |
| Inferior central | K3 | B2 | Plantar |
| Último à direita | L1 (antigo K5) | A confirmar | Start / Pausar |

O botão branco isolado é de alimentação elétrica e não tem função no software. A cor branca de K2 não muda sua função: são botões distintos.

O painel de calibração no diagnóstico permite editar os índices e escolher qual controle observar. Real e simulação mantêm configurações separadas nesta sessão. A configuração é exportada no relatório; não é gravada automaticamente no jogo. Direções do joystick continuam sem mapeamento presumido.

`panel-input.js` prepara estados lógicos independentes e um detector de K2 + K4. A duração padrão é **indefinida** (`null`); um valor em segundos pode ser aplicado somente para diagnóstico. Detecta uma vez por retenção contínua, sem atrasar nem suprimir armazenar/pular. Liberação, desconexão, troca de dispositivo/origem, reconfiguração, perda de foco ou intervalo entre amostras maior que 250 ms reiniciam a contagem. O limite de interrupção evita interpretar uma aba suspensa como retenção contínua.

**O retorno externo permanece desativado**, inclusive após atingir a duração configurada. Não há callback de saída, navegação, fechamento de janela ou comando para o launcher. O tempo definitivo e o mecanismo serão definidos depois. O módulo ainda não foi conectado aos controles do jogo; esta etapa prepara e testa o painel no diagnóstico independente.

Teste específico: `node arcade/tests/panel-input.test.cjs`. Testes simulados e no navegador verificaram calibração, comandos simultâneos imediatos e detecção temporizada sem saída externa. Os índices Windows foram informados pelo responsável; calibração e funcionamento no Linux Mint ainda exigem validação física.

## Escopo e acesso

- Plataforma de destino informada: Linux Mint; controladora USB ARC-968.
- Sinais físicos a identificar: UP, DOWN, LEFT, RIGHT, K1, K2, K3, K4 e L1.
- K1=B0, K2=B1, K3=B2 e K4=B3 foram confirmados no Windows pelo responsável. L1 (antigo K5) permanece sem índice confirmado. O nome USB e `mapping: standard` não demonstram qual fio/botoeira corresponde a cada índice.
- O botão branco isolado de alimentação elétrica, a integração com outros jogos e o lançamento do TechnoMonster pelo menu externo não são modificados nesta etapa.
- A branch existente se chama **`Arcade`**, com A maiúsculo. Não foi criada uma branch paralela `arcade`, nem realizado merge com `main`.

## Uso sem internet

1. Abra o HTML diretamente (`file://`). JavaScript clássico e CSS locais evitam dependências, imports de módulos e requisições de rede.
2. Selecione **Controladora real**, mantenha a janela em foco, conecte a USB e acione uma botoeira ou o joystick. Clique em **Verificar agora** para repetir a leitura; esse clique não substitui a interação física que alguns navegadores exigem.
3. Confira identificação, índice de conexão, quantidade de botões/eixos, mapeamento e estado de cada sinal. Uma lista vazia significa que o navegador não expôs controles; não prova que a USB está desconectada.
4. Anote os índices observados para cada controle físico, inclusive seus valores de repouso. Teste diagonais e combinações de botões. Os destaques mostram sinais simultâneos no mesmo controle e entre controles distintos.
5. Exporte o JSON ou copie o relatório. Se a cópia automática for bloqueada, o texto fica selecionado para **Ctrl+C**. Os dados não são enviados nem persistidos automaticamente; exporte antes de fechar.

## Leitura e simulação

A leitura real usa `navigator.getGamepads()` a cada frame e reage aos eventos nativos de conexão/desconexão. A interface atualiza aproximadamente a cada 50 ms. Todas as posições retornadas são inspecionadas, inclusive índices não contíguos; `id`, contagens e `mapping` são exibidos sem interpretação da ARC-968.

O simulador oferece dois controles artificiais, nos índices 0 e 3, botões que alternam entre pressionado e solto e sliders para os eixos. Permite simular conexão, desconexão, diagonais e combinações. **Esses layouts são exemplos, não o layout da ARC-968.** O simulador não sobrescreve a API do navegador. Ao trocar de origem, a outra deixa de ser amostrada. Eventos, notas e relatórios são separados e identificados como `real` ou `simulation`.

O relatório inclui ambiente, estado atual, dispositivos já observados, botões acionados, mínimos/máximos dos eixos, combinações, eventos e origem dos dados. O histórico retém 1.000 eventos por origem, com contador de descarte; a tabela mostra os últimos 120. Até 100 combinações distintas por dispositivo são resumidas. Trocas de origem e de foco ficam registradas. Os horários são ISO 8601 em UTC.

Botões são considerados pressionados pelo campo `pressed` fornecido pela API; `value` e `touched` também são exibidos. Eixos são apresentados sem arredondamento no JSON. A atividade visual usa limiar de 0,20 e retorno ao neutro em 0,15 para reduzir oscilação do log. Não é calibração física: hats/encoders podem ter outro valor neutro. Os valores brutos permanecem disponíveis.

Não há como assegurar a captura de pulsos que ocorram inteiramente entre amostras. Abas ocultas suspendem a leitura; perda de foco também pode afetar a exposição pelo navegador. Os estados podem ficar desatualizados durante suspensão/erro; o relatório inclui a data da última amostra. Mudanças durante um intervalo não observado não podem ser reconstruídas.

## Compatibilidade de `file://`

A especificação de [contextos seguros do W3C](https://www.w3.org/TR/secure-contexts/#is-origin-trustworthy) considera `file` potencialmente confiável, mas permite políticas mais restritivas do navegador. A [Gamepad API do W3C](https://www.w3.org/TR/gamepad/) exige contexto seguro e pode ocultar dispositivos até uma interação no controle. Uma política de permissões também pode bloquear a leitura, especialmente se a página estiver embutida por um launcher.

A página informa `isSecureContext`, disponibilidade da API, política `gamepad` quando acessível, foco, visibilidade e erros. `file://` não é uma garantia universal de funcionamento da ARC-968.

Se a abertura direta for bloqueada, uma alternativa é um servidor **local**: em uma máquina que já tenha Python 3, executar `python3 -m http.server 8000 --bind 127.0.0.1` na raiz do repositório e abrir `http://localhost:8000/arcade/gamepad-diagnostic.html`. Isso não exige internet nem disponibiliza o servidor na rede. É alternativa de diagnóstico; não altera o plano de abrir o jogo pelo menu externo. Python não é necessário para o uso direto por arquivo.

## Testes executados em 30/11/2026

- Testes de lógica com Node.js: índices não contíguos, layouts arbitrários, snapshots independentes dos objetos de entrada, conexão/desconexão/reconexão, substituição no mesmo índice, pressionamento/liberação, eixos, histerese, simultaneidade, separação de origens, exportação e retenção limitada.
- Teste de navegador em **Windows, Microsoft Edge 158.0.4370.45, headless**, com rede desativada e abertura direta via `file://`.
- Nesse ambiente, `isSecureContext` retornou `true`, `navigator.getGamepads` estava disponível e nenhum controle físico foi detectado.
- Verificados: simulação interativa, dois controles, exportação JSON, fallback manual de cópia, API ausente/bloqueada, identificação exibida como texto seguro e layout em 1280×900 e 390×844.
- Eventos do adaptador real foram exercitados por **injeção de dados de teste no navegador**, não por hardware. Nenhum relatório de teste simulado valida a ARC-968.
- Os testes conferem ausência de requisições HTTP/HTTPS e de erros JavaScript.

### Reexecutar os testes

Na raiz do repositório:

```sh
node arcade/tests/gamepad-diagnostic.test.cjs
```

O teste de navegador exige Playwright e um navegador já disponíveis na máquina de desenvolvimento; essas dependências não acompanham nem são necessárias no fliperama:

```sh
node arcade/tests/gamepad-diagnostic.browser.cjs
```

Opcionalmente, `PLAYWRIGHT_MODULE` aponta para o pacote Playwright instalado, `TEST_BROWSER_CHANNEL` seleciona um canal (por exemplo `msedge`) e `DIAGNOSTIC_SCREENSHOTS` define uma pasta para capturas. Sem este último, o teste não grava imagens no projeto. A versão padrão usa Chromium disponibilizado ao Playwright.

## Validação física pendente

- Linux Mint, navegador/versão e modo de execução usados no gabinete.
- Exposição da ARC-968 pela Gamepad API, identificação e layout efetivos. Se aparecer apenas como teclado, essa API não fornece diagnóstico de suas teclas; será necessário avaliar outra etapa de integração.
- Correspondência de cada direção e K1–K4/L1, diagonais, repouso dos eixos e eventuais hats.
- Combinações simultâneas, ghosting, latência percebida e consistência após reconectar/reiniciar.
- Abertura direta pelo menu externo, foco da janela, permissões, cópia/exportação e funcionamento totalmente offline na máquina final.

As ações lógicas do painel estão definidas no diagnóstico, mas ainda não foram conectadas aos controles do jogo. Mecânicas, controles, menus, tutorial e arte do jogo permanecem intactos.
