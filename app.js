/**
 * Main application initialization scope.
 * Handles the logic for the Ticket Management System SPA.
 */
document.addEventListener('DOMContentLoaded', () => {
    // --- 0. Theme Logic ---
    const themeSwitches = document.querySelectorAll('.theme-switch input[type="checkbox"]');
    const currentTheme = localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    
    function setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        themeSwitches.forEach(sw => sw.checked = (theme === 'dark'));
    }
    setTheme(currentTheme);

    themeSwitches.forEach(sw => {
        sw.addEventListener('change', (e) => {
            setTheme(e.target.checked ? 'dark' : 'light');
        });
    });

    // --- 1. Core State Management ---

    const originalFetch = window.fetch;
    window.fetch = async function() {
        let [resource, config] = arguments;
        if (typeof resource === 'string' && resource.startsWith('/api/') && !resource.startsWith('/api/login') && !resource.startsWith('/api/recover')) {
            config = config || {};
            config.headers = config.headers || {};
            config.headers['X-Session-ID'] = localStorage.getItem('fluxo_session_token') || '';
        }
        const response = await originalFetch(resource, config);
        if (response.status === 401 && !resource.startsWith('/api/login')) {
            localStorage.removeItem('fluxo_session_token');
            alert('Sessão expirada. Por favor, faça login novamente.');
            location.reload();
        }
        return response;
    };

    let tickets = []; // Local cache of tickets
    let technicians = []; // Local cache of technicians
    let currentUser = null; // Currently authenticated user
    let clientsData = []; // Local cache of clients
    let currentEditingClientId = null;
    
    try {
        const savedToken = localStorage.getItem('fluxo_session_token');
        if (savedToken) {
            fetchData();
        }
    } catch(e) {}

    /**
     * Authenticates with the backend and fetches global data to boot the application.
     * Prevents loading the main dashboard if not authenticated.
     */
    async function fetchData() {
        try {
            const resMe = await fetch('/api/me');
            if (!resMe.ok) throw new Error('Unauthorized');
            const dataMe = await resMe.json();
                        currentUser = dataMe.user;
            
            // Populate logged user display
            const displayUser = document.getElementById('display-logged-user');
            if(displayUser) {
                displayUser.textContent = currentUser.nome || currentUser.username || 'Usuário';
            }
            const resTickets = await fetch('/api/tickets');
            tickets = await resTickets.json();
            
            const resTechs = await fetch('/api/technicians');
            technicians = await resTechs.json();
            
            try {
                const resClients = await fetch('/api/clients');
                clientsData = await resClients.json();
            } catch (err) {
                console.error("No clients api or table yet", err);
            }
            
            initializeApp();
            document.getElementById('login-overlay').style.display = 'none';
        } catch (e) {
            console.error('Error fetching data:', e);
        }
    }

    function saveTickets() {}
    function saveTechnicians() {}

    // --- 2. DOM Elements Mapping ---
    // Theming & Nav
    const themeToggle = document.getElementById('checkbox');
    const navItems = document.querySelectorAll('.nav-item');
    const pages = document.querySelectorAll('.page');
    const pageTitle = document.getElementById('page-title');

    // Dashboard
    const countOpen = document.getElementById('count-open');
    const countWaiting = document.getElementById('count-waiting');
    const countTreating = document.getElementById('count-treating');
    const countClosed = document.getElementById('count-closed');
    const barOpen = document.getElementById('bar-open');
    const barWaiting = document.getElementById('bar-waiting');
    const barTreating = document.getElementById('bar-treating');
    const barClosed = document.getElementById('bar-closed');
    const slaList = document.getElementById('sla-list');

    // New Ticket Form
    const ticketForm = document.getElementById('ticket-form');
    const newTicketIdSpan = document.getElementById('new-ticket-id');
    const inputCnpj = document.getElementById('cliente-cnpj');
    const inputTelefone = document.getElementById('cliente-telefone');
    const inputOrcamento = document.getElementById('ticket-orcamento');
    const clientHistoryPanel = document.getElementById('client-history-panel');
    const historyCnpjSpan = document.getElementById('history-cnpj');
    const historyTableBody = document.querySelector('#history-table tbody');

    // Ticket List
    const mainTicketsTableBody = document.querySelector('#main-tickets-table tbody');
    const searchTicketInput = document.getElementById('search-ticket');
    const filterStatusSelect = document.getElementById('filter-status');

    // Modal
    const modal = document.getElementById('ticket-modal');
    const closeModalBtns = document.querySelectorAll('.close-modal');
    // Modal Elements for details...
    const modalTicketId = document.getElementById('modal-ticket-id');
    const modalCliente = document.getElementById('modal-cliente');
    const modalCnpj = document.getElementById('modal-cnpj');
    const modalContato = document.getElementById('modal-contato');
    const modalSolicitacao = document.getElementById('modal-solicitacao');
    const modalOrcamento = document.getElementById('modal-orcamento');
    const modalStatusUpdate = document.getElementById('modal-status-update');
    const modalTratativasList = document.getElementById('modal-tratativas-list');
    const newTratativaInput = document.getElementById('new-tratativa');
    const btnAddTratativa = document.getElementById('btn-add-tratativa');
    const modalAnexoContainer = document.getElementById('modal-anexo-container');

    let currentEditingTicketId = null;

    // Modal Total Time
    const modalTotalTimeContainer = document.getElementById('modal-total-time-container');
    const modalTotalTime = document.getElementById('modal-total-time');

    // History Page
    const historyQueryInput = document.getElementById('history-query-input');
    const btnSearchHistory = document.getElementById('btn-search-history');
    const historyResultsArea = document.getElementById('history-results-area');
    const historyQueryTableBody = document.querySelector('#history-query-table tbody');

    // Dashboard Filters
    const dashFilterClient = document.getElementById('dash-filter-client');
    const dashFilterCnpj = document.getElementById('dash-filter-cnpj');
    const dashFilterStatus = document.getElementById('dash-filter-status');

    // Export Buttons
    const btnExportCsv = document.getElementById('export-csv');
    const btnExportPdf = document.getElementById('export-pdf');

    // Settings Page
    const settingFontSize = document.getElementById('setting-font-size');
    const fontSizeDisplay = document.getElementById('font-size-display');
    const btnDownloadServerScript = document.getElementById('btn-download-server-script');
    const btnExportJson = document.getElementById('btn-export-json');
    const inputImportJson = document.getElementById('input-import-json');

    // Technicians Settings Tab
    const techNome = document.getElementById('tech-nome');
    const techTelefone = document.getElementById('tech-telefone');
    const techEmail = document.getElementById('tech-email');
    const btnAddTech = document.getElementById('btn-add-tech');
    const tableTechsBody = document.getElementById('table-techs-body');
    const tableTrashBody = document.getElementById('table-trash-body');

    // Technician Form/Modal elements
    const ticketTecnico = document.getElementById('ticket-tecnico');
    const modalTecnicoDisplay = document.getElementById('modal-tecnico-display');
    const modalTecnicoUpdate = document.getElementById('modal-tecnico-update');

    // Notepad
    const notepadText = document.getElementById('notepad-text');
    const notepadStatus = document.getElementById('notepad-status');
    const NOTEPAD_STORAGE_KEY = 'fluxo_notepad';

    // Calendar
    const calMonthYear = document.getElementById('cal-month-year');
    const calGrid = document.querySelector('.calendar-grid');
    const btnCalPrev = document.getElementById('cal-prev');
    const btnCalNext = document.getElementById('cal-next');
    const CALENDAR_STORAGE_KEY = 'fluxo_calendar_events';
    let calendarEvents = JSON.parse(localStorage.getItem(CALENDAR_STORAGE_KEY)) || {};
    let currentDateConfig = new Date();

    // --- 3. Initialization ---
    function initializeApp() {
        initTheme();
        setupNavigation();
        setupInputMasks();
        renderTechniciansList();
        populateTechnicianDropdowns();
        applyRBAC();
        refreshDashboard();
        renderTicketsList();
        generateNewTicketId();
        initNotepad();
        renderCalendar();
        if (typeof renderClientsList === 'function') renderClientsList();
        if (typeof populateClientsDatalist === 'function') populateClientsDatalist();
    }
    
    function applyRBAC() {
        if (!currentUser) return;
        const role = currentUser.role || 'tech';
        
        const navSettings = document.querySelector('a[href="#settings"]');
        const navAudit = document.getElementById('nav-audit');
        const navNewTicket = document.querySelector('a[href="#new-ticket"]');
        const navLixeira = document.querySelector('a[href="#lixeira"]');
        const navClients = document.getElementById('nav-clients');
        const btnNewClient = document.getElementById('btn-new-client');
        
        if (role === 'admin') {
            if(navSettings) navSettings.style.display = 'flex';
            if(navAudit) navAudit.style.display = 'flex';
            if(navNewTicket) navNewTicket.style.display = 'flex';
            if(navLixeira) navLixeira.style.display = 'flex';
            if(navClients) navClients.style.display = 'flex';
            if(btnNewClient) btnNewClient.style.display = 'inline-block';
        } else if (role === 'tech') {
            if(navSettings) navSettings.style.display = 'none';
            if(navAudit) navAudit.style.display = 'none';
            if(navNewTicket) navNewTicket.style.display = 'flex';
            if(navLixeira) navLixeira.style.display = 'none';
            if(navClients) navClients.style.display = 'flex';
            if(btnNewClient) btnNewClient.style.display = 'inline-block';
        } else {
            if(navSettings) navSettings.style.display = 'none';
            if(navAudit) navAudit.style.display = 'none';
            if(navNewTicket) navNewTicket.style.display = 'none';
            if(navLixeira) navLixeira.style.display = 'none';
            if(navClients) navClients.style.display = 'flex'; 
            if(btnNewClient) btnNewClient.style.display = 'none';
        }
    }
    
    function fetchAuditLogs() {
        if (!currentUser || currentUser.role !== 'admin') return;
        const tbody = document.getElementById('table-audit-body');
        if(!tbody) return;
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Carregando...</td></tr>';
        fetch('/api/audit')
            .then(res => res.json())
            .then(logs => {
                tbody.innerHTML = '';
                if (logs.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Nenhum log de auditoria encontrado.</td></tr>';
                    return;
                }
                logs.forEach(log => {
                    const row = document.createElement('tr');
                    const ld = new Date(log.date);
                    row.innerHTML = `
                        <td>${ld.toLocaleDateString('pt-BR')} ${ld.toLocaleTimeString('pt-BR')}</td>
                        <td>${log.username}</td>
                        <td>${log.action}</td>
                        <td>${log.target_id || '-'}</td>
                    `;
                    tbody.appendChild(row);
                });
            });
    }

    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const u = document.getElementById('login-username').value;
        const p = document.getElementById('login-password').value;
        const err = document.getElementById('login-error');
        err.style.display = 'none';
        
        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({username: u, password: p})
            });
            const data = await res.json();
            if (data.success) {
                currentUser = data.user;
                localStorage.setItem('fluxo_session_token', data.token);
                applyRBAC();
                document.getElementById('dash-filter-client').value = '';
                document.getElementById('dash-filter-cnpj').value = '';
                fetchData();
            } else {
                err.innerText = data.error || 'Credenciais inválidas';
                err.style.display = 'block';
            }
        } catch (error) {
            err.innerText = 'Erro ao conectar ao servidor.';
            err.style.display = 'block';
        }
    });

    /**
     * Valida política de senha forte (mínimo 6 chars, 1 maiúscula, 1 minúscula e 1 caractere especial)
     */
    function validatePassword(pwd) {
        const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{6,}$/;
        return regex.test(pwd);
    }

    // --- Password Recovery Logic ---
    const linkForgot = document.getElementById('link-forgot-password');
    const linkBack = document.getElementById('btn-back-login');
    const loginForm = document.getElementById('login-form');
    const recoverForm = document.getElementById('recover-form');
    const recoverMsg = document.getElementById('recover-message');

    if (linkForgot) {
        linkForgot.addEventListener('click', (e) => {
            e.preventDefault();
            loginForm.style.display = 'none';
            linkForgot.style.display = 'none';
            document.getElementById('login-error').style.display = 'none';
            recoverForm.style.display = 'block';
            linkBack.style.display = 'block';
            recoverMsg.style.display = 'none';
        });
    }

    if (linkBack) {
        linkBack.addEventListener('click', (e) => {
            e.preventDefault();
            recoverForm.style.display = 'none';
            linkBack.style.display = 'none';
            recoverMsg.style.display = 'none';
            loginForm.style.display = 'block';
            linkForgot.style.display = 'block';
        });
    }

    if (recoverForm) {
        recoverForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('recover-username').value.trim();
            const newPwd = document.getElementById('recover-password').value;
            const confirmPwd = document.getElementById('recover-password-confirm').value;
            
            recoverMsg.style.display = 'none';

            if (newPwd !== confirmPwd) {
                recoverMsg.innerText = 'As senhas não conferem.';
                recoverMsg.style.color = 'red';
                recoverMsg.style.display = 'block';
                return;
            }

            if (!validatePassword(newPwd)) {
                recoverMsg.innerText = 'Senha fraca! Siga a regra: mín 6 caracteres, pelo menos 1 maiúscula, 1 minúscula e 1 caractere especial.';
                recoverMsg.style.color = 'red';
                recoverMsg.style.display = 'block';
                return;
            }

            try {
                const res = await fetch('/api/recover', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({username: username, new_password: newPwd})
                });
                const data = await res.json();
                
                if (data.success) {
                    recoverMsg.innerText = 'Senha atualizada com sucesso! Volte ao login.';
                    recoverMsg.style.color = 'green';
                    recoverMsg.style.display = 'block';
                    recoverForm.reset();
                } else {
                    recoverMsg.innerText = data.error || 'Erro ao recuperar senha.';
                    recoverMsg.style.color = 'red';
                    recoverMsg.style.display = 'block';
                }
            } catch (err) {
                recoverMsg.innerText = 'Erro ao conectar ao servidor.';
                recoverMsg.style.color = 'red';
                recoverMsg.style.display = 'block';
            }
        });
    }

    document.getElementById('btn-logout').addEventListener('click', (e) => {
        e.preventDefault();
        location.reload();
    });

    // --- 4. Function Definitions ---

    function getSessionToken() {
        return localStorage.getItem('fluxo_session_token') || '';
    }


    // Theming
    function initTheme() {
        const currentTheme = localStorage.getItem('theme') || 'light';
        if (currentTheme === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            themeToggle.checked = true;
        }

        themeToggle.addEventListener('change', (e) => {
            if (e.target.checked) {
                document.documentElement.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
            } else {
                document.documentElement.setAttribute('data-theme', 'light');
                localStorage.setItem('theme', 'light');
            }
        });

        // Font Size init
        const savedFontSize = localStorage.getItem('base_font_size');
        if (savedFontSize) {
            document.documentElement.style.setProperty('--base-font-size', savedFontSize + 'px');
            settingFontSize.value = savedFontSize;
            fontSizeDisplay.innerText = savedFontSize + 'px';
        }
    }

    // Navigation
    function setupNavigation() {
        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const currentLink = e.currentTarget;
                
                document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
                document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
                
                currentLink.classList.add('active');
                const targetId = currentLink.getAttribute('href').substring(1);
                
                const targetSec = document.getElementById(targetId);
                if (targetSec) targetSec.classList.add('active');
                
                pageTitle.innerText = currentLink.innerText.trim();

                if(targetId === 'dashboard') refreshDashboard();
                if(targetId === 'ticket-list') renderTicketsList();
                if(targetId === 'lixeira') renderTrashList();
                if(targetId === 'clients') renderClientsList();
                if(targetId === 'new-ticket') populateTechnicianDropdowns();
                if(targetId === 'audit') fetchAuditLogs();
            });
        });
    }

    // Input Masks
    function setupInputMasks() {
        inputCnpj.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 14) value = value.slice(0, 14);
            value = value.replace(/^(\d{2})(\d)/, '$1.$2');
            value = value.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
            value = value.replace(/\.(\d{3})(\d)/, '.$1/$2');
            value = value.replace(/(\d{4})(\d)/, '$1-$2');
            e.target.value = value;
            
            checkClientIntelligence(value);
        });

        inputTelefone.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0,11);
            if (value.length > 2) {
                value = `(${value.substring(0,2)}) ${value.substring(2)}`;
            }
            if (value.length > 10) {
                value = `${value.substring(0,10)}-${value.substring(10)}`;
            }
            e.target.value = value;
        });

        inputOrcamento.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value === '') {
                e.target.value = '';
                return;
            }
            value = (parseInt(value) / 100).toFixed(2);
            e.target.value = value.replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        });
    }

    function generateNewTicketId() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const secs = String(now.getSeconds()).padStart(2, '0');
        newTicketIdSpan.innerText = `${year}${month}${day}-${hours}${mins}${secs}`;
    }

    // Client Intelligence
    function checkClientIntelligence(cnpj) {
        if (cnpj.length === 18) { // Complete CNPJ 00.000.000/0000-00
            const history = tickets.filter(t => t.cnpj === cnpj);
            if (history.length > 0) {
                clientHistoryPanel.classList.remove('hidden');
                historyCnpjSpan.innerText = cnpj;
                historyTableBody.innerHTML = '';
                
                history.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).forEach(t => {
                    const row = document.createElement('tr');
                    const dateStr = new Date(t.createdAt).toLocaleDateString();
                    row.innerHTML = `
                        <td><strong>${t.id}</strong></td>
                        <td>${dateStr}</td>
                        <td><span class="status-badge status-${formatStatusClass(t.status)}">${t.status}</span></td>
                        <td><div style="max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${t.solicitacao}">${t.solicitacao}</div></td>
                    `;
                    historyTableBody.appendChild(row);
                });
            } else {
                clientHistoryPanel.classList.add('hidden');
            }
        } else {
            clientHistoryPanel.classList.add('hidden');
        }
    }

    function formatStatusClass(status) {
        return status.toLowerCase().replace(/\s+/g, '-');
    }

    // Ticket Creation
    ticketForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const fileInput = document.getElementById('ticket-anexo');
        let anexoBase64 = '';
        if (fileInput && fileInput.files.length > 0) {
            const file = fileInput.files[0];
            anexoBase64 = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(file);
            });
        }
        
        const now = new Date();
        const newTicket = {
            id: newTicketIdSpan.innerText,
            cliente: document.getElementById('cliente-nome').value,
            cnpj: document.getElementById('cliente-cnpj').value,
            telefone: document.getElementById('cliente-telefone').value,
            email: document.getElementById('cliente-email').value,
            solicitacao: document.getElementById('ticket-solicitacao').value,
            orcamento: document.getElementById('ticket-orcamento').value,
            category: document.getElementById('ticket-category').value,
            is_paid: document.getElementById('ticket-paid').checked,
            status: document.getElementById('ticket-status').value,
            tecnico: ticketTecnico.value,
            createdAt: now.toISOString(),
            logs: [{
                date: now.toISOString(),
                text: "Ticket criado inicialmente no sistema.",
                type: 'creation'
            }],
            anexo: anexoBase64
        };

        if (newTicket.status === 'Encerrado') {
            newTicket.closedAt = now.toISOString();
        }

        fetch('/api/tickets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
            body: JSON.stringify(newTicket)
        }).then(() => {
            tickets.push(newTicket);
            renderTicketsList();
            refreshDashboard();
        });
        
        // Reset form
        ticketForm.reset();
        generateNewTicketId();
        clientHistoryPanel.classList.add('hidden');
        
        // Go back to Dashboard
        navItems[0].click();
        
        alert(`Ticket ${newTicket.id} criado com sucesso!`);
    });

    // Sub-function: Calculate Age (SLA)
    function calculateAge(createdAtIso) {
        const createdMs = new Date(createdAtIso).getTime();
        const nowMs = new Date().getTime();
        const diffMs = nowMs - createdMs;
        
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const diffHours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
        
        if (diffDays > 0) return `${diffDays}d ${diffHours}h`;
        return `${diffHours}h`;
    }

    function getAgeInHrs(createdAtIso) {
        const createdMs = new Date(createdAtIso).getTime();
        const nowMs = new Date().getTime();
        return (nowMs - createdMs) / (1000 * 60 * 60);
    }

    function calculateTotalTime(startIso, endIso) {
        if (!startIso || !endIso) return '';
        const createdMs = new Date(startIso).getTime();
        const endMs = new Date(endIso).getTime();
        const diffMs = endMs - createdMs;
        
        if (diffMs < 0) return '0 min';

        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const diffHours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
        const diffMins = Math.floor((diffMs / (1000 * 60)) % 60);

        let res = [];
        if (diffDays > 0) res.push(`${diffDays} dia(s)`);
        if (diffHours > 0) res.push(`${diffHours} hr(s)`);
        if (diffMins > 0 || res.length === 0) res.push(`${diffMins} min`);
        
        return res.join(' e ');
    }

    /**
     * Core update engine for the Dashboard screen.
     * Filters tickets by CNPJ/Status/Cliente and recalculates status counts, progressing bars, and SLAs.
     */
    function refreshDashboard() {
        const clientQuery = dashFilterClient.value.trim().toLowerCase();
        const cnpjQuery = dashFilterCnpj.value.trim();
        const statusQuery = dashFilterStatus.value;

        // Apply filters to dashboard view
        let filteredTickets = tickets.filter(t => {
            if (t.deleted) return false;
            const matchClient = !clientQuery || t.cliente.toLowerCase().includes(clientQuery);
            const matchCnpj = !cnpjQuery || t.cnpj.includes(cnpjQuery);
            const matchStatus = statusQuery === 'Todos' || t.status === statusQuery;
            return matchClient && matchCnpj && matchStatus;
        });

        const open = filteredTickets.filter(t => t.status === 'Em Aberto');
        const waiting = filteredTickets.filter(t => t.status === 'Aguardando Cliente');
        const treating = filteredTickets.filter(t => t.status === 'Em Tratativa');
        const closed = filteredTickets.filter(t => t.status === 'Encerrado');

        const total = filteredTickets.length || 1; // avoid / 0

        // Update Cards
        countOpen.innerText = open.length;
        countWaiting.innerText = waiting.length;
        countTreating.innerText = treating.length;
        countClosed.innerText = closed.length;

        // Update Chart Bars
        barOpen.style.width = `${(open.length / total) * 100}%`;
        barWaiting.style.width = `${(waiting.length / total) * 100}%`;
        barTreating.style.width = `${(treating.length / total) * 100}%`;
        barClosed.style.width = `${(closed.length / total) * 100}%`;

        // Update SLA Widget (Only unresolved tickets from filtered list)
        slaList.innerHTML = '';
        const unresolved = filteredTickets.filter(t => t.status !== 'Encerrado');
        
        if (unresolved.length === 0) {
            slaList.innerHTML = '<p class="text-muted">Nenhum ticket pendente. Ótimo trabalho!</p>';
        } else {
            // Sort by oldest first
            unresolved.sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt));
            // Take top 5 oldest
            unresolved.slice(0, 5).forEach(t => {
                const ageHrs = getAgeInHrs(t.createdAt);
                let ageClass = 'sla-warning';
                if (ageHrs > 48) ageClass = 'sla-critical';
                
                const item = document.createElement('div');
                item.className = 'sla-item';
                item.innerHTML = `
                    <div style="display: flex; justify-content: space-between;">
                        <span class="sla-title">#${t.id} - ${t.cliente}</span>
                        <span class="sla-age ${ageClass}"><i class="fa-regular fa-clock"></i> ${calculateAge(t.createdAt)}</span>
                    </div>
                `;
                slaList.appendChild(item);
            });
        }

        // Upcoming Events
        renderUpcomingEvents();
    }

    function renderUpcomingEvents() {
        const container = document.getElementById('dash-upcoming-events');
        if (!container) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Build a flat list of upcoming events from calendarEvents object
        // calendarEvents = { 'YYYY-M-D': ['event1', 'event2'], ... }
        const upcoming = [];
        Object.entries(calendarEvents).forEach(([dateKey, events]) => {
            const [year, month, day] = dateKey.split('-').map(Number);
            const evDate = new Date(year, month - 1, day);
            if (evDate >= today) {
                events.forEach(ev => upcoming.push({ date: evDate, label: ev }));
            }
        });

        // Sort chronologically, keep only next 6
        upcoming.sort((a, b) => a.date - b.date);
        const next = upcoming.slice(0, 6);

        container.innerHTML = '';

        if (next.length === 0) {
            container.innerHTML = '<p class="text-muted" style="font-size:0.85rem;">Nenhum evento próximo agendado.</p>';
            return;
        }

        next.forEach(ev => {
            const dateLabel = ev.date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
            const isToday = ev.date.getTime() === today.getTime();
            const isTomorrow = ev.date.getTime() === today.getTime() + 86400000;
            let badge = '';
            if (isToday) badge = '<span style="background: #e53e3e; color:#fff; border-radius:4px; font-size:0.7rem; padding: 1px 6px; margin-left:4px;">Hoje</span>';
            else if (isTomorrow) badge = '<span style="background: #d69e2e; color:#fff; border-radius:4px; font-size:0.7rem; padding: 1px 6px; margin-left:4px;">Amanhã</span>';

            const div = document.createElement('div');
            div.style.cssText = 'display:flex; align-items:center; gap:0.5rem; padding: 0.5rem 0; border-bottom: 1px solid var(--border-color);';
            div.innerHTML = `
                <i class="fa-regular fa-calendar-check" style="color: var(--accent-primary); flex-shrink:0;"></i>
                <div style="flex:1; min-width:0;">
                    <div style="font-size:0.82rem; font-weight:600;">${ev.label}${badge}</div>
                    <div style="font-size:0.75rem; color: var(--text-muted);">${dateLabel}</div>
                </div>
            `;
            container.appendChild(div);
        });
    }

    dashFilterClient.addEventListener('input', refreshDashboard);
    dashFilterCnpj.addEventListener('input', refreshDashboard);
    dashFilterStatus.addEventListener('change', refreshDashboard);

    /**
     * Re-renders the main tickets list based on current active tickets array and applied search inputs.
     * Injects rows dynamically into the tbody.
     */
    function renderTicketsList() {
        mainTicketsTableBody.innerHTML = '';
        const searchTerm = searchTicketInput.value.toLowerCase();
        const filterStatus = filterStatusSelect.value;
        
        const filtered = tickets.filter(t => {
            if (t.deleted) return false;
            const matchesSearch = t.id.toLowerCase().includes(searchTerm) || 
                                  t.cliente.toLowerCase().includes(searchTerm) ||
                                  t.cnpj.includes(searchTerm);
            const matchesStatus = filterStatus === 'Todos' || t.status === filterStatus;
            return matchesSearch && matchesStatus;
        });

        // Show newest first
        filtered.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).forEach(t => {
            const row = document.createElement('tr');
            const dateStr = new Date(t.createdAt).toLocaleDateString();
            const ageStr = t.status === 'Encerrado' ? 'Finalizado' : calculateAge(t.createdAt);
            
            const viewBtn = document.createElement('button');
            viewBtn.className = 'btn btn-primary btn-sm';
            viewBtn.innerHTML = '<i class="fa-solid fa-eye"></i> Abrir';
            viewBtn.addEventListener('click', (e) => { e.stopPropagation(); openTicketModal(t.id); });

            const delBtn = document.createElement('button');
            delBtn.className = 'btn btn-sm';
            delBtn.title = 'Mover para Lixeira';
            delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
            delBtn.style.cssText = 'background: transparent; border: 1px solid #e53e3e; color: #e53e3e; border-radius: 4px; padding: 0.35rem 0.6rem; cursor: pointer;';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm('Mover o ticket para a Lixeira?')) {
                    softDeleteTicket(t.id);
                }
            });

            const actionsDiv = document.createElement('div');
            actionsDiv.style.cssText = 'display: flex; gap: 0.5rem; align-items: center;';
            actionsDiv.appendChild(viewBtn);
            if (currentUser && currentUser.role !== 'leitura') {
                actionsDiv.appendChild(delBtn);
            }

            row.innerHTML = `
                <td><strong>${t.id}</strong></td>
                <td>${t.cliente}</td>
                <td>${dateStr}</td>
                <td>${ageStr}</td>
                <td><span class="status-badge" style="background:var(--bg-panel); color:var(--text-color); border: 1px solid var(--border-color);">${t.category || '-'}</span></td>
                <td><span class="status-badge status-${formatStatusClass(t.status)}">${t.status}</span></td>
            `;
            const actionsTd = document.createElement('td');
            actionsTd.appendChild(actionsDiv);
            row.appendChild(actionsTd);

            mainTicketsTableBody.appendChild(row);
        });

        // Events are handled directly on button elements above
    }

    // Remove the old delegated handler - it is no longer needed

    searchTicketInput.addEventListener('input', renderTicketsList);
    filterStatusSelect.addEventListener('change', renderTicketsList);

    // Modal Engine & Updates
    function openTicketModal(id) {
        const t = tickets.find(x => x.id === id);
        if (!t) return;
        currentEditingTicketId = id;

        // Always refresh technician list in modal before showing
        populateTechnicianDropdowns();

        modalTicketId.innerText = t.id;
        modalCliente.innerText = t.cliente;
        modalCnpj.innerText = t.cnpj;
        modalContato.innerText = `${t.telefone} | ${t.email}`;
        modalSolicitacao.textContent = t.solicitacao;
        modalOrcamento.textContent = t.orcamento || '0,00';
        
        if (t.anexo && modalAnexoContainer) {
            modalAnexoContainer.innerHTML = `<p class="text-sm mb-2" style="background:var(--bg-main); padding: 0.5rem; margin: 0; box-sizing:border-box;"><strong><i class="fa-solid fa-paperclip"></i> Anexo Fornecido:</strong></p><img src="${t.anexo}" style="width: 100%; height: auto; display: block; background: #e2e8f0; cursor: pointer;" onclick="window.open('${t.anexo}', '_blank')" />`;
            modalAnexoContainer.style.display = 'block';
        } else if (modalAnexoContainer) {
            modalAnexoContainer.innerHTML = '';
            modalAnexoContainer.style.display = 'none';
        }

        modalTecnicoDisplay.innerText = t.tecnico || 'Não Atribuído';
        modalTecnicoUpdate.value = '';
        modalStatusUpdate.value = t.status;
        
        const catElem = document.getElementById('modal-category');
        if(catElem) catElem.innerText = t.category || 'Sem Categoria';
        const paidElem = document.getElementById('modal-paid-status');
        if(paidElem) paidElem.innerHTML = t.is_paid ? '<span style="color:green; font-weight:bold;">Sim</span>' : '<span style="color:gray; font-weight:bold;">Não</span>';
        
        const catUpd = document.getElementById('modal-category-update');
        if(catUpd) catUpd.value = t.category || '';
        const paidUpd = document.getElementById('modal-paid-update');
        if(paidUpd) paidUpd.checked = !!t.is_paid;

        const editControls = document.getElementById('modal-edit-controls');
        const addLogBox = document.querySelector('.add-log-box');
        if(currentUser && currentUser.role === 'leitura') {
            if(editControls) editControls.style.display = 'none';
            if(addLogBox) addLogBox.style.display = 'none';
        } else {
            if(editControls) editControls.style.display = 'block';
            if(addLogBox) addLogBox.style.display = 'block';
        }

        if (t.status === 'Encerrado' && t.closedAt) {
            modalTotalTimeContainer.classList.remove('hidden');
            modalTotalTime.innerText = calculateTotalTime(t.createdAt, t.closedAt);
        } else {
            modalTotalTimeContainer.classList.add('hidden');
        }

        renderTratativas(t.logs);
        modal.classList.add('active');
        
        fetch('/api/audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
            body: JSON.stringify({ action: 'Visualizou Ticket', target_id: t.id })
        });
    }

    function renderTratativas(logs) {
        modalTratativasList.innerHTML = '';
        logs.forEach(log => {
            const div = document.createElement('div');
            div.className = `log-entry ${log.type === 'status_change' ? 'status-change' : ''}`;
            const dt = new Date(log.date);
            div.innerHTML = `
                <div class="log-header">
                    <span>${log.type === 'creation' ? '<i class="fa-solid fa-star"></i> Criação' : '<i class="fa-solid fa-comment-dots"></i> Atualização'}</span>
                    <span>${dt.toLocaleDateString()} ${dt.toLocaleTimeString()}</span>
                </div>
                <div class="log-body">${log.text}</div>
            `;
            modalTratativasList.appendChild(div);
        });
        // Scroll to bottom
        modalTratativasList.scrollTop = modalTratativasList.scrollHeight;
    }

    // Modal Events
    // Instead of directly using the window element in index.html like <span class="close">&times;</span>, 
    // We attach click events to all items with '.close-modal' class
    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const m = e.currentTarget.closest('.modal');
            if (m) m.classList.remove('active');
            currentEditingTicketId = null;
        });
    });
    
    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('fluxo_session_token');
            window.location.reload();
        });
    }

    btnAddTratativa.addEventListener('click', () => {
        if (!currentEditingTicketId) return;
        
        const newText = newTratativaInput.value.trim();
        const newStatus = modalStatusUpdate.value;
        const newTecnico = modalTecnicoUpdate.value;
        const now = new Date().toISOString();
        const t = tickets.find(x => x.id === currentEditingTicketId);
        let logAdded = false;

        if (newStatus !== t.status) {
            let statusLog = `Status alterado de [${t.status}] para [${newStatus}].`;
            
            if (newStatus === 'Encerrado') {
                t.closedAt = now;
                try {
                    const totalTime = calculateTotalTime(t.createdAt, t.closedAt);
                    statusLog += ` Tempo Total: ${totalTime}`;
                    
                    if (modalTotalTimeContainer && modalTotalTime) {
                        modalTotalTimeContainer.classList.remove('hidden');
                        modalTotalTime.innerText = totalTime;
                    }
                } catch(e) { console.error('Error calculating SLA', e); }
            } else {
                if (modalTotalTimeContainer) {
                    modalTotalTimeContainer.classList.add('hidden');
                }
            }

            t.logs.push({
                date: now,
                text: statusLog,
                type: 'status_change'
            });
            t.status = newStatus;
            logAdded = true;
        }

        if (newTecnico && newTecnico !== (t.tecnico || '')) {
            const oldTec = t.tecnico || 'Não Atribuído';
            t.tecnico = newTecnico;
            t.logs.push({
                date: now,
                text: `Técnico transferido: de [${oldTec}] para [${newTecnico}]`,
                type: 'status_change'
            });
            logAdded = true;
            modalTecnicoDisplay.innerText = t.tecnico;
            modalTecnicoUpdate.value = '';
        }
        
        const hasPropsChanged = (newCategory !== (t.category || '')) || (newPaid !== !!t.is_paid) || (newStatus !== t.status) || (newTecnico && newTecnico !== t.tecnico);

        if (newText) {
            // Append explicit message
            if (!t.logs) t.logs = [];
            t.logs.push({
                date: now,
                text: newText,
                type: 'update'
            });
            logAdded = true;
        }

        if (logAdded || hasPropsChanged) {
            let changedText = "";
            if(newStatus !== t.status) changedText += `Status alterado para ${newStatus}. `;
            if(newTecnico && newTecnico !== t.tecnico) changedText += `Transferido para ${newTecnico}. `;
            if(newCategory !== (t.category || '')) changedText += `Categoria alterada. `;
            if(newPaid !== !!t.is_paid) changedText += `Status de pagamento alterado. `;
            
            if (!logAdded && changedText !== "") {
                if (!t.logs) t.logs = [];
                t.logs.push({
                    date: now,
                    text: changedText,
                    type: 'status_change'
                });
                logAdded = true;
            }

            const updates = {
                status: newStatus,
                tecnico: newTecnico || t.tecnico,
                closedAt: newStatus === 'Encerrado' ? now : t.closedAt,
                category: newCategory,
                is_paid: newPaid,
                newLogs: logAdded ? [t.logs[t.logs.length - 1]] : []
            };
            
            fetch('/api/tickets/' + t.id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
                body: JSON.stringify(updates)
            }).then(() => {
                t.status = newStatus;
                t.tecnico = updates.tecnico;
                t.closedAt = updates.closedAt;
                t.category = newCategory;
                t.is_paid = newPaid;
                renderTratativas(t.logs);
                newTratativaInput.value = '';
                renderTicketsList();
                refreshDashboard();
            });
        }
    });

    // History Query Engine
    btnSearchHistory.addEventListener('click', () => {
        const query = historyQueryInput.value.trim().toLowerCase();
        if (!query) return;

        const results = tickets.filter(t => 
            !t.deleted && (
            t.cliente.toLowerCase().includes(query) || 
            t.cnpj.includes(query))
        );

        historyQueryTableBody.innerHTML = '';
        
        if (results.length === 0) {
            historyQueryTableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">Nenhum ticket encontrado para esta busca.</td></tr>';
        } else {
            // Sort newest first
            results.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).forEach(t => {
                const row = document.createElement('tr');
                const dateStr = new Date(t.createdAt).toLocaleDateString();
                const totalTimeStr = (t.status === 'Encerrado' && t.closedAt) ? calculateTotalTime(t.createdAt, t.closedAt) : '-';
                
                row.innerHTML = `
                    <td><strong>${t.id}</strong></td>
                    <td>${t.cliente}<br><small class="text-muted">${t.cnpj}</small></td>
                    <td>${dateStr}</td>
                    <td><span class="status-badge" style="background:var(--bg-panel); color:var(--text-color); border: 1px solid var(--border-color);">${t.category || '-'}</span></td>
                    <td><span class="status-badge status-${formatStatusClass(t.status)}">${t.status}</span></td>
                    <td>${totalTimeStr}</td>
                    <td>
                        <button class="btn btn-primary btn-sm btn-view-ticket" data-id="${t.id}">
                            <i class="fa-solid fa-eye"></i> Ver
                        </button>
                    </td>
                `;
                historyQueryTableBody.appendChild(row);
            });

            // Re-attach modal events to these buttons
            historyQueryTableBody.querySelectorAll('.btn-view-ticket').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.currentTarget.getAttribute('data-id');
                    openTicketModal(id);
                });
            });
        }
        
        historyResultsArea.classList.remove('hidden');
    });

    historyQueryInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') btnSearchHistory.click();
    });

    // --- 5. Export Engine ---
    btnExportCsv.addEventListener('click', () => {
        if(tickets.length === 0) {
            alert('Nenhum ticket para exportar.');
            return;
        }
        
        let csvContent = "data:text/csv;charset=utf-8,";
        // Header
        csvContent += "ID,Cliente,CNPJ,Criado Em,Status,Orcamento\\n";
        
        // Rows
        tickets.forEach(row => {
            let orc = row.orcamento ? row.orcamento.replace(',','.') : '0';
            let rowStr = `${row.id},"${row.cliente}","${row.cnpj}",${row.createdAt},"${row.status}",${orc}`;
            csvContent += rowStr + "\\n";
        });
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "fluxo_id_tickets.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    btnExportPdf.addEventListener('click', () => {
        if(tickets.length === 0) {
            alert('Nenhum ticket para exportar.');
            return;
        }
        
        const { window } = globalThis;
        if (!window.jspdf) {
            alert('Biblioteca jsPDF não carregada. Certifique-se de estar conectado à internet.');
            return;
        }
        
        const doc = new window.jspdf.jsPDF();
        
        doc.setFontSize(18);
        doc.text("Relatório de Tickets - Fluxo-ID", 14, 22);
        
        doc.setFontSize(11);
        doc.text(`Gerado em: ${new Date().toLocaleString()}`, 14, 30);
        
        // Define headers
        const tableColumn = ["ID", "Cliente", "CNPJ", "Status", "Abertura"];
        const tableRows = [];
        
        // Define rows
        tickets.forEach(ticket => {
            const ticketData = [
                ticket.id,
                ticket.cliente,
                ticket.cnpj,
                ticket.status,
                new Date(ticket.createdAt).toLocaleDateString()
            ];
            tableRows.push(ticketData);
        });
        
        doc.autoTable({
            head: [tableColumn],
            body: tableRows,
            startY: 40,
            theme: 'grid',
            styles: { fontSize: 9, font: 'helvetica' },
            headStyles: { fillColor: [59, 130, 246] } // matches var(--primary)
        });
        
        doc.save("fluxo_id_tickets.pdf");
    });

    // --- 6. Notepad Engine ---
    function initNotepad() {
        // Load saved text
        const savedText = localStorage.getItem(NOTEPAD_STORAGE_KEY);
        if (savedText) {
            notepadText.value = savedText;
        }

        // Auto-save with debounce
        let timeout = null;
        notepadText.addEventListener('input', () => {
            notepadStatus.innerText = 'Salvando...';
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                localStorage.setItem(NOTEPAD_STORAGE_KEY, notepadText.value);
                notepadStatus.innerText = 'Salvo ' + new Date().toLocaleTimeString();
            }, 800);
        });
    }

    // --- 7. Calendar Engine ---
    function renderCalendar() {
        const year = currentDateConfig.getFullYear();
        const month = currentDateConfig.getMonth(); // 0-11
        
        // Month Names
        const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        calMonthYear.innerText = `${monthNames[month]} ${year}`;

        // Keep the first 7 header items, remove old days
        const headers = Array.from(calGrid.children).slice(0, 7);
        calGrid.innerHTML = '';
        headers.forEach(h => calGrid.appendChild(h));

        // Calculate days
        const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0(Sun) - 6(Sat)
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        // 1. Empty boxes before start date
        for (let i = 0; i < firstDayOfMonth; i++) {
            const emptyDiv = document.createElement('div');
            emptyDiv.className = 'cal-day empty';
            calGrid.appendChild(emptyDiv);
        }

        const todayObj = new Date();
        const isCurrentMonth = (todayObj.getMonth() === month && todayObj.getFullYear() === year);
        const todayDate = todayObj.getDate();

        // 2. Actual days
        for (let i = 1; i <= daysInMonth; i++) {
            const dayDiv = document.createElement('div');
            dayDiv.className = 'cal-day';
            if (isCurrentMonth && i === todayDate) {
                dayDiv.classList.add('today');
            }

            // Key for lookup (YYYY-MM-DD format)
            const dateKey = `${year}-${String(month+1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            
            dayDiv.innerHTML = `<div class="day-number">${i}</div>
                                <div class="cal-events"></div>`;
            
            // Events rendering
            const eventsContainer = dayDiv.querySelector('.cal-events');
            if (calendarEvents[dateKey]) {
                calendarEvents[dateKey].forEach(eventText => {
                    const evDiv = document.createElement('div');
                    evDiv.className = 'cal-event';
                    evDiv.innerText = eventText;
                    evDiv.title = eventText;
                    eventsContainer.appendChild(evDiv);
                });
            }

            // Add Event Handler
            dayDiv.addEventListener('click', () => {
                const newEvent = prompt(`Adicionar agendamento para ${i}/${month+1}/${year}:`);
                if (newEvent && newEvent.trim() !== '') {
                    if (!calendarEvents[dateKey]) {
                        calendarEvents[dateKey] = [];
                    }
                    calendarEvents[dateKey].push(newEvent.trim());
                    localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(calendarEvents));
                    renderCalendar(); // Re-render to show new event
                }
            });

            calGrid.appendChild(dayDiv);
        }
    }

    btnCalPrev.addEventListener('click', () => {
        currentDateConfig.setMonth(currentDateConfig.getMonth() - 1);
        renderCalendar();
    });

    btnCalNext.addEventListener('click', () => {
        currentDateConfig.setMonth(currentDateConfig.getMonth() + 1);
        renderCalendar();
    });

    // --- 7. Settings Engine ---
    settingFontSize.addEventListener('input', (e) => {
        const val = e.target.value;
        document.documentElement.style.setProperty('--base-font-size', val + 'px');
        fontSizeDisplay.innerText = val + 'px';
        localStorage.setItem('base_font_size', val);
    });

    btnDownloadServerScript.addEventListener('click', () => {
        const link = document.createElement('a');
        link.href = 'StartServer.bat';
        link.download = 'StartServer.bat';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    const btnSavePort = document.getElementById('btn-save-port');
    if (btnSavePort) {
        btnSavePort.addEventListener('click', async () => {
            const port = document.getElementById('setting-server-port').value;
            if (!port) return;
            try {
                const res = await fetch('/api/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({port: port})
                });
                const data = await res.json();
                if(data.success) {
                    alert('Porta atualizada com sucesso! Você precisa fechar o servidor atual e rodar o StartServer.bat novamente para aplicar a mudança.');
                } else {
                    alert('Erro ao atualizar porta.');
                }
            } catch (e) {
                alert('Erro de conexão ao salvar porta.');
            }
        });
    }

    btnExportJson.addEventListener('click', async () => {
        try {
            const res = await fetch('/api/export');
            if (!res.ok) throw new Error('Falha ao exportar do servidor');
            const data = await res.json();
            
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
            const link = document.createElement('a');
            link.href = dataStr;
            const date = new Date().toISOString().slice(0, 10);
            link.download = `backup_fluxoid_full_${date}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch(e) {
            alert('Erro ao gerar exportação completa do banco de dados.');
        }
    });

    inputImportJson.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!confirm('ATENÇÃO: Importar um banco de dados irá apagar e sobrescrever TODA a base atual (Tickets, Clientes, Usuários/Técnicos). Tem certeza que quer continuar?')) {
            e.target.value = ''; // reset
            return;
        }

        const reader = new FileReader();
        reader.onload = async function(event) {
            try {
                const importedData = JSON.parse(event.target.result);
                const res = await fetch('/api/import', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
                    body: JSON.stringify(importedData)
                });
                const responseData = await res.json();
                
                if (responseData.success) {
                    alert('Banco de Dados importado e restaurado com sucesso! A página será recarregada.');
                    window.location.reload();
                } else {
                    alert('Erro na API ao importar: ' + (responseData.error || 'Desconhecido'));
                }
            } catch (err) {
                console.error("Parse Error", err);
                alert('Erro ao ler ou processar o JSON. O arquivo pode estar corrompido ou no formato incorreto.');
            }
        };
        reader.readAsText(file);
        e.target.value = ''; // reset file input
    });

    document.getElementById('btn-save-db')?.addEventListener('click', () => {
        alert('Configurações de API Webhook salvas visualmente (Em um cenário real integraria via FETCH). O Backup local em JSON já está operacional e é 100% funcional.');
    });

    // --- 5. Technician Management Logic ---
    let editingTechId = null;

    function renderTechniciansList() {
        tableTechsBody.innerHTML = '';
        technicians.forEach((tech, index) => {
            const tr = document.createElement('tr');
            const roleStr = tech.role === 'leitura' ? 'Somente Leitura' : (tech.role === 'admin' ? 'Admnistrador' : 'Técnico');
            tr.innerHTML = `
                <td>${tech.nome}</td>
                <td>${tech.telefone}</td>
                <td>${tech.email}</td>
                <td><span class="status-badge" style="background:var(--bg-panel); color:var(--text-color); border: 1px solid var(--border-color);">${roleStr}</span></td>
                <td>
                    <button class="btn btn-outline tech-edit-btn" data-index="${index}" style="padding: 0.3rem 0.6rem; color: var(--accent-primary); border-color: var(--accent-primary); margin-right: 0.5rem;"><i class="fa-solid fa-pen-to-square"></i></button>
                    <button class="btn btn-outline tech-del-btn" data-index="${index}" style="padding: 0.3rem 0.6rem; color: var(--danger-color); border-color: var(--danger-color);"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tableTechsBody.appendChild(tr);
        });

        document.querySelectorAll('.tech-edit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.getAttribute('data-index'));
                const tech = technicians[idx];
                techNome.value = tech.nome;
                techTelefone.value = tech.telefone;
                techEmail.value = tech.email;
                const senhaElem = document.getElementById('tech-senha');
                if(senhaElem) {
                    senhaElem.value = '';
                    senhaElem.placeholder = 'Deixe em branco para não alterar a senha';
                }
                editingTechId = tech.id;
                btnAddTech.innerText = 'Salvar Alterações';
                techNome.scrollIntoView({ behavior: 'smooth' });
            });
        });

        document.querySelectorAll('.tech-del-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if(!confirm('Deseja realmente remover este técnico?')) return;
                const idx = parseInt(e.currentTarget.getAttribute('data-index'));
                const techId = technicians[idx].id;
                if (techId) {
                    fetch('/api/technicians/' + techId, { method: 'DELETE' }).then(() => {
                        technicians.splice(idx, 1);
                        renderTechniciansList();
                        populateTechnicianDropdowns();
                    });
                } else {
                    technicians.splice(idx, 1);
                    renderTechniciansList();
                    populateTechnicianDropdowns();
                }
            });
        });
    }

    function populateTechnicianDropdowns() {
        ticketTecnico.innerHTML = '<option value="" disabled selected>Selecione um técnico...</option>';
        modalTecnicoUpdate.innerHTML = '<option value="">Manter atual...</option>';

        technicians.forEach(tech => {
            const opt1 = document.createElement('option');
            opt1.value = tech.nome;
            opt1.innerText = tech.nome;
            ticketTecnico.appendChild(opt1);

            const opt2 = document.createElement('option');
            opt2.value = tech.nome;
            opt2.innerText = tech.nome;
            modalTecnicoUpdate.appendChild(opt2);
        });
    }

    btnAddTech.addEventListener('click', () => {
        const nome = techNome.value.trim();
        const tel = techTelefone.value.trim();
        const email = techEmail.value.trim();
        const techRoleElem = document.getElementById('tech-role');
        const role = techRoleElem ? techRoleElem.value : 'tech';
        const senhaElem = document.getElementById('tech-senha');
        const senha = senhaElem ? senhaElem.value.trim() : '';

        if (!nome || !email) {
            alert('Por favor, informe Nome e E-mail.');
            return;
        }

        if (editingTechId) {
            if (senha && !validatePassword(senha)) {
                alert('Senha fraca! A senha deve ter no mínimo 6 caracteres, contendo pelo menos 1 letra maiúscula, 1 letra minúscula e 1 caractere especial.');
                return;
            }
            fetch('/api/technicians/' + editingTechId, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
                body: JSON.stringify({ nome, telefone: tel, email, senha, role })
            }).then(res => res.json()).then(data => {
                if (data.success) {
                    const t = technicians.find(x => x.id === editingTechId);
                    if(t) { t.nome = nome; t.telefone = tel; t.email = email; t.role = role; }
                    renderTechniciansList();
                    populateTechnicianDropdowns();
                    techNome.value = '';
                    techTelefone.value = '';
                    techEmail.value = '';
                    if(techRoleElem) techRoleElem.value = 'tech';
                    if (senhaElem) {
                        senhaElem.value = '';
                        senhaElem.placeholder = '';
                    }
                    editingTechId = null;
                    btnAddTech.innerText = 'Adicionar Técnico';
                } else {
                    alert(data.error || 'Erro ao editar técnico.');
                }
            });
        } else {
            if (!senha) {
                alert('Por favor, informe a Senha para criar o acesso.');
                return;
            }
            if (!validatePassword(senha)) {
                alert('Senha fraca! A senha deve ter no mínimo 6 caracteres, contendo pelo menos 1 letra maiúscula, 1 letra minúscula e 1 caractere especial.');
                return;
            }

            fetch('/api/technicians', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
                body: JSON.stringify({ nome, telefone: tel, email, senha, role })
            }).then(res => res.json()).then(data => {
                if (data.success) {
                    technicians.push({ id: data.id, nome, telefone: tel, email, role });
                    renderTechniciansList();
                    populateTechnicianDropdowns();
                    techNome.value = '';
                    techTelefone.value = '';
                    techEmail.value = '';
                    if(techRoleElem) techRoleElem.value = 'tech';
                    if (senhaElem) senhaElem.value = '';
                } else {
                    alert(data.error || 'Erro ao criar técnico.');
                }
            });
        }
    });

    // --- 6. Lixeira (Trash) Logic ---
    function softDeleteTicket(id) {
        const t = tickets.find(x => x.id === id);
        if (!t) return;
        
        fetch('/api/tickets/' + id, { method: 'DELETE' }).then(() => {
            t.deleted = true;
            t.deletedAt = new Date().toISOString();
            renderTicketsList();
            refreshDashboard();
            renderTrashList();
        });
    }

    function restoreTicket(id) {
        const t = tickets.find(x => x.id === id);
        if (!t) return;
        
        fetch('/api/tickets/' + id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deleted: 0 })
        }).then(() => {
            t.deleted = false;
            delete t.deletedAt;
            renderTrashList();
            renderTicketsList();
            refreshDashboard();
        });
    }

    function hardDeleteTicket(id) {
        if (!confirm('Excluir permanentemente este ticket? Esta ação NÃO PODE ser desfeita.')) return;
        
        fetch('/api/tickets/' + id + '/hard', { method: 'DELETE' }).then(() => {
            tickets = tickets.filter(x => x.id !== id);
            renderTrashList();
        });
    }

    function renderTrashList() {
        if (!tableTrashBody) return;
        tableTrashBody.innerHTML = '';
        const deleted = tickets.filter(t => t.deleted);

        if (deleted.length === 0) {
            tableTrashBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--text-muted); padding: 2rem;"><i class="fa-solid fa-trash-can" style="opacity:.3; font-size:2rem;"></i><br>Lixeira Vazia</td></tr>`;
            return;
        }

        deleted.sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt)).forEach(t => {
            const deleteDate = t.deletedAt ? new Date(t.deletedAt).toLocaleString('pt-BR') : '—';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${t.id}</strong></td>
                <td>${t.cliente}<br><small class="text-muted">${t.cnpj}</small></td>
                <td style="max-width:200px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${t.solicitacao}">${t.solicitacao}</td>
                <td><span class="status-badge" style="background:var(--bg-panel); color:var(--text-color); border: 1px solid var(--border-color);">${t.category || '-'}</span></td>
                <td>${deleteDate}</td>
                <td style="display:flex; gap:0.5rem; justify-content:center;">
                    <button class="btn btn-outline btn-sm btn-restore-ticket" data-id="${t.id}" title="Restaurar Ticket" style="color: var(--accent-primary); border-color: var(--accent-primary);">
                        <i class="fa-solid fa-rotate-left"></i> Restaurar
                    </button>
                    <button class="btn btn-sm btn-hard-delete-ticket" data-id="${t.id}" title="Excluir Permanentemente" style="background: var(--danger-color); color: #fff; border: none; border-radius: var(--radius-sm); padding: 0.35rem 0.7rem; cursor: pointer;">
                        <i class="fa-solid fa-trash-can"></i> Excluir
                    </button>
                </td>
            `;
            tableTrashBody.appendChild(tr);
        });

        document.querySelectorAll('.btn-restore-ticket').forEach(btn => {
            btn.addEventListener('click', e => restoreTicket(e.currentTarget.getAttribute('data-id')));
        });
        document.querySelectorAll('.btn-hard-delete-ticket').forEach(btn => {
            btn.addEventListener('click', e => hardDeleteTicket(e.currentTarget.getAttribute('data-id')));
        });
    }

    // Render trash when Lixeira nav is clicked
    document.querySelectorAll('.nav-item').forEach(item => {
        if (item.getAttribute('href') === '#lixeira') {
            item.addEventListener('click', renderTrashList);
        }
    });

    // --- 7. Clientes (CRM) Logic ---
    const tableClientsBody = document.getElementById('table-clients-body');
    const searchClientInput = document.getElementById('search-client');
    const clientForm = document.getElementById('client-form');
    const clientModal = document.getElementById('client-modal');
    const btnNewClientElem = document.getElementById('btn-new-client');
    const btnClientNewTicket = document.getElementById('btn-client-new-ticket');

    function populateClientsDatalist() {
        const datalist = document.getElementById('clients-datalist');
        if (!datalist) return;
        datalist.innerHTML = '';
        clientsData.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.empresa;
            datalist.appendChild(opt);
        });
    }

    const inputClienteNome = document.getElementById('cliente-nome');
    if (inputClienteNome) {
        inputClienteNome.addEventListener('change', (e) => {
            const val = e.target.value.trim().toLowerCase();
            const matchedClient = clientsData.find(c => c.empresa.toLowerCase() === val);
            if (matchedClient) {
                const iCnpj = document.getElementById('cliente-cnpj');
                const iTel = document.getElementById('cliente-telefone');
                const iEmail = document.getElementById('cliente-email');
                if(iCnpj) { iCnpj.value = matchedClient.cnpj || ''; iCnpj.focus(); iCnpj.blur(); } 
                if(iTel) { iTel.value = matchedClient.telefone || matchedClient.whatsapp || ''; iTel.focus(); iTel.blur(); }
                if(iEmail) iEmail.value = matchedClient.email || '';
            }
        });
    }

    function renderClientsList() {
        if (!tableClientsBody) return;
        tableClientsBody.innerHTML = '';
        const searchTerm = searchClientInput ? searchClientInput.value.toLowerCase() : '';
        
        const filtered = clientsData.filter(c => {
            return c.empresa.toLowerCase().includes(searchTerm) || (c.cnpj && c.cnpj.includes(searchTerm));
        });

        filtered.forEach(c => {
            const tr = document.createElement('tr');
            
            const actionsDiv = document.createElement('div');
            actionsDiv.style.cssText = 'display: flex; gap: 0.5rem; justify-content: center;';
            
            const viewBtn = document.createElement('button');
            viewBtn.className = 'btn btn-primary btn-sm';
            viewBtn.innerHTML = '<i class="fa-solid fa-eye"></i> Abrir';
            viewBtn.addEventListener('click', () => openClientModal(c.id));
            actionsDiv.appendChild(viewBtn);
            
            if (currentUser && currentUser.role !== 'leitura') {
                const delBtn = document.createElement('button');
                delBtn.className = 'btn btn-sm';
                delBtn.title = 'Excluir Cliente';
                delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
                delBtn.style.cssText = 'background: transparent; border: 1px solid #e53e3e; color: #e53e3e; border-radius: 4px; padding: 0.35rem 0.6rem; cursor: pointer;';
                delBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if(confirm(`Tem certeza que deseja excluir o cliente ${c.empresa}?`)) {
                        deleteClient(c.id);
                    }
                });
                actionsDiv.appendChild(delBtn);
            }

            tr.innerHTML = `
                <td><strong>${c.empresa}</strong></td>
                <td>${c.contato || '-'}</td>
                <td>${c.cnpj || '-'}</td>
                <td>${c.whatsapp || '-'}</td>
            `;
            const actionsTd = document.createElement('td');
            actionsTd.appendChild(actionsDiv);
            tr.appendChild(actionsTd);
            
            tableClientsBody.appendChild(tr);
        });
    }

    if (searchClientInput) searchClientInput.addEventListener('input', renderClientsList);

    function openClientModal(id = null) {
        let client = null;
        if (id) {
            currentEditingClientId = id;
            client = clientsData.find(c => c.id === id);
            document.getElementById('client-modal-title').innerText = 'Editar Cliente';
        } else {
            currentEditingClientId = null;
            document.getElementById('client-modal-title').innerText = 'Novo Cliente';
            if(clientForm) clientForm.reset();
        }

        if (client) {
            document.getElementById('client-empresa').value = client.empresa || '';
            document.getElementById('client-contato').value = client.contato || '';
            document.getElementById('client-cnpj').value = client.cnpj || '';
            document.getElementById('client-telefone').value = client.telefone || '';
            document.getElementById('client-whatsapp').value = client.whatsapp || '';
            document.getElementById('client-email').value = client.email || '';
            document.getElementById('client-observacoes').value = client.observacoes || '';
        }
        
        const btnSaveClient = document.getElementById('btn-save-client');
        if (currentUser && currentUser.role === 'leitura') {
            if(btnSaveClient) btnSaveClient.style.display = 'none';
            if(btnClientNewTicket) btnClientNewTicket.style.display = 'none';
        } else {
            if(btnSaveClient) btnSaveClient.style.display = 'inline-block';
            if (id) {
                if(btnClientNewTicket) btnClientNewTicket.classList.remove('hidden');
            } else {
                if(btnClientNewTicket) btnClientNewTicket.classList.add('hidden');
            }
        }

        if(clientModal) clientModal.classList.add('active');
    }

    if (btnNewClientElem) btnNewClientElem.addEventListener('click', () => openClientModal(null));

    if (clientForm) {
        clientForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                empresa: document.getElementById('client-empresa').value,
                contato: document.getElementById('client-contato').value,
                cnpj: document.getElementById('client-cnpj').value,
                telefone: document.getElementById('client-telefone').value,
                whatsapp: document.getElementById('client-whatsapp').value,
                email: document.getElementById('client-email').value,
                observacoes: document.getElementById('client-observacoes').value,
            };

            const method = currentEditingClientId ? 'PUT' : 'POST';
            const url = currentEditingClientId ? '/api/clients/' + currentEditingClientId : '/api/clients';

            try {
                const res = await fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json', 'X-Session-ID': getSessionToken() },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if(data.success) {
                    if(method === 'POST') {
                        payload.id = data.id;
                        clientsData.push(payload);
                    } else {
                        const idx = clientsData.findIndex(c => c.id === currentEditingClientId);
                        if(idx !== -1) clientsData[idx] = { ...clientsData[idx], ...payload };
                    }
                    if(clientModal) clientModal.classList.remove('active');
                    renderClientsList();
                    refreshDashboard();
                } else {
                    alert(data.error || 'Erro ao salvar cliente.');
                }
            } catch (err) {
                alert('Erro de conexão ao salvar cliente.');
            }
        });
    }

    async function deleteClient(id) {
        try {
            const res = await fetch('/api/clients/' + id, {
                method: 'DELETE',
                headers: { 'X-Session-ID': getSessionToken() }
            });
            const data = await res.json();
            if(data.success) {
                clientsData = clientsData.filter(c => c.id !== id);
                renderClientsList();
            } else {
                alert(data.error || 'Erro ao excluir cliente.');
            }
        } catch (err) {
            alert('Erro de conexão ao excluir cliente.');
        }
    }

    // --- Auto-Refresh Inteligente ---
    setInterval(async () => {
        if (document.visibilityState === 'visible' && localStorage.getItem('fluxo_session_token')) {
            try {
                const resTickets = await fetch('/api/tickets');
                if (resTickets.ok) {
                    tickets = await resTickets.json();
                    refreshDashboard();
                    renderTicketsList();
                }
            } catch(e) {
                console.warn("Retrying refresh...", e);
            }
        }
    }, 60000);

    if (btnClientNewTicket) {
        btnClientNewTicket.addEventListener('click', () => {
            if (clientModal) clientModal.classList.remove('active');
            
            document.querySelectorAll('.nav-item').forEach(nav => {
                if (nav.getAttribute('href') === '#new-ticket') nav.click();
            });
            
            const client = clientsData.find(c => c.id === currentEditingClientId);
            if(client) {
                document.getElementById('cliente-nome').value = client.empresa || '';
                document.getElementById('cliente-cnpj').value = client.cnpj || '';
                document.getElementById('cliente-telefone').value = client.whatsapp || client.telefone || '';
                document.getElementById('cliente-email').value = client.email || '';
            }
        });
    }

});
