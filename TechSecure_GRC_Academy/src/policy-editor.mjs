import { check, now, text, uid } from './domain.mjs';
import { CONTENT_ORIGINS, displayOrigin, neutralText } from './content-origin.mjs';

const policyOrigins = Object.values(CONTENT_ORIGINS);
const comparable = value => neutralText(value?.trim().replace(/\r\n?/g, '\n'));

export function savePolicySection(store, ownerId, { data, expectedVersion }) {
  check(store.phase1, 'O catálogo da PSI está indisponível.', 409);
  check(data && typeof data === 'object' && !Array.isArray(data), 'Informe o conteúdo da seção.');
  const { sectionId } = data;
  const origin = displayOrigin(data.origin ?? CONTENT_ORIGINS.author);
  check(typeof sectionId === 'string' && /^PSI-(?:0[1-9]|1[0-3])$/.test(sectionId), 'Seção inválida.');
  check(policyOrigins.includes(origin), 'Selecione uma origem válida para o texto.');
  check(Number.isSafeInteger(expectedVersion) && expectedVersion >= 0, 'Informe a versão atual da seção.');
  const content = text(data.content, 50000).replace(/\r\n?/g, '\n');
  check(content.length >= 10, 'Informe pelo menos dez caracteres para salvar a seção.');

  const id = `policy-section:${ownerId}:${sectionId}`;
  return store.transaction(() => {
    const reference = store.one("SELECT data FROM grc_catalog WHERE owner_id=? AND type='policy' AND id=?", ownerId, sectionId);
    check(reference, 'Seção da PSI não encontrada.', 404);
    const model = JSON.parse(reference.data);
    const textView = comparable(content);
    if (textView === comparable(model.content)) {
      check(origin === displayOrigin(model.origin), 'Mantenha a origem ao copiar integralmente o conteúdo de referência.');
    }

    const current = store.one("SELECT data,version FROM documents WHERE owner_id=? AND kind='policy-section' AND id=?", ownerId, id);
    const previousVersion = current?.version ?? 0;
    check(previousVersion === expectedVersion, 'A seção foi atualizada em outra janela. Recarregue antes de salvar.', 409);
    const previous = current ? JSON.parse(current.data) : null;
    if (previous && comparable(previous.content) === textView && displayOrigin(previous.origin) === origin) {
      return { id, version: previousVersion, unchanged: true, message: 'A versão já contém este texto e esta origem.' };
    }

    if (origin === CONTENT_ORIGINS.author && current) {
      const referenceVersion = store.all('SELECT data FROM document_versions WHERE owner_id=? AND document_id=?',ownerId,id)
        .map(({data: serialized})=>JSON.parse(serialized))
        .some(item=>displayOrigin(item.origin) === CONTENT_ORIGINS.reference && comparable(item.content) === textView);
      check(!referenceVersion, 'Mantenha a origem do conteúdo de referência ao reutilizar uma versão anterior.');
    }

    const version = previousVersion + 1;
    const updatedAt = now();
    const serialized = JSON.stringify({ sectionId, content, origin });
    if (current) {
      store.run('UPDATE documents SET data=?,version=?,updated_at=? WHERE id=? AND owner_id=?', serialized, version, updatedAt, id, ownerId);
    } else {
      store.run('INSERT INTO documents(id,owner_id,kind,data,version,updated_at) VALUES(?,?,?,?,?,?)', id, ownerId, 'policy-section', serialized, version, updatedAt);
    }
    store.run('INSERT INTO document_versions(id,document_id,owner_id,data,version,created_at) VALUES(?,?,?,?,?,?)', uid(), id, ownerId, serialized, version, updatedAt);
    store.log(ownerId, sectionId, 'Seção da PSI versionada', previous ? { documentId: id, version: previousVersion, origin: previous.origin } : null,
      { documentId: id, version, origin });
    return { id, version, message: 'Nova versão da seção salva.' };
  });
}
