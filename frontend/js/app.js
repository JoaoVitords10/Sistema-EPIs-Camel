const API_URL = 'http://localhost:3000/api';

// Cache local para filtragem instantânea sem consultar o banco a cada tecla
let listaFuncionariosCache = [];
let listaEpisCache = [];

// ============================================================================
// 1. INICIALIZAÇÃO E CONTROLE DE SESSÃO (TOKEN)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Define o mês e ano atuais no filtro do relatório
    const hoje = new Date();
    document.getElementById('rel-mes').value = hoje.getMonth() + 1;
    document.getElementById('rel-ano').value = hoje.getFullYear();

    // Verifica se o técnico já está logado
    const token = localStorage.getItem('token_camel');
    const nomeTecnico = localStorage.getItem('tecnico_nome');

    if (token) {
        mostrarPainel(nomeTecnico);
    }
});

// Helper para montar os cabeçalhos com o Token JWT em todas as requisições
function getHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token_camel')}`
    };
}

// ============================================================================
// 2. LOGIN, TROCA DE SENHA E LOGOUT
// ============================================================================
function alternarTelaAcesso(tela) {
    const boxLogin = document.getElementById('box-login');
    const boxTrocar = document.getElementById('box-trocar-senha');
    document.getElementById('login-erro').classList.add('oculto');
    document.getElementById('troca-feedback').classList.add('oculto');

    if (tela === 'trocar') {
        boxLogin.classList.add('oculto');
        boxTrocar.classList.remove('oculto');
    } else {
        boxTrocar.classList.add('oculto');
        boxLogin.classList.remove('oculto');
    }
}

// Botão de olhinho para mostrar/ocultar senha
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

// Envio do formulário de Login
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

        // Salva o crachá digital e o nome do técnico no navegador
        localStorage.setItem('token_camel', dados.token);
        localStorage.setItem('tecnico_nome', dados.tecnico.nome);

        mostrarPainel(dados.tecnico.nome);
    } catch (error) {
        erroEl.textContent = 'Erro de conexão com o servidor. Verifique se o backend está rodando.';
        erroEl.classList.remove('oculto');
    }
});

// Envio do formulário de Troca / Redefinição de Senha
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

// Abre o painel principal após o login
function mostrarPainel(nomeTecnico) {
    document.getElementById('tela-login').classList.add('oculto');
    document.getElementById('painel-principal').classList.remove('oculto');
    document.getElementById('nome-tecnico-logado').textContent = `Técnico: ${nomeTecnico}`;

    carregarFuncionarios();
    carregarEpis();
    carregarRelatorio();
}

function fazerLogout() {
    localStorage.removeItem('token_camel');
    localStorage.removeItem('tecnico_nome');
    location.reload();
}

// Navegação entre abas
function mudarAba(idAba, botaoClicado) {
    document.querySelectorAll('.aba-conteudo').forEach(aba => aba.classList.add('oculto'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('ativo'));

    document.getElementById(idAba).classList.remove('oculto');
    botaoClicado.classList.add('ativo');

    if (idAba === 'aba-relatorio') carregarRelatorio();
}

// ============================================================================
// 3. GESTÃO DE FUNCIONÁRIOS (MATRÍCULA SEQUENCIAL AUTOMÁTICA E PESQUISA)
// ============================================================================
async function carregarFuncionarios() {
    try {
        const res = await fetch(`${API_URL}/funcionarios`, { headers: getHeaders() });
        if (res.status === 401 || res.status === 403) return fazerLogout();

        listaFuncionariosCache = await res.json();
        renderizarTabelaFuncionarios(listaFuncionariosCache);
        renderizarSelectFuncionarios(listaFuncionariosCache);
    } catch (error) {
        console.error('Erro ao carregar funcionários:', error);
    }
}

function renderizarTabelaFuncionarios(lista) {
    const tbody = document.getElementById('tabela-funcionarios');
    tbody.innerHTML = '';

    lista.forEach(func => {
        tbody.innerHTML += `
            <tr>
                <td><span class="badge bg-dark">${func.matricula}</span></td>
                <td><strong>${func.nome}</strong></td>
                <td>${func.funcao || '-'}</td>
                <td>${func.setor}</td>
                <td>${func.cargo}</td>
            </tr>
        `;
    });
}

function renderizarSelectFuncionarios(lista) {
    const selectMov = document.getElementById('mov-funcionario');
    selectMov.innerHTML = '<option value="">Selecione o funcionário...</option>';

    lista.forEach(func => {
        selectMov.innerHTML += `
            <option value="${func._id}">${func.matricula} - ${func.nome} (${func.setor})</option>
        `;
    });
}

// Filtro de pesquisa na aba de Movimentação
function filtrarSelectFuncionarios() {
    const termo = document.getElementById('busca-mov-func').value.toLowerCase();
    const filtrados = listaFuncionariosCache.filter(f =>
        f.nome.toLowerCase().includes(termo) || f.matricula.toLowerCase().includes(termo)
    );
    renderizarSelectFuncionarios(filtrados);
    if (filtrados.length === 1) {
        document.getElementById('mov-funcionario').value = filtrados[0]._id;
    }
}

// Filtro de pesquisa na tabela da aba Funcionários
function filtrarTabelaFuncionarios() {
    const termo = document.getElementById('filtro-tabela-func').value.toLowerCase();
    const filtrados = listaFuncionariosCache.filter(f =>
        f.nome.toLowerCase().includes(termo) || f.matricula.toLowerCase().includes(termo)
    );
    renderizarTabelaFuncionarios(filtrados);
}

// Cadastro de Funcionário (sem matrícula manual — o sistema gera 00001)
document.getElementById('form-funcionario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nome: document.getElementById('func-nome').value,
        funcao: document.getElementById('func-funcao').value,
        setor: document.getElementById('func-setor').value
    };

    const res = await fetch(`${API_URL}/funcionarios`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });

    const dados = await res.json();
    if (res.ok) {
        alert(dados.mensagem || 'Funcionário cadastrado com sucesso!');
        e.target.reset();
        carregarFuncionarios();
    } else {
        alert(dados.erro);
    }
});

