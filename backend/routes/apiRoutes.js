const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const EPI = require('../models/EPI');
const Usuario = require('../models/Usuario');
const Movimentacao = require('../models/Movimentacao');

// ============================================================================
// 1. MIDDLEWARES DE SEGURANÇA (AUTENTICAÇÃO E PERMISSÃO DE ADMIN)
// ============================================================================
function verificarToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ erro: 'Acesso negado. Faça login.' });

    jwt.verify(token, process.env.JWT_SECRET, (err, UsuarioDecodificado) => {
        if (err) {
            return res.status(403).json({ erro: 'Token Inválido ou Expirado.' });
        }
        req.Usuario = UsuarioDecodificado;
        next();
    });
}

function verificarAdmin(req, res, next) {
    const isAdmin = req.Usuario && (
        req.Usuario.cargo === 'ADMIN' ||
        req.Usuario.isAdmin === true ||
        String(req.Usuario.matricula || '').trim() === '0' ||
        String(req.Usuario.matricula || '').trim().toUpperCase() === 'ADMIN'
    );

    if (!isAdmin) {
        return res.status(403).json({ erro: 'ACESSO RESTRITO AO ADMINISTRADOR DO SISTEMA.' });
    }
    next();
}

function checarSeAdmin(usuario) {
    const mat = String(usuario.matricula || '').trim().toUpperCase();
    return usuario.cargo === 'ADMIN' || mat === '0' || mat === 'ADMIN';
}

function montarPermissoesRetorno(usuario) {
    const isAdmin = checarSeAdmin(usuario);
    if (isAdmin) {
        return {
            movimentacao: true,
            estoque: true,
            funcionarios: true,
            relatorio: true,
            perfilAcesso: true
        };
    }

    return {
        movimentacao: Boolean(usuario.permissoes?.movimentacao),
        estoque: Boolean(usuario.permissoes?.estoque),
        funcionarios: Boolean(usuario.permissoes?.funcionarios),
        relatorio: Boolean(usuario.permissoes?.relatorio),
        perfilAcesso: false
    };
}

// ============================================================================
// FUNÇÕES AUXILIARES: SEQUENCIAL DE EPI (1..1000) E MATRÍCULA FUNC. (1..10000)
// ============================================================================
async function gerarProximoSequencialEpi() {
    const epis = await EPI.find({}, { codigo: 1 });
    let maiorNumero = 0;

    epis.forEach(item => {
        if (item.codigo && /^\d+$/.test(String(item.codigo).trim())) {
            const num = parseInt(String(item.codigo).trim(), 10);
            if (num > maiorNumero) maiorNumero = num;
        }
    });

    const proximo = maiorNumero + 1;
    if (proximo > 1000) {
        throw new Error('LIMITE MÁXIMO DE 1.000 EPIS CADASTRADOS ATINGIDO.');
    }

    return String(proximo); // Retorna "1", "2", "3" ... "1000"
}

// Gera matrícula numérica única de 1 a 10.000 (NUNCA reutiliza matrícula de inativo)
async function gerarMatriculaFuncionario() {
    const usuarios = await Usuario.find({}, { matricula: 1 });
    let maiorNumero = 0;

    usuarios.forEach(u => {
        if (u.matricula && /^\d+$/.test(String(u.matricula).trim())) {
            const num = parseInt(String(u.matricula).trim(), 10);
            if (num > maiorNumero) maiorNumero = num;
        }
    });

    const proximo = maiorNumero + 1;
    if (proximo > 10000) {
        throw new Error('LIMITE MÁXIMO DE 10.000 MATRÍCULAS ATINGIDO.');
    }

    return String(proximo);
}

// ============================================================================
// 2. AUTENTICAÇÃO (Cadastro de Técnico, Login, Primeiro Acesso e Redefinição)
// ============================================================================
router.post('/auth/registrar-tecnico', async (req, res) => {
    try {
        const { nome, matricula, setor, senha } = req.body;
        if (!senha) return res.status(400).json({ erro: 'Senha é obrigatória para técnico.' });

        const salt = await bcrypt.genSalt(10);
        const SenhaHash = await bcrypt.hash(senha, salt);

        const novoTecnico = await Usuario.create({
            nome,
            matricula,
            setor,
            cargo: 'TECNICO',
            acessoSistema: true,
            ativo: true,
            senha: SenhaHash,
            permissoes: {
                movimentacao: true,
                estoque: true,
                funcionarios: true,
                relatorio: true
            }
        });

        res.status(201).json({ mensagem: 'Técnico cadastrado com sucesso!', id: novoTecnico._id });
    } catch (error) {
        res.status(400).json({ erro: 'Erro ao cadastrar técnico: ' + error.message });
    }
});

