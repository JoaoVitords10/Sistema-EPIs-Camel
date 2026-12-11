const mongoose = require('mongoose');

const epiSchema = new mongoose.Schema({
    codigo: {type: String, unique: true},
    nome: {type: String, required: true}, 
    ca: {type: String, required: true, unique: true},  // C.A. = Certificado de Aprovação
    quantidadeEstoque: {type: Number, required: true, default: 0 },
    validade: {type: Date},}, {timestamps: true});

    module.exports = mongoose.model('EPI', epiSchema);