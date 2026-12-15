const API_URL = 'http://localhost:3000/api';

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

function mostrarPainel(nomeTecnico) {
    document.getElementById('tela-login').classList.add('oculto');
    document.getElementById('painel-principal').classList.remove('oculto');
    document.getElementById('nome-tecnico-logado').textContent = `Técnico: ${nomeTecnico}`;

    carregarFuncionarios();
    carregarEpis();
    // Não carrega o relatório automaticamente para mantê-lo oculto até ser solicitado
}

function fazerLogout() {
    localStorage.removeItem('token_camel');
    localStorage.removeItem('tecnico_nome');
    location.reload();
}

function mudarAba(idAba, botaoClicado) {
    document.querySelectorAll('.aba-conteudo').forEach(aba => aba.classList.add('oculto'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('ativo'));

    document.getElementById(idAba).classList.remove('oculto');
    botaoClicado.classList.add('ativo');

    // Ao entrar na aba de relatórios, garante que ela comece limpa/arquivada até clicar em Gerar
    if (idAba === 'aba-relatorio') {
        fecharRelatorio();
    }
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
        atualizarDatalistFuncionarios(listaFuncionariosCache);
    } catch (error) {
        console.error('Erro ao carregar funcionários:', error);
    }
}

function renderizarTabelaFuncionarios(lista) {
    const tbody = document.getElementById('tabela-funcionarios');
    tbody.innerHTML = '';

    lista.forEach(func => {
        const isAdmin = func.matricula === '0' || (func.matricula && func.matricula.toUpperCase() === 'ADMIN');
        const badgeMatricula = isAdmin ? 'bg-danger' : 'bg-dark';

        const botaoAcao = isAdmin
            ? `<span class="badge bg-light text-muted border"><i class="bi bi-shield-lock"></i> Protegido</span>`
            : `<button class="btn btn-outline-danger btn-sm fw-semibold" onclick="removerFuncionario('${func._id}', '${func.nome}', '${func.matricula}')">
                   <i class="bi bi-person-x me-1"></i> Remover Funcionário
               </button>`;

        tbody.innerHTML += `
            <tr>
                <td><span class="badge ${badgeMatricula}">${func.matricula || 'S/N'}</span></td>
                <td><strong>${func.nome}</strong></td>
                <td>${func.funcao || '-'}</td>
                <td>${func.setor}</td>
                <td>${func.cargo}</td>
                <td class="text-center">${botaoAcao}</td>
            </tr>
        `;
    });
}

async function removerFuncionario(id, nome, matricula) {
    const confirmar = confirm(`Tem certeza que deseja remover "${nome}" (Matrícula ${matricula})?\n\nEssa ação removerá o cadastro e revogará o acesso ao sistema.`);
    if (!confirmar) return;

    try {
        const res = await fetch(`${API_URL}/funcionarios/${id}`, {
            method: 'DELETE',
            headers: getHeaders()
        });

        const dados = await res.json();
        if (res.ok) {
            alert(dados.mensagem || 'Funcionário removido com sucesso!');
            carregarFuncionarios(); // Atualiza a tabela e a barra de pesquisa imediatamente
        } else {
            alert(dados.erro || 'Não foi possível remover o funcionário.');
        }
    } catch (error) {
        console.error('Erro ao remover funcionário:', error);
        alert('Erro de conexão ao tentar remover funcionário.');
    }
}

function atualizarDatalistFuncionarios(lista) {
    const datalist = document.getElementById('datalist-funcionarios');
    datalist.innerHTML = '';
    lista.forEach(func => {
        const mat = func.matricula || 'S/N';
        datalist.innerHTML += `<option value="${mat} - ${func.nome} (${func.setor})"></option>`;
    });
}

function filtrarTabelaFuncionarios() {
    const termo = document.getElementById('filtro-tabela-func').value.toLowerCase();
    const filtrados = listaFuncionariosCache.filter(f =>
        f.nome.toLowerCase().includes(termo) ||
        (f.matricula && f.matricula.toLowerCase().includes(termo))
    );
    renderizarTabelaFuncionarios(filtrados);
}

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
        atualizarDatalistEpis(listaEpisCache);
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