router.post('/auth/login', async (req, res) => {
    try {
        const { matricula, senha } = req.body;
        const user = await Usuario.findOne({ matricula: matricula.trim() });

        if (!user) {
            return res.status(404).json({ erro: 'Matrícula não encontrada.' });
        }

        const isAdmin = checarSeAdmin(user);

        // Bloqueia login se o cadastro estiver INATIVO
        if (!isAdmin && user.ativo === false) {
            return res.status(403).json({
                erro: 'SEU CADASTRO ESTÁ INATIVO. PROCURE O ADMINISTRADOR.'
            });
        }

        // Bloqueia acesso se o ADMIN não liberou "Acesso ao Sistema = SIM"
        if (!isAdmin && !user.acessoSistema) {
            return res.status(403).json({
                erro: 'ACESSO NEGADO. SOLICITE AO ADMINISTRADOR A LIBERAÇÃO DO SEU ACESSO AO SISTEMA.'
            });
        }

        if (!user.senha) {
            return res.status(401).json({ erro: 'Primeiro acesso pendente! Clique na aba "Primeiro Acesso" para criar sua senha.' });
        }

        const senhaValida = await bcrypt.compare(senha, user.senha);
        if (!senhaValida) {
            return res.status(401).json({ erro: 'Senha incorreta.' });
        }

        const token = jwt.sign(
            {
                id: user._id,
                nome: user.nome,
                matricula: user.matricula,
                cargo: isAdmin ? 'ADMIN' : user.cargo,
                isAdmin
            },
            process.env.JWT_SECRET,
            { expiresIn: '10h' }
        );

        res.json({
            token,
            tecnico: {
                id: user._id,
                nome: user.nome,
                matricula: user.matricula,
                cargo: isAdmin ? 'ADMIN' : user.cargo,
                isAdmin,
                permissoes: montarPermissoesRetorno(user)
            }
        });
    } catch (error) {
        res.status(500).json({ erro: 'Erro interno no login' });
    }
});

// PRIMEIRO ACESSO DO TÉCNICO (Valida se está ativo e se o ADMIN liberou acesso)
router.post('/auth/primeiro-acesso', async (req, res) => {
    try {
        const { matricula, setor, novaSenha } = req.body;

        if (!matricula || !setor || !novaSenha) {
            return res.status(400).json({ erro: 'Preencha sua matrícula, setor e a senha desejada.' });
        }

        const user = await Usuario.findOne({
            matricula: matricula.trim(),
            setor: { $regex: new RegExp(`^${setor.trim()}$`, 'i') }
        });

        if (!user) {
            return res.status(404).json({
                erro: 'Matrícula ou setor não encontrados. Confira os dados e tente novamente.'
            });
        }

        const isAdmin = checarSeAdmin(user);

        if (!isAdmin && user.ativo === false) {
            return res.status(403).json({
                erro: 'SEU CADASTRO ESTÁ INATIVO. PROCURE O ADMINISTRADOR.'
            });
        }

        // Trava de segurança: nega criação de senha se acessoSistema for false
        if (!isAdmin && !user.acessoSistema) {
            return res.status(403).json({
                erro: 'ACESSO NEGADO. SEU USUÁRIO NÃO ESTÁ AUTORIZADO A CRIAR SENHA. SOLICITE LIBERAÇÃO AO ADMIN.'
            });
        }

        if (user.senha) {
            return res.status(400).json({
                erro: 'Este usuário já realizou o primeiro acesso! Use a aba "Entrar" ou "Esqueceu a senha?".'
            });
        }

        const salt = await bcrypt.genSalt(10);
        user.senha = await bcrypt.hash(novaSenha, salt);
        await user.save();

        const token = jwt.sign(
            {
                id: user._id,
                nome: user.nome,
                matricula: user.matricula,
                cargo: isAdmin ? 'ADMIN' : user.cargo,
                isAdmin
            },
            process.env.JWT_SECRET,
            { expiresIn: '10h' }
        );

        res.status(201).json({
            mensagem: `Bem-vindo(a), ${user.nome}! Senha cadastrada e acesso liberado.`,
            token,
            tecnico: {
                id: user._id,
                nome: user.nome,
                matricula: user.matricula,
                cargo: isAdmin ? 'ADMIN' : user.cargo,
                isAdmin,
                permissoes: montarPermissoesRetorno(user)
            }
        });
    } catch (error) {
        res.status(500).json({ erro: 'Erro ao validar primeiro acesso: ' + error.message });
    }
});

