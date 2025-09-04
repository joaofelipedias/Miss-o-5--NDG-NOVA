// Configuração da API do Airtable
const AIRTABLE_CONFIG = {
    baseId: 'appW03VNb0Au63Lpk', // Base ID real configurado
    tableName: 'Clientes',
    apiUrl: 'https://api.airtable.com/v0',
    // Função para obter a API key do Replit Secrets via servidor
    getApiKey: async () => {
        try {
            // Fazer requisição para endpoint que retorna a API key
            const response = await fetch('/api/airtable-key');
            if (response.ok) {
                const data = await response.json();
                return data.apiKey;
            }
        } catch (error) {
            console.warn('Não foi possível obter API key, usando modo simulado');
        }
        return 'SIMULATED_API_KEY';
    },
    // Headers padrão para requisições
    getHeaders: async () => {
        const apiKey = await AIRTABLE_CONFIG.getApiKey();
        return {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'User-Agent': 'CRUDAirtable/1.0'
        };
    }
};

// Classe principal da aplicação
class ClientManager {
    constructor() {
        this.clients = [];
        this.filteredClients = [];
        this.isLoading = false;
        this.simulateAPI = false; // Usar API real com Base ID configurado
        this.currentEditingClient = null;
        this.lastSyncTime = new Date();
        this.requestQueue = [];
        this.isOnline = navigator.onLine;
        this.hasRealApiKey = false;
        
        this.initializeElements();
        this.bindEvents();
        this.setupNetworkMonitoring();
        this.checkApiKey().then(() => this.loadClients());
    }

    // Inicializar elementos DOM
    initializeElements() {
        this.elements = {
            // Estados da aplicação
            loading: document.getElementById('loading'),
            error: document.getElementById('error'),
            empty: document.getElementById('empty'),
            mainContent: document.getElementById('main-content'),
            
            // Grid de clientes
            clientsGrid: document.getElementById('clients-grid'),
            totalClients: document.getElementById('total-clients'),
            
            // Busca
            searchInput: document.getElementById('search-input'),
            
            // Botões
            addClientBtn: document.getElementById('add-client-btn'),
            addFirstClientBtn: document.getElementById('add-first-client-btn'),
            retryBtn: document.getElementById('retry-btn'),
            toggleApiBtn: document.getElementById('toggle-api-btn'),
            refreshBtn: document.getElementById('refresh-btn'),
            clearSearchBtn: document.getElementById('clear-search'),
            
            // Modal
            modal: document.getElementById('modal'),
            modalOverlay: document.getElementById('modal-overlay'),
            modalTitle: document.getElementById('modal-title'),
            closeModal: document.getElementById('close-modal'),
            
            // Formulário
            clientForm: document.getElementById('client-form'),
            submitBtn: document.getElementById('submit-btn'),
            cancelBtn: document.getElementById('cancel-btn'),
            
            // Campos do formulário
            nomeInput: document.getElementById('nome'),
            emailInput: document.getElementById('email'),
            telefoneInput: document.getElementById('telefone'),
            
            // Mensagens de erro
            nomeError: document.getElementById('nome-error'),
            emailError: document.getElementById('email-error'),
            telefoneError: document.getElementById('telefone-error'),
            errorMessage: document.getElementById('error-message'),
            
            // Toast container
            toastContainer: document.getElementById('toast-container'),
            
            // Novos elementos para stats
            apiStatusIcon: document.getElementById('api-status-icon'),
            apiStatusText: document.getElementById('api-status-text'),
            lastSync: document.getElementById('last-sync'),
            
            // Banner de configuração
            configBanner: document.getElementById('config-banner'),
            closeBannerBtn: document.getElementById('close-banner')
        };
    }

