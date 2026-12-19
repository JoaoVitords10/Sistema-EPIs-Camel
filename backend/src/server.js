require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const apiRoutes = require('../routes/apiRoutes');

const app = express();

// Middlewares globais
app.use(cors({
    origin: [
        'https://sistema-epis-camel-1.onrender.com',
        'http://localhost:5500'
    ]
}));
app.use(express.json());

// Conexão com o MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Conectado ao MongoDB - Sistema de EPI Camel'))
    .catch((err) => console.error('Erro ao conectar no MongoDB:', err));

// Prefixo das rotas
app.use('/api', apiRoutes);

// Rota de teste rápido
app.get('/', (req, res) => {
    res.send('API do sistema de EPIs Camel está rodando!');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});