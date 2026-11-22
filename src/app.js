const express = require('express');
const mongoose = require('mongoose');
const { Usuario, Produto, Pedido } = require('./models');

const app = express();
app.use(express.json());

const ERRO_ESTOQUE = 'Produto indisponível ou estoque insuficiente.';

// Aceita apenas número finito (ou string numérica não vazia) >= 0
function numeroNaoNegativo(valor) {
  if (typeof valor === 'string' && valor.trim() === '') return null;
  if (typeof valor !== 'number' && typeof valor !== 'string') return null;
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// 1. Cadastrar Usuário (Comprador ou Vendedor)
app.post('/usuarios', async (req, res, next) => {
  try {
    const { nome, tipo } = req.body || {};

    if (typeof nome !== 'string' || !nome.trim() || !['vendedor', 'comprador'].includes(tipo)) {
      return res.status(400).json({ erro: 'Informe nome e tipo válido (vendedor/comprador).' });
    }

    const usuario = await Usuario.create({ nome: nome.trim(), tipo });
    res.status(201).json(usuario);
  } catch (err) {
    next(err);
  }
});

// 2. Anunciar Produto (Apenas Vendedores)
app.post('/produtos', async (req, res, next) => {
  try {
    const { vendedorId, nome, preco, estoque } = req.body || {};

    const vendedor = mongoose.isValidObjectId(vendedorId)
      ? await Usuario.findOne({ _id: vendedorId, tipo: 'vendedor' })
      : null;
    if (!vendedor) {
      return res.status(403).json({ erro: 'Vendedor não encontrado ou sem permissão.' });
    }

    const precoNum = numeroNaoNegativo(preco);
    const estoqueNum = numeroNaoNegativo(estoque);
    if (typeof nome !== 'string' || !nome.trim() || precoNum === null || estoqueNum === null) {
      return res.status(400).json({
        erro: 'Informe nome, preco (número >= 0) e estoque (número >= 0).',
      });
    }

    const produto = await Produto.create({
      vendedorId: vendedor._id,
      nome: nome.trim(),
      preco: precoNum,
      estoque: estoqueNum,
    });
    res.status(201).json(produto);
  } catch (err) {
    next(err);
  }
});

// 3. Listar Vitrine (Produtos disponíveis)
app.get('/produtos', async (req, res, next) => {
  try {
    const disponiveis = await Produto.find({ estoque: { $gt: 0 } });
    res.json(disponiveis);
  } catch (err) {
    next(err);
  }
});

// 4. Realizar Compra (Apenas Compradores)
app.post('/pedidos', async (req, res, next) => {
  try {
    const { compradorId, produtoId, quantidade } = req.body || {};

    const comprador = mongoose.isValidObjectId(compradorId)
      ? await Usuario.findOne({ _id: compradorId, tipo: 'comprador' })
      : null;
    if (!comprador) {
      return res.status(403).json({ erro: 'Comprador inválido.' });
    }

    if (!Number.isInteger(quantidade) || quantidade < 1) {
      return res.status(400).json({ erro: 'Quantidade deve ser um número inteiro >= 1.' });
    }
    if (!mongoose.isValidObjectId(produtoId)) {
      return res.status(400).json({ erro: ERRO_ESTOQUE });
    }

    // Baixa de estoque atômica: só atualiza se ainda houver estoque suficiente
    const produto = await Produto.findOneAndUpdate(
      { _id: produtoId, estoque: { $gte: quantidade } },
      { $inc: { estoque: -quantidade } },
      { returnDocument: 'after' }
    );
    if (!produto) {
      return res.status(400).json({ erro: ERRO_ESTOQUE });
    }

    try {
      const pedido = await Pedido.create({
        compradorId: comprador._id,
        produtoId: produto._id,
        quantidade,
        valorTotal: produto.preco * quantidade,
      });
      res.status(201).json(pedido);
    } catch (err) {
      // Falhou ao gravar o pedido: devolve o estoque
      await Produto.updateOne({ _id: produto._id }, { $inc: { estoque: quantidade } });
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

// JSON malformado e erros inesperados
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido.' });
  }
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

module.exports = app;
