# TechSecure GRC Academy

Portfólio de governança, riscos e conformidade. Em uma empresa fictícia de tecnologia, quatro projetos mostram como identificar uma exposição, propor uma regra de segurança, verificar evidências e planejar melhorias.

**Projeto educacional simulado — TechSecure GRC Academy. Dados hipotéticos; não representa auditoria real, certificação nem experiência profissional.**

Visão geral com imagens, publicação e verificação: [README do repositório](../README.md). Histórico de versões: [CHANGELOG](CHANGELOG.md).

## Os quatro projetos

| Projeto | O que explorar |
| --- | --- |
| Matriz de Riscos | Fichas de risco, matriz 5×5, planos de tratamento e avaliação manual do risco residual. |
| Política de Segurança da Informação | Minuta, histórico de versões, comparação de textos e vínculos com riscos e controles ISO. |
| Auditoria ISO 27001 | Plano, checklist, evidências simuladas, constatações, ações corretivas e relatório. |
| Avaliação NIST CSF 2.0 | Perfis atual e alvo, radar das seis funções, cobertura, lacunas e plano de melhorias de 90 dias. |

O **Dashboard Geral** reúne os indicadores. **Meu Portfólio GRC** mostra como os quatro projetos se conectam. A **Central de Estudos GRC** reúne os conceitos usados nas telas.

## Visualizar

Com a Academy iniciada, abra o [Modo Demonstração](http://127.0.0.1:4387/demo). Ele usa o cenário fictício e oferece consulta e exportação em modo somente leitura.

Em **Tour guiado**, escolha **Tour rápido** para percorrer os pontos principais ou **Aula guiada** para estudar cada etapa. A aula tem oito capítulos com explicações, exercícios e perguntas de revisão. [Textos da Aula guiada](docs/AULA_GUIADA_TEXTOS.md)

## Iniciar no computador

1. Tenha o Node.js 24 ou superior disponível.
2. No Windows, abra **Iniciar_TechSecure.bat**. Pelo terminal, execute **npm start** na pasta do aplicativo.
3. Abra [TechSecure GRC Academy](http://127.0.0.1:4387) e entre com a conta da instalação. Na primeira abertura, preencha a configuração inicial para usar o ambiente privado.
4. Para encerrar, abra **Encerrar_TechSecure.bat** ou pressione **Ctrl+C** no terminal em que o sistema está rodando.

[Instruções de atualização e recuperação](LEIA-ME.md)

## Exportar e apresentar

Abra **Central de exportações** em **Indicadores e Relatórios** para baixar Excel e PDF dos projetos e do portfólio ou DOCX da política. **Exportar visão atual** mantém os filtros e calcula os indicadores para o recorte escolhido. **Projeto completo** inclui todos os registros disponíveis para a exportação.

No Excel, comece pelo **Índice**. As células azuis aceitam entradas e as cinzas contêm fórmulas protegidas. Alterações na cópia atualizam os cálculos locais. A matriz exige probabilidade e impacto nos registros posicionados. A conformidade da auditoria considera critérios com resultado conclusivo. O perfil NIST atribui o mesmo peso às médias das seis funções avaliadas.
