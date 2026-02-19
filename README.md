# MongoDB Secure Instance: Autenticação, Roles e Ingestão Automática

Este projeto demonstra a implementação de uma solução robusta de banco de dados NoSQL utilizando **MongoDB** em ambiente **Docker**. O foco principal é a segurança nativa, controle de acesso baseado em funções (RBAC) e a automação do ciclo de vida dos dados.

---

## Arquitetura da Solução

A solução foi desenhada para mimetizar um ambiente de produção (como o MongoDB Atlas), utilizando exclusivamente recursos nativos:

* **Serviço:** Utilização do Docker Compose para isolamento em contêiner do banco.
* **Segurança:** Autenticação interna habilitada com separação de privilégios.
* **Persistência:** Volume mapeado para garantir que os dados sobrevivam ao reinício dos contêineres.

### Estrutura de Arquivos

```text
.
├── docker-compose.yml              # Configuração do serviço
└── docker-entrypoint-initdb.d      # Scripts de automação
    ├── 00-configs.js
    ├── 01-create-roles.js
    ├── 02-create-users.js
    ├── 03-create-schema.js
    └── 04-insert-data.js

```

---

## Fluxo de Inicialização e Ingestão

O MongoDB utiliza o ponto de entrada `/docker-entrypoint-initdb.d`. Quando o contêiner sobe pela primeira vez, ele executa os scripts em ordem alfanumérica:

1. **Serviço MongoDB:** O Docker configura o serviço e cria o usuário `admin` (definido no `docker-compose.yml `).
2. **Configuração:** O arquivo `00-configs.js` carrega os dados em memória para os scripts seguintes.
3. **RBAC (Role-Based Access Control):** É criada uma permissão granular no arquivo `01-create-roles.js`. A `role_restrita` permite `find` em todo o banco, mas limita `update` apenas à coleção `customer`.
4. **Provisioning de Usuários:** Usuários são criados no arquivo `02-create-users.js` e vinculados às suas respectivas funções (Roles).
5. **Data Loading:** Os bancos `bank_information` e `reduced_database` são criados no arquivo `03-create-schema.js` com as respectivas coleções. Seguidamente no arquivo `04-insert-data.js`, é feita inserção dos dados nas coleções.


### Dados utilizados

A solução implementa dois bancos de dados distintos para simular segregação de privilégios e domínios de informação:

#### A. Database `bank_information` (Core Banking)

Representa o sistema principal da instituição financeira. Os dados são estruturados de forma relacional (normalizada), simulando o modelo clássico de bancos de dados acadêmicos:

* **Contas e Agências:** Dados de `account` e `branch` que possuem ativos e saldos.
* **Relacionamento Cliente-Empréstimo:** Coleções como `borrower`, `customer`, `depositor` e `loan` que conectam indivíduos a transações financeiras.

#### B. Database `reduced_database` (Public/Analytics)

Simula um ambiente de dados reduzidos ou "anonimizados" para uso por outras aplicações ou usuários com menos privilégios (`reduced_acess`).

* **Foco em Clientes:** Contém apenas a coleção `customer`.
* **Objetivo:** Demonstrar que um usuário pode ter controle total em um banco de dados de "baixo risco", enquanto é totalmente bloqueado no banco de dados "Core" que contém saldos e empréstimos.

---
---

## Como Executar

### Pré-requisitos

* Docker e Docker Compose instalados.

### Passo 1: Subir o ambiente

```bash
docker-compose up -d
```

### Passo 2: Executar com algum usuário
``` bash
docker exec -it mongo_secure mongosh -u <usuario> -p <senha> --authenticationDatabase <database_alvo>
```

``` bash
docker exec -it mongo_secure mongosh -u gerente -p 1234 --authenticationDatabase bank_information
```

### Passo 3: Parar o ambiente

Para apenas parar o contêiner sem perder os dados:

```bash
docker-compose stop
```

---

## Testes de Autenticação e Autorização

Abaixo estão os comandos para validar se as permissões estão funcionando conforme o esperado via `mongosh`.

### 0. Acesso Indevido
Acessar com usuário e/ou senha errada retorna falha de autenticação.
```bash
docker exec -it mongo_secure mongosh -u admin -p senhaErrada --authenticationDatabase
# MongoServerError: Authentication failed.

docker exec -it mongo_secure mongosh -u usuario -p senhaErrada --authenticationDatabase 
# MongoServerError: Authentication failed.

```

