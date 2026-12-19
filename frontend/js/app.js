const API_URL = 'https://sistema-epis-camel.onrender.com/api';

// Cache local para filtragem instantânea sem consultar o banco a cada tecla
let listaFuncionariosCache = [];
let listaEpisCache = [];

// ============================================================================
// 1. INICIALIZAÇÃO E CONTROLE DE SESSÃO (TOKEN)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    const hoje = new Date();
    document.getElementById('rel-mes').value = hoje.getMonth() + 1;
    document.getElementById('rel-ano').value = hoje.getFullYear();

    const token = localStorage.getItem('token_camel');
    const nomeTecnico = localStorage.getItem('tecnico_nome');

    if (token) {
        mostrarPainel(nomeTecnico);
    }
});

function getHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token_camel')}`
    };
}

// ============================================================================
// 2. LOGIN, PRIMEIRO ACESSO, TROCA DE SENHA E LOGOUT
// ============================================================================
function alternarTelaAcesso(tela) {
    const boxLogin = document.getElementById('box-login');
    const boxPrimeiro = document.getElementById('box-primeiro-acesso');
    const boxTrocar = document.getElementById('box-trocar-senha');

    const btnLogin = document.getElementById('btn-tab-login');
    const btnPrimeiro = document.getElementById('btn-tab-primeiro');

    document.getElementById('login-erro').classList.add('oculto');
    document.getElementById('pa-feedback').classList.add('oculto');
    document.getElementById('troca-feedback').classList.add('oculto');

    boxLogin.classList.add('oculto');
    boxPrimeiro.classList.add('oculto');
    boxTrocar.classList.add('oculto');

    btnLogin.classList.remove('active');
    btnPrimeiro.classList.remove('active');

    if (tela === 'primeiro-acesso') {
        boxPrimeiro.classList.remove('oculto');
        btnPrimeiro.classList.add('active');
    } else if (tela === 'trocar') {
        boxTrocar.classList.remove('oculto');
    } else {
        boxLogin.classList.remove('oculto');
        btnLogin.classList.add('active');
    }
}

document.getElementById('form-primeiro-acesso').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matricula = document.getElementById('pa-matricula').value;
    const setor = document.getElementById('pa-setor').value;
    const novaSenha = document.getElementById('pa-nova-senha').value;
    const confirmaSenha = document.getElementById('pa-confirma-senha').value;
    const feedbackEl = document.getElementById('pa-feedback');

    feedbackEl.classList.add('oculto');
    feedbackEl.classList.remove('alert-danger', 'alert-success');

    if (novaSenha !== confirmaSenha) {
        feedbackEl.textContent = 'As senhas digitadas não coincidem!';
        feedbackEl.classList.add('alert-danger');
        feedbackEl.classList.remove('oculto');
        return;
    }

    try {
        const resposta = await fetch(`${API_URL}/auth/primeiro-acesso`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ matricula, setor, novaSenha })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            feedbackEl.textContent = dados.erro || 'Erro ao validar primeiro acesso.';
            feedbackEl.classList.add('alert-danger');
            feedbackEl.classList.remove('oculto');
            return;
        }

        feedbackEl.textContent = dados.mensagem;
        feedbackEl.classList.add('alert-success');
        feedbackEl.classList.remove('oculto');

        localStorage.setItem('token_camel', dados.token);
        localStorage.setItem('tecnico_nome', dados.tecnico.nome);
        localStorage.setItem('tecnico_is_admin', String(Boolean(dados.tecnico.isAdmin)));
        localStorage.setItem('tecnico_permissoes', JSON.stringify(dados.tecnico.permissoes || {}));

        setTimeout(() => {
            e.target.reset();
            mostrarPainel(dados.tecnico.nome);
        }, 1500);

    } catch (error) {
        feedbackEl.textContent = 'Erro de conexão com o servidor.';
        feedbackEl.classList.add('alert-danger');
        feedbackEl.classList.remove('oculto');
    }
});

function alternarVisibilidadeSenha(inputId, botao) {
    const input = document.getElementById(inputId);
    const icone = botao.querySelector('i');
    if (input.type === 'password') {
        input.type = 'text';
        icone.classList.replace('bi-eye', 'bi-eye-slash');
    } else {
        input.type = 'password';
        icone.classList.replace('bi-eye-slash', 'bi-eye');
    }
}

document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matricula = document.getElementById('login-matricula').value;
    const senha = document.getElementById('login-senha').value;
    const erroEl = document.getElementById('login-erro');
    erroEl.classList.add('oculto');

    try {
        const resposta = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ matricula, senha })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            erroEl.textContent = dados.erro || 'Falha ao entrar.';
            erroEl.classList.remove('oculto');
            return;
        }

        localStorage.setItem('token_camel', dados.token);
        localStorage.setItem('tecnico_nome', dados.tecnico.nome);
        localStorage.setItem('tecnico_is_admin', String(Boolean(dados.tecnico.isAdmin)));
        localStorage.setItem('tecnico_permissoes', JSON.stringify(dados.tecnico.permissoes || {}));

        mostrarPainel(dados.tecnico.nome);
    } catch (error) {
        erroEl.textContent = 'Erro de conexão com o servidor. Verifique se o backend está rodando.';
        erroEl.classList.remove('oculto');
    }
});

document.getElementById('form-trocar-senha').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matricula = document.getElementById('rec-matricula').value;
    const setor = document.getElementById('rec-setor').value;
    const novaSenha = document.getElementById('rec-nova-senha').value;
    const confirmaSenha = document.getElementById('rec-confirma-senha').value;
    const feedbackEl = document.getElementById('troca-feedback');

    feedbackEl.classList.add('oculto');
    feedbackEl.classList.remove('alert-danger', 'alert-success');

    if (novaSenha !== confirmaSenha) {
        feedbackEl.textContent = 'As senhas digitadas não coincidem!';
        feedbackEl.classList.add('alert-danger');
        feedbackEl.classList.remove('oculto');
        return;
    }

    try {
        const resposta = await fetch(`${API_URL}/auth/redefinir-senha`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ matricula, setor, novaSenha })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            feedbackEl.textContent = dados.erro || 'Erro ao alterar senha.';
            feedbackEl.classList.add('alert-danger');
            feedbackEl.classList.remove('oculto');
            return;
        }

        feedbackEl.textContent = dados.mensagem;
        feedbackEl.classList.add('alert-success');
        feedbackEl.classList.remove('oculto');

        setTimeout(() => {
            e.target.reset();
            document.getElementById('login-matricula').value = matricula;
            document.getElementById('login-senha').value = '';
            alternarTelaAcesso('login');
        }, 2000);

    } catch (error) {
        feedbackEl.textContent = 'Erro de conexão com o servidor.';
        feedbackEl.classList.add('alert-danger');
        feedbackEl.classList.remove('oculto');
    }
});

function aplicarPermissoesNaInterface() {
    const isAdmin = localStorage.getItem('tecnico_is_admin') === 'true';
    const permissoes = JSON.parse(localStorage.getItem('tecnico_permissoes') || '{}');

    const mapaAbas = [
        { btn: 'btn-nav-movimentacao', aba: 'aba-movimentacao', liberado: isAdmin || permissoes.movimentacao },
        { btn: 'btn-nav-estoque', aba: 'aba-estoque', liberado: isAdmin || permissoes.estoque },
        { btn: 'btn-nav-funcionarios', aba: 'aba-funcionarios', liberado: isAdmin || permissoes.funcionarios },
        { btn: 'btn-nav-relatorio', aba: 'aba-relatorio', liberado: isAdmin || permissoes.relatorio },
        { btn: 'btn-nav-perfil-acesso', aba: 'aba-perfil-acesso', liberado: isAdmin }
    ];

    let primeiraAbaLiberada = null;

    mapaAbas.forEach(item => {
        const btnEl = document.getElementById(item.btn);
        if (!btnEl) return;

        if (item.liberado) {
            btnEl.classList.remove('oculto');
            if (!primeiraAbaLiberada) primeiraAbaLiberada = item;
        } else {
            btnEl.classList.add('oculto');
        }
    });

    const btnLimparHist = document.getElementById('btn-limpar-historico');
    if (btnLimparHist) {
        if (isAdmin) {
            btnLimparHist.classList.remove('oculto');
        } else {
            btnLimparHist.classList.add('oculto');
        }
    }

    if (primeiraAbaLiberada) {
        mudarAba(primeiraAbaLiberada.aba, document.getElementById(primeiraAbaLiberada.btn));
    }
}

