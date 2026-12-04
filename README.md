# TechnoMonster

Jogo 2D de corrida infinita com temática ambiental, desenvolvido como projeto educacional do SENAI com HTML, CSS, JavaScript e Canvas API. Fontes, imagens e áudio são locais; o jogo funciona offline.

## Executar

Abra `index.html` no navegador. Para persistência em arquivo no Linux Mint, use `sh iniciar-technomonster.sh`, com Python 3.8+ instalado. A porta local é `127.0.0.1:8765`; não exige internet.

- [Operação, calibração, persistência e inicializador](arcade/README.md)
- [Registro artístico e materiais históricos](docs/arte/README.md)
- [Licenciamento e pendências documentais](docs/LICENCIAMENTO.md)
- [Créditos de áudio](audio/CREDITOS.md)
- [Fontes e licenças](assets/fonts/README.md)

## Estrutura

`js/` contém o jogo e `art-cidade.js`, o estilo oficial. `assets/` contém recursos de execução; `arcade/` contém a integração física, manutenção e auxiliar local. `docs/arte/` guarda estudos e capturas do desenvolvimento. `scripts/` e `arcade/tests/` contêm os testes e o gerador original da trilha.

Os arquivos de execução em `data/` não são versionados. Não publique pontuações, credenciais locais ou backups de calibração. Não há dependências de rede no jogo; Playwright é usado apenas nos testes de navegador.
