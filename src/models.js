const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
  nome: { type: String, required: true, trim: true },
  tipo: { type: String, required: true, enum: ['vendedor', 'comprador'] },
});

const produtoSchema = new mongoose.Schema({
  vendedorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  nome: { type: String, required: true, trim: true },
  preco: { type: Number, required: true, min: 0 },
  estoque: { type: Number, required: true, min: 0 },
});

const pedidoSchema = new mongoose.Schema({
  compradorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  produtoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Produto', required: true },
  quantidade: { type: Number, required: true, min: 1 },
  valorTotal: { type: Number, required: true, min: 0 },
  data: { type: Date, default: Date.now },
});

const Usuario = mongoose.model('Usuario', usuarioSchema);
const Produto = mongoose.model('Produto', produtoSchema);
const Pedido = mongoose.model('Pedido', pedidoSchema);

module.exports = { Usuario, Produto, Pedido };
