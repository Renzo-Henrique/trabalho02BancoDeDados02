// 03-create-users.js
// O caminho deve ser o caminho INTERNO do container
load('/docker-entrypoint-initdb.d/00-configs.js');

// Banco de dados reduzidos
db_reduced = db.getSiblingDB(reducedDatabase);
db_reduced.createUser({
  user: "reduced_access",
  pwd: "1234",
  roles: [{ role: "readWrite", db: reducedDatabase }]
});


// Banco de dados completo
db = db.getSiblingDB(databaseName);
db.createUser({
  user: "gerente",
  pwd: "1234",
  roles: [
    { role: "readWrite", db: databaseName }
  ]
});

db.createUser({
  user: "leitor",
  pwd: "1234",
  roles: [
    { role: "read", db: databaseName }
  ]
});

db.createUser({
  user: "auditor",
  pwd: "1234",
  roles: [{ role: "role_restrita", db: databaseName }]
});