// ============================================================================
// 4. GESTÃO DE ESTOQUE DE EPIs (CÓDIGO SEQUENCIAL E PESQUISA)
// ============================================================================
async function carregarEpis() {
    try {
        const res = await fetch(`${API_URL}/epis`, { headers: getHeaders() });
        listaEpisCache = await res.json();

        renderizarTabelaEpis(listaEpisCache);
        renderizarSelectEpis(listaEpisCache);
    } catch (error) {
        console.error('Erro ao carregar EPIs:', error);
    }
}

function renderizarTabelaEpis(lista) {
    const tbody = document.getElementById('tabela-epis');
    tbody.innerHTML = '';

    lista.forEach(epi => {
        const validadeFormatada = epi.validade
            ? new Date(epi.validade).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
            : 'N/A';

        const classeEstoque = epi.quantidadeEstoque < 5 ? 'estoque-baixo' : 'estoque-ok';
        const codFormatado = epi.codigo || '-----';

        tbody.innerHTML += `
            <tr>
                <td><span class="badge bg-secondary">${codFormatado}</span></td>
                <td><strong>${epi.nome}</strong></td>
                <td>${epi.ca}</td>
                <td>${validadeFormatada}</td>
                <td class="${classeEstoque}">${epi.quantidadeEstoque} un.</td>
                <td>
                    <button class="btn-repor" onclick="reporEstoque('${epi._id}', '${epi.nome}')">+ Repor</button>
                </td>
            </tr>
        `;
    });
}

function renderizarSelectEpis(lista) {
    const selectMov = document.getElementById('mov-epi');
    const selectDev = document.getElementById('mov-epi-devolucao');

    selectMov.innerHTML = '<option value="">Selecione o EPI...</option>';
    selectDev.innerHTML = '<option value="">Selecione o EPI devolvido...</option>';

    lista.forEach(epi => {
        const prefixo = epi.codigo ? `${epi.codigo} - ` : '';
        const textoOpcao = `${prefixo}${epi.nome} (CA: ${epi.ca}) - Disp: ${epi.quantidadeEstoque}`;

        selectMov.innerHTML += `<option value="${epi._id}">${textoOpcao}</option>`;
        selectDev.innerHTML += `<option value="${epi._id}">${textoOpcao}</option>`;
    });
}

function filtrarSelectEpis() {
    const termo = document.getElementById('busca-mov-epi').value.toLowerCase();
    const filtrados = listaEpisCache.filter(e =>
        e.nome.toLowerCase().includes(termo) ||
        (e.codigo && e.codigo.toLowerCase().includes(termo)) ||
        e.ca.toLowerCase().includes(termo)
    );
    renderizarSelectEpis(filtrados);
    if (filtrados.length === 1) {
        document.getElementById('mov-epi').value = filtrados[0]._id;
    }
}

function filtrarTabelaEpis() {
    const termo = document.getElementById('filtro-tabela-epi').value.toLowerCase();
    const filtrados = listaEpisCache.filter(e =>
        e.nome.toLowerCase().includes(termo) ||
        (e.codigo && e.codigo.toLowerCase().includes(termo)) ||
        e.ca.toLowerCase().includes(termo)
    );
    renderizarTabelaEpis(filtrados);
}

document.getElementById('form-epi').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nome: document.getElementById('epi-nome').value,
        ca: document.getElementById('epi-ca').value,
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
        alert(dados.mensagem || 'EPI cadastrado no estoque!');
        e.target.reset();
        carregarEpis();
    } else {
        alert(dados.erro);
    }
});

