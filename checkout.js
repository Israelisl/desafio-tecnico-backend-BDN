require('dotenv').config({ quiet: true });
const { MongoClient, ObjectId } = require('mongodb');

class CheckoutError extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'CheckoutError';
  }
}

async function realizarCheckout(client, { userId, productId, quantity }, opcoes = {}) {
  const { dbName = 'marketplace_seed', simularFalha = false } = opcoes;

  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new CheckoutError('Quantidade inválida.');
  }

  const db = client.db(dbName);
  const products = db.collection('products');
  const users = db.collection('users');
  const orders = db.collection('orders');
  const session = client.startSession();

  try {
    session.startTransaction({
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' }
    });

    const produto = await products.findOne({ _id: productId }, { session });
    if (!produto) throw new CheckoutError('Produto não encontrado.');
    if (produto.stock < quantity) throw new CheckoutError('Estoque insuficiente.');

    const usuario = await users.findOne({ _id: userId }, { session });
    if (!usuario) throw new CheckoutError('Usuário não encontrado.');

    const total = Math.round(produto.price * quantity * 100) / 100;
    if (usuario.walletBalance < total) throw new CheckoutError('Saldo insuficiente.');

    const baixaEstoque = await products.updateOne(
      { _id: productId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { session }
    );
    if (baixaEstoque.modifiedCount !== 1) throw new CheckoutError('Estoque insuficiente.');

    const debito = await users.updateOne(
      { _id: userId, walletBalance: { $gte: total } },
      { $inc: { walletBalance: -total } },
      { session }
    );
    if (debito.modifiedCount !== 1) throw new CheckoutError('Saldo insuficiente.');

    if (simularFalha) throw new Error('Falha simulada antes de gravar o pedido.');

    const pedido = {
      userId,
      shippingCity: usuario.city,
      status: 'PAID',
      items: [
        {
          productId,
          sku: produto.sku,
          category: produto.category,
          unitPrice: produto.price,
          quantity
        }
      ],
      totalAmount: total,
      createdAt: new Date()
    };
    const { insertedId } = await orders.insertOne(pedido, { session });

    await session.commitTransaction();
    return { _id: insertedId, ...pedido };
  } catch (erro) {
    if (session.inTransaction()) {
      await session.abortTransaction().catch(() => {});
    }
    throw erro;
  } finally {
    await session.endSession();
  }
}

async function main() {
  const [userId, productId, quantity] = process.argv.slice(2);

  if (!ObjectId.isValid(userId) || !ObjectId.isValid(productId) || !quantity) {
    console.error('Uso: node checkout.js <userId> <productId> <quantity>');
    process.exit(1);
  }

  const client = new MongoClient(process.env.MONGO_URI);

  try {
    await client.connect();
    const pedido = await realizarCheckout(client, {
      userId: new ObjectId(userId),
      productId: new ObjectId(productId),
      quantity: Number(quantity)
    });
    console.log('Pedido criado:', pedido);
  } catch (erro) {
    console.error('Checkout cancelado (rollback):', erro.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

if (require.main === module) main();

module.exports = { realizarCheckout, CheckoutError };
