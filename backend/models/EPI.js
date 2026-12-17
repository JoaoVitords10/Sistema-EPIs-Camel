const mongoose = require('mongoose');

const epiSchema = new mongoose.Schema({
    codigo: { type: String, unique: true }, // Sequencial único de 1 a 1000
    nome: { type: String, required: true },
    ca: { type: String, required: true, unique: true }, // C.A. = Certificado de Aprovação
    quantidadeEstoque: { type: Number, required: true, default: 0 },
    validade: { type: Date },
    ativo: {
        type: Boolean,
        default: true // true = ativo | false = inativo (código fica reservado)
    }
}, { timestamps: true });

module.exports = mongoose.model('EPI', epiSchema);