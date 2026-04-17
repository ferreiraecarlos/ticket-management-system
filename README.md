# Ticket Management System v1.3.5

Um sistema de gerenciamento de tickets ágil e independente criado para facilitar o suporte técnico, centralizando dados de clientes, histórico de tratativas e SLAs em um aplicativo em uma página (SPA).

## Tecnologias e Arquitetura

O sistema é dividido em duas camadas principais, mantendo dependências nulas (Zero Dependencies) para facilitar a execução em qualquer ambiente Windows ou Linux que tenha o Python nativamente instalado.

- **Backend / Datastore:** Python 3 (`server.py`). Implementa um servidor HTTP que tanto provê os arquivos estáticos quanto expõe uma API RESTful completa lidando puramente com `sqlite3` para a persistência das informações.
- **Frontend / Interface:** Vanilla HTML5, CSS3, e JavaScript (`app.js`). Arquitetura de interface baseada em modais e Single Page Application sem necessidade de frameworks pesados (React, Vue, etc), com navegação assíncrona (`fetch`) e manipulador completo do DOM de forma nativa.
- **Banco de Dados:** SQLite3. Arquivo gerado em `database.db`.

## Guia Rápido de Instalação e Execução

### 1. Iniciar o Servidor
Execute o arquivo **`StartServer.bat`** com dois cliques no ambiente Windows, ou execute remotamente o comando:
```bash
python server.py
```
O servidor começará a rodar e a tela ficará aguardando as requisições na porta 8000. O banco `database.db` será criado na raiz de forma automática caso não exista, já inicializando com a conta do Administrador Master.

### 2. Acessar o Sistema
- Acesse via navegador no equipamento atual através de `http://localhost:8000`
- Ou utilize o IP da rede local da máquina hospedeira para acessos LAN (e.g. `http://192.168.0.x:8000`).

## Usuário Padrão

O sistema de fábrica já provê as credenciais base para começar a gerenciar os Técnicos (acesso principal):
- **Usuário:** admin
- **Senha:** Admin@123*

Todos os demais usuários devem ser cadastrados via aba `Configurações` -> `Técnicos` utilizando esta conta.

## Política de Senhas e Recuperação
- **Fortalecimento de Senha:** Toda nova senha cadastrada no sistema (para novos técnicos ou recuperações) deve ter no mínimo 6 caracteres, combinando letras maiúsculas, minúsculas e pelo menos um caractere especial (ex: `@, #, $`).
- **Recuperação de Acesso:** Em caso de perda de credenciais, o usuário pode acessar a tela de Login e clicar em `Esqueci minha senha`. Será necessário fornecer o E-mail cadastrado (ou `admin` para o administrador mestre) e inserir a nova senha validando as regras de segurança e repetição.

## Principais Recursos Locais
- **Dashboard Gerencial:** Gráficos puros de preenchimento CSS baseados nos Ticket Status com indicadores de SLAs de risco em tempo real.
- **Inteligência de Cliente:** Ao digitar um CNPJ já cadastrado via formulário de Novo Ticket o histórico deste é resgatado do backend para aviso de reincidências.
- **Registro Fiel (Tratativas e Histórico Temporal):** Toda manipulação de tickets e transferência de técnicos ficam salvas no banco imutável de "logs", trazendo o tracking completo com o cálculo do "Tempo Total" na finalização.
- **Lixeira Lógica (Soft Delete):** Remoções são movidas inicialmente para a Lixeira, não corrompendo as estatísticas sem que purgadas com a técnica _hard delete_ explicitamente.
- **Controle Auto-Dark Mode:** Alternância CSS flexível entre layouts Dark mode e Light mode. 
- **Design Adaptativo (Responsivo):** Desenvolvido _Mobile First_ para garantir excelente leitura de componentes horizontais e grids via dispositivos móveis de tela em retrato.

## Novidades versão 1.3.5
- **Anexos Base64 Nativo:** Sistema refatorado para suportar upload de imagens junto à criação do ticket, salvando a mídia convertida para string `Base64` direto no SQLite. Elimina dependência de pastas locais `/uploads`, preservando o conceito Single-File DB.
- **Painel Auto-Refresh:** O frontend agora possui rotina silenciosa (`setInterval`) rodando em segundo plano. A cada 60 segundos ele verifica se o usuário está com a tela aberta (`visibilityState`) e atualiza o Data-Grid e Contadores automaticamente!

## Novidades versão 1.3.4
- **Identificação de Sessão Ativa:** Inserção do Nome de Usuário / Badge de Perfil atual na Header superior, garantindo melhor gestão visual de "quem" está operando o painel.
- **Logoff Seguro:** Funcionalidade de "Sair" implementada no menu lateral. Ela destrói ativamente a sessão logada, limpando as chaves criptográficas do cache do navegador e reencaminhando imediatamente à Tela de Login.
- **Controle Auto-Dark Mode:** Adicionada alternância explícita e flexível de temas (Light Mode / Dark Mode) no topo do painel e na Tela de Login. A seleção é lembrada salva no cache do navegador (LocalStorage).

## Novidades versão 1.3.3
- **Segurança de Senhas**: As senhas gora são salvas no banco com hash seguro em SHA-256 (`hashlib.pbkdf2_hmac`), impossibilitando acesso direto às credenciais.
- **Tokens de Sessão Persistentes**: Ao invés de trafegar o usuário via headers (`X-Username`) de forma insegura, agora o sistema emite Session IDs temporárias (com validade idle de 15 minutos) garantindo o acesso às requisições do painel.
- **Queries Parametrizadas**: Fortalecimento de todas as consultas ao SQLite para coibir Injeção de SQL (`SQLi`).
- **File Logging Nativo**: Erros internos (HTTP 500) ou exceptions no servidor local agora são arquivados automaticamente no novo arquivo gerado ao lado da base, o `server.log`.
- **Modo WAL do SQLite**: Introduzimos o pragma `journal_mode=WAL` contornando qualquer colisão local no caso de salvamentos de tickets massivos ou utilização concorrente.

## Novidades versão 1.2.1
- **Base de Clientes (CRM Integrado)**: O painel oferece uma tabela de clientes centralizada, permitindo o autocompletar automático no momento de criação do chamado. Ao digitar o 'Nome do Cliente' em um novo ticket, o formulário agora auto-preenche o CNPJ, Telefone e E-mail baseado nos registros do banco de dados.
- **Sessão Persistente**: O login possui salvamento local; recarregar a página não requer mais que os usuários autenticados reloguem no painel.
- **Backup Inteligente e Global**: Através da nova API de `export/import`, o módulo de Backup via extensão *.json* migrou da exportação solitária da memória do navegador para um extrator integral do servidor em sqlite3 (fazendo backup dos Tickets, Usuários, Clientes, Senhas e toda a Auditoria).

## Dicas para Contribuição e Manutenção
- Toda a lógica DOM na interface está consolidada no arquvio principal **`app.js`**, que já carrega o MVC separando a inicialização visual da injeção de dados vindos da API.
- Use a anotação `data-theme="dark"` no código ou clique no seletor de topo para manusear as classes variáveis do tema visual que reside inteiramente nas "CSS Variables" em **`styles.css`**.
- Caso implemente novas colunas ou flags persistentes (`is_premium` etc.), verifique a sincronia nos Endpoints de método "PUT" presentes na declaração de `do_PUT` no script `server.py`.
