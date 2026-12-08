import test from 'node:test';
import assert from 'node:assert/strict';
import { codeNotes, displayDay, plural, pluralWord, withCodeNotes } from '../web/text-format.js';

test('Concordância de número trata singular, plural e formas irregulares', () => {
  assert.equal(plural(1, 'tentativa'), '1 tentativa');
  assert.equal(plural(0, 'tentativa'), '0 tentativas');
  assert.equal(plural(3, 'tentativa'), '3 tentativas');
  assert.equal(plural(1, 'seção', 'seções'), '1 seção');
  assert.equal(plural(13, 'seção', 'seções'), '13 seções');
  assert.equal(plural(1200, 'item', 'itens'), '1.200 itens');
  assert.equal(pluralWord(1, 'item avaliado', 'itens avaliados'), 'item avaliado');
  assert.equal(pluralWord(11, 'item avaliado', 'itens avaliados'), 'itens avaliados');
});

test('Datas ISO aparecem como dd/mm/aaaa e outros valores ficam como vieram', () => {
  assert.equal(displayDay('2026-12-11'), '11/12/2026');
  assert.equal(displayDay('11/12/2026'), '11/12/2026');
  assert.equal(displayDay('A definir'), 'A definir');
  assert.equal(displayDay(null), null);
  assert.equal(displayDay(''), '');
});

test('Sigla H-02 ganha explicação sem alterar o texto original', () => {
  assert.deepEqual(codeNotes('Sem siglas.'), []);
  const text = 'Análise hipotética de risco residual no cenário H-02.';
  assert.match(codeNotes(text)[0], /^H-02 é a hipótese didática de risco residual do R-02/);
  assert.ok(withCodeNotes(text).startsWith(text));
  assert.equal(withCodeNotes('Sem siglas.'), 'Sem siglas.');
});