router.post('/auth/redefinir-senha', async (req, res) => {
    try {
        const { matricula, setor, novaSenha } = req.body;

        if (!matricula || !setor || !novaSenha) {
            return res.status(400).json({ erro: 'Preencha matrícula, setor e a nova senha.' });
        }

        const user = await Usuario.findOne({
            matricula: matricula.trim(),
            setor: { $regex: new RegExp(`^${setor.trim()}$`, 'i') }
        });

        if (!user) {
            return res.status(404).json({ erro: 'Usuário não encontrado.' });
        }

        const isAdmin = checarSeAdmin(user);

        if (!isAdmin && user.ativo === false) {
            return res.status(403).json({
                erro: 'SEU CADASTRO ESTÁ INATIVO. PROCURE O ADMINISTRADOR.'
            });
        }

        if (!isAdmin && !user.acessoSistema) {
            return res.status(403).json({
                erro: 'ACESSO NEGADO. SOLICITE AO ADMINISTRADOR A LIBERAÇÃO DO SEU ACESSO.'
            });
        }

        const salt = await bcrypt.genSalt(10);
        user.senha = await bcrypt.hash(novaSenha, salt);
        await user.save();

        res.json({ mensagem: 'Senha alterada com Sucesso! Redirecionando para o login...' });
    } catch (error) {
        res.status(500).json({ erro: 'Erro ao redefinir senha: ' + error.message });
    }
});

// ROTA EXCLUSIVA DO ADMIN: Atualizar próprio Nome e/ou Senha sem deslogar
router.patch('/auth/meu-perfil', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { novoNome, novaSenha } = req.body;
        const user = await Usuario.findById(req.Usuario.id);

        if (!user) {
            return res.status(404).json({ erro: 'Usuário ADMIN não encontrado.' });
        }

        let alterou = false;

        if (novoNome && novoNome.trim()) {
            user.nome = novoNome.trim().toUpperCase();
            alterou = true;
        }

        if (novaSenha && novaSenha.trim()) {
            if (novaSenha.trim().length < 4) {
                return res.status(400).json({ erro: 'A nova senha deve ter no mínimo 4 caracteres.' });
            }
            const salt = await bcrypt.genSalt(10);
            user.senha = await bcrypt.hash(novaSenha.trim(), salt);
            alterou = true;
        }

        if (!alterou) {
            return res.status(400).json({ erro: 'Informe um novo nome ou uma nova senha para salvar.' });
        }

        await user.save();

        // Gera novo token mantendo a sessão ativa com o nome atualizado
        const novoToken = jwt.sign(
            {
                id: user._id,
                nome: user.nome,
                matricula: user.matricula,
                cargo: 'ADMIN',
                isAdmin: true
            },
            process.env.JWT_SECRET,
            { expiresIn: '10h' }
        );

        res.json({
            mensagem: 'Perfil atualizado com sucesso!',
            token: novoToken,
            tecnico: {
                id: user._id,
                nome: user.nome,
                matricula: user.matricula,
                cargo: 'ADMIN',
                isAdmin: true,
                permissoes: montarPermissoesRetorno(user)
            }
        });
    } catch (error) {
        res.status(500).json({ erro: 'Erro ao atualizar perfil: ' + error.message });
    }
});