async function reporEstoque(epiId, nomeEpi) {
    const qtd = prompt(`Quantas unidades de "${nomeEpi}" chegaram no estoque?`);
    if (!qtd || isNaN(qtd) || Number(qtd) <= 0) return;

    const res = await fetch(`${API_URL}/epis/${epiId}/repor`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ quantidadeAdicional: Number(qtd) })
    });

    if (res.ok) {
        alert('Estoque atualizado!');
        carregarEpis();
    } else {
        alert('Erro ao repor estoque.');
    }
}

// ============================================================================
// 5. MOVIMENTAÇÃO: ENTREGA, DEVOLUÇÃO E DEVOLUÇÃO/ENTREGA SIMULTÂNEA
// ============================================================================
function alternarCamposOperacao() {
    const tipo = document.getElementById('mov-tipo').value;
    const blocoDev = document.getElementById('bloco-devolucao-simultanea');
    const tituloPrincipal = document.getElementById('titulo-epi-principal');
    const labelQtd = document.getElementById('label-qtd-principal');
    const selectDev = document.getElementById('mov-epi-devolucao');

    if (tipo === 'DEVOLUCAO_ENTREGA') {
        blocoDev.classList.remove('oculto');
        selectDev.setAttribute('required', 'true');
        tituloPrincipal.innerHTML = '<i class="bi bi-box-arrow-up-right me-1"></i> 2. Item Entregue ao Funcionário';
        labelQtd.textContent = 'Qtd Entregue';
    } else {
        blocoDev.classList.add('oculto');
        selectDev.removeAttribute('required');
        tituloPrincipal.innerHTML = '<i class="bi bi-shield-check me-1"></i> Equipamento (EPI)';
        labelQtd.textContent = 'Quantidade';
    }
}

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

    const tipo = document.getElementById('mov-tipo').value;
    const motivoSelect = document.getElementById('mov-motivo-select').value;
    const textoOutro = document.getElementById('mov-observacao-texto').value.trim();

    if (motivoSelect === 'OUTRO' && !textoOutro) {
        alert('Por favor, preencha a observação detalhada pois você selecionou "OUTRO".');
        return;
    }

    const observacaoFinal = motivoSelect === 'OUTRO' ? `OUTRO: ${textoOutro}` : motivoSelect;

    const payload = {
        tipo,
        funcionarioId: document.getElementById('mov-funcionario').value,
        epiId: document.getElementById('mov-epi').value,
        quantidade: Number(document.getElementById('mov-quantidade').value),
        epiDevolucaoId: document.getElementById('mov-epi-devolucao').value,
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
        alternarCamposOperacao();
        verificarMotivoOutro();
        renderizarSelectFuncionarios(listaFuncionariosCache);
        carregarEpis();
        carregarRelatorio();
    } else {
        alert(dados.erro);
    }
});

// ============================================================================
// 6. RELATÓRIO MENSAL COMPLETO (COM OBSERVAÇÃO / MOTIVO)
// ============================================================================
async function carregarRelatorio() {
    const mes = document.getElementById('rel-mes').value;
    const ano = document.getElementById('rel-ano').value;

    document.getElementById('relatorio-periodo').textContent = `Período: ${String(mes).padStart(2, '0')}/${ano}`;

    try {
        const res = await fetch(`${API_URL}/relatorios?mes=${mes}&ano=${ano}`, {
            headers: getHeaders()
        });
        const registros = await res.json();
        const tbody = document.getElementById('tabela-relatorio');

        tbody.innerHTML = '';

        if (registros.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center">Nenhuma movimentação registrada neste mês.</td></tr>';
            return;
        }

        registros.forEach(item => {
            const dataFormatada = new Date(item.dataHora).toLocaleString('pt-BR');
            const badgeClass = item.tipo === 'ENTREGA' ? 'bg-warning text-dark' : 'bg-success';
            const codEpi = item.epiId?.codigo ? `[${item.epiId.codigo}] ` : '';

            tbody.innerHTML += `
                <tr>
                    <td>${dataFormatada}</td>
                    <td><strong>${item.funcionarioId?.matricula || '-'}</strong></td>
                    <td>${item.funcionarioId?.nome || 'Removido'}</td>
                    <td>${item.funcionarioId?.setor || '-'}</td>
                    <td><span class="badge ${badgeClass}">${item.tipo}</span></td>
                    <td>${codEpi}${item.epiId?.nome || 'EPI Removido'} (CA: ${item.epiId?.ca || '-'})</td>
                    <td class="text-center"><strong>${item.quantidade}</strong></td>
                    <td>${item.observacao || '-'}</td>
                    <td>${item.tecnicoId?.nome || '-'}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Erro ao gerar relatório:', error);
    }
}