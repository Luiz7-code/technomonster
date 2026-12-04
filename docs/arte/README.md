# Registro artístico do TechnoMonster

O jogo carrega somente `js/art-cidade.js` como estilo da cidade. Os desenhos originais, a física e os brilhos semânticos foram preservados na renomeação.

- `conceitos/`: imagem de estudo da tela inicial, documentada em [tela-inicial-conceito-v1.md](tela-inicial-conceito-v1.md).
- `previews/`: capturas de etapas anteriores; material documental, não dependências de execução.
- `historico/codigo/art-original.js`: primeiro estilo, anteriormente `js/art.js`.
- `historico/codigo/art-futurista.js`: estudo tecnológico, anteriormente `js/teste_estilo2.js`.
- `historico/`: propostas anteriores do cais e fundo sem personagens, referências de criação das artes atuais.
- `prompts/`: instruções originais de geração das duas artes de encerramento. Os avisos de “não integrado” descrevem o momento da geração, não o estado atual.

Os estudos de código não são módulos independentes nem alternativas de configuração suportadas: estão arquivados para o dossiê do SENAI. Não os carregue junto do estilo oficial.

As artes de encerramento em uso estão em `assets/results/encerramento-voluntario.png` e `assets/results/encerramento-derrota.png`. A cópia de `encerramento-v1.png` na raiz era idêntica, byte a byte, à versão de assets e foi removida após a atualização do carregamento.

`assets/title/cidade-ilustrada.png` permanece necessário como alternativa quando as camadas do título não carregam. Os recursos da introdução e os geradores/testes existentes foram preservados.