### 1. Acesso como Administrador (Total)

O administrador de infraestrutura deve conseguir listar todos os bancos.

```bash
docker exec -it mongo_secure mongosh -u admin -p adminpass --authenticationDatabase 

# No mongosh:
show dbs
```

### 2. Teste do Usuário "Leitor" (Acesso Somente Leitura)

Este usuário deve conseguir ler dados, mas falhar ao tentar inserir.

```bash
docker exec -it mongo_secure mongosh -u leitor -p 1234 --authenticationDatabase bank_information
# No mongosh:
use bank_information
db.account.find().limit(1) # Funciona
db.account.insertOne({test: "erro"}) # DEVE FALHAR (Write Forbidden)
```

### 3. Teste do Usuário "Auditor" (Role Customizada)

O auditor tem permissão de `find` em tudo, mas `update` **apenas** na coleção `branch`.

```bash
docker exec -it mongo_secure mongosh -u auditor -p 1234 --authenticationDatabase bank_information
# No mongosh:
use bank_information
db.account.find().limit(1)

db.customer.updateOne({customer_name: "Adams"}, {$set: {customer_street: "Adam street"}})

db.customer.find({customer_name: "Adams"})

# DEVE FALHAR
db.account.updateOne({account_number: "A-101"}, {$set: {balance: "9999"}}) 
```

### 4. Teste no `reduced_database` (Segregação de Dados)

O usuário `reduced_acess` deve ter acesso total apenas ao seu banco específico, sem conseguir visualizar os dados sensíveis do `bank_information`.

```bash
# Login no banco reduzido
docker exec -it mongo_secure mongosh -u reduced_access -p 1234 --authenticationDatabase reduced_database

# No mongosh:
use reduced_database
db.customer.find()


use bank_information

# DEVE FALHAR (Banco invisível para o usuário)
db.account.find() 


```

### 5. Verificação de Persistência de Dados

Este teste prova que o volume `mongo_data` está funcionando corretamente e que os dados não são perdidos ao reiniciar o contêiner.

1. **Crie um documento de teste:**
```bash
docker exec -it mongo_secure mongosh -u gerente -p 1234 --authenticationDatabase bank_information

# No mongosh:
use bank_information

db.account.insertOne({persistence_test: true, date: new Date()})

exit
```

<figure style="text-align: center;">
  <img src="./figuras/exemplo5_inserindoDado.png" alt="Resultado esperado da inserção do dado"/>
  <figcaption>Resultado esperado da inserção do dado</figcaption>
</figure>


2. **Reinicie o contêiner:**
```bash
docker-compose restart mongodb
```


3. **Valide se o documento ainda existe:**
```bash
docker exec -it mongo_secure mongosh -u leitor -p 1234 --authenticationDatabase bank_information 

# No mongosh:
use bank_information

db.account.find({persistence_test: true})

```

<figure style="text-align: center;">
  <img src="./figuras/exemplo5_verificacaoFinal.png" alt="Resultado esperado da verificação de persistência"/>
  <figcaption>Resultado esperado da verificação de persistência</figcaption>
</figure>

*O documento retorna, ou seja, a persistência via volumes do Docker está configurada com sucesso!*

---

### 7. Criação de um usuário via mongosh

Este exemplo demonstra como o **Admin**, definido via *docker-compose.yml*, pode delegar poderes administrativos de um banco de dados específico para um novo usuário (Parte A), e como esse novo usuário pode gerenciar o ciclo de vida completo de uma coleção (Parte B).

#### Parte A

```bash
# Login como root
docker exec -it mongo_secure mongosh -u admin -p adminpass --authenticationDatabase admin

# No mongosh:
use admin
db.createUser({
  user: "admin_reduzido",
  pwd: "password123",
  roles: [
    { role: "dbAdmin", db: "reduced_database" },
    { role: "readWrite", db: "reduced_database" }
  ]
})
exit

```
<figure style="text-align: center;">
  <img src="./figuras/exemplo7_passoA.png" alt="Resultado esperado da parte A"/>
  <figcaption>Resultado esperado da parte A</figcaption>
</figure>

#### Parte B

Agora, logamos com o usuário recém-criado para realizar operações administrativas e de manipulação de dados no seu domínio:

