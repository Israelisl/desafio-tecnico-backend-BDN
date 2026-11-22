# Marketplace – Desafio Técnico Back-End (MongoDB) – Parte 1

**Aluno:** Israel Lemes — **Turma:** 3DSM - FATEC Jacareí

API simples de marketplace (vendedores, produtos e pedidos) com Node.js, Express e MongoDB (Mongoose).

## Estrutura

O projeto é monolítico: todo o código (conexão, modelos e rotas) está em um único arquivo, o [index.js](index.js).
Os scripts `checkout.js` e `testar.js` usam o driver `mongodb` e leem a conexão de `process.env.MONGO_URI`.

## Instalação (resumo)

```bash
npm install
```

## Configuração

Copie o exemplo e preencha com a sua string de conexão do MongoDB Atlas:

```bash
cp .env.example .env      # no Windows (PowerShell): Copy-Item .env.example .env
```

```
MONGO_URI="mongodb+srv://USUARIO:SENHA@SEU-CLUSTER.mongodb.net/marketplace"
```

O arquivo `.env` não é versionado (está no `.gitignore`).

## Como rodar

```bash
npm start      # servidor em http://localhost:3000
npm run dev    # com reinício automático (node --watch)
```

## Endpoints

Os ids são `ObjectId` do MongoDB (substitua os valores `<...>` pelos ids retornados).

**POST /usuarios** – `tipo`: `vendedor` ou `comprador`

```bash
curl -X POST http://localhost:3000/usuarios -H "Content-Type: application/json" \
  -d '{"nome":"Loja do João","tipo":"vendedor"}'
```

**POST /produtos** – apenas vendedor (403 caso contrário)

```bash
curl -X POST http://localhost:3000/produtos -H "Content-Type: application/json" \
  -d '{"vendedorId":"<id_vendedor>","nome":"Camiseta","preco":250,"estoque":5}'
```

**GET /produtos** – lista só produtos com estoque > 0, com o nome do vendedor

```bash
curl http://localhost:3000/produtos
```

**POST /pedidos** – apenas comprador (403 caso contrário); calcula `valorTotal` e desconta o estoque (400 se não houver estoque suficiente)

```bash
curl -X POST http://localhost:3000/pedidos -H "Content-Type: application/json" \
  -d '{"compradorId":"<id_comprador>","produtoId":"<id_produto>","quantidade":2}'
```

## Parte 4 – Seed e transações ACID

> **Atenção:** o seed (`seed-marketplace/seed.js`) executa `dropDatabase` e **recria** o banco `marketplace_seed`
> (1.000 produtos, 5.000 usuários e 100.000 pedidos). Ele **nunca** usa o banco `marketplace` da API.
> Transações exigem MongoDB em **replica set** (o MongoDB Atlas já é). Um MongoDB local sem replica set não funciona.

Todos os comandos abaixo são executados na raiz do projeto, com o `.env` configurado e `npm install` já executado.

**1. Popular o banco `marketplace_seed`**

```bash
node --env-file=.env seed-marketplace/seed.js
```

**2. Testes das transações** (usa o banco próprio `marketplace_tx_teste`, que é apagado ao final)

```bash
node testar.js
```

Cobre: compra válida, estoque insuficiente, saldo insuficiente, produto e usuário inexistentes, quantidade inválida
e falha no meio do processo (rollback com `abortTransaction`).

**3. Checkout transacional** (`checkout.js` – usa os dados do `marketplace_seed`, por isso o passo 1 vem antes)

```bash
node checkout.js <userId> <productId> <quantity>
```

Para obter ids de exemplo, no `mongosh`:

```js
use marketplace_seed
db.users.findOne()
db.products.findOne({ stock: { $gt: 5 } })
```

O checkout verifica estoque e saldo, debita ambos com `$inc` e insere o pedido com status `PAID`.
Se qualquer etapa falhar, a transação sofre rollback e nenhum saldo ou estoque é alterado.
