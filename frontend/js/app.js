const API_URL = 'http://localhost:3000/api';

// INICIALIZAÇÃO E CONTROLE DE SESSÃO (TOKEN)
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

    // 2. LOGIN E LOGOUT
    function alternarTelaAcesso(tela){
        const boxLogin = document.getElementById('box-login');
        const boxTrocar = document.getElementById('box-trocar-senha');
        document.getElementById('login-erro').classList.add('oculto');
        document.getElementById('troca-feedback').classList.add('oculto');

        if(tela === 'trocar'){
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

        // Validação local antes de chamar o servidor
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

            // Sucesso: avisa o usuário e redireciona automaticamente para o login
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

        // Carrega os dados iniciais do sistema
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

// 3. GESTÃO DE FUNCIONÁRIOS
async function carregarFuncionarios() {
    try {
        const res = await fetch(`${API_URL}/funcionarios`, { headers: getHeaders() });
        if (res.status === 401 || res.status === 403) return fazerLogout();

        const lista = await res.json();
        const tbody = document.getElementById('tabela-funcionarios');
        const selectMov = document.getElementById('mov-funcionario');

        tbody.innerHTML = '';
        selectMov.innerHTML = '<option value="">Selecione o funcionário...</option>';

        lista.forEach(func => {
            // Preenche a tabela na aba Funcionários
            tbody.innerHTML += `
                <tr>
                    <td><strong>${func.matricula}</strong></td>
                    <td>${func.nome}</td>
                    <td>${func.setor}</td>
                    <td>${func.cargo}</td>
                </tr>
            `;

            // Preenche o menu suspenso na aba de Entrega/Devolução
            selectMov.innerHTML += `
                <option value="${func._id}">${func.matricula} - ${func.nome} (${func.setor})</option>
            `;
        });
    } catch (error) {
        console.error('Erro ao carregar funcionários:', error);
    }
}

document.getElementById('form-funcionario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        nome: document.getElementById('func-nome').value,
        matricula: document.getElementById('func-matricula').value,
        setor: document.getElementById('func-setor').value
    };

    const res = await fetch(`${API_URL}/funcionarios`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });

    const dados = await res.json();
    if (res.ok) {
        alert('Funcionário cadastrado com sucesso!');
        e.target.reset();
        carregarFuncionarios();
    } else {
        alert(dados.erro);
    }
});

// 4. GESTÃO DE ESTOQUE DE EPIs
async function carregarEpis() {
    try {
        const res = await fetch(`${API_URL}/epis`, { headers: getHeaders() });
        const epis = await res.json();

        const tbody = document.getElementById('tabela-epis');
        const selectMov = document.getElementById('mov-epi');

        tbody.innerHTML = '';
        selectMov.innerHTML = '<option value="">Selecione o EPI...</option>';

        epis.forEach(epi => {
            const validadeFormatada = epi.validade 
                ? new Date(epi.validade).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) 
                : 'N/A';

            // Destaca em vermelho se o estoque estiver crítico (menor que 5)
            const classeEstoque = epi.quantidadeEstoque < 5 ? 'estoque-baixo' : 'estoque-ok';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${epi.nome}</strong></td>
                    <td>${epi.ca}</td>
                    <td>${validadeFormatada}</td>
                    <td class="${classeEstoque}">${epi.quantidadeEstoque} un.</td>
                    <td>
                        <button class="btn-repor" onclick="reporEstoque('${epi._id}', '${epi.nome}')">+ Repor</button>
                    </td>
                </tr>
            `;

            selectMov.innerHTML += `
                <option value="${epi._id}">${epi.nome} (CA: ${epi.ca}) - Disp: ${epi.quantidadeEstoque}</option>
            `;
        });
    } catch (error) {
        console.error('Erro ao carregar EPIs:', error);
    }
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
        alert('EPI cadastrado no estoque!');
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
// 5. MOVIMENTAÇÃO: ENTREGA E DEVOLUÇÃO
document.getElementById('form-movimentacao').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        tipo: document.getElementById('mov-tipo').value,
        funcionarioId: document.getElementById('mov-funcionario').value,
        epiId: document.getElementById('mov-epi').value,
        quantidade: Number(document.getElementById('mov-quantidade').value),
        observacao: document.getElementById('mov-observacao').value
    };

    const res = await fetch(`${API_URL}/movimentacoes`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });

    const dados = await res.json();
    if (res.ok) {
        alert('Movimentação registrada e estoque atualizado!');
        e.target.reset();
        carregarEpis(); // Atualiza os saldos na hora
        carregarRelatorio();
    } else {
        alert(dados.erro);
    }
});

// 6. RELATÓRIO MENSAL COMPLETO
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
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">Nenhuma movimentação registrada neste mês.</td></tr>';
            return;
        }

        registros.forEach(item => {
            const dataFormatada = new Date(item.dataHora).toLocaleString('pt-BR');
            const badgeClass = item.tipo === 'ENTREGA' ? 'badge-entrega' : 'badge-devolucao';

            tbody.innerHTML += `
                <tr>
                    <td>${dataFormatada}</td>
                    <td>${item.funcionarioId?.matricula || '-'}</td>
                    <td><strong>${item.funcionarioId?.nome || 'Removido'}</strong></td>
                    <td>${item.funcionarioId?.setor || '-'}</td>
                    <td><span class="badge ${badgeClass}">${item.tipo}</span></td>
                    <td>${item.epiId?.nome || 'EPI Removido'} (CA: ${item.epiId?.ca || '-'})</td>
                    <td><strong>${item.quantidade}</strong></td>
                    <td>${item.tecnicoId?.nome || '-'}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Erro ao gerar relatório:', error);
    }
}