**Entrando no mongosh**
```bash
# Login com o novo administrador regional
docker exec -it mongo_secure mongosh -u admin_reduzido -p password123 --authenticationDatabase admin
```

**Criando coleções**
```bash

# No mongosh:
use reduced_database

# 1. Verificando coleções
show collections

# 2. Criando uma nova coleção
db.createCollection("temp_logs")

# 3. Verificando coleções
show collections

```
<figure style="text-align: center;">
  <img src="./figuras/exemplo7_passoB_1-3.png" alt="Resultado esperado da parte B dos passos 1 a 3"/>
  <figcaption>Resultado esperado da parte B dos passos 1 a 3</figcaption>
</figure>

**Inserindo os dados**
```bash
# 4. Inserindo dados
db.temp_logs.insertMany([
  { evento: "Acesso", status: 200, timestamp: new Date() },
  { evento: "Erro Login", status: 403, timestamp: new Date() }
])

# 5. Consultando após inserção
db.temp_logs.find().pretty()
```
<figure style="text-align: center;">
  <img src="./figuras/exemplo7_passoB_4-5.png" alt="Resultado esperado da parte B dos passos 4 a 5"/>
  <figcaption>Resultado esperado da parte B dos passos 4 a 5</figcaption>
</figure>

**Atualizando os dados**
```bash
# 6. Atualizando dados
db.temp_logs.updateOne({ status: 403 }, { $set: { status: 401, corrigido: true } })

# 7. Consultando após atualização
db.temp_logs.find({ corrigido: true })
```
<figure style="text-align: center;">
  <img src="./figuras/exemplo7_passoB_6-7.png" alt="Resultado esperado da parte B dos passos 6 a 7"/>
  <figcaption>Resultado esperado da parte B dos passos 6 a 7</figcaption>
</figure>


**Removendo a coleção**
```bash
# 8. Deletando a coleção (Poder de dbAdmin)
db.temp_logs.drop()

# 9. Verificação final (Deve retornar lista sem a 'temp_logs')
show collections
```

<figure style="text-align: center;">
  <img src="./figuras/exemplo7_passoB_8-9.png" alt="Resultado esperado da parte B dos passos 8 a 9"/>
  <figcaption>Resultado esperado da parte B dos passos 8 a 9</figcaption>
</figure>


#### Acesso indevido
Esta parte demonstrará que o novo usuário não possui ações permitidas no banco *bank_information*

```bash
# 1. Tentar mudar para o banco core
use bank_information

# 2. Tentar listar as coleções (Deve falhar ou retornar vazio)
show collections

# 3. Tentar ler dados sensíveis (Contas Bancárias)
db.account.find()

# 4. Tentar apagar uma agência
db.branch.deleteOne({ branch_name: "Downtown" })
```

<figure style="text-align: center;">
  <img src="./figuras/exemplo7_acessoIndevido.png" alt="Resultado esperado da parte de Acesso Indevido do novo usuário"/>
  <figcaption>Resultado esperado do Acesso Indevido do novo usuário</figcaption>
</figure>

## Instruções para Reset e Limpeza

Caso deseje limpar o ambiente para uma nova demonstração do zero:

| Comando | O que faz |
| --- | --- |
| `docker-compose stop` | Para os serviços, mas mantém os dados. |
| `docker-compose down` | Remove os contêineres e a rede. |
| `docker-compose down -v` | **Limpeza Total:** Remove contêineres, redes e o **Volume de Dados**. |

> **Nota:** Após o comando `down -v`, a próxima vez que você der um `up`, todos os scripts do diretório `docker-entrypoint-initdb.d` serão executados novamente, recriando usuários e dados.


---

## Matriz de Permissões Implementada

| Usuário | Senha | Database | Role | Permissão Principal |
| --- | --- | --- | --- | --- |
| `admin` | adminpass | -- | -- | Gerenciamento total de DBs |
| `gerente` | 1234 | `bank_information` | `readWrite` | Leitura e Escrita total |
| `leitor` | 1234 | `bank_information` | `read` | Leitura total |
| `auditor` | 1234 | `bank_information` | `role_restrita` | Leitura total + Escrita na coleção ''customer'' |
| `reduced_access` | 1234 | `reduced_database` | `readWrite` | Leitura e Escrita total |

---