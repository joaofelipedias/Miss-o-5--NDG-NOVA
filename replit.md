# CRUD Airtable - Gerenciador de Clientes

## Visão Geral
Aplicação web moderna para gerenciamento de clientes utilizando Airtable como backend. Desenvolvida com HTML, CSS e JavaScript puro, oferece uma interface elegante e responsiva para operações CRUD.

## Funcionalidades
- ✅ **Listar Clientes**: Exibição em cards modernos com informações essenciais
- ✅ **Adicionar Cliente**: Formulário com validação em tempo real
- ✅ **Excluir Cliente**: Remoção segura com confirmação
- ✅ **Busca**: Filtro por nome e email
- ✅ **Estados de UI**: Loading, erro e estado vazio
- ✅ **Responsivo**: Design adaptável para mobile e desktop
- ✅ **Notificações**: Sistema de toast para feedback

## Arquitetura
```
├── index.html          # Estrutura principal da aplicação
├── styles.css          # Estilos modernos inspirados no Tailwind UI
├── script.js           # Lógica da aplicação e integração com Airtable
├── server.py           # Servidor HTTP para desenvolvimento
└── replit.md           # Documentação do projeto
```

## Tecnologias
- **Frontend**: HTML5, CSS3, JavaScript ES6+
- **Backend**: Airtable API
- **Servidor**: Python HTTP Server
- **Icons**: Font Awesome 6
- **Design**: Inspirado no Tailwind UI

## Configuração do Airtable
- **Base ID**: appXXXXXXXXXXXXXX
- **Tabela**: Clientes
- **Campos**: nome, email, telefone
- **API Key**: Configurada via Replit Secrets

## Modo de Desenvolvimento
A aplicação possui um modo simulado para testes sem necessidade de configurar o Airtable:
- Dados fictícios pré-carregados
- Todas as operações CRUD funcionais
- Toggle disponível via console: `toggleAPIMode()`

## Estado Atual
- ✅ Interface completa implementada
- ✅ Operações CRUD funcionais
- ✅ Validação de formulários
- ✅ Sistema de busca
- ✅ Estados de loading e erro
- ✅ Design responsivo
- 🔄 Pronto para configuração da API real

## Próximos Passos
1. Configurar AIRTABLE_API_KEY nos Replit Secrets
2. Configurar Base ID e Table Name reais
3. Testar integração com dados reais
4. Deploy em produção

## Comandos Úteis
- `python server.py` - Iniciar servidor de desenvolvimento
- `toggleAPIMode()` - Alternar entre dados simulados e API real (console)

## Última Atualização
04 de Setembro de 2025 - Implementação inicial completa