function mostrarPainel(nomeTecnico) {
    document.getElementById('tela-login').classList.add('oculto');
    document.getElementById('painel-principal').classList.remove('oculto');

    const badgeNome = document.getElementById('nome-tecnico-logado');
    const isAdmin = localStorage.getItem('tecnico_is_admin') === 'true';

    if (isAdmin) {
        badgeNome.innerHTML = `<i class="bi bi-pencil-square me-1 text-primary"></i>Técnico: ${nomeTecnico}`;
        badgeNome.style.cursor = 'pointer';
        badgeNome.title = 'Clique para editar seu perfil (ADMIN)';
    } else {
        badgeNome.textContent = `Técnico: ${nomeTecnico}`;
        badgeNome.style.cursor = 'default';
        badgeNome.title = '';
    }

    aplicarPermissoesNaInterface();
    carregarFuncionarios();
    carregarEpis();
}

function fazerLogout() {
    localStorage.removeItem('token_camel');
    localStorage.removeItem('tecnico_nome');
    localStorage.removeItem('tecnico_is_admin');
    localStorage.removeItem('tecnico_permissoes');
    location.reload();
}

function mudarAba(idAba, botaoClicado) {
    document.querySelectorAll('.aba-conteudo').forEach(aba => aba.classList.add('oculto'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('ativo'));

    document.getElementById(idAba).classList.remove('oculto');
    if (botaoClicado) botaoClicado.classList.add('ativo');

    if (idAba === 'aba-relatorio') {
        fecharRelatorio();
    }
}

// ============================================================================
// 3. GESTÃO DE FUNCIONÁRIOS (INATIVAR / REATIVAR SEM PERDER MATRÍCULA)
// ============================================================================
let listaFuncionariosVisivel = false;

function alternarVisibilidadeFuncionarios(forcarEstado = null) {
    const cardOperacional = document.getElementById('card-funcionarios-operacionais');
    const btnToggle = document.getElementById('btn-toggle-funcionarios');

    if (forcarEstado !== null) {
        listaFuncionariosVisivel = forcarEstado;
    } else {
        listaFuncionariosVisivel = !listaFuncionariosVisivel;
    }

    if (listaFuncionariosVisivel) {
        cardOperacional.classList.remove('oculto');
        btnToggle.classList.remove('btn-outline-primary');
        btnToggle.classList.add('btn-primary');
    } else {
        cardOperacional.classList.add('oculto');
        btnToggle.classList.remove('btn-primary');
        btnToggle.classList.add('btn-outline-primary');
    }
}

async function carregarFuncionarios() {
    try {
        const res = await fetch(`${API_URL}/funcionarios`, { headers: getHeaders() });
        if (res.status === 401 || res.status === 403) return fazerLogout();

        listaFuncionariosCache = await res.json();
        renderizarTabelaFuncionarios(listaFuncionariosCache);
        renderizarTabelaPerfilAcesso();
    } catch (error) {
        console.error('Erro ao carregar funcionários:', error);
    }
}

function criarLinhaColaborador(func) {
    const isAdminLogado = localStorage.getItem('tecnico_is_admin') === 'true';
    const isAdmin = func.matricula === '0' || (func.matricula && func.matricula.toUpperCase() === 'ADMIN');
    const isTecnico = func.cargo === 'TECNICO' || func.acessoSistema || isAdmin;
    const isAtivo = func.ativo !== false;

    const badgeMatricula = isAdmin ? 'bg-danger' : (!isAtivo ? 'bg-secondary' : (isTecnico ? 'bg-primary' : 'bg-dark'));
    const badgePerfil = isAdmin
        ? `<span class="badge bg-danger">ADMIN</span>`
        : !isAtivo
            ? `<span class="badge bg-secondary">INATIVO</span>`
            : isTecnico
                ? `<span class="badge bg-primary">TÉCNICO</span>`
                : `<span class="badge bg-success">FUNCIONÁRIO</span>`;

    const nomeSeguro = String(func.nome || '').replace(/'/g, "\\'");
    let botaoAcao = '';

    if (isAdmin) {
        botaoAcao = `<span class="badge bg-light text-muted border"><i class="bi bi-shield-lock"></i> Protegido</span>`;
    } else {
        const btnStatus = isAtivo
            ? `<button class="btn btn-outline-warning text-dark btn-sm fw-semibold text-nowrap" onclick="alternarStatusFuncionario('${func._id}', '${nomeSeguro}', '${func.matricula}', true)" title="Inativar cadastro">
                   <i class="bi bi-person-slash me-1"></i> Inativar
               </button>`
            : `<button class="btn btn-outline-success btn-sm fw-semibold text-nowrap" onclick="alternarStatusFuncionario('${func._id}', '${nomeSeguro}', '${func.matricula}', false)" title="Reativar cadastro">
                   <i class="bi bi-person-check me-1"></i> Reativar
               </button>`;

        const btnExcluir = isAdminLogado
            ? `<button class="btn btn-outline-danger btn-sm fw-semibold text-nowrap" onclick="removerFuncionario('${func._id}', '${nomeSeguro}', '${func.matricula}')" title="Excluir definitivamente">
                   <i class="bi bi-trash me-1"></i> Excluir
               </button>`
            : '';

        botaoAcao = `
            <div class="btn-group btn-group-sm" role="group">
                ${btnStatus}
                ${btnExcluir}
            </div>
        `;
    }

    const classeLinha = isAtivo ? '' : 'table-secondary text-muted opacity-75';

    return `
        <tr class="${classeLinha}">
            <td class="ps-4"><span class="badge ${badgeMatricula} px-2 py-1">${func.matricula || 'S/N'}</span></td>
            <td><strong>${func.nome}</strong></td>
            <td>${func.funcao || '-'}</td>
            <td><span class="badge bg-light text-dark border">${func.setor}</span></td>
            <td>${badgePerfil}</td>
            <td class="text-center pe-4">${botaoAcao}</td>
        </tr>
    `;
}

function renderizarTabelaFuncionarios(lista) {
    const tbodyTecnicos = document.getElementById('tabela-tecnicos');
    const tbodyFuncionarios = document.getElementById('tabela-funcionarios');

    tbodyTecnicos.innerHTML = '';
    tbodyFuncionarios.innerHTML = '';

    const tecnicosEAdmin = lista.filter(f =>
        f.cargo === 'TECNICO' || f.acessoSistema || f.matricula === '0' || (f.matricula && f.matricula.toUpperCase() === 'ADMIN')
    );

    const funcionariosComuns = lista.filter(f =>
        f.cargo !== 'TECNICO' && !f.acessoSistema && f.matricula !== '0' && (!f.matricula || f.matricula.toUpperCase() !== 'ADMIN')
    );

    document.getElementById('contador-tecnicos').textContent = `${tecnicosEAdmin.length} usuário(s)`;
    document.getElementById('contador-funcionarios-comuns').textContent = funcionariosComuns.length;

    if (tecnicosEAdmin.length === 0) {
        tbodyTecnicos.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">Nenhum técnico encontrado.</td></tr>';
    } else {
        tecnicosEAdmin.forEach(func => {
            tbodyTecnicos.innerHTML += criarLinhaColaborador(func);
        });
    }

    if (funcionariosComuns.length === 0) {
        tbodyFuncionarios.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">Nenhum funcionário operacional encontrado.</td></tr>';
    } else {
        funcionariosComuns.forEach(func => {
            tbodyFuncionarios.innerHTML += criarLinhaColaborador(func);
        });
    }
}

async function alternarStatusFuncionario(id, nome, matricula, estaAtivo) {
    const acao = estaAtivo ? 'INATIVAR' : 'REATIVAR';
    const aviso = estaAtivo
        ? `Deseja INATIVAR "${nome}" (Matrícula ${matricula})?\n\nA matrícula continuará reservada, o histórico será preservado e o login será bloqueado.`
        : `Deseja REATIVAR "${nome}" (Matrícula ${matricula})?`;

    if (!confirm(aviso)) return;

    try {
        const res = await fetch(`${API_URL}/funcionarios/${id}/status`, {
            method: 'PATCH',
            headers: getHeaders()
        });

        const dados = await res.json();
        if (res.ok) {
            alert(dados.mensagem || `Cadastro ${acao.toLowerCase()}do com sucesso!`);
            carregarFuncionarios();
        } else {
            alert(dados.erro || `Não foi possível ${acao.toLowerCase()} o cadastro.`);
        }
    } catch (error) {
        console.error('Erro ao alterar status do funcionário:', error);
        alert('Erro de conexão ao tentar alterar status do cadastro.');
    }
}

async function removerFuncionario(id, nome, matricula) {
    const confirmar = confirm(
        `ATENÇÃO!\n\nTem certeza que deseja EXCLUIR DEFINITIVAMENTE "${nome}" (Matrícula ${matricula})?\n\nEssa ação não pode ser desfeita.`
    );
    if (!confirmar) return;

    try {
        const res = await fetch(`${API_URL}/funcionarios/${id}`, {
            method: 'DELETE',
            headers: getHeaders()
        });

        const dados = await res.json();
        if (res.ok) {
            alert(dados.mensagem || 'Funcionário excluído com sucesso!');
            carregarFuncionarios();
        } else {
            alert(dados.erro || 'Não foi possível excluir o funcionário.');
        }
    } catch (error) {
        console.error('Erro ao excluir funcionário:', error);
        alert('Erro de conexão ao tentar excluir o funcionário.');
    }
}

function filtrarTabelaFuncionarios() {
    const termo = document.getElementById('filtro-tabela-func').value.trim().toLowerCase();
    const filtrados = listaFuncionariosCache.filter(f =>
        f.nome.toLowerCase().includes(termo) ||
        (f.matricula && f.matricula.toLowerCase().includes(termo))
    );

    renderizarTabelaFuncionarios(filtrados);

    if (termo.length > 0) {
        const temFuncionarioComum = filtrados.some(f =>
            f.cargo !== 'TECNICO' && !f.acessoSistema && f.matricula !== '0' && (!f.matricula || f.matricula.toUpperCase() !== 'ADMIN')
        );
        if (temFuncionarioComum) {
            alternarVisibilidadeFuncionarios(true);
        }
    }
}

document.getElementById('form-funcionario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nome: document.getElementById('func-nome').value.trim().toUpperCase(),
        funcao: document.getElementById('func-funcao').value.trim().toUpperCase(),
        setor: document.getElementById('func-setor').value.trim().toUpperCase(),
        cargo: 'FUNCIONARIO'
    };

    const res = await fetch(`${API_URL}/funcionarios`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });

    const dados = await res.json();
    if (res.ok) {
        alert(dados.mensagem || 'Cadastro realizado com sucesso!');
        e.target.reset();
        alternarVisibilidadeFuncionarios(false);
        carregarFuncionarios();
    } else {
        alert(dados.erro);
    }
});

