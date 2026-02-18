// 02-create-roles.js

// O caminho deve ser o caminho INTERNO do container
load('/docker-entrypoint-initdb.d/00-configs.js');

db = db.getSiblingDB(databaseName);

// Criando uma Role Customizada
db.createRole({
  role: "role_restrita",
  privileges: [
    {
      // Permite APENAS consulta (find) em qualquer coleção deste banco
      resource: { db: databaseName, collection: "" }, 
      actions: [ "find" ]
    },
    {
      // Permite alteração (update) APENAS na coleção de 'branch'
      resource: { db: databaseName, collection: "customer" },
      actions: [ "update" ]
    }
  ],
  roles: [] // Você poderia herdar de outras roles aqui se quisesse
});
