require('dotenv').config();
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const { Usuario, Produto, Pedido } = require('../src/models');

// Banco exclusivo de testes (mesmo cluster). Nunca usa o banco "marketplace".
const DB_TESTE = 'marketplace_teste';
let server;
let base;

async function limpar() {
  // Trava de segurança: só apaga se estiver no banco de testes
  assert.ok(mongoose.connection.name.endsWith('_teste'), 'Banco de testes inválido');
  await Promise.all([Usuario.deleteMany({}), Produto.deleteMany({}), Pedido.deleteMany({})]);
}

async function api(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  assert.ok(process.env.MONGO_URI, 'MONGO_URI não definida no .env');
  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_TESTE });
  await limpar();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((r) => server.close(r));
  if (mongoose.connection.readyState === 1) await limpar();
  await mongoose.disconnect();
});

test('fluxo do marketplace', async (t) => {
  let vendedor, comprador, produto;

  await t.test('cria usuário válido', async () => {
    const v = await api('POST', '/usuarios', { nome: 'Loja do João', tipo: 'vendedor' });
    assert.equal(v.status, 201);
    assert.equal(v.body.tipo, 'vendedor');
    assert.ok(mongoose.isValidObjectId(v.body._id));
    vendedor = v.body;

    const c = await api('POST', '/usuarios', { nome: 'Maria', tipo: 'comprador' });
    assert.equal(c.status, 201);
    comprador = c.body;
  });

  await t.test('rejeita usuário inválido', async () => {
    const r1 = await api('POST', '/usuarios', { nome: 'Sem tipo' });
    assert.equal(r1.status, 400);
    const r2 = await api('POST', '/usuarios', { nome: 'X', tipo: 'admin' });
    assert.equal(r2.status, 400);
    const r3 = await api('POST', '/usuarios', { tipo: 'vendedor' });
    assert.equal(r3.status, 400);
  });

  await t.test('vendedor anuncia produto', async () => {
    const r = await api('POST', '/produtos', {
      vendedorId: vendedor._id, nome: 'Camiseta', preco: 50, estoque: 2,
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.preco, 50);
    assert.equal(r.body.estoque, 2);
    produto = r.body;
  });

  await t.test('comprador não pode anunciar (403) e id inválido não gera 500', async () => {
    const r = await api('POST', '/produtos', {
      vendedorId: comprador._id, nome: 'Boné', preco: 10, estoque: 1,
    });
    assert.equal(r.status, 403);
    const r2 = await api('POST', '/produtos', {
      vendedorId: 'abc', nome: 'Boné', preco: 10, estoque: 1,
    });
    assert.equal(r2.status, 403);
  });

  await t.test('rejeita preço negativo', async () => {
    const r = await api('POST', '/produtos', {
      vendedorId: vendedor._id, nome: 'Ruim', preco: -1, estoque: 1,
    });
    assert.equal(r.status, 400);
  });

  await t.test('vitrine só lista produtos com estoque > 0', async () => {
    await api('POST', '/produtos', {
      vendedorId: vendedor._id, nome: 'Esgotado', preco: 5, estoque: 0,
    });
    const r = await api('GET', '/produtos');
    assert.equal(r.status, 200);
    const nomes = r.body.map((p) => p.nome);
    assert.ok(nomes.includes('Camiseta'));
    assert.ok(!nomes.includes('Esgotado'));
    assert.ok(r.body.every((p) => p.estoque > 0));
  });

  await t.test('compra válida: 201, valorTotal e estoque descontado', async () => {
    const r = await api('POST', '/pedidos', {
      compradorId: comprador._id, produtoId: produto._id, quantidade: 2,
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.valorTotal, 100);
    assert.equal(r.body.quantidade, 2);
    const p = await Produto.findById(produto._id);
    assert.equal(p.estoque, 0);
  });

  await t.test('segunda compra acima do estoque (400)', async () => {
    const r = await api('POST', '/pedidos', {
      compradorId: comprador._id, produtoId: produto._id, quantidade: 1,
    });
    assert.equal(r.status, 400);
    const p = await Produto.findById(produto._id);
    assert.equal(p.estoque, 0);
  });

  await t.test('vendedor não pode comprar (403)', async () => {
    const r = await api('POST', '/pedidos', {
      compradorId: vendedor._id, produtoId: produto._id, quantidade: 1,
    });
    assert.equal(r.status, 403);
  });

  await t.test('quantidade e ids inválidos retornam 400 (sem 500)', async () => {
    const r1 = await api('POST', '/pedidos', {
      compradorId: comprador._id, produtoId: produto._id, quantidade: 0,
    });
    assert.equal(r1.status, 400);
    const r2 = await api('POST', '/pedidos', {
      compradorId: comprador._id, produtoId: 'xyz', quantidade: 1,
    });
    assert.equal(r2.status, 400);
  });
});
