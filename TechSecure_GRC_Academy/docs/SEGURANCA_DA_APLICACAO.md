# Segurança da aplicação

A TechSecure GRC Academy funciona de dois jeitos:

- **Modo Público**: site estático, sem servidor, sem login e sem banco de dados. Mostra só o conteúdo de referência da simulação, em modo somente leitura.
- **Modo Privado**: servidor local (Node.js) que roda no próprio computador, com contas, banco SQLite e histórico de alterações.

Este documento descreve os controles do modo Privado e as proteções do site público. Todos os dados são hipotéticos; o projeto é educacional e simulado.

## Escopo de rede

- O servidor escuta apenas em `127.0.0.1`. Ele não aceita conexões de outros computadores.
- Toda requisição precisa trazer o cabeçalho `Host` com `127.0.0.1` ou `localhost`. Outros valores recebem 403, o que bloqueia ataques de *DNS rebinding*.
- Requisições que alteram dados (`POST`) precisam ter `Origin` igual ao do próprio servidor e corpo `application/json`, com no máximo 4 MB.

## Senhas e contas

- As senhas são guardadas com **scrypt** (N = 32768, sal aleatório de 24 bytes por senha). A comparação usa tempo constante (`timingSafeEqual`).
- A senha precisa ter entre 10 e 256 caracteres.
- Um login com usuário inexistente executa a mesma verificação de senha que um login real, para que o tempo de resposta não revele quais logins existem. A mensagem de erro é sempre a mesma: "Login ou senha incorretos."
- Limite de tentativas de login:
  - 12 tentativas por minuto por endereço de origem;
  - 8 tentativas com senha errada em 15 minutos por conta.
  Acima disso, a resposta é 429 e é preciso aguardar.
- A troca de senha exige a senha atual e encerra as outras sessões da conta.

## Sessões

- O token de sessão tem 32 bytes aleatórios. No banco fica apenas o seu hash SHA-256.
- O cookie `academy_session` usa `HttpOnly` (inacessível a scripts), `SameSite=Strict` e `Path=/`, e expira em 12 horas.
- O atributo `Secure` não é usado porque o servidor atende apenas por HTTP em `127.0.0.1`; com `Secure`, o navegador não enviaria o cookie.
- Cada sessão tem um token CSRF próprio, exigido no cabeçalho `X-CSRF-Token` de toda ação.

## Cabeçalhos de segurança

Todas as respostas do servidor trazem:

| Cabeçalho | Valor |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Cache-Control` | `no-store` |

Nenhum script é embutido no HTML: a política não permite `script-src 'unsafe-inline'`. Estilos inline continuam permitidos porque a interface usa atributos `style` em gráficos e barras de progresso.

O site público leva uma política equivalente em `<meta http-equiv="Content-Security-Policy">`, sem `connect-src` para endereços externos.

## Arquivos e caminhos

- O servidor só entrega arquivos de uma lista fechada, montada na inicialização. Qualquer outro caminho recebe 404, inclusive tentativas como `/../server.mjs` ou `/%2e%2e/`. Por isso não há leitura de arquivos fora da pasta da aplicação.
- Os anexos de evidência ficam no banco, não no disco. No envio, o sistema confere:
  - a assinatura real do arquivo (PDF, PNG, JPEG ou texto UTF-8);
  - a extensão;
  - o tamanho, de até 2 MB;
  - o nome, sem caracteres de controle nem barras.
- O download só é feito pela conta dona do anexo e sempre como `attachment`.

## Validação de entradas

- Campos de texto têm limite de tamanho e passam por normalização no servidor.
- Valores com lista fechada (status, prioridade, resultado da auditoria, escala NIST) são conferidos no servidor, não só na tela. O responsável é escolhido de uma lista na tela, mas o servidor aceita valores antigos fora dela, para não invalidar registros já gravados.
- Edições pela tabela exigem o valor anterior gravado. Se o registro mudou em outra janela, a edição é recusada com 409, sem sobrescrever.
- Vínculos de rastreabilidade só podem ser aprovados quando estão entre as sugestões calculadas no momento. A aprovação e a revogação são registros novos: nada é apagado.

## Dados e privacidade

- O banco (`.data/`), as atualizações locais (`.updates/`), as cópias de segurança e os registros de execução ficam fora do controle de versão (`.gitignore`).
- O site público é gerado só a partir do conteúdo de referência do código. A geração falha se encontrar:
  - campos de conta, sessão ou estudo pessoal;
  - e-mails, telefones, caminhos locais ou tokens.
- O build só lê do banco local, em modo somente leitura, os vínculos de rastreabilidade aprovados. Grava apenas identificadores e datas em `public-links.json`.
- As exportações compartilháveis substituem texto livre e identificadores não verificados por "Conteúdo autoral reservado nesta exportação".

## Segredos

O repositório não contém senhas, chaves nem tokens. Um teste automático percorre os arquivos versionados em busca de padrões de chaves privadas, tokens de acesso e senhas escritas no código.

## Como verificar

```bash
npm ci
npm run check
```

O `npm ci` instala as duas dependências de desenvolvimento, nas versões fixadas no `package-lock.json`: o esbuild, que empacota o site público, e o playwright-core, que conduz os testes de navegador. O aplicativo local não depende delas. O `npm run check` roda a verificação de sintaxe, os testes (inclusive os de segurança), a varredura de segredos, a verificação de links e o build público.

Os testes de navegador rodam quando duas variáveis apontam para o playwright-core instalado e para um Chrome ou Chromium. Sem elas, esses testes são pulados:

```bash
export TECHSECURE_PLAYWRIGHT="$PWD/node_modules/playwright-core/index.mjs"
export TECHSECURE_CHROMIUM="/caminho/do/chrome"
npm test
```
