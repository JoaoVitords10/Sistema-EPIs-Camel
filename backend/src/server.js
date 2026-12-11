require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const apiRoutes = require('../routes/apiRoutes');

const app = express();

    // Middlewares globais
    app.use(cors()); // Libera o Frontend (HTML/JS/React) para acessar essa API
    app.use(express.json());  // Permite que o servidor entenda dados enviados em JSON

    // Conexão com o MongoDB 
    mongoose.connect(process.env.MONGODB_URI)
        .then(() => console.log('Conectado ao MongoDB - Sistema de EPI Camel'))
        .catch((err) => console.error('Error ao conectar no MongoDB:', err));

    // Prefixo das rotas (todas começarão com /api, ex: http://localhost:3000/api/epis)
    app.use('/api', apiRoutes);

    // Rota de teste rápido
    app.get('/', (req, res) => {
        res.send('API do sistema de EPIs Camel está rodando!');
    });

    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Servidor rodando na porta ${PORT}`);
    });