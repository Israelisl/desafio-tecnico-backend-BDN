require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');

const PORT = process.env.PORT || 3000;

async function iniciar() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI não definida. Crie o arquivo .env a partir do .env.example.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Conectado ao MongoDB.');
  app.listen(PORT, () => {
    console.log(`Marketplace rodando em http://localhost:${PORT}`);
  });
}

iniciar().catch((err) => {
  console.error('Falha ao iniciar:', err.message);
  process.exit(1);
});
