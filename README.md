# Marketplace – Desafio Técnico Back-End (MongoDB) – Parte 1

**Aluno:** Israel Lemes — **Turma:** 3DSM - FATEC Jacareí

API simples de marketplace (vendedores, produtos e pedidos) com Node.js, Express e MongoDB (Mongoose).

## Estrutura

O projeto é monolítico: todo o código (conexão, modelos e rotas) está em um único arquivo, o [index.js](index.js).
Os scripts `checkout.js` e `testar.js` usam o driver `mongodb` e leem a conexão de `process.env.MONGO_URI`.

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
