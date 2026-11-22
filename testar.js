require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { MongoClient, ObjectId } = require('mongodb');
const { realizarCheckout, CheckoutError } = require('./checkout');

const DB_TESTE = 'marketplace_tx_teste';

async function estado(db, userId, productId) {
  const usuario = await db.collection('users').findOne({ _id: userId });
  const produto = await db.collection('products').findOne({ _id: productId });
  const pedidos = await db.collection('orders').countDocuments();
  return { saldo: usuario.walletBalance, estoque: produto.stock, pedidos };
}

function erroCheckout(mensagem) {
  return (e) => e instanceof CheckoutError && e.message === mensagem;
}

async function executarCenarios(client, dbName = DB_TESTE) {
  const db = client.db(dbName);
  await db.dropDatabase();

  const { insertedId: anaId } = await db.collection('users').insertOne({
    name: 'Ana', email: 'ana@exemplo.com', city: 'São Paulo', walletBalance: 1000
  });
  const { insertedId: brunoId } = await db.collection('users').insertOne({
    name: 'Bruno', email: 'bruno@exemplo.com', city: 'Curitiba', walletBalance: 50
  });
  const { insertedId: produtoId } = await db.collection('products').insertOne({
    sku: 'SKU-TESTE', name: 'Produto Teste', category: 'Teste', price: 100, stock: 5
  });
  const opcoes = { dbName };

  const pedido = await realizarCheckout(client, { userId: anaId, productId: produtoId, quantity: 2 }, opcoes);
  assert.equal(pedido.status, 'PAID');
  assert.equal(pedido.totalAmount, 200);
  assert.deepEqual(await estado(db, anaId, produtoId), { saldo: 800, estoque: 3, pedidos: 1 });
  console.log('OK - compra válida: estoque 5 -> 3, saldo 1000 -> 800, pedido PAID criado');

  await assert.rejects(
    realizarCheckout(client, { userId: anaId, productId: produtoId, quantity: 10 }, opcoes),
    erroCheckout('Estoque insuficiente.')
  );
  assert.deepEqual(await estado(db, anaId, produtoId), { saldo: 800, estoque: 3, pedidos: 1 });
  console.log('OK - estoque insuficiente: nada foi alterado');

  await assert.rejects(
    realizarCheckout(client, { userId: brunoId, productId: produtoId, quantity: 1 }, opcoes),
    erroCheckout('Saldo insuficiente.')
  );
  assert.deepEqual(await estado(db, brunoId, produtoId), { saldo: 50, estoque: 3, pedidos: 1 });
  console.log('OK - saldo insuficiente: nada foi alterado');

  await assert.rejects(
    realizarCheckout(client, { userId: anaId, productId: new ObjectId(), quantity: 1 }, opcoes),
    erroCheckout('Produto não encontrado.')
  );
  console.log('OK - produto inexistente: pedido recusado');

  await assert.rejects(
    realizarCheckout(client, { userId: new ObjectId(), productId: produtoId, quantity: 1 }, opcoes),
    erroCheckout('Usuário não encontrado.')
  );
  assert.deepEqual(await estado(db, anaId, produtoId), { saldo: 800, estoque: 3, pedidos: 1 });
  console.log('OK - usuário inexistente: pedido recusado');

  await assert.rejects(
    realizarCheckout(client, { userId: anaId, productId: produtoId, quantity: 0 }, opcoes),
    erroCheckout('Quantidade inválida.')
  );
  console.log('OK - quantidade inválida: pedido recusado');

  await assert.rejects(
    realizarCheckout(client, { userId: anaId, productId: produtoId, quantity: 1 }, { ...opcoes, simularFalha: true }),
    /Falha simulada/
  );
  assert.deepEqual(await estado(db, anaId, produtoId), { saldo: 800, estoque: 3, pedidos: 1 });
  console.log('OK - falha no meio do processo: estoque e saldo voltaram ao valor anterior (rollback)');

  await db.dropDatabase();
}

async function main() {
  const client = new MongoClient(process.env.MONGO_URI);
  try {
    await client.connect();
    await executarCenarios(client);
    console.log('Todos os cenários passaram.');
  } catch (erro) {
    console.error('Falha no teste:', erro.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

if (require.main === module) main();

module.exports = { executarCenarios };
