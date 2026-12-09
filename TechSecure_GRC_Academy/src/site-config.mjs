// site.config.json: dados públicos do autor e do site (nome, frase de posicionamento, título, links, endereço).
// Uma só validação para o build público e para o servidor local, que mostra o nome e a frase no Portfólio.
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findings } from './term-scan.mjs';
import { normalizeBasePath } from '../scripts/serve-static.mjs';

const appRoot = fileURLToPath(new URL('../', import.meta.url));


// Caminho que aponta para fora do projeto, reconhecido da mesma forma em qualquer sistema (o isAbsolute do Node
// depende do sistema onde roda: no Linux, "C:/curriculo.pdf" não é absoluto). Recusa letra de unidade (C:, C:/, C:\),
// UNC (\\servidor ou //servidor), caminho iniciado por / ou \, pasta pessoal (~), endereço com esquema (file:, https:)
// e barra invertida, que não é separador no Linux.
export function localPath(value) {
  return /^[a-z]:/i.test(value) || /^[\\/]/.test(value) || /^~/.test(value) || /^[a-z][a-z0-9+.-]*:/i.test(value)
    || value.includes('\\') || isAbsolute(value);
}

export function validateSiteConfig(input) {
  const config = { ...input };
  const errors = [], warnings = [];
  for (const key of ['publicName', 'siteTitle', 'description']) {
    if (typeof config[key] !== 'string' || !config[key].trim()) errors.push(`Preencha "${key}" em site.config.json.`);
    else config[key] = config[key].trim();
  }
  if (typeof config.publicName === 'string') {
    if (config.publicName.includes('@')) errors.push('O nome público não pode conter e-mail.');
    if (/\d/.test(config.publicName)) errors.push('O nome público não pode conter números (telefone ou documento).');
  }
  // Frase de posicionamento (Portfólio e modo apresentação): opcional, curta, sem e-mail nem telefone.
  const tagline = config.tagline ?? '';
  if (typeof tagline !== 'string' || tagline.trim().length > 220) errors.push('"tagline" deve ser um texto de até 220 caracteres.');
  else {
    config.tagline = tagline.trim();
    if (/@/.test(config.tagline) || /(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]\d{4}\b/.test(config.tagline)) errors.push('A frase de posicionamento não pode conter e-mail nem telefone.');
  }
  for (const key of ['publicName', 'siteTitle', 'description', 'tagline']) {
    if (typeof config[key] === 'string' && findings(key, config[key]).length) errors.push(`"${key}" contém termo não permitido no site público.`);
  }
  const basePath = config.basePath ?? '/';
  if (typeof basePath !== 'string' || !basePath.startsWith('/') || !basePath.endsWith('/') || /\.\.|[^\w./~-]/.test(basePath)) {
    errors.push('"basePath" deve começar e terminar com "/", por exemplo "/" ou "/portfolio-grc/".');
  } else config.basePath = normalizeBasePath(basePath);
  // Links profissionais da página Início: vazios ficam ocultos; preenchidos, só endereços https do próprio site.
  for (const [key, host] of [['githubUrl', 'github.com'], ['linkedinUrl', 'linkedin.com']]) {
    const value = config[key] ?? '';
    if (value === '') { config[key] = ''; continue; }
    let url;
    try { url = new URL(value); } catch { url = null; }
    if (!url || url.protocol !== 'https:' || ![host, 'www.' + host].includes(url.hostname) || url.pathname.length < 2 || url.search || url.hash) {
      errors.push(`"${key}" deve ser um endereço https de ${host} com o perfil, por exemplo https://${host}/usuario.`);
    } else config[key] = url.origin + url.pathname.replace(/\/$/, '');
  }
  // Currículo: vazio oculta o botão; preenchido, um PDF dentro do projeto (por exemplo "public-assets/curriculo.pdf").
  const resumeFile = config.resumeFile ?? '';
  if (typeof resumeFile !== 'string' || (resumeFile !== '' && (!/\.pdf$/i.test(resumeFile) || localPath(resumeFile) || resumeFile.split(/[\\/]/).includes('..')))) {
    errors.push('"resumeFile" deve ficar vazio ou indicar um PDF dentro do projeto, por exemplo "public-assets/curriculo.pdf".');
  } else config.resumeFile = resumeFile;
  const siteUrl = config.siteUrl ?? '';
  if (siteUrl === '') {
    config.siteUrl = '';
    warnings.push('"siteUrl" está vazio: a imagem de prévia usa endereço relativo, e o LinkedIn exige endereço absoluto. Preencha depois de publicar.');
  } else {
    let url;
    try { url = new URL(siteUrl); } catch { url = null; }
    if (!url || !/^https?:$/.test(url.protocol) || url.search || url.hash) errors.push('"siteUrl" deve ser um endereço http(s) completo, sem parâmetros.');
    else {
      config.siteUrl = url.origin + normalizeBasePath(url.pathname);
      if (typeof config.basePath === 'string' && normalizeBasePath(url.pathname) !== config.basePath) {
        errors.push(`O caminho de "siteUrl" (${normalizeBasePath(url.pathname)}) deve ser igual a "basePath" (${config.basePath}).`);
      }
    }
  }
  if (errors.length) throw new Error('site.config.json inválido:\n- ' + errors.join('\n- '));
  return { config, warnings };
}

export function readSiteConfig(file = join(appRoot, 'site.config.json'), overrides = {}) {
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  return validateSiteConfig({ ...saved, ...overrides });
}

// Dados do site usados pela interface (Portfólio e modo apresentação). Configuração inválida não derruba o servidor:
// a tela mostra o Portfólio sem nome nem frase, e o build público continua recusando a configuração.
export function siteInfo(config) {
  return { publicName: config.publicName ?? '', tagline: config.tagline ?? '', githubUrl: config.githubUrl ?? '' };
}

export function readSiteInfo(file = join(appRoot, 'site.config.json')) {
  try { return siteInfo(readSiteConfig(file).config); } catch { return { publicName: '', tagline: '', githubUrl: '' }; }
}
