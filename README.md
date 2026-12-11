# TechSecure GRC Academy

Portfólio de governança, riscos e conformidade (GRC). Numa empresa fictícia de tecnologia, a TechSecure, quatro projetos ligados entre si mostram como identificar e avaliar riscos, transformar riscos em política, auditar controles com base em evidências e planejar melhorias com o NIST CSF 2.0.

> **Projeto educacional simulado.** Todos os dados são hipotéticos. O conteúdo não representa auditoria real, certificação nem experiência profissional.

<!-- site-publico:inicio -->
**Site público:** [https://starkhp1.github.io/techsecure-grc-academy/](https://starkhp1.github.io/techsecure-grc-academy/)
<!-- site-publico:fim -->

![Tour rápido pelos quatro projetos](TechSecure_GRC_Academy/docs/img/tour-rapido.gif)

## Os quatro projetos

| Projeto | O que mostra |
| --- | --- |
| **1 · Matriz de Riscos** | Dez riscos corporativos em matriz 5×5, fichas com ativo, ameaça e vulnerabilidade, critério de aceitação por nível, sistemas críticos com RTO e RPO, planos de tratamento e avaliação do risco residual. |
| **2 · Política de Segurança da Informação** | Minuta versionada com seções ligadas a riscos e controles ISO, propostas complementares, controle documental, matriz de responsabilidades e histórico de versões. |
| **3 · Auditoria ISO/IEC 27001** | Plano, checklist com 12 critérios, evidências simuladas, constatações e não conformidades, ações corretivas com data-limite, Declaração de Aplicabilidade (SoA) e relatório. |
| **4 · Avaliação NIST CSF 2.0** | Perfil atual e perfil-alvo nas seis funções, lacunas, cobertura e plano de melhorias de 90 dias. |

Além dos projetos:

- O **Dashboard** reúne a postura de risco, os indicadores e a evolução semanal.
- **Meu Portfólio** abre com os números-chave e os quatro projetos, mostra a **rastreabilidade em diagrama** (cada risco ligado à política, aos controles, à auditoria, ao NIST e às ações) e tem um **modo apresentação** em tela cheia, com um slide por projeto.
- A **Central de Estudos** explica os conceitos usados nas telas e mostra onde cada um aparece nos projetos.
- O **Tour guiado** e a **Aula guiada** percorrem os projetos passo a passo.

| | |
| --- | --- |
| ![Dashboard geral](TechSecure_GRC_Academy/docs/img/dashboard.png) | ![Matriz de riscos 5×5](TechSecure_GRC_Academy/docs/img/matriz-de-riscos.png) |
| Dashboard geral | Projeto 1 · Matriz de riscos 5×5 |
| ![Política de Segurança da Informação](TechSecure_GRC_Academy/docs/img/politica.png) | ![Declaração de Aplicabilidade](TechSecure_GRC_Academy/docs/img/auditoria-soa.png) |
| Projeto 2 · Política de Segurança da Informação | Projeto 3 · Declaração de Aplicabilidade (SoA) |
| ![Avaliação NIST CSF 2.0](TechSecure_GRC_Academy/docs/img/nist.png) | ![Rastreabilidade em diagrama](TechSecure_GRC_Academy/docs/img/portfolio-rastreabilidade.png) |
| Projeto 4 · Avaliação NIST CSF 2.0 | Meu Portfólio · rastreabilidade em diagrama |

## Como visualizar

- **No site público** (link acima): versão somente leitura com os dados de referência da simulação. Os arquivos para baixar (Excel, PDF e DOCX) já vêm prontos.
- **No computador:** siga os passos da próxima seção e abra o **Modo Demonstração** em `http://127.0.0.1:4387/demo`, ou entre com a sua conta no modo Privado para editar, registrar evidências e acompanhar o próprio estudo.

## Como rodar localmente

1. Instale o [Node.js](https://nodejs.org/) 24 ou superior. O projeto não tem dependências externas: não é preciso `npm install`.
2. Abra um terminal na pasta `TechSecure_GRC_Academy` e execute:

   ```bash
   npm start
   ```

   No Windows, também é possível abrir **Iniciar_TechSecure.bat**.
3. Acesse `http://127.0.0.1:4387`. Na primeira abertura, crie a conta de administrador da instalação.
4. Para encerrar, pressione **Ctrl+C** no terminal (ou abra **Encerrar_TechSecure.bat**).

Os dados ficam só no computador, na pasta `.data`, que não vai para o repositório. Atualização e recuperação: [LEIA-ME](TechSecure_GRC_Academy/LEIA-ME.md).

### Verificação

```bash
npm run check
```

O comando executa, nesta ordem:

1. a verificação de sintaxe;
2. a varredura de segredos;
3. todos os testes;
4. a verificação de links dos documentos;
5. o build do site público.

O mesmo comando roda no GitHub Actions a cada push.

## Como publicar no GitHub Pages

O site público é estático: não tem servidor, login nem banco. Ele é gerado a partir dos dados de referência do código.

1. **Configure o endereço.** Em `TechSecure_GRC_Academy/site.config.json`, preencha:
   - `basePath` com o nome do repositório entre barras, por exemplo `"/portfolio-grc/"`;
   - `siteUrl` com o endereço completo, por exemplo `"https://seu-usuario.github.io/portfolio-grc/"`.

   O LinkedIn precisa do endereço completo para mostrar a imagem de prévia.
2. **Leve os vínculos aprovados ao site (opcional).** Com o modo Privado em uso no computador, rode `npm run build:public`. O build lê do banco local, em modo somente leitura, os vínculos de rastreabilidade que você aprovou e os grava em `public-links.json`. Faça o commit desse arquivo. Vínculos não aprovados ou revogados ficam fora.
3. **Confira localmente.** Rode `npm run build:public` e depois `npm run preview:public -- --base portfolio-grc`. Abra o endereço indicado no terminal.
4. **Ative o GitHub Pages.** No repositório, abra *Settings → Pages* e, em *Build and deployment*, escolha **GitHub Actions**.
5. **Crie o fluxo de publicação.** Salve o arquivo `.github/workflows/publicar-site.yml` com o conteúdo abaixo e faça o push. A cada push na branch `main`, o site é gerado e publicado.

   ```yaml
   name: Publicar site
   on:
     push:
       branches: [main]
     workflow_dispatch:
   permissions:
     contents: read
     pages: write
     id-token: write
   jobs:
     publicar:
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       defaults:
         run:
           working-directory: TechSecure_GRC_Academy
       steps:
         - uses: actions/checkout@v7
         - uses: actions/setup-node@v7
           with:
             node-version: 24
         - run: npm ci --ignore-scripts
         - run: npm run check
         - run: node scripts/build-public.mjs --sem-banco
         - uses: actions/upload-pages-artifact@v3
           with:
             path: TechSecure_GRC_Academy/dist-public
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

6. **Atualize o link deste README.** Rode `npm run readme:midia -- --so-link`. O bloco "Site público" passa a mostrar o `siteUrl` configurado.

Para gerar de novo as imagens deste README a partir do site público, rode `npm run readme:midia`. É preciso ter o Chromium disponível; as variáveis estão descritas no próprio script.

## Segurança

O modo Privado roda só em `127.0.0.1`. Ele usa:

- senhas com scrypt;
- cookie de sessão `HttpOnly` e `SameSite=Strict`, com proteção contra CSRF;
- limite de tentativas de login;
- política de segurança de conteúdo (CSP);
- uma lista fechada de arquivos servidos.

Detalhes em [Segurança da aplicação](TechSecure_GRC_Academy/docs/SEGURANCA_DA_APLICACAO.md).

## Estrutura

```
TechSecure_GRC_Academy/
  server.mjs          servidor local do modo Privado
  src/                regras, cálculos, dados de referência e banco
  web/                interface (HTML, CSS e módulos JavaScript)
  scripts/            build do site público, verificação e imagens do README
  tests/              testes automatizados
  docs/               documentação e imagens
  site.config.json    nome público, título, endereço e caminho-base do site
  public-links.json   vínculos de rastreabilidade aprovados para o site público
```

Histórico de versões: [CHANGELOG](TechSecure_GRC_Academy/CHANGELOG.md).