// ============================================================================
// 3. GESTÃO DE FUNCIONÁRIOS E PERFIL DE ACESSO
// ============================================================================
router.post('/funcionarios', verificarToken, async (req, res) => {
    try {
        const { nome, funcao, setor } = req.body;
        if (!nome || !funcao || !setor) {
            return res.status(400).json({ erro: 'Preencha Nome, Função e Setor.' });
        }

        const novaMatricula = await gerarMatriculaFuncionario();

        // Todo colaborador nasce como FUNCIONARIO ativo, sem acesso ao sistema até o ADMIN liberar na aba Perfil de Acesso
        const funcionario = await Usuario.create({
            nome: nome.trim().toUpperCase(),
            matricula: novaMatricula,
            funcao: funcao.trim().toUpperCase(),
            setor: setor.trim().toUpperCase(),
            cargo: 'FUNCIONARIO',
            acessoSistema: false,
            ativo: true,
            permissoes: {
                movimentacao: false,
                estoque: false,
                funcionarios: false,
                relatorio: false
            }
        });

        res.status(201).json({
            mensagem: `Cadastro realizado com matrícula ${novaMatricula}! (Para liberar acesso ao sistema, utilize a aba Perfil de Acesso)`,
            funcionario
        });
    } catch (error) {
        res.status(400).json({ erro: 'Erro ao cadastrar funcionário: ' + error.message });
    }
});

router.get('/funcionarios', verificarToken, async (req, res) => {
    try {
        const lista = await Usuario.find().select('-senha');
        // Ordena numericamente (0 primeiro, depois 1, 2, 3... até 10000)
        lista.sort((a, b) => {
            const numA = a.matricula && /^\d+$/.test(a.matricula.trim()) ? parseInt(a.matricula.trim(), 10) : 99999;
            const numB = b.matricula && /^\d+$/.test(b.matricula.trim()) ? parseInt(b.matricula.trim(), 10) : 99999;
            return numA - numB;
        });
        res.json(lista);
    } catch (error) {
        res.status(500).json({ erro: 'Erro ao buscar funcionários.' });
    }
});

// ROTA EXCLUSIVA DO ADMIN: Atualizar Perfil de Acesso e Permissões de Abas (SIM / NÃO)
router.patch('/funcionarios/:id/permissoes', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { acessoSistema, permissoes } = req.body;
        const usuario = await Usuario.findById(req.params.id);

        if (!usuario) {
            return res.status(404).json({ erro: 'COLABORADOR NÃO ENCONTRADO.' });
        }

        if (checarSeAdmin(usuario)) {
            return res.status(400).json({ erro: 'NÃO É PERMITIDO ALTERAR AS PERMISSÕES DO ADMIN PRINCIPAL.' });
        }

        usuario.acessoSistema = Boolean(acessoSistema);
        usuario.cargo = usuario.acessoSistema ? 'TECNICO' : 'FUNCIONARIO';

        if (usuario.acessoSistema && permissoes) {
            usuario.permissoes = {
                movimentacao: Boolean(permissoes.movimentacao),
                estoque: Boolean(permissoes.estoque),
                funcionarios: Boolean(permissoes.funcionarios),
                relatorio: Boolean(permissoes.relatorio)
            };
        } else {
            // Se acesso ao sistema for NÃO, revoga todas as abas automaticamente
            usuario.permissoes = {
                movimentacao: false,
                estoque: false,
                funcionarios: false,
                relatorio: false
            };
        }

        await usuario.save();

        res.json({
            mensagem: `PERMISSÕES DE "${usuario.nome}" ATUALIZADAS COM SUCESSO!`,
            funcionario: usuario
        });
    } catch (error) {
        res.status(500).json({ erro: 'ERRO AO ATUALIZAR PERMISSÕES: ' + error.message });
    }
});

// INATIVAR / REATIVAR FUNCIONÁRIO (PRESERVA MATRÍCULA E HISTÓRICO)
router.patch('/funcionarios/:id/status', verificarToken, async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) {
            return res.status(404).json({ erro: 'FUNCIONÁRIO NÃO ENCONTRADO.' });
        }

        if (checarSeAdmin(usuario)) {
            return res.status(403).json({ erro: 'O USUÁRIO ADMIN NÃO PODE SER INATIVADO.' });
        }

        const novoStatus = usuario.ativo === false ? true : false;
        usuario.ativo = novoStatus;

        // Se inativar, bloqueia temporariamente o login no sistema também
        if (!novoStatus) {
            usuario.acessoSistema = false;
        }

        await usuario.save();

        res.json({
            mensagem: `COLABORADOR "${usuario.nome}" (MATRÍCULA ${usuario.matricula}) ${novoStatus ? 'REATIVADO' : 'INATIVADO'} COM SUCESSO!`,
            funcionario: usuario
        });
    } catch (error) {
        res.status(500).json({ erro: 'ERRO AO ALTERAR STATUS DO FUNCIONÁRIO: ' + error.message });
    }
});