// ============================================================================
// 4. GESTÃO DE ESTOQUE DE EPIs (REPOR, INATIVAR/REATIVAR E EXCLUIR)
// ============================================================================
let filtroStatusEpiAtual = 'TODOS';
let detalhesEstoqueBaixoAberto = false;

function alternarDetalhesEstoqueBaixo() {
    const painel = document.getElementById('painel-detalhes-estoque-baixo');
    const seta = document.getElementById('icone-seta-alerta');
    detalhesEstoqueBaixoAberto = !detalhesEstoqueBaixoAberto;

    if (detalhesEstoqueBaixoAberto) {
        painel.classList.remove('oculto');
        if (seta) seta.classList.replace('bi-chevron-down', 'bi-chevron-up');
    } else {
        painel.classList.add('oculto');
        if (seta) seta.classList.replace('bi-chevron-up', 'bi-chevron-down');
    }
}

function definirFiltroStatusEpi(status) {
    filtroStatusEpiAtual = status;
    const btnTodos = document.getElementById('btn-filtro-epi-todos');
    const btnBaixo = document.getElementById('btn-filtro-epi-baixo');

    if (status === 'BAIXO') {
        btnBaixo.classList.replace('btn-outline-danger', 'btn-danger');
        btnTodos.classList.replace('btn-primary', 'btn-outline-primary');
    } else {
        btnTodos.classList.replace('btn-outline-primary', 'btn-primary');
        btnBaixo.classList.replace('btn-danger', 'btn-outline-danger');
    }

    filtrarTabelaEpis();
}

async function carregarEpis() {
    try {
        const res = await fetch(`${API_URL}/epis`, { headers: getHeaders() });
        listaEpisCache = await res.json();

        atualizarIndicadoresEstoque(listaEpisCache);
        filtrarTabelaEpis();
    } catch (error) {
        console.error('Erro ao carregar EPIs:', error);
    }
}

