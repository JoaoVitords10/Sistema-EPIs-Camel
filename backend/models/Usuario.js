const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
    nome: {type: String, required: true},
    matricula: {type: String, required: true, unique: true},  // Ex: "0" (Admin) ou "00001", "00002"...
    funcao: {type: String, default: 'Operacional'},
    setor: {type: String, required: true},
    cargo: {type: String,
    enum: ['FUNCIONARIO', 'TECNICO'],
    default: 'FUNCIONARIO'},
        senha: {type: String} // Obrigatória apenas se cargo === 'TECNICO'
}, {timestamps: true});

module.exports = mongoose.model('Usuario', usuarioSchema);