// Rota para remover funcionário ou revogar acesso (com proteção para matrícula 0 / ADMIN)
// EXCLUIR FUNCIONÁRIO DEFINITIVAMENTE (EXCLUSIVO ADMIN)
router.delete('/funcionarios/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const func = await Usuario.findById(req.params.id);
        if (!func) {
            return res.status(404).json({ erro: 'Funcionário não encontrado.' });
        }

        // Protege o cadastro do ADMIN contra exclusão
        if (func.matricula === '0' || String(func.matricula || '').toUpperCase() === 'ADMIN') {
            return res.status(403).json({ erro: 'O usuário ADMIN não pode ser excluído.' });
        }

        await Usuario.findByIdAndDelete(req.params.id);
        res.json({ mensagem: `Cadastro de "${func.nome}" excluído definitivamente!` });
    } catch (error) {
        console.error('Erro ao excluir funcionário:', error);
        res.status(500).json({ erro: 'Erro interno ao tentar excluir o funcionário.' });
    }
});

// ============================================================================
// FUNÇÃO AUXILIAR: GERA NÚMERO DE C.A. ÚNICO AUTOMÁTICO (5 DÍGITOS)
// ============================================================================
async function gerarProximoCaUnico() {
    const registros = await EPI.find({}, { ca: 1 });
    const usados = new Set();
    let maiorNumero = 31500;

    registros.forEach(item => {
        if (item.ca && /^\d+$/.test(String(item.ca).trim())) {
            const num = parseInt(String(item.ca).trim(), 10);
            usados.add(num);
            if (num > maiorNumero) maiorNumero = num;
        }
    });

    let candidato = maiorNumero + 1;
    while (usados.has(candidato)) {
        candidato++;
    }
    return String(candidato).padStart(5, '0');
}

// ============================================================================
// 4. GESTÃO DE ESTOQUE DE EPIs (Código Sequencial 1..1000 + Inativar/Reativar)
// ============================================================================
router.post('/epis', verificarToken, async (req, res) => {
    try {
        const { nome, ca, quantidadeEstoque, validade } = req.body;
        if (!nome || !nome.trim()) {
            return res.status(400).json({ erro: 'INFORME O NOME DO EQUIPAMENTO.' });
        }

        const novoCodigo = await gerarProximoSequencialEpi();
        const novoCa = (ca && String(ca).trim())
            ? String(ca).trim().toUpperCase()
            : await gerarProximoCaUnico();

        const novoEpi = await EPI.create({
            codigo: novoCodigo,
            nome: nome.trim().toUpperCase(),
            ca: novoCa,
            quantidadeEstoque: Number(quantidadeEstoque || 0),
            validade: validade || null,
            ativo: true
        });

        res.status(201).json({
            mensagem: `EPI "${novoEpi.nome}" CADASTRADO! CÓDIGO: ${novoCodigo} | C.A.: ${novoCa}`,
            epi: novoEpi
        });
    } catch (error) {
        res.status(400).json({ erro: 'ERRO AO CADASTRAR EPI: ' + error.message });
    }
});

router.get('/epis', verificarToken, async (req, res) => {
    try {
        const epis = await EPI.find();
        epis.sort((a, b) => {
            const numA = parseInt(String(a.codigo || '0'), 10);
            const numB = parseInt(String(b.codigo || '0'), 10);
            if (numA !== numB) return numA - numB;
            return String(a.nome || '').localeCompare(String(b.nome || ''));
        });
        res.json(epis);
    } catch (error) {
        res.status(500).json({ erro: 'ERRO AO LISTAR EPIS.' });
    }
});

router.patch('/epis/:id/repor', verificarToken, async (req, res) => {
    try {
        const { quantidadeAdicional } = req.body;
        const epi = await EPI.findByIdAndUpdate(
            req.params.id,
            { $inc: { quantidadeEstoque: Number(quantidadeAdicional) } },
            { new: true }
        );
        res.json(epi);
    } catch (error) {
        res.status(400).json({ erro: 'ERRO AO ATUALIZAR ESTOQUE.' });
    }
});