function atualizarIndicadoresEstoque(lista) {
    // Indicadores e alertas consideram apenas EPIs ATIVOS
    const episAtivos = lista.filter(item => item.ativo !== false);
    const totalTipos = episAtivos.length;
    const totalUnidades = episAtivos.reduce((soma, item) => soma + Number(item.quantidadeEstoque || 0), 0);
    const itensCriticos = episAtivos.filter(item => Number(item.quantidadeEstoque || 0) < 5);

    const elTipos = document.getElementById('kpi-estoque-tipos');
    const elTotal = document.getElementById('kpi-estoque-total-un');
    const elBaixo = document.getElementById('kpi-estoque-baixo');
    const containerCriticos = document.getElementById('lista-itens-criticos');

    if (elTipos) elTipos.textContent = `${totalTipos} ITENS`;
    if (elTotal) elTotal.textContent = `${totalUnidades} UN.`;
    if (elBaixo) {
        elBaixo.textContent = itensCriticos.length > 0
            ? `${itensCriticos.length} ITENS (CLIQUE P/ VER)`
            : '0 ITENS (ESTOQUE OK)';
    }

    if (containerCriticos) {
        containerCriticos.innerHTML = '';
        if (itensCriticos.length === 0) {
            containerCriticos.innerHTML = '<span class="small fw-bold text-success"><i class="bi bi-check-circle-fill me-1"></i>NENHUM ITEM ABAIXO DE 5 UNIDADES NO MOMENTO!</span>';
        } else {
            itensCriticos.forEach(item => {
                const cod = String(item.codigo || '-----').toUpperCase();
                const nome = String(item.nome || '').toUpperCase();
                const qtd = Number(item.quantidadeEstoque || 0);
                const nomeSeguro = nome.replace(/'/g, "\\'");

                containerCriticos.innerHTML += `
                    <div class="bg-white border border-danger rounded px-2 py-1 d-flex align-items-center gap-2 shadow-sm">
                        <span class="badge bg-dark">${cod}</span>
                        <span class="small fw-bold text-dark">${nome}</span>
                        <span class="badge bg-danger fw-bold">RESTAM: ${qtd} UN.</span>
                        <button type="button" class="btn btn-success btn-sm py-0 px-2 fw-bold" 
                                onclick="reporEstoque('${item._id}', '${nomeSeguro}')">
                            + REPOR
                        </button>
                    </div>
                `;
            });
        }
    }
}

function renderizarTabelaEpis(lista) {
    const tbody = document.getElementById('tabela-epis');
    tbody.innerHTML = '';

    if (lista.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 fw-bold text-muted">NENHUM EPI ENCONTRADO PARA ESTE FILTRO.</td></tr>';
        return;
    }

    const isAdmin = localStorage.getItem('tecnico_is_admin') === 'true';

    lista.forEach(epi => {
        const isAtivo = epi.ativo !== false;
        const validadeFormatada = epi.validade
            ? new Date(epi.validade).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
            : 'N/A';

        const qtd = Number(epi.quantidadeEstoque || 0);
        const badgeSaldo = !isAtivo
            ? `<span class="badge bg-secondary px-2 py-1 fw-bold">INATIVO (${qtd} UN.)</span>`
            : qtd < 5
                ? `<span class="badge bg-danger px-2 py-1 fw-bold"><i class="bi bi-exclamation-triangle me-1"></i>${qtd} UN.</span>`
                : `<span class="badge bg-success bg-opacity-10 text-success border border-success px-2 py-1 fw-bold">${qtd} UN.</span>`;

        const codFormatado = String(epi.codigo || '-----').toUpperCase();
        const nomeFormatado = String(epi.nome || '').toUpperCase();
        const caFormatado = String(epi.ca || '-----').toUpperCase();
        const nomeSeguro = nomeFormatado.replace(/'/g, "\\'");
        const classeLinha = isAtivo ? '' : 'table-secondary text-muted opacity-75';

        const btnRepor = isAtivo
            ? `<button type="button" class="btn btn-outline-success fw-bold text-nowrap" onclick="reporEstoque('${epi._id}', '${nomeSeguro}')" title="Adicionar unidades">
                   <i class="bi bi-plus-lg"></i> REPOR
               </button>`
            : '';

        const btnStatus = isAtivo
            ? `<button type="button" class="btn btn-outline-warning text-dark fw-bold text-nowrap" onclick="alternarStatusEpi('${epi._id}', '${nomeSeguro}', '${codFormatado}', true)" title="Inativar item">
                   <i class="bi bi-slash-circle"></i> INATIVAR
               </button>`
            : `<button type="button" class="btn btn-outline-success fw-bold text-nowrap" onclick="alternarStatusEpi('${epi._id}', '${nomeSeguro}', '${codFormatado}', false)" title="Reativar item">
                   <i class="bi bi-check-circle"></i> REATIVAR
               </button>`;

        const btnExcluir = isAdmin
            ? `<button type="button" class="btn btn-outline-danger fw-bold text-nowrap" onclick="removerEpi('${epi._id}', '${nomeSeguro}', '${codFormatado}')" title="Excluir definitivamente">
                   <i class="bi bi-trash"></i> EXCLUIR
               </button>`
            : '';

        tbody.innerHTML += `
            <tr class="${classeLinha}">
                <td class="ps-3"><span class="badge ${isAtivo ? 'bg-dark' : 'bg-secondary'} fw-bold">${codFormatado}</span></td>
                <td><strong>${nomeFormatado}</strong></td>
                <td><span class="badge bg-light text-dark border fw-bold">${caFormatado}</span></td>
                <td class="small fw-bold">${validadeFormatada}</td>
                <td class="text-center">${badgeSaldo}</td>
                <td class="text-center pe-3">
                    <div class="btn-group btn-group-sm" role="group">
                        ${btnRepor}
                        ${btnStatus}
                        ${btnExcluir}
                    </div>
                </td>
            </tr>
        `;
    });
}

function filtrarTabelaEpis() {
    const termo = document.getElementById('filtro-tabela-epi').value.toLowerCase();
    const filtrados = listaEpisCache.filter(e => {
        const bateTexto = e.nome.toLowerCase().includes(termo) ||
            (e.codigo && e.codigo.toLowerCase().includes(termo)) ||
            String(e.ca || '').toLowerCase().includes(termo);

        const bateStatus = filtroStatusEpiAtual === 'BAIXO'
            ? (e.ativo !== false && Number(e.quantidadeEstoque || 0) < 5)
            : true;

        return bateTexto && bateStatus;
    });
    renderizarTabelaEpis(filtrados);
}

document.getElementById('form-epi').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nome: document.getElementById('epi-nome').value.trim().toUpperCase(),
        quantidadeEstoque: Number(document.getElementById('epi-qtd').value),
        validade: document.getElementById('epi-validade').value || null
    };

    const res = await fetch(`${API_URL}/epis`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });

    const dados = await res.json();
    if (res.ok) {
        alert(dados.mensagem || 'EPI CADASTRADO NO ESTOQUE!');
        e.target.reset();
        carregarEpis();
    } else {
        alert(dados.erro);
    }
});

async function reporEstoque(epiId, nomeEpi) {
    const qtd = prompt(`QUANTAS UNIDADES DE "${nomeEpi}" CHEGARAM NO ESTOQUE?`);
    if (!qtd || isNaN(qtd) || Number(qtd) <= 0) return;

    const res = await fetch(`${API_URL}/epis/${epiId}/repor`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ quantidadeAdicional: Number(qtd) })
    });

    if (res.ok) {
        alert('ESTOQUE ATUALIZADO COM SUCESSO!');
        carregarEpis();
    } else {
        alert('ERRO AO REPOR ESTOQUE.');
    }
}

async function alternarStatusEpi(epiId, nomeEpi, codigo, estaAtivo) {
    const aviso = estaAtivo
        ? `DESEJA INATIVAR O ITEM "${nomeEpi}" (CÓD: ${codigo})?\n\nO código sequencial e o histórico dos relatórios serão preservados.`
        : `DESEJA REATIVAR O ITEM "${nomeEpi}" (CÓD: ${codigo})?`;

    if (!confirm(aviso)) return;

    try {
        const res = await fetch(`${API_URL}/epis/${epiId}/status`, {
            method: 'PATCH',
            headers: getHeaders()
        });

        const dados = await res.json();
        if (res.ok) {
            alert(dados.mensagem || 'STATUS DO EPI ATUALIZADO!');
            carregarEpis();
        } else {
            alert(dados.erro || 'NÃO FOI POSSÍVEL ALTERAR O STATUS DO EPI.');
        }
    } catch (error) {
        console.error('Erro ao alterar status do EPI:', error);
        alert('ERRO DE CONEXÃO AO TENTAR ALTERAR O STATUS DO EPI.');
    }
}

async function removerEpi(epiId, nomeEpi, codigo) {
    const confirmar = confirm(`ATENÇÃO!\n\nTem certeza que deseja EXCLUIR DEFINITIVAMENTE o item "${nomeEpi}" (CÓD: ${codigo})?\n\nEssa ação não pode ser desfeita.`);
    if (!confirmar) return;

    try {
        const res = await fetch(`${API_URL}/epis/${epiId}`, {
            method: 'DELETE',
            headers: getHeaders()
        });

        const dados = await res.json();
        if (res.ok) {
            alert(dados.mensagem || 'EPI REMOVIDO COM SUCESSO!');
            carregarEpis();
        } else {
            alert(dados.erro || 'NÃO FOI POSSÍVEL EXCLUIR O EPI.');
        }
    } catch (error) {
        console.error('Erro ao excluir EPI:', error);
        alert('ERRO DE CONEXÃO AO TENTAR EXCLUIR O EPI.');
    }
}

// ============================================================================
// 5. AUTOCOMPLETE (SOMENTE ATIVOS) E MOVIMENTAÇÃO (ENTREGA / DEVOLUÇÃO)
// ============================================================================
function fecharTodasSugestoes() {
    document.querySelectorAll('.autocomplete-list').forEach(ul => ul.classList.add('oculto'));
}

