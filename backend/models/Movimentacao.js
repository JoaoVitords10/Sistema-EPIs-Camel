const mongoose = require('mongoose');

const movimentacaoSchema = new mongoose.Schema({
    funcionarioId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true
    },
    tecnicoId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true
    },
    epiId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'EPI',
        required: true
    },
    tipo: {
        type: String,
        enum: ['ENTREGA', 'DEVOLUCAO'],
        required: true
    },
    quantidade: { type: Number, required: true, min: 1 },
    observacao: { type: String },
    dataHora: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Movimentacao', movimentacaoSchema);