// INATIVAR / REATIVAR EPI (PRESERVA CÓDIGO SEQUENCIAL E HISTÓRICO)
router.patch('/epis/:id/status', verificarToken, async (req, res) => {
    try {
        const epi = await EPI.findById(req.params.id);
        if (!epi) {
            return res.status(404).json({ erro: 'EPI NÃO ENCONTRADO NO ESTOQUE.' });
        }

        const novoStatus = epi.ativo === false ? true : false;
        epi.ativo = novoStatus;
        await epi.save();

        res.json({
            mensagem: `EPI "${epi.nome}" (CÓD: ${epi.codigo}) ${novoStatus ? 'REATIVADO' : 'INATIVADO'} COM SUCESSO!`,
            epi
        });
    } catch (error) {
        res.status(500).json({ erro: 'ERRO AO ALTERAR STATUS DO EPI: ' + error.message });
    }
});

router.delete('/epis/:id', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const epiRemovido = await EPI.findByIdAndDelete(req.params.id);
        if (!epiRemovido) {
            return res.status(404).json({ erro: 'EPI NÃO ENCONTRADO NO ESTOQUE.' });
        }
        res.json({ mensagem: `EPI "${epiRemovido.nome}" REMOVIDO COM SUCESSO!` });
    } catch (error) {
        console.error('Erro ao excluir EPI:', error);
        res.status(500).json({ erro: 'ERRO INTERNO AO TENTAR EXCLUIR O EPI.' });
    }
});