    // Vincular eventos
    bindEvents() {
        // Botões de adicionar cliente
        this.elements.addClientBtn.addEventListener('click', () => this.openModal());
        this.elements.addFirstClientBtn.addEventListener('click', () => this.openModal());
        
        // Modal
        this.elements.closeModal.addEventListener('click', () => this.closeModal());
        this.elements.modalOverlay.addEventListener('click', () => this.closeModal());
        this.elements.cancelBtn.addEventListener('click', () => this.closeModal());
        
        // Formulário
        this.elements.clientForm.addEventListener('submit', (e) => this.handleSubmit(e));
        
        // Busca
        this.elements.searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
        this.elements.clearSearchBtn.addEventListener('click', () => this.clearSearch());
        
        // Botões de ação
        this.elements.retryBtn.addEventListener('click', () => this.loadClients());
        this.elements.toggleApiBtn.addEventListener('click', () => this.toggleAPIMode());
        this.elements.refreshBtn.addEventListener('click', () => this.refreshData());
        
        // Banner de configuração
        this.elements.closeBannerBtn.addEventListener('click', () => this.hideBanner());
        
        // Auto-refresh a cada 30 segundos se online
        setInterval(() => {
            if (this.isOnline && !this.simulateAPI && !this.isLoading) {
                this.refreshData(true);
            }
        }, 30000);
        
        // Fechar modal com ESC
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.elements.modal.classList.contains('hidden')) {
                this.closeModal();
            }
        });
        
        // Formatação de telefone
        this.elements.telefoneInput.addEventListener('input', (e) => this.formatPhone(e.target));
    }
    
    // Configurar monitoramento de rede
    setupNetworkMonitoring() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.updateAPIStatus();
            this.processQueue();
            this.showToast('success', 'Conexão restaurada', 'Voltou a estar online');
        });
        
        window.addEventListener('offline', () => {
            this.isOnline = false;
            this.updateAPIStatus();
            this.showToast('warning', 'Sem conexão', 'Modo offline ativado');
        });
        
        this.updateAPIStatus();
    }

    // Gerenciar estados da UI
    setUIState(state) {
        const states = ['loading', 'error', 'empty', 'main-content'];
        
        states.forEach(s => {
            if (s === state) {
                this.elements[s === 'main-content' ? 'mainContent' : s].classList.remove('hidden');
            } else {
                this.elements[s === 'main-content' ? 'mainContent' : s].classList.add('hidden');
            }
        });
    }

    // Carregar clientes da API
    async loadClients() {
        try {
            this.isLoading = true;
            this.setUIState('loading');
            
            if (this.simulateAPI) {
                // Simular dados para demonstração
                await this.simulateAPICall();
                this.hideBanner();
            } else {
                // Verificar se Base ID é válido antes de fazer a requisição
                if (AIRTABLE_CONFIG.baseId === 'appXXXXXXXXXXXXXX') {
                    this.showBanner();
                    throw new Error('Configure seu Base ID do Airtable primeiro. Clique em "Alternar API" para configurar.');
                }
                
                // Chamada real para a API do Airtable
                await this.fetchFromAirtable();
                this.hideBanner();
            }
            
            this.updateUI();
            
        } catch (error) {
            if (error.message.includes('Base ID')) {
                // Automaticamente voltar para modo simulado se Base ID não configurado
                this.simulateAPI = true;
                this.showToast('warning', 'Modo simulado ativo', 
                    'Configure seu Base ID do Airtable para usar dados reais');
                await this.simulateAPICall();
                this.updateUI();
            } else {
                this.handleError('Erro ao carregar clientes', error);
            }
        } finally {
            this.isLoading = false;
        }
    }

    // Simular chamada da API para demonstração
    async simulateAPICall() {
        // Simular delay da rede
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Dados simulados mais ricos
        this.clients = [
            {
                id: 'rec1',
                fields: {
                    nome: 'João Silva',
                    email: 'joao.silva@email.com',
                    telefone: '(11) 99999-1234'
                },
                createdTime: '2024-01-15T10:30:00.000Z'
            },
            {
                id: 'rec2',
                fields: {
                    nome: 'Maria Santos',
                    email: 'maria.santos@email.com',
                    telefone: '(21) 98888-5678'
                },
                createdTime: '2024-02-10T14:20:00.000Z'
            },
            {
                id: 'rec3',
                fields: {
                    nome: 'Pedro Oliveira',
                    email: 'pedro.oliveira@email.com',
                    telefone: '(31) 97777-9012'
                },
                createdTime: '2024-03-05T09:15:00.000Z'
            },
            {
                id: 'rec4',
                fields: {
                    nome: 'Ana Costa',
                    email: 'ana.costa@email.com',
                    telefone: '(41) 96666-3456'
                },
                createdTime: '2024-03-20T16:45:00.000Z'
            }
        ];
        
        this.filteredClients = [...this.clients];
        this.lastSyncTime = new Date();
    }

    // Buscar dados reais do Airtable (GET)
    async fetchFromAirtable() {
        const url = `${AIRTABLE_CONFIG.apiUrl}/${AIRTABLE_CONFIG.baseId}/${AIRTABLE_CONFIG.tableName}`;
        
        try {
            const response = await this.makeAPIRequest('GET', url);
            this.clients = response.records || [];
            this.filteredClients = [...this.clients];
            this.lastSyncTime = new Date();
        } catch (error) {
            throw new Error(`Falha na requisição GET: ${error.message}`);
        }
    }
    
    // Verificar se tem API key real
    async checkApiKey() {
        try {
            const response = await fetch('/api/airtable-key');
            if (response.ok) {
                const data = await response.json();
                this.hasRealApiKey = data.hasKey;
                this.simulateAPI = !data.hasKey;
                
                if (data.hasKey) {
                    console.log('✅ API key do Airtable configurada - Modo real ativo');
                } else {
                    console.log('⚠️ API key não encontrada - Usando modo simulado');
                }
            }
        } catch (error) {
            console.warn('Erro ao verificar API key:', error);
            this.simulateAPI = true;
        }
    }
    
    // Método genérico para requisições HTTP
    async makeAPIRequest(method, url, body = null, options = {}) {
        const headers = await AIRTABLE_CONFIG.getHeaders();
        const config = {
            method,
            headers: {
                ...headers,
                ...options.headers
            }
        };
        
        if (body) {
            config.body = JSON.stringify(body);
        }
        
        // Log da requisição para debugging
        console.log(`[API] ${method} ${url}`);
        if (body) console.log('[API] Body:', body);
        
        const response = await fetch(url, config);
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`HTTP ${response.status}: ${errorData.error?.message || response.statusText}`);
        }
        
        return await response.json();
    }

    // Criar novo cliente
    async createClient(clientData) {
        try {
            if (this.simulateAPI) {
                await this.simulateCreateClient(clientData);
            } else {
                await this.createClientInAirtable(clientData);
            }
            
            this.showToast('success', 'Cliente adicionado!', 'Cliente foi criado com sucesso.');
            this.updateUI();
            this.closeModal();
            
        } catch (error) {
            this.handleError('Erro ao criar cliente', error);
        }
    }

    // Simular criação de cliente
    async simulateCreateClient(clientData) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const newClient = {
            id: 'rec' + Date.now(),
            fields: { ...clientData }
        };
        
        this.clients.push(newClient);
        this.filteredClients = [...this.clients];
    }

    // Criar cliente no Airtable (POST)
    async createClientInAirtable(clientData) {
        const url = `${AIRTABLE_CONFIG.apiUrl}/${AIRTABLE_CONFIG.baseId}/${AIRTABLE_CONFIG.tableName}`;
        
        try {
            const newClient = await this.makeAPIRequest('POST', url, {
                fields: clientData
            });
            
            this.clients.push(newClient);
            this.filteredClients = [...this.clients];
            this.lastSyncTime = new Date();
        } catch (error) {
            throw new Error(`Falha na requisição POST: ${error.message}`);
        }
    }

    // Deletar cliente
    async deleteClient(clientId) {
        if (!confirm('Tem certeza que deseja excluir este cliente?')) {
            return;
        }
        
        try {
            if (this.simulateAPI) {
                await this.simulateDeleteClient(clientId);
            } else {
                await this.deleteClientFromAirtable(clientId);
            }
            
            this.showToast('success', 'Cliente removido!', 'Cliente foi excluído com sucesso.');
            this.updateUI();
            
        } catch (error) {
            this.handleError('Erro ao excluir cliente', error);
        }
    }

    // Simular exclusão de cliente
    async simulateDeleteClient(clientId) {
        await new Promise(resolve => setTimeout(resolve, 500));
        
        this.clients = this.clients.filter(client => client.id !== clientId);
        this.filteredClients = this.filteredClients.filter(client => client.id !== clientId);
    }

    // Deletar cliente do Airtable (DELETE)
    async deleteClientFromAirtable(clientId) {
        const url = `${AIRTABLE_CONFIG.apiUrl}/${AIRTABLE_CONFIG.baseId}/${AIRTABLE_CONFIG.tableName}/${clientId}`;
        
        try {
            await this.makeAPIRequest('DELETE', url);
            this.clients = this.clients.filter(client => client.id !== clientId);
            this.filteredClients = this.filteredClients.filter(client => client.id !== clientId);
            this.lastSyncTime = new Date();
        } catch (error) {
            throw new Error(`Falha na requisição DELETE: ${error.message}`);
        }
    }
    
    // Atualizar cliente no Airtable (PATCH)
    async updateClientInAirtable(clientId, updatedData) {
        const url = `${AIRTABLE_CONFIG.apiUrl}/${AIRTABLE_CONFIG.baseId}/${AIRTABLE_CONFIG.tableName}/${clientId}`;
        
        try {
            const updatedClient = await this.makeAPIRequest('PATCH', url, {
                fields: updatedData
            });
            
            const index = this.clients.findIndex(client => client.id === clientId);
            if (index !== -1) {
                this.clients[index] = updatedClient;
                this.filteredClients = [...this.clients];
            }
            this.lastSyncTime = new Date();
            return updatedClient;
        } catch (error) {
            throw new Error(`Falha na requisição PATCH: ${error.message}`);
        }
    }

    // Atualizar interface
    updateUI() {
        if (this.clients.length === 0) {
            this.setUIState('empty');
        } else {
            this.setUIState('main-content');
            this.renderClients();
            this.updateStats();
        }
    }

    // Renderizar clientes
    renderClients() {
        const grid = this.elements.clientsGrid;
        
        if (this.filteredClients.length === 0) {
            grid.innerHTML = `
                <div class="col-span-full text-center py-8">
                    <i class="fas fa-search text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">Nenhum cliente encontrado com os critérios de busca.</p>
                </div>
            `;
            return;
        }
        
        grid.innerHTML = this.filteredClients.map(client => this.createClientCard(client)).join('');
    }

    // Criar card do cliente
    createClientCard(client) {
        const { nome, email, telefone } = client.fields;
        const initials = this.getInitials(nome);
        const createdDate = client.createdTime ? new Date(client.createdTime).toLocaleDateString('pt-BR') : '';
        
        return `
            <div class="client-card animate-fade-in">
                <div class="client-header">
                    <div class="client-avatar">${initials}</div>
                    <div class="client-actions">
                        <button class="btn-edit" onclick="clientManager.editClient('${client.id}')" title="Editar cliente">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-danger" onclick="clientManager.deleteClient('${client.id}')" title="Excluir cliente">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="client-name">${nome}</div>
                <div class="client-info">
                    <div class="client-detail">
                        <i class="fas fa-envelope"></i>
                        <span>${email}</span>
                    </div>
                    ${telefone ? `
                        <div class="client-detail">
                            <i class="fas fa-phone"></i>
                            <span>${telefone}</span>
                        </div>
                    ` : ''}
                    ${createdDate ? `
                        <div class="client-detail">
                            <i class="fas fa-calendar"></i>
                            <span>Cadastrado em ${createdDate}</span>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    // Obter iniciais do nome
    getInitials(nome) {
        return nome
            .split(' ')
            .map(word => word.charAt(0))
            .join('')
            .substring(0, 2)
            .toUpperCase();
    }

    // Atualizar estatísticas
    updateStats() {
        this.elements.totalClients.textContent = this.clients.length;
        this.updateAPIStatus();
        this.updateLastSync();
    }

    // Buscar clientes
    handleSearch(query) {
        const searchQuery = query.toLowerCase().trim();
        
        // Mostrar/ocultar botão de limpar busca
        if (searchQuery) {
            this.elements.clearSearchBtn.classList.remove('hidden');
        } else {
            this.elements.clearSearchBtn.classList.add('hidden');
        }
        
        if (!searchQuery) {
            this.filteredClients = [...this.clients];
        } else {
            this.filteredClients = this.clients.filter(client => {
                const { nome, email, telefone } = client.fields;
                return nome.toLowerCase().includes(searchQuery) || 
                       email.toLowerCase().includes(searchQuery) ||
                       (telefone && telefone.toLowerCase().includes(searchQuery));
            });
        }
        
        this.renderClients();
    }

    // Abrir modal
    openModal(client = null) {
        this.currentEditingClient = client;
        
        if (client) {
            // Modo edição
            this.elements.modalTitle.textContent = 'Editar Cliente';
            this.elements.submitBtn.innerHTML = '<i class="fas fa-save"></i> Atualizar Cliente';
            
            // Preencher formulário com dados existentes
            this.elements.nomeInput.value = client.fields.nome || '';
            this.elements.emailInput.value = client.fields.email || '';
            this.elements.telefoneInput.value = client.fields.telefone || '';
        } else {
            // Modo criação
            this.elements.modalTitle.textContent = 'Novo Cliente';
            this.elements.submitBtn.innerHTML = '<i class="fas fa-save"></i> Salvar Cliente';
            this.clearForm();
        }
        
        this.elements.modal.classList.remove('hidden');
        this.elements.nomeInput.focus();
        this.clearErrors();
    }

    // Fechar modal
    closeModal() {
        this.elements.modal.classList.add('hidden');
        this.clearForm();
        this.clearErrors();
        this.currentEditingClient = null;
    }

    // Limpar formulário
    clearForm() {
        this.elements.clientForm.reset();
    }

    // Limpar erros
    clearErrors() {
        [this.elements.nomeError, this.elements.emailError, this.elements.telefoneError]
            .forEach(error => error.textContent = '');
        
        [this.elements.nomeInput, this.elements.emailInput, this.elements.telefoneInput]
            .forEach(input => input.classList.remove('error'));
    }

    // Validar formulário
    validateForm() {
        this.clearErrors();
        let isValid = true;
        
        // Validar nome
        const nome = this.elements.nomeInput.value.trim();
        if (!nome) {
            this.showFieldError('nome', 'Nome é obrigatório');
            isValid = false;
        } else if (nome.length < 2) {
            this.showFieldError('nome', 'Nome deve ter pelo menos 2 caracteres');
            isValid = false;
        }
        
        // Validar email
        const email = this.elements.emailInput.value.trim();
        if (!email) {
            this.showFieldError('email', 'E-mail é obrigatório');
            isValid = false;
        } else if (!this.isValidEmail(email)) {
            this.showFieldError('email', 'E-mail inválido');
            isValid = false;
        } else if (this.isEmailExists(email)) {
            this.showFieldError('email', 'Este e-mail já está cadastrado');
            isValid = false;
        }
        
        return isValid;
    }

    // Mostrar erro do campo
    showFieldError(fieldName, message) {
        const errorElement = this.elements[`${fieldName}Error`];
        const inputElement = this.elements[`${fieldName}Input`];
        
        errorElement.textContent = message;
        inputElement.classList.add('error');
    }

    // Validar email
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Verificar se email já existe (ignorando cliente sendo editado)
    isEmailExists(email) {
        return this.clients.some(client => 
            client.fields.email.toLowerCase() === email.toLowerCase() &&
            (!this.currentEditingClient || client.id !== this.currentEditingClient.id)
        );
    }

    // Formatar telefone
    formatPhone(input) {
        let value = input.value.replace(/\D/g, '');
        
        if (value.length >= 11) {
            value = value.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
        } else if (value.length >= 7) {
            value = value.replace(/(\d{2})(\d{4})(\d+)/, '($1) $2-$3');
        } else if (value.length >= 3) {
            value = value.replace(/(\d{2})(\d+)/, '($1) $2');
        }
        
        input.value = value;
    }

    // Manipular envio do formulário
    async handleSubmit(e) {
        e.preventDefault();
        
        if (!this.validateForm()) {
            this.elements.nomeInput.parentElement.classList.add('animate-shake');
            setTimeout(() => {
                this.elements.nomeInput.parentElement.classList.remove('animate-shake');
            }, 500);
            return;
        }
        
        const formData = new FormData(this.elements.clientForm);
        const clientData = {
            nome: formData.get('nome').trim(),
            email: formData.get('email').trim(),
            telefone: formData.get('telefone').trim()
        };
        
        // Mostrar loading no botão
        const originalText = this.elements.submitBtn.innerHTML;
        this.elements.submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
        this.elements.submitBtn.disabled = true;
        
        try {
            if (this.currentEditingClient) {
                await this.updateClient(this.currentEditingClient.id, clientData);
            } else {
                await this.createClient(clientData);
            }
        } finally {
            this.elements.submitBtn.innerHTML = originalText;
            this.elements.submitBtn.disabled = false;
        }
    }

    // Manipular erros
    handleError(title, error) {
        console.error(title, error);
        
        if (this.clients.length === 0) {
            this.elements.errorMessage.textContent = error.message || 'Erro desconhecido';
            this.setUIState('error');
        } else {
            this.showToast('error', title, error.message || 'Erro desconhecido');
        }
    }

    // Mostrar toast
    showToast(type, title, message, duration = 5000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const iconMap = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle'
        };
        
        toast.innerHTML = `
            <div class="toast-icon">
                <i class="${iconMap[type]}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                ${message ? `<div class="toast-message">${message}</div>` : ''}
            </div>
            <button class="toast-close">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        // Adicionar evento de fechar
        toast.querySelector('.toast-close').addEventListener('click', () => {
            this.removeToast(toast);
        });
        
        this.elements.toastContainer.appendChild(toast);
        
        // Auto-remover após duração especificada
        setTimeout(() => {
            this.removeToast(toast);
        }, duration);
    }

    // Remover toast
    removeToast(toast) {
        if (toast && toast.parentNode) {
            toast.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }
    }

    // Alternar modo de API
    async toggleAPIMode() {
        if (!this.hasRealApiKey && !this.simulateAPI) {
            this.showToast('warning', 'API Key necessária', 
                'Configure sua API key do Airtable primeiro. Usando modo simulado.');
            this.simulateAPI = true;
            this.updateAPIStatus();
            return;
        }
        
        if (!this.simulateAPI && AIRTABLE_CONFIG.baseId === 'appXXXXXXXXXXXXXX') {
            const baseId = prompt('Configure seu Base ID do Airtable:\n\nVocê pode encontrá-lo em:\nhttps://airtable.com/api\n\nFormato: app + 14 caracteres\nExemplo: appABC123DEF456GHI');
            
            if (baseId && baseId.startsWith('app') && baseId.length === 17) {
                AIRTABLE_CONFIG.baseId = baseId;
                this.showToast('success', 'Base ID configurado!', 
                    `Conectando com a base: ${baseId}`);
            } else {
                this.showToast('error', 'Base ID inválido', 
                    'Formato esperado: app + 14 caracteres (ex: appABC123DEF456GHI)');
                return;
            }
        }
        
        this.simulateAPI = !this.simulateAPI;
        this.elements.toggleApiBtn.classList.add('animate-bounce');
        setTimeout(() => {
            this.elements.toggleApiBtn.classList.remove('animate-bounce');
        }, 1000);
        
        this.showToast('success', 'Modo alterado', 
            this.simulateAPI ? 'Usando dados simulados' : `Conectado ao Airtable: ${AIRTABLE_CONFIG.baseId}`);
        this.loadClients();
    }
    
    // Atualizar dados (refresh)
    async refreshData(silent = false) {
        if (!silent) {
            this.elements.refreshBtn.classList.add('animate-spin');
            setTimeout(() => {
                this.elements.refreshBtn.classList.remove('animate-spin');
            }, 1000);
        }
        
        await this.loadClients();
        
        if (!silent) {
            this.showToast('success', 'Dados atualizados', 'Informações sincronizadas com sucesso');
        }
    }
    
    // Limpar busca
    clearSearch() {
        this.elements.searchInput.value = '';
        this.elements.clearSearchBtn.classList.add('hidden');
        this.filteredClients = [...this.clients];
        this.renderClients();
    }
    
    // Atualizar status da API
    updateAPIStatus() {
        const icon = this.elements.apiStatusIcon;
        const text = this.elements.apiStatusText;
        const apiStatus = icon.parentElement;
        
        if (!this.isOnline) {
            icon.className = 'fas fa-wifi-slash';
            text.textContent = 'Offline';
            apiStatus.classList.add('offline');
            apiStatus.classList.remove('api-status');
        } else if (this.simulateAPI) {
            icon.className = 'fas fa-flask';
            text.textContent = this.hasRealApiKey ? 'Simulado' : 'Sem API Key';
            apiStatus.classList.remove('offline');
            apiStatus.classList.add('api-status');
        } else {
            icon.className = 'fas fa-database';
            text.textContent = 'Airtable';
            apiStatus.classList.remove('offline');
            apiStatus.classList.add('api-status');
        }
        
        // Atualizar título do botão
        if (this.hasRealApiKey) {
            this.elements.toggleApiBtn.title = this.simulateAPI ? 
                'Mudar para API real do Airtable' : 'Mudar para dados simulados';
        } else {
            this.elements.toggleApiBtn.title = 'Configure a API key do Airtable primeiro';
        }
    }
    
    // Atualizar última sincronização
    updateLastSync() {
        const now = new Date();
        const diff = Math.floor((now - this.lastSyncTime) / 1000);
        
        let timeText;
        if (diff < 60) {
            timeText = 'Agora';
        } else if (diff < 3600) {
            timeText = `${Math.floor(diff / 60)}min`;
        } else {
            timeText = `${Math.floor(diff / 3600)}h`;
        }
        
        this.elements.lastSync.textContent = timeText;
    }
    
    // Editar cliente
    editClient(clientId) {
        const client = this.clients.find(c => c.id === clientId);
        if (client) {
            this.openModal(client);
        } else {
            this.showToast('error', 'Erro', 'Cliente não encontrado');
        }
    }
    
    // Atualizar cliente
    async updateClient(clientId, clientData) {
        try {
            if (this.simulateAPI) {
                await this.simulateUpdateClient(clientId, clientData);
            } else {
                await this.updateClientInAirtable(clientId, clientData);
            }
            
            this.showToast('success', 'Cliente atualizado!', 'As informações foram salvas com sucesso.');
            this.updateUI();
            this.closeModal();
            
        } catch (error) {
            this.handleError('Erro ao atualizar cliente', error);
        }
    }
    
    // Simular atualização de cliente
    async simulateUpdateClient(clientId, clientData) {
        await new Promise(resolve => setTimeout(resolve, 800));
        
        const index = this.clients.findIndex(client => client.id === clientId);
        if (index !== -1) {
            this.clients[index].fields = { ...this.clients[index].fields, ...clientData };
            this.filteredClients = [...this.clients];
        }
    }
    
    // Processar fila de requisições offline
    async processQueue() {
        if (this.requestQueue.length === 0) return;
        
        this.showToast('info', 'Sincronizando', 'Processando operações offline...');
        
        for (const request of this.requestQueue) {
            try {
                await request.execute();
            } catch (error) {
                console.error('Erro ao processar item da fila:', error);
            }
        }
        
        this.requestQueue = [];
        this.showToast('success', 'Sincronizado', 'Todas as operações foram processadas');
    }
    
    // Mostrar banner de configuração
    showBanner() {
        this.elements.configBanner.classList.remove('hidden');
    }
    
    // Esconder banner de configuração
    hideBanner() {
        this.elements.configBanner.classList.add('hidden');
    }
}

// Adicionar animação de slideOut para toast
const style = document.createElement('style');
style.textContent = `
    @keyframes slideOut {
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Inicializar aplicação quando DOM estiver carregado
let clientManager;

document.addEventListener('DOMContentLoaded', () => {
    clientManager = new ClientManager();
    
    // Adicionar console helper para alternar modo de API
    window.toggleAPIMode = () => clientManager.toggleAPIMode();
    
    console.log('🎉 Aplicação iniciada!');
    console.log('💡 Dica: Execute toggleAPIMode() no console para alternar entre dados simulados e API real');
});

// Expor clientManager globalmente para acesso nos event handlers
window.clientManager = clientManager;