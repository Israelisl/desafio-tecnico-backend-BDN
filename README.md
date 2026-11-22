# Marketplace – Desafio Técnico Back-End (MongoDB) – Parte 1

**Aluno:** _preencha seu nome_ — **Turma:** _preencha sua turma_

API simples de marketplace (vendedores, produtos e pedidos) com Node.js, Express e MongoDB (Mongoose).

## Instalação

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

## Como testar

```bash
npm test
```

Os testes usam o banco `marketplace_teste` (mesmo cluster) e limpam as coleções ao final. O banco `marketplace` nunca é tocado.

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
  -d '{"vendedorId":"<id_vendedor>","nome":"Camiseta","preco":50,"estoque":10}'
```

**GET /produtos** – lista só produtos com estoque > 0

```bash
curl http://localhost:3000/produtos
```

**POST /pedidos** – apenas comprador (403 caso contrário); `quantidade` inteira >= 1; calcula `valorTotal` e desconta o estoque de forma atômica (400 se não houver estoque suficiente)

```bash
curl -X POST http://localhost:3000/pedidos -H "Content-Type: application/json" \
  -d '{"compradorId":"<id_comprador>","produtoId":"<id_produto>","quantidade":2}'
```