// ============================================================================
// 5. MOVIMENTAÇÃO: ENTREGA, DEVOLUÇÃO E DEVOLUÇÃO/ENTREGA SIMULTÂNEA
// ============================================================================
router.post('/movimentacoes', verificarToken, async (req, res) => {
    try {
        const {
            funcionarioId,
            tipo,
            epiId,
            quantidade,
            epiDevolucaoId,
            quantidadeDevolucao,
            observacao
        } = req.body;

        const dataAtual = new Date();
        const tecnicoId = req.Usuario.id;

        if (tipo === 'DEVOLUCAO_ENTREGA') {
            const qtdDev = Number(quantidadeDevolucao);
            const qtdEnt = Number(quantidade);

            if (!epiDevolucaoId || qtdDev < 1 || !epiId || qtdEnt < 1) {
                return res.status(400).json({ erro: 'Informe os EPIs e quantidades de devolução e entrega.' });
            }

            const epiDev = await EPI.findById(epiDevolucaoId);
            const epiEnt = await EPI.findById(epiId);

            if (!epiDev || !epiEnt) {
                return res.status(404).json({ erro: 'Um dos EPIs selecionados não foi encontrado.' });
            }

            const saldoDisponivel = (epiDev._id.equals(epiEnt._id))
                ? epiEnt.quantidadeEstoque + qtdDev
                : epiEnt.quantidadeEstoque;

            if (saldoDisponivel < qtdEnt) {
                return res.status(400).json({
                    erro: `Estoque insuficiente para entrega! Disponível: ${saldoDisponivel}`
                });
            }

            if (epiDev._id.equals(epiEnt._id)) {
                epiEnt.quantidadeEstoque = epiEnt.quantidadeEstoque + qtdDev - qtdEnt;
                await epiEnt.save();
            } else {
                epiDev.quantidadeEstoque += qtdDev;
                epiEnt.quantidadeEstoque -= qtdEnt;
                await epiDev.save();
                await epiEnt.save();
            }

            await Movimentacao.create([
                {
                    funcionarioId,
                    tecnicoId,
                    epiId: epiDevolucaoId,
                    tipo: 'DEVOLUCAO',
                    quantidade: qtdDev,
                    observacao: `[Troca/Devolução] ${observacao}`,
                    dataHora: dataAtual
                },
                {
                    funcionarioId,
                    tecnicoId,
                    epiId: epiId,
                    tipo: 'ENTREGA',
                    quantidade: qtdEnt,
                    observacao: `[Troca/Entrega] ${observacao}`,
                    dataHora: dataAtual
                }
            ]);

            return res.status(201).json({ mensagem: 'Devolução e Entrega registradas com sucesso!' });
        }

        const qtd = Number(quantidade);
        const epi = await EPI.findById(epiId);
        if (!epi) return res.status(404).json({ erro: 'EPI não encontrado.' });

        if (tipo === 'ENTREGA') {
            if (epi.quantidadeEstoque < qtd) {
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

        await epi.save();

        const movimentacao = await Movimentacao.create({
            funcionarioId,
            tecnicoId,
            epiId,
            tipo,
            quantidade: qtd,
            observacao,
            dataHora: dataAtual
        });

        res.status(201).json({ mensagem: 'Movimentação registrada!', movimentacao });
    } catch (error) {
        res.status(400).json({ erro: 'Erro ao registrar movimentação: ' + error.message });
    }
});

// ============================================================================
// 6. RELATÓRIO DE MOVIMENTAÇÕES (Filtra por Dia específico ou Mês inteiro)
// ============================================================================
router.get('/relatorios', verificarToken, async (req, res) => {
    try {
        const hoje = new Date();
        const dia = parseInt(req.query.dia);
        const mes = parseInt(req.query.mes) || (hoje.getMonth() + 1);
        const ano = parseInt(req.query.ano) || hoje.getFullYear();

        let dataInicio, dataFim;

        if (dia && dia >= 1 && dia <= 31) {
            dataInicio = new Date(ano, mes - 1, dia, 0, 0, 0);
            dataFim = new Date(ano, mes - 1, dia, 23, 59, 59);
        } else {
            dataInicio = new Date(ano, mes - 1, 1, 0, 0, 0);
            dataFim = new Date(ano, mes, 0, 23, 59, 59);
        }

        const relatorio = await Movimentacao.find({
            dataHora: { $gte: dataInicio, $lte: dataFim }
        })
        .populate('funcionarioId', 'nome matricula setor')
        .populate('epiId', 'codigo nome ca')
        .populate('tecnicoId', 'nome')
        .sort({ dataHora: -1 });

        res.json(relatorio);
    } catch (error) {
        res.status(500).json({ erro: 'Erro ao gerar relatórios: ' + error.message });
    }
});

// EXCLUSÃO DE HISTÓRICO DE MOVIMENTAÇÕES (EXCLUSIVO ADMIN)
// ============================================================================
router.delete('/relatorios', verificarToken, verificarAdmin, async (req, res) => {
    try {
        const { modo, dia, mes, ano } = req.query;

        // OPÇÃO 2: LIMPAR TODO O HISTÓRICO DE TODAS AS DATAS
        if (modo === 'TUDO') {
            const resultado = await Movimentacao.deleteMany({});
            return res.json({
                mensagem: `TODO O HISTÓRICO FOI LIMPO! (${resultado.deletedCount} registros removidos.)`,
                removidos: resultado.deletedCount
            });
        }

        // OPÇÃO 1: LIMPAR POR DATA SELECIONADA (DIA ESPECÍFICO OU MÊS INTEIRO)
        const mesNum = parseInt(mes);
        const anoNum = parseInt(ano);
        const diaNum = parseInt(dia);

        if (!mesNum || !anoNum) {
            return res.status(400).json({ erro: 'INFORME O MÊS E O ANO PARA LIMPAR O PERÍODO.' });
        }

        let dataInicio, dataFim, textoPeriodo;

        if (diaNum && diaNum >= 1 && diaNum <= 31) {
            dataInicio = new Date(anoNum, mesNum - 1, diaNum, 0, 0, 0);
            dataFim = new Date(anoNum, mesNum - 1, diaNum, 23, 59, 59);
            textoPeriodo = `${String(diaNum).padStart(2, '0')}/${String(mesNum).padStart(2, '0')}/${anoNum}`;
        } else {
            dataInicio = new Date(anoNum, mesNum - 1, 1, 0, 0, 0);
            dataFim = new Date(anoNum, mesNum, 0, 23, 59, 59);
            textoPeriodo = `${String(mesNum).padStart(2, '0')}/${anoNum}`;
        }

        const resultado = await Movimentacao.deleteMany({
            dataHora: { $gte: dataInicio, $lte: dataFim }
        });

        return res.json({
            mensagem: `HISTÓRICO DE ${textoPeriodo} LIMPO COM SUCESSO! (${resultado.deletedCount} registros removidos.)`,
            removidos: resultado.deletedCount
        });
    } catch (error) {
        res.status(500).json({ erro: 'ERRO AO LIMPAR HISTÓRICO: ' + error.message });
    }
});

module.exports = router;