function atualizarDatalistEpis(lista) {
    const datalist = document.getElementById('datalist-epis');
    datalist.innerHTML = '';
    lista.forEach(epi => {
        const cod = epi.codigo || '00000';
        datalist.innerHTML += `<option value="${cod} - ${epi.nome} (CA: ${epi.ca}) - Disp: ${epi.quantidadeEstoque}"></option>`;
    });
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
// 5. SELEÇÃO POR ENTER E MOVIMENTAÇÃO (ENTREGA / DEVOLUÇÃO / TROCA)
// ============================================================================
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
        f.matricula && (f.matricula.toLowerCase() === termo || termo.startsWith(f.matricula.toLowerCase() + ' -'))
    );
    if (!encontrado) {
        encontrado = listaFuncionariosCache.find(f => f.nome.toLowerCase().includes(termo));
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

    let encontrado = listaEpisCache.find(e =>
        e.codigo && (e.codigo.toLowerCase() === termo || termo.startsWith(e.codigo.toLowerCase() + ' -'))
    );
    if (!encontrado) {
        encontrado = listaEpisCache.find(e => e.nome.toLowerCase().includes(termo) || e.ca.toLowerCase() === termo);
    }

    if (encontrado) {
        const cod = encontrado.codigo || '00000';
        const textoCompleto = `${cod} - ${encontrado.nome} (CA: ${encontrado.ca}) - Disp: ${encontrado.quantidadeEstoque}`;

        if (tipoCampo === 'dev') {
            document.getElementById('mov-epi-devolucao').value = encontrado._id;
            document.getElementById('busca-mov-epi-dev').value = textoCompleto;
            const badge = document.getElementById('badge-epi-dev-selecionado');
            badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> Devolvendo: [${cod}] ${encontrado.nome}`;
            badge.classList.remove('oculto');
        } else {
            document.getElementById('mov-epi').value = encontrado._id;
            document.getElementById('busca-mov-epi').value = textoCompleto;
            const badge = document.getElementById('badge-epi-selecionado');
            badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> Selecionado: [${cod}] ${encontrado.nome} (Saldo: ${encontrado.quantidadeEstoque})`;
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

    el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (idInput === 'busca-mov-func') resolverSelecaoFuncionario(el.value);
            if (idInput === 'busca-mov-epi-dev') resolverSelecaoEpi(el.value, 'dev');
            if (idInput === 'busca-mov-epi') resolverSelecaoEpi(el.value, 'principal');
        }
    });

    el.addEventListener('change', () => {
        if (idInput === 'busca-mov-func') resolverSelecaoFuncionario(el.value);
        if (idInput === 'busca-mov-epi-dev') resolverSelecaoEpi(el.value, 'dev');
        if (idInput === 'busca-mov-epi') resolverSelecaoEpi(el.value, 'principal');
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

    if (!funcionarioId) return alert('Selecione um funcionário válido da lista!');
    if (!epiId) return alert('Selecione um EPI válido da lista!');
    if (tipo === 'DEVOLUCAO_ENTREGA' && !epiDevolucaoId) {
        return alert('Selecione um EPI válido para devolução!');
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
        carregarRelatorio();
    } else {
        alert(dados.erro);
    }
});

// ============================================================================
// 6. RELATÓRIO MENSAL COMPLETO (COM OBSERVAÇÃO / MOTIVO)
// ============================================================================
let dadosRelatorioAtual = []; // Guarda os dados gerados para exportar para Excel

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
    document.getElementById('relatorio-periodo').textContent = `Período: ${diaFormatado}${mesFormatado}/${ano}`;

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

        // Revela o cartão do relatório apenas agora que foi solicitado
        cardResultado.classList.remove('oculto');
        btnPdf.classList.remove('oculto');

        if (registros.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-3">Nenhuma movimentação registrada para este período.</td></tr>';
            btnExcel.classList.add('oculto'); // Esconde botão de Excel se não houver dados
            return;
        }

        // Mostra botão de Excel quando há registros
        btnExcel.classList.remove('oculto');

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
        alert('Erro ao buscar dados do relatório.');
    }
}

// Exporta os registros filtrados para um arquivo Excel (.xlsx) real
function exportarRelatorioExcel() {
    if (!dadosRelatorioAtual || dadosRelatorioAtual.length === 0) {
        return alert('Gere um relatório com dados antes de exportar.');
    }

    // Monta as linhas limpas para a planilha Excel
    const linhasPlanilha = dadosRelatorioAtual.map(item => ({
        'Data e Hora': new Date(item.dataHora).toLocaleString('pt-BR'),
        'Matrícula': item.funcionarioId?.matricula || '-',
        'Funcionário': item.funcionarioId?.nome || 'Removido',
        'Setor': item.funcionarioId?.setor || '-',
        'Operação': item.tipo,
        'Código EPI': item.epiId?.codigo || '-',
        'Equipamento (EPI)': item.epiId?.nome || 'EPI Removido',
        'C.A.': item.epiId?.ca || '-',
        'Quantidade': item.quantidade,
        'Observação / Motivo': item.observacao || '-',
        'Técnico Responsável': item.tecnicoId?.nome || '-'
    }));

    // Cria a pasta de trabalho e a aba usando SheetJS
    const worksheet = XLSX.utils.json_to_sheet(linhasPlanilha);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Movimentações EPI');

    // Ajusta largura automática das colunas no Excel
    worksheet['!cols'] = [
        { wch: 20 }, { wch: 12 }, { wch: 28 }, { wch: 18 },
        { wch: 14 }, { wch: 12 }, { wch: 32 }, { wch: 10 },
        { wch: 12 }, { wch: 35 }, { wch: 20 }
    ];

    // Define nome do arquivo com a data filtrada
    const dia = document.getElementById('rel-dia').value;
    const mes = String(document.getElementById('rel-mes').value).padStart(2, '0');
    const ano = document.getElementById('rel-ano').value;
    const sufixoData = dia ? `${String(dia).padStart(2, '0')}-${mes}-${ano}` : `${mes}-${ano}`;

    XLSX.writeFile(workbook, `Relatorio_EPIs_Camel_${sufixoData}.xlsx`);
}