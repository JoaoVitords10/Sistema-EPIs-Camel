const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema({
    nome: { type: String, required: true },
    matricula: { type: String, required: true, unique: true }, // Ex: "0" (Admin) ou "1", "2"... até "10000"
    funcao: { type: String, default: 'OPERACIONAL' },
    setor: { type: String, required: true },
    cargo: {
        type: String,
        enum: ['ADMIN', 'FUNCIONARIO', 'TECNICO'],
        default: 'FUNCIONARIO'
    },
    senha: { type: String }, // Criada no Primeiro Acesso (apenas se acessoSistema === true)
    acessoSistema: {
        type: Boolean,
        default: false
    },
    ativo: {
        type: Boolean,
        default: true // true = ativo | false = inativo (matrícula fica reservada)
    },
    permissoes: {
        movimentacao: { type: Boolean, default: false },
        estoque: { type: Boolean, default: false },
        funcionarios: { type: Boolean, default: false },
        relatorio: { type: Boolean, default: false }
    }
}, { timestamps: true });

module.exports = mongoose.model('Usuario', usuarioSchema);