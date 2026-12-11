const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const EPI = require('../models/EPI');
const Usuario = require('../models/Usuario');
const Movimentacao = require('../models/Movimentacao');

// MIDDLEWARE DE SEGURANÇA (Verifica se o Técnico está logado) //

    function verificarToken(req, res, next){
        const authHeader = req.headers['authorization'];  
        const token = authHeader && authHeader.split(' ')[1];  // Separa "Bearer <TOKEN>" pelo espaço e pega a segunda parte
        if (!token) return res.status(401).json({ erro: 'Acesso negado. Faça login.'});

        jwt.verify(token, process.env.JWT_SECRET, (err, UsuarioDecodificado) => {
            if (err) { 
                return res.status(403).json({ erro: 'Token Inválido ou Expirado.'});
            }
            req.Usuario = UsuarioDecodificado;  // Salva os dados do técnico logado dentro da requisição para usarmos depois
            next(); // Autoriza a entrada na rota
        });
    };
// AUTENTICAÇÃO (Cadastro de Técnico e Login)

    // Rota para criar o primeiro técnico (ou novos técnicos)
    router.post('/auth/registrar-tecnico', async (req, res) => {
        try {
            const {nome, matricula, setor, senha} = req.body;
            if (!senha) return res.status(400).json({ erro: 'Senha é obrigatória para técnico.'});

            const salt = await bcrypt.genSalt(10);
            const SenhaHash = await bcrypt.hash(senha, salt);

            const novoTecnico = await Usuario.create({
                nome,
                matricula,
                setor,
                cargo: 'TECNICO',
                senha: SenhaHash
            });

            res.status(201).json({ mensagem: 'Técnico cadastrado com sucesso!',  id: novoTecnico._id});
        } catch (error) {
            res.status(400).json({ erro: 'Error ao cadastrar técnico' + error.message });
          }
    });

    //Rota de Login
    router.post('/auth/login', async (req, res) => {
        try {
            const { matricula, senha } = req.body;
            const tecnico = await Usuario.findOne({ matricula, cargo: 'TECNICO'});
             if (!tecnico){
                return res.status(404).json({ erro: 'Técnico não encontrado' });
             }
             const senhaValida = await bcrypt.compare(senha, tecnico.senha);
             if (!senhaValida) {
                return res.status(401).json({ erro: 'Senha incorreta.'});
             }
    // Gera um crachá digital válido por 10 horas (turno de trabalho)
    const token = jwt.sign(
        { id: tecnico._id, nome: tecnico.nome },
        process.env.JWT_SECRET,
        { expiresIn: '10h'}
    );

        res.json({ token, tecnico: {id: tecnico._id, nome: tecnico.nome, matricula: tecnico.matricula} });
        } catch (error){
            res.status(500).json({ erro: 'Erro interno no login'});
        }
    });

    // ROTA: REDEFINIR / TROCAR SENHA (Esqueceu a senha)
    router.post('/auth/redefinir-senha', async(req, res) => {
        try {
            const {matricula, setor, novaSenha} = req.body;

            if (!matricula || !setor || !novaSenha) {
                return res.status(400).json({ erro: 'Preencha matrícula, setor e a nova senha.'});
            }

           // Busca o técnico validando matrícula e setor (case-insensitive no setor)
            const tecnico = await Usuario.findOne({
                matricula: matricula.trim(),
                setor: { $regex: new RegExp(`^${setor.trim()}$`, 'i')},
                cargo: 'TECNICO'
            });

            if (!tecnico) {
                return res.status(404).json({ erro: 'Técnico não encontrado'});
            }

            // Criptografa a nova senha antes de salvar no MongoDB
            const salt = await bcrypt.genSalt(10);
            tecnico.senha = await bcrypt.hash(novaSenha, salt);
            await tecnico.save();

            res.json({ mensagem: 'Senha alterada com Sucesso! Redirecionando para o login...'});
        } catch  (error) {
            res.status(500).json({ erro: 'Erro ao redefinir senha:' +  error.message});
        }
    });

    //GESTÃO DE FUNCIONÁRIOS (Protegido por Token)
    router.post('/funcionarios', verificarToken, async (req, res) => {
        try { 
            const {nome, matricula, setor } = req.body;
            const funcionario = await Usuario.create({
                nome,
                matricula,
                setor,
                cargo: 'FUNCIONARIO'
            });
            res.status(201).json(funcionario);
        } catch (error) {
            res.status(400).json({ erro: 'Error ao cadastrar funcionário (verifique se a matrícula já existe).'});
        }
    });

    router.get('/funcionarios', verificarToken, async (req, res) => {
        try {
            // Lista todos os usuários (funcionários e técnicos) ordenados por nome
            const lista = await Usuario.find().select('-senha').sort({ nome: 1});
            res.json(lista);
        }  catch (error) {
            res.status(500).json({ erro: 'Error ao buscar funcionários.' });
        }
    });

    //GESTÃO DE ESTOQUE DE EPIs (Protegido por Token)
    router.post('/epis', verificarToken, async (req, res) => {
    try {
        const { nome, ca, quantidadeEstoque, validade } = req.body;
        const novoEpi = await EPI.create({ nome, ca, quantidadeEstoque, validade });
        res.status(201).json(novoEpi);
    } catch (error) {
        res.status(400).json({ erro: 'Erro ao cadastrar EPI: ' + error.message });
    }
});

    router.get('/epis', verificarToken, async (req, res) => {
        try {
            const epis = await EPI.find().sort({ nome: 1 });
            res.json(epis);
        } catch (error) {
            res.status(500).json({ erro: 'Erro ao listar EPIs.' });
        }
    });

    // Rota para repor estoque quando chega compra nova na Camel
    router.patch('/epis/:id/repor', verificarToken, async (req, res) => {
        try {
            const { quantidadeAdicional } = req.body;
            const epi = await EPI.findByIdAndUpdate(
                req.params.id,
                { $inc: { quantidadeEstoque: Number(quantidadeAdicional) } }, // $inc soma ao valor atual
                { new: true }
            );
            res.json(epi);
        } catch (error) {
            res.status(400).json({ erro: 'Erro ao atualizar estoque.' });
        }
    });


    //MOVIMENTAÇÃO: ENTREGA E DEVOLUÇÃO (Atualiza o estoque automaticamente)
    router.post('/movimentacoes', verificarToken, async (req, res) => {
        try { 
            const{ funcionarioId, epiId, tipo, quantidade, observacao } = req.body;
            const qtd = Number(quantidade);

            const epi = await EPI.findById(epiId);
            if (!epi) return res.status(404).json({ erro: 'EPI não encontrado.'});

            if (tipo === 'ENTREGA') {
                if (epi.quantidadeEstoque < qtd){
                    return res.status(400).json({
                        erro: `Estoque insuficiente! Disponível: ${epi.quantidadeEstoque}`
                     });
                }
                epi.quantidadeEstoque -= qtd;
            } else if (tipo === 'DEVOLUCAO') {
                epi.quantidadeEstoque += qtd;
            } else { 
                return res.status(400).json({ erro: 'Tipo inválido. Use ENTREGA ou DEVOLUCAO.' });
            }

            // Salva o novo saldo no estoque
            await epi.save();

            // Registra o histórico usando o ID do técnico que veio do Token
            const movimentacao = await Movimentacao.create({
                funcionarioId,
                tecnicoId: req.Usuario.id,
                epiId,
                tipo,
                quantidade: qtd,
                observacao
            });

            res.status(201).json({ mensagem: 'Movimentação registrada!', movimentacao});
        } catch (error) {
            res.status(400).json({ erro: 'Erro ao registrar movimentação' + error.message});
        }
    });

    //RELATÓRIO MENSAL COMPLETO (Para não dar fumo no fim do mês)
    router.get('/relatorios', verificarToken, async (req, res) => {
        try{
            // Recebe mes=ano=2026 na URL. Se não enviar, pega o mês e ano atuais.
            const hoje = new Date();
            const mes = parseInt(req.query.mes) || (hoje.getMonth() + 1);
            const ano = parseInt(req.query.ano) || hoje.getFullYear();

            // Cria o intervalo exato do primeiro ao último segundo do mês
            const dataInicio = new Date(ano, mes - 1, 1, 0, 0, 0);
            const dataFim = new Date(ano, mes, 0, 23, 59, 59);

            const relatorio = await Movimentacao.find({
                dataHora: { $gte: dataInicio, $lte: dataFim }
            })
            .populate('funcionarioId', 'nome matricula setor') // Puxa dados do funcionário
            .populate('epiId', 'nome ca') // Puxa dados do EPI
            .populate('tecnicoId', 'nome')  // Puxa quem entregou
            .sort({ dataHora: -1 }); // Mais recentes primeiro

            res.json(relatorio);
         } catch (error) {
            res.status(500).json({ erro: 'Error ao gerar relatórios' + error.message });
         }
    });

    module.exports = router;