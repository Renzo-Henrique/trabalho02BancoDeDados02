// 05-insert-data.js
// O caminho deve ser o caminho INTERNO do container
load('/docker-entrypoint-initdb.d/00-configs.js');

// Banco de dados reduzidos
db_reduced = db.getSiblingDB(reducedDatabase);
db_reduced.customer.insertMany(customer_data);

// Banco de dados completo
db = db.getSiblingDB(databaseName);
db.account.insertMany(account_data);
db.borrower.insertMany(borrower_data);
db.branch.insertMany(branch_data);
db.customer.insertMany(customer_data);
db.depositor.insertMany(depositor_data);
db.loan.insertMany(loan_data);

