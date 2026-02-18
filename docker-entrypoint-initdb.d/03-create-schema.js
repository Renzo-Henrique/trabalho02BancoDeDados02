// 04-create-collections.js
// O caminho deve ser o caminho INTERNO do container
load('/docker-entrypoint-initdb.d/00-configs.js');

// Banco de dados reduzidos
db_reduced = db.getSiblingDB(reducedDatabase);
db_reduced.createCollection("customer");

// Banco de dados completo
db = db.getSiblingDB(databaseName);
db.createCollection("account");
db.createCollection("borrower");
db.createCollection("branch");
db.createCollection("customer");
db.createCollection("depositor");
db.createCollection("loan");