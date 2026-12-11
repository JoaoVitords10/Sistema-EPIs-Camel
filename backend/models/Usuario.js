const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
    nome: {type: String, required: true},
    matricula: {type: String, unique: true},
    setor: {type: String, required: true},
    cargo: {type: String,
    enum: ['FUNCIONARIO', 'TECNICO'],
    default: 'FUNCIONARIO'},
        senha: {type: String} // Obrigatória apenas se cargo === 'TECNICO'
}, {timestamps: true});

module.exports = mongoose.model('Usuario', usuarioSchema);