function renderizarSugestoesFunc(termo = '') {
    const ul = document.getElementById('lista-sugestoes-func');
    if (!ul) return;

    const busca = termo.trim().toLowerCase();
    const filtrados = listaFuncionariosCache.filter(f =>
        f.ativo !== false && (
            (f.matricula && f.matricula.toLowerCase().includes(busca)) ||
            f.nome.toLowerCase().includes(busca) ||
            (f.setor && f.setor.toLowerCase().includes(busca))
        )
    );

    ul.innerHTML = '';
    if (filtrados.length === 0) {
        ul.innerHTML = '<li class="sem-resultado">NENHUM FUNCIONÁRIO ATIVO ENCONTRADO</li>';
    } else {
        filtrados.forEach(func => {
            const mat = String(func.matricula || 'S/N').toUpperCase();
            const nome = String(func.nome || '').toUpperCase();
            const setor = String(func.setor || '').toUpperCase();
            const li = document.createElement('li');
            li.textContent = `${mat} - ${nome} (${setor})`;
            li.addEventListener('mousedown', (e) => {
                e.preventDefault();
                resolverSelecaoFuncionario(mat);
                ul.classList.add('oculto');
            });
            ul.appendChild(li);
        });
    }
    ul.classList.remove('oculto');
}

function renderizarSugestoesEpi(termo = '', tipoCampo = 'principal') {
    const idUl = tipoCampo === 'dev' ? 'lista-sugestoes-epi-dev' : 'lista-sugestoes-epi';
    const ul = document.getElementById(idUl);
    if (!ul) return;

    const busca = termo.trim().toLowerCase();
    const isApenasNumero = /^\d+$/.test(busca);

    const filtrados = listaEpisCache.filter(e => {
        if (e.ativo === false) return false;
        if (!busca) return true;

        const codLimpo = String(parseInt(String(e.codigo || '0'), 10));
        const nomeLimpo = String(e.nome || '').toLowerCase();

        if (isApenasNumero) {
            return codLimpo === busca || codLimpo.startsWith(busca);
        }

        return nomeLimpo.includes(busca) || codLimpo === busca;
    });

    ul.innerHTML = '';
    if (filtrados.length === 0) {
        ul.innerHTML = '<li class="sem-resultado">NENHUM EPI ATIVO ENCONTRADO</li>';
    } else {
        filtrados.forEach(epi => {
            const cod = String(parseInt(String(epi.codigo || '0'), 10));
            const nome = String(epi.nome || '').toUpperCase();
            const ca = String(epi.ca || '00000').toUpperCase();
            const li = document.createElement('li');
            li.textContent = `${cod} - ${nome} (CA: ${ca}) - DISP: ${epi.quantidadeEstoque}`;
            li.addEventListener('mousedown', (e) => {
                e.preventDefault();
                resolverSelecaoEpi(cod, tipoCampo);
                ul.classList.add('oculto');
            });
            ul.appendChild(li);
        });
    }
    ul.classList.remove('oculto');
}

function selecionarTipoOperacao(tipo, botaoClicado) {
    document.getElementById('mov-tipo').value = tipo;

    document.querySelectorAll('#aba-movimentacao .btn-group .btn').forEach(btn => {
        btn.classList.remove('active');
    });
    botaoClicado.classList.add('active');

    const blocoDev = document.getElementById('bloco-devolucao-simultanea');
    const tituloPrincipal = document.getElementById('titulo-epi-principal');
    const labelQtd = document.getElementById('label-qtd-principal');
    const inputDev = document.getElementById('busca-mov-epi-dev');

    if (tipo === 'DEVOLUCAO_ENTREGA') {
        blocoDev.classList.remove('oculto');
        inputDev.setAttribute('required', 'true');
        tituloPrincipal.innerHTML = '<i class="bi bi-box-arrow-up-right me-1"></i> 2. Item Entregue ao Funcionário';
        labelQtd.textContent = 'Qtd Entregue';
    } else {
        blocoDev.classList.add('oculto');
        inputDev.removeAttribute('required');
        tituloPrincipal.innerHTML = '<i class="bi bi-shield-check me-1"></i> Equipamento (EPI)';
        labelQtd.textContent = 'Quantidade';
    }
}

function resolverSelecaoFuncionario(textoDigitado) {
    const termo = textoDigitado.trim().toLowerCase();
    if (!termo) return;

    let encontrado = listaFuncionariosCache.find(f =>
        f.ativo !== false && f.matricula && (f.matricula.toLowerCase() === termo || termo.startsWith(f.matricula.toLowerCase() + ' -'))
    );
    if (!encontrado) {
        encontrado = listaFuncionariosCache.find(f => f.ativo !== false && f.nome.toLowerCase().includes(termo));
    }

    if (encontrado) {
        document.getElementById('mov-funcionario').value = encontrado._id;
        document.getElementById('busca-mov-func').value = `${encontrado.matricula} - ${encontrado.nome} (${encontrado.setor})`;
        const badge = document.getElementById('badge-func-selecionado');
        badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> Selecionado: ${encontrado.matricula} - ${encontrado.nome} (${encontrado.funcao || encontrado.setor})`;
        badge.classList.remove('oculto');
    }
}

function resolverSelecaoEpi(textoDigitado, tipoCampo) {
    const termo = textoDigitado.trim().toLowerCase();
    if (!termo) return;

    let encontrado = listaEpisCache.find(e => {
        if (e.ativo === false) return false;
        const codLimpo = String(parseInt(String(e.codigo || '0'), 10));
        return codLimpo === termo || termo.startsWith(codLimpo + ' -') || String(e.codigo || '').toLowerCase() === termo;
    });

    if (!encontrado) {
        encontrado = listaEpisCache.find(e => e.ativo !== false && String(e.nome || '').toLowerCase().includes(termo));
    }

    if (encontrado) {
        const cod = String(parseInt(String(encontrado.codigo || '0'), 10));
        const textoCompleto = `${cod} - ${encontrado.nome} (CA: ${encontrado.ca}) - DISP: ${encontrado.quantidadeEstoque}`;

        if (tipoCampo === 'dev') {
            document.getElementById('mov-epi-devolucao').value = encontrado._id;
            document.getElementById('busca-mov-epi-dev').value = textoCompleto;
            const badge = document.getElementById('badge-epi-dev-selecionado');
            badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> DEVOLVENDO: [${cod}] ${encontrado.nome}`;
            badge.classList.remove('oculto');
        } else {
            document.getElementById('mov-epi').value = encontrado._id;
            document.getElementById('busca-mov-epi').value = textoCompleto;
            const badge = document.getElementById('badge-epi-selecionado');
            badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> SELECIONADO: [${cod}] ${encontrado.nome} (SALDO: ${encontrado.quantidadeEstoque})`;
            badge.classList.remove('oculto');
        }
    }
}

function limparSelecao(alvo) {
    if (alvo === 'func') {
        document.getElementById('mov-funcionario').value = '';
        document.getElementById('busca-mov-func').value = '';
        document.getElementById('badge-func-selecionado').classList.add('oculto');
        document.getElementById('busca-mov-func').focus();
    } else if (alvo === 'epi-dev') {
        document.getElementById('mov-epi-devolucao').value = '';
        document.getElementById('busca-mov-epi-dev').value = '';
        document.getElementById('badge-epi-dev-selecionado').classList.add('oculto');
        document.getElementById('busca-mov-epi-dev').focus();
    } else {
        document.getElementById('mov-epi').value = '';
        document.getElementById('busca-mov-epi').value = '';
        document.getElementById('badge-epi-selecionado').classList.add('oculto');
        document.getElementById('busca-mov-epi').focus();
    }
}

['busca-mov-func', 'busca-mov-epi-dev', 'busca-mov-epi'].forEach(idInput => {
    const el = document.getElementById(idInput);
    if (!el) return;

    el.addEventListener('focus', () => {
        fecharTodasSugestoes();
        if (idInput === 'busca-mov-func') renderizarSugestoesFunc(el.value);
        if (idInput === 'busca-mov-epi-dev') renderizarSugestoesEpi(el.value, 'dev');
        if (idInput === 'busca-mov-epi') renderizarSugestoesEpi(el.value, 'principal');
    });

    el.addEventListener('input', () => {
        if (idInput === 'busca-mov-func') renderizarSugestoesFunc(el.value);
        if (idInput === 'busca-mov-epi-dev') renderizarSugestoesEpi(el.value, 'dev');
        if (idInput === 'busca-mov-epi') renderizarSugestoesEpi(el.value, 'principal');
    });

    el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (idInput === 'busca-mov-func') resolverSelecaoFuncionario(el.value);
            if (idInput === 'busca-mov-epi-dev') resolverSelecaoEpi(el.value, 'dev');
            if (idInput === 'busca-mov-epi') resolverSelecaoEpi(el.value, 'principal');
            fecharTodasSugestoes();
        }
    });

    el.addEventListener('blur', () => {
        setTimeout(fecharTodasSugestoes, 150);
    });
});

function verificarMotivoOutro() {
    const motivo = document.getElementById('mov-motivo-select').value;
    const divOutro = document.getElementById('div-observacao-outro');
    const inputOutro = document.getElementById('mov-observacao-texto');

    if (motivo === 'OUTRO') {
        divOutro.classList.remove('oculto');
        inputOutro.setAttribute('required', 'true');
        inputOutro.focus();
    } else {
        divOutro.classList.add('oculto');
        inputOutro.removeAttribute('required');
        inputOutro.value = '';
    }
}

document.getElementById('form-movimentacao').addEventListener('submit', async (e) => {
    e.preventDefault();

    resolverSelecaoFuncionario(document.getElementById('busca-mov-func').value);
    resolverSelecaoEpi(document.getElementById('busca-mov-epi').value, 'principal');

    const tipo = document.getElementById('mov-tipo').value;
    if (tipo === 'DEVOLUCAO_ENTREGA') {
        resolverSelecaoEpi(document.getElementById('busca-mov-epi-dev').value, 'dev');
    }

    const funcionarioId = document.getElementById('mov-funcionario').value;
    const epiId = document.getElementById('mov-epi').value;
    const epiDevolucaoId = document.getElementById('mov-epi-devolucao').value;

    if (!funcionarioId) return alert('Selecione um funcionário ativo válido da lista!');
    if (!epiId) return alert('Selecione um EPI ativo válido da lista!');
    if (tipo === 'DEVOLUCAO_ENTREGA' && !epiDevolucaoId) {
        return alert('Selecione um EPI ativo válido para devolução!');
    }

    const motivoSelect = document.getElementById('mov-motivo-select').value;
    const textoOutro = document.getElementById('mov-observacao-texto').value.trim();

    if (motivoSelect === 'OUTRO' && !textoOutro) {
        alert('Por favor, preencha a observação detalhada pois você selecionou "OUTRO".');
        return;
    }

    const observacaoFinal = motivoSelect === 'OUTRO' ? `OUTRO: ${textoOutro}` : motivoSelect;

    const payload = {
        tipo,
        funcionarioId,
        epiId,
        quantidade: Number(document.getElementById('mov-quantidade').value),
        epiDevolucaoId,
        quantidadeDevolucao: Number(document.getElementById('mov-qtd-devolucao').value),
        observacao: observacaoFinal
    };

    const res = await fetch(`${API_URL}/movimentacoes`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });

    const dados = await res.json();
    if (res.ok) {
        alert(dados.mensagem || 'Movimentação registrada!');
        e.target.reset();
        limparSelecao('func');
        limparSelecao('epi-dev');
        limparSelecao('epi');
        selecionarTipoOperacao('ENTREGA', document.querySelector('#aba-movimentacao .btn-group .btn'));
        verificarMotivoOutro();
        carregarEpis();
    } else {
        alert(dados.erro);
    }
});

// ============================================================================
// 6. RELATÓRIO DE MOVIMENTAÇÕES (SOB DEMANDA, FILTRO POR DIA E EXCEL)
// ============================================================================
let dadosRelatorioAtual = [];

function fecharRelatorio() {
    document.getElementById('card-resultado-relatorio').classList.add('oculto');
    document.getElementById('btn-exportar-excel').classList.add('oculto');
    document.getElementById('btn-imprimir-pdf').classList.add('oculto');
    dadosRelatorioAtual = [];
}

async function carregarRelatorio() {
    const dia = document.getElementById('rel-dia').value;
    const mes = document.getElementById('rel-mes').value;
    const ano = document.getElementById('rel-ano').value;

    const mesFormatado = String(mes).padStart(2, '0');
    const diaFormatado = dia ? `${String(dia).padStart(2, '0')}/` : '';
    document.getElementById('relatorio-periodo').textContent = `PERÍODO: ${diaFormatado}${mesFormatado}/${ano}`;
    document.getElementById('relatorio-emissao').textContent = `EMITIDO EM: ${new Date().toLocaleString('pt-BR')}`;

    try {
        const res = await fetch(`${API_URL}/relatorios?dia=${dia}&mes=${mes}&ano=${ano}`, {
            headers: getHeaders()
        });
        const registros = await res.json();
        dadosRelatorioAtual = registros;

        const tbody = document.getElementById('tabela-relatorio');
        const cardResultado = document.getElementById('card-resultado-relatorio');
        const btnExcel = document.getElementById('btn-exportar-excel');
        const btnPdf = document.getElementById('btn-imprimir-pdf');

        tbody.innerHTML = '';

        cardResultado.classList.remove('oculto');
        btnPdf.classList.remove('oculto');

        let totalEntregas = 0;
        let totalDevolucoes = 0;

        registros.forEach(r => {
            if (r.tipo === 'ENTREGA') totalEntregas += Number(r.quantidade || 0);
            if (r.tipo === 'DEVOLUCAO') totalDevolucoes += Number(r.quantidade || 0);
        });

        document.getElementById('kpi-total-registros').textContent = `${registros.length} REGISTROS`;
        document.getElementById('kpi-total-entregas').textContent = `${totalEntregas} UNIDADES`;
        document.getElementById('kpi-total-devolucoes').textContent = `${totalDevolucoes} UNIDADES`;

        if (registros.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4 fw-bold text-muted">NENHUMA MOVIMENTAÇÃO REGISTRADA PARA ESTE PERÍODO.</td></tr>';
            btnExcel.classList.add('oculto');
            return;
        }

        btnExcel.classList.remove('oculto');

        registros.forEach(item => {
            const dt = new Date(item.dataHora);
            const dataStr = dt.toLocaleDateString('pt-BR');
            const horaStr = dt.toLocaleTimeString('pt-BR');

            const isEntrega = item.tipo === 'ENTREGA';
            const badgeOperacao = isEntrega
                ? `<span class="badge bg-warning text-dark px-2 py-1"><i class="bi bi-arrow-up-right-circle me-1"></i>ENTREGA</span>`
                : `<span class="badge bg-success px-2 py-1"><i class="bi bi-arrow-down-left-circle me-1"></i>DEVOLUÇÃO</span>`;

            const matricula = String(item.funcionarioId?.matricula || '-').toUpperCase();
            const nomeFunc = String(item.funcionarioId?.nome || 'INATIVO').toUpperCase();
            const setorFunc = String(item.funcionarioId?.setor || '-').toUpperCase();
            const codEpi = item.epiId?.codigo ? `[${String(item.epiId.codigo).toUpperCase()}] ` : '';
            const nomeEpi = String(item.epiId?.nome || 'EPI INATIVO').toUpperCase();
            const caEpi = String(item.epiId?.ca || '-').toUpperCase();
            const obs = String(item.observacao || '-').toUpperCase();
            const tecnico = String(item.tecnicoId?.nome || '-').toUpperCase();

            tbody.innerHTML += `
                <tr>
                    <td>
                        <div class="box-data-hora">
                            <span class="data-badge"><i class="bi bi-calendar3 me-1 text-primary"></i>${dataStr}</span>
                            <span class="hora-badge"><i class="bi bi-clock me-1"></i>${horaStr}</span>
                        </div>
                    </td>
                    <td class="text-center"><span class="badge bg-dark px-2 py-1">${matricula}</span></td>
                    <td><strong>${nomeFunc}</strong></td>
                    <td><span class="badge bg-light text-dark border">${setorFunc}</span></td>
                    <td class="text-center">${badgeOperacao}</td>
                    <td><span class="fw-semibold text-primary">${codEpi}</span><strong>${nomeEpi}</strong> <span class="text-muted">(CA: ${caEpi})</span></td>
                    <td class="text-center"><span class="badge bg-secondary fs-6 px-2">${item.quantidade}</span></td>
                    <td>${obs}</td>
                    <td><strong>${tecnico}</strong></td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Erro ao gerar relatório:', error);
        alert('ERRO AO BUSCAR DADOS DO RELATÓRIO.');
    }
}

function exportarRelatorioExcel() {
    if (!dadosRelatorioAtual || dadosRelatorioAtual.length === 0) {
        return alert('GERE UM RELATÓRIO COM DADOS ANTES DE EXPORTAR.');
    }

    const linhasPlanilha = dadosRelatorioAtual.map(item => {
        const dt = new Date(item.dataHora);
        return {
            'DATA': dt.toLocaleDateString('pt-BR'),
            'HORA': dt.toLocaleTimeString('pt-BR'),
            'MATRÍCULA': String(item.funcionarioId?.matricula || '-').toUpperCase(),
            'FUNCIONÁRIO': String(item.funcionarioId?.nome || 'INATIVO').toUpperCase(),
            'SETOR': String(item.funcionarioId?.setor || '-').toUpperCase(),
            'OPERAÇÃO': String(item.tipo || '-').toUpperCase(),
            'CÓDIGO EPI': String(item.epiId?.codigo || '-').toUpperCase(),
            'EQUIPAMENTO (EPI)': String(item.epiId?.nome || 'EPI INATIVO').toUpperCase(),
            'C.A.': String(item.epiId?.ca || '-').toUpperCase(),
            'QUANTIDADE': item.quantidade,
            'OBSERVAÇÃO / MOTIVO': String(item.observacao || '-').toUpperCase(),
            'TÉCNICO RESPONSÁVEL': String(item.tecnicoId?.nome || '-').toUpperCase()
        };
    });

    const worksheet = XLSX.utils.json_to_sheet(linhasPlanilha);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'MOVIMENTACOES_EPI');

    worksheet['!cols'] = [
        { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 28 },
        { wch: 18 }, { wch: 14 }, { wch: 13 }, { wch: 32 },
        { wch: 10 }, { wch: 12 }, { wch: 36 }, { wch: 22 }
    ];

    const dia = document.getElementById('rel-dia').value;
    const mes = String(document.getElementById('rel-mes').value).padStart(2, '0');
    const ano = document.getElementById('rel-ano').value;
    const sufixoData = dia ? `${String(dia).padStart(2, '0')}-${mes}-${ano}` : `${mes}-${ano}`;

    XLSX.writeFile(workbook, `RELATORIO_EPIS_CAMEL_${sufixoData}.xlsx`);
}

// ============================================================================
// 7. GERENCIAMENTO DE PERFIL DE ACESSO (EXCLUSIVO ADMIN)
// ============================================================================
function renderizarTabelaPerfilAcesso() {
    const tbody = document.getElementById('tabela-perfil-acesso');
    if (!tbody) return;

    const termo = (document.getElementById('filtro-perfil-acesso')?.value || '').trim().toLowerCase();
    const filtrados = listaFuncionariosCache.filter(f =>
        !termo ||
        String(f.nome || '').toLowerCase().includes(termo) ||
        String(f.matricula || '').toLowerCase().includes(termo)
    );

    tbody.innerHTML = '';

    filtrados.forEach(func => {
        const isAdmin = func.matricula === '0' || String(func.matricula || '').toUpperCase() === 'ADMIN';
        const temAcesso = isAdmin ? true : Boolean(func.acessoSistema || func.cargo === 'TECNICO');
        const isAtivo = func.ativo !== false;
        const p = func.permissoes || {};

        if (isAdmin) {
            tbody.innerHTML += `
                <tr class="table-primary bg-opacity-10">
                    <td class="ps-3"><span class="badge bg-danger">ADMIN</span></td>
                    <td><strong>${func.nome}</strong></td>
                    <td><span class="badge bg-light text-dark border">${func.setor || '-'}</span></td>
                    <td class="text-center"><span class="badge bg-success">SIM (TOTAL)</span></td>
                    <td class="text-center"><span class="badge bg-success">SIM</span></td>
                    <td class="text-center"><span class="badge bg-success">SIM</span></td>
                    <td class="text-center"><span class="badge bg-success">SIM</span></td>
                    <td class="text-center"><span class="badge bg-success">SIM</span></td>
                    <td class="text-center pe-3"><span class="badge bg-dark"><i class="bi bi-shield-lock"></i> PROTEGIDO</span></td>
                </tr>
            `;
            return;
        }

        const desab = (temAcesso && isAtivo) ? '' : 'disabled';

        tbody.innerHTML += `
            <tr id="linha-acesso-${func._id}" class="${isAtivo ? '' : 'table-secondary opacity-75'}">
                <td class="ps-3"><span class="badge ${isAtivo ? 'bg-dark' : 'bg-secondary'}">${func.matricula || 'S/N'}</span></td>
                <td><strong>${func.nome}</strong> ${isAtivo ? '' : '<span class="badge bg-secondary ms-1">INATIVO</span>'}</td>
                <td><span class="badge bg-light text-dark border">${func.setor || '-'}</span></td>

                <td class="text-center">
                    <div class="form-check form-switch switch-acesso justify-content-center">
                        <input class="form-check-input" type="checkbox" id="sw-sys-${func._id}" ${temAcesso && isAtivo ? 'checked' : ''} ${isAtivo ? '' : 'disabled'}
                               onchange="alternarSwitchAcessoSistema('${func._id}')">
                        <span id="lbl-sys-${func._id}" class="label-status ${temAcesso && isAtivo ? 'text-success' : 'text-danger'}">${temAcesso && isAtivo ? 'SIM' : 'NÃO'}</span>
                    </div>
                </td>

                <td class="text-center">
                    <div class="form-check form-switch switch-acesso justify-content-center">
                        <input class="form-check-input" type="checkbox" id="sw-mov-${func._id}" ${p.movimentacao && isAtivo ? 'checked' : ''} ${desab}
                               onchange="atualizarLabelSwitch('lbl-mov-${func._id}', this.checked)">
                        <span id="lbl-mov-${func._id}" class="label-status ${p.movimentacao && isAtivo ? 'text-success' : 'text-muted'}">${p.movimentacao && isAtivo ? 'SIM' : 'NÃO'}</span>
                    </div>
                </td>

                <td class="text-center">
                    <div class="form-check form-switch switch-acesso justify-content-center">
                        <input class="form-check-input" type="checkbox" id="sw-est-${func._id}" ${p.estoque && isAtivo ? 'checked' : ''} ${desab}
                               onchange="atualizarLabelSwitch('lbl-est-${func._id}', this.checked)">
                        <span id="lbl-est-${func._id}" class="label-status ${p.estoque && isAtivo ? 'text-success' : 'text-muted'}">${p.estoque && isAtivo ? 'SIM' : 'NÃO'}</span>
                    </div>
                </td>

                <td class="text-center">
                    <div class="form-check form-switch switch-acesso justify-content-center">
                        <input class="form-check-input" type="checkbox" id="sw-fun-${func._id}" ${p.funcionarios && isAtivo ? 'checked' : ''} ${desab}
                               onchange="atualizarLabelSwitch('lbl-fun-${func._id}', this.checked)">
                        <span id="lbl-fun-${func._id}" class="label-status ${p.funcionarios && isAtivo ? 'text-success' : 'text-muted'}">${p.funcionarios && isAtivo ? 'SIM' : 'NÃO'}</span>
                    </div>
                </td>

                <td class="text-center">
                    <div class="form-check form-switch switch-acesso justify-content-center">
                        <input class="form-check-input" type="checkbox" id="sw-rel-${func._id}" ${p.relatorio && isAtivo ? 'checked' : ''} ${desab}
                               onchange="atualizarLabelSwitch('lbl-rel-${func._id}', this.checked)">
                        <span id="lbl-rel-${func._id}" class="label-status ${p.relatorio && isAtivo ? 'text-success' : 'text-muted'}">${p.relatorio && isAtivo ? 'SIM' : 'NÃO'}</span>
                    </div>
                </td>

                <td class="text-center pe-3">
                    <button class="btn btn-camel btn-sm fw-bold px-3" ${isAtivo ? '' : 'disabled'} onclick="salvarPermissoesColaborador('${func._id}')">
                        <i class="bi bi-save me-1"></i> SALVAR
                    </button>
                </td>
            </tr>
        `;
    });
}

function atualizarLabelSwitch(idLabel, ativo) {
    const lbl = document.getElementById(idLabel);
    if (!lbl) return;
    lbl.textContent = ativo ? 'SIM' : 'NÃO';
    lbl.className = `label-status ${ativo ? 'text-success' : 'text-danger'}`;
}

function alternarSwitchAcessoSistema(funcId) {
    const swSys = document.getElementById(`sw-sys-${funcId}`);
    const ativo = swSys.checked;
    atualizarLabelSwitch(`lbl-sys-${funcId}`, ativo);

    ['mov', 'est', 'fun', 'rel'].forEach(prefixo => {
        const sw = document.getElementById(`sw-${prefixo}-${funcId}`);
        const lbl = document.getElementById(`lbl-${prefixo}-${funcId}`);
        if (sw) {
            sw.disabled = !ativo;
            if (!ativo) {
                sw.checked = false;
                if (lbl) {
                    lbl.textContent = 'NÃO';
                    lbl.className = 'label-status text-muted';
                }
            }
        }
    });
}

async function salvarPermissoesColaborador(funcId) {
    const payload = {
        acessoSistema: document.getElementById(`sw-sys-${funcId}`).checked,
        permissoes: {
            movimentacao: document.getElementById(`sw-mov-${funcId}`).checked,
            estoque: document.getElementById(`sw-est-${funcId}`).checked,
            funcionarios: document.getElementById(`sw-fun-${funcId}`).checked,
            relatorio: document.getElementById(`sw-rel-${funcId}`).checked
        }
    };

    try {
        const res = await fetch(`${API_URL}/funcionarios/${funcId}/permissoes`, {
            method: 'PATCH',
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });

        const dados = await res.json();
        if (res.ok) {
            alert(dados.mensagem || 'PERMISSÕES SALVAS!');
            carregarFuncionarios();
        } else {
            alert(dados.erro || 'ERRO AO SALVAR PERMISSÕES.');
        }
    } catch (error) {
        alert('ERRO DE CONEXÃO COM O SERVIDOR.');
    }
}

// ============================================================================
// 8. LIMPEZA DE HISTÓRICO DE MOVIMENTAÇÕES (EXCLUSIVO ADMIN)
// ============================================================================
let modalLimparInstance = null;

function abrirModalLimparHistorico() {
    const isAdmin = localStorage.getItem('tecnico_is_admin') === 'true';
    if (!isAdmin) {
        return alert('ACESSO RESTRITO AO ADMINISTRADOR DO SISTEMA.');
    }

    const dia = document.getElementById('rel-dia').value;
    const mes = String(document.getElementById('rel-mes').value).padStart(2, '0');
    const ano = document.getElementById('rel-ano').value;

    const textoPeriodo = dia
        ? `Dia ${String(dia).padStart(2, '0')}/${mes}/${ano}`
        : `Mês inteiro de ${mes}/${ano}`;

    document.getElementById('texto-periodo-exclusao').innerHTML =
        `Serão removidos apenas os registros de: <strong>${textoPeriodo}</strong>`;

    const modalEl = document.getElementById('modalLimparHistorico');
    modalLimparInstance = bootstrap.Modal.getOrCreateInstance(modalEl);
    modalLimparInstance.show();
}

async function executarLimpezaHistorico(modo) {
    const dia = document.getElementById('rel-dia').value;
    const mes = document.getElementById('rel-mes').value;
    const ano = document.getElementById('rel-ano').value;

    const msgConfirmacao = modo === 'TUDO'
        ? 'ATENÇÃO MÁXIMA!\n\nDeseja realmente EXCLUIR TODO O HISTÓRICO de movimentações de TODAS as datas?\n\nEssa ação NÃO pode ser desfeita.'
        : `Confirmar a exclusão das movimentações do período selecionado nos filtros?`;

    if (!confirm(msgConfirmacao)) return;

    const params = modo === 'TUDO'
        ? 'modo=TUDO'
        : `modo=PERIODO&dia=${dia}&mes=${mes}&ano=${ano}`;

    try {
        const res = await fetch(`${API_URL}/relatorios?${params}`, {
            method: 'DELETE',
            headers: getHeaders()
        });

        const dados = await res.json();

        if (!res.ok) {
            alert(dados.erro || 'ERRO AO LIMPAR HISTÓRICO.');
            return;
        }

        alert(dados.mensagem || 'HISTÓRICO LIMPO COM SUCESSO!');

        if (modalLimparInstance) modalLimparInstance.hide();
        fecharRelatorio();
    } catch (error) {
        alert('ERRO DE CONEXÃO COM O SERVIDOR.');
    }
}

// ============================================================================
// 9. EDITAR MEU PERFIL (EXCLUSIVO ADMIN - SEM DESLOGAR)
// ============================================================================
function abrirAbaMeuPerfil() {
    const isAdmin = localStorage.getItem('tecnico_is_admin') === 'true';
    if (!isAdmin) return; // Bloqueia clique para usuários que não são ADMIN

    document.getElementById('perfil-admin-nome').value = localStorage.getItem('tecnico_nome') || '';
    document.getElementById('perfil-admin-nova-senha').value = '';
    document.getElementById('perfil-admin-confirma-senha').value = '';

    mudarAba('aba-meu-perfil', null);
}

document.getElementById('form-meu-perfil').addEventListener('submit', async (e) => {
    e.preventDefault();

    const novoNome = document.getElementById('perfil-admin-nome').value.trim();
    const novaSenha = document.getElementById('perfil-admin-nova-senha').value;
    const confirmaSenha = document.getElementById('perfil-admin-confirma-senha').value;

    if (novaSenha && novaSenha !== confirmaSenha) {
        return alert('As senhas digitadas não coincidem!');
    }

    try {
        const res = await fetch(`${API_URL}/auth/meu-perfil`, {
            method: 'PATCH',
            headers: getHeaders(),
            body: JSON.stringify({ novoNome, novaSenha })
        });

        const dados = await res.json();
        if (!res.ok) {
            return alert(dados.erro || 'Erro ao atualizar perfil.');
        }

        // Atualiza sessão sem deslogar
        localStorage.setItem('token_camel', dados.token);
        localStorage.setItem('tecnico_nome', dados.tecnico.nome);

        const badgeNome = document.getElementById('nome-tecnico-logado');
        badgeNome.innerHTML = `<i class="bi bi-pencil-square me-1 text-primary"></i>Técnico: ${dados.tecnico.nome}`;

        document.getElementById('perfil-admin-nova-senha').value = '';
        document.getElementById('perfil-admin-confirma-senha').value = '';

        carregarFuncionarios();
        alert(dados.mensagem || 'Perfil atualizado com sucesso!');
    } catch (error) {
        alert('Erro de conexão com o servidor.');
    }
});