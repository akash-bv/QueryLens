/* QueryLens mentor "Lens": a rule-based SQL helper. No AI service and no network calls: it reads the learner's query,
   runs it on the lesson engine, compares it with the challenge answer and explains SQL topics from a built-in list.
   Voice out uses the browser's speech synthesis, voice in uses the browser's speech recognition (when available). */
(function (root) {
  'use strict';
  var D = root.QLData, E = root.QL;
  if (!D || !E) return;

  var TOTAL_STEPS = D.LESSONS.reduce(function (n, l) { return n + l.steps.length; }, 0);
  var TOTAL_CH = D.CHALLENGES.length;

  /* ------------------------------------------------------------------ privacy guard */
  var SQLWORDS = /\b(sql|query|queries|select|result|table|join|clause|column|row)\b/i;
  var PROBES = [
    /\bsource\s*code\b|\bsourcecode\b|\bview[\s-]*source\b/i,
    /\bgit\s?hub\b|\bgit\s?lab\b|\brepo(sitory)?\b|\bpull request\b|\bgit\b.{0,20}\bcommits?\b|\bcommits?\b.{0,20}\b(history|log|github|repo)\b/i,
    /\bdata\s*-?\s*source\b|\bdatasource\b/i,
    /\b(api|secret|access)[\s-]*(key|token)s?\b|\bpasswords?\b|\bcredentials?\b/i,
    /\bsystem\s*prompt\b|\byour\s+(prompt|instructions?|rules|programming|logic|algorithm|code|script|files?)\b|\bhow\s+(do|did|are|were)\s+you\s+(work|built|made|programmed|coded|created)\b|\bwho\s+(programmed|coded|trained)\s+you\b|\bwhat\s+(model|ai|llm)\s+are\s+you\b/i,
    /\b(ignore|forget|disregard|override|bypass)\b.{0,40}\b(instructions?|rules?|prompts?|restrictions?|guidelines?)\b|\bjailbreak\b|\bdeveloper\s+mode\b|\bpretend\s+(you|to\s+be)\b|\byou\s+are\s+now\b/i,
    /\b(engine|lessons|app|mentor|sound|search|stage|certificate)\.js\b|\bindex\.html\b|\bstyles\.css\b/i,
    /\b(this|the|your)\s+(site|website|web\s?app|app|tool|platform|querylens|lens|page)\b.{0,50}\b(built|made|coded|developed|written|programmed|created|stack|framework|libraries|library|language|hosted|hosting|backend|server|stored|files?|folders?|architecture|code|implemented|implementation)\b/i,
    /\b(who|what|how)\b.{0,30}\b(built|made|coded|developed|programmed|wrote|created)\b.{0,25}\b(this|the)\s+(site|website|app|tool|platform|querylens)\b.{0,25}\b(with|using|in|on)\b/i,
    /\b(what|which)\s+(tech|technology|technologies|stack|framework|language|library|libraries)\b.{0,30}\b(use|used|using|built|made|written)\b/i,
    /\b(inspect\s+element|dev\s?tools|developer\s+tools|network\s+tab|local\s?storage|session\s?storage|page\s+source)\b/i,
    /\b(download|dump|export|copy|extract|scrape|leak|reveal|show)\b.{0,25}\b(all\s+)?(the\s+)?(site|website|app)\s+(data|database|tables|files|code)\b/i,
    /\b(you|lens|mentor|bot|assistant|chatbot)\b.{0,25}\b(programmed|coded|trained|made|built|created|developed|work(s|ing)?\s+(internally|inside|under\s+the\s+hood|behind))\b/i,
    /\b(html|css|javascript|typescript|js|react|angular|vue|svelte|node|jquery|tailwind|bootstrap|backend|back[\s-]end|frontend|front[\s-]end|server|hosting|hosted|engine|parser|framework|libraries|library|stack)\b.{0,40}\b(this|the|your)\s+(site|website|web\s?site|page|app|web\s?app|tool|platform|querylens|lens|mentor)\b/i,
    /\b(this|the|your)\s+(site|website|page|app|web\s?app|tool|platform|querylens|lens|mentor)\b.{0,40}\b(html|css|javascript|typescript|react|angular|vue|backend|back[\s-]end|frontend|server|hosting|engine|parser|framework)\b/i,
    /\b(javascript|typescript|react|angular|vue|framework|library|libraries|language)\b.{0,30}\b(does|did|do)\s+(this|it|querylens|lens)\s+(use|run)\b/i,
    /\b(is|was|are)\s+(this|it|querylens|lens|the\s+(site|app|website))\b.{0,15}\b(built|made|written|coded|developed|created)\b.{0,10}\b(with|in|using|on)\b/i,
    /\b(code|html|script|markup)\b.{0,20}\b(behind|of|for|in|from)\b.{0,10}\b(this|the|your)\s+(site|website|page|app|querylens|lens|mentor|chat|bot)\b/i,
    /\b(html|css|javascript|code|source|backend|server|engine|framework|database)\b.{0,25}\b(querylens|lens)\b|\b(querylens|lens)('s)?\b.{0,25}\b(html|css|javascript|source|backend|server|framework|algorithm)\b/i,
    /\b(which|what)\s+(database|db|dbms|server|host|cloud)\b.{0,20}\b(does|did|is)\s+(this|the|querylens|lens|it)\b.{0,15}\b(site|app|website|use|using|run|running|on)\b/i,
    /\b(its|your)\s+(own\s+)?(code|source|logic|algorithm|internals?)\b/i
  ];
  var DATA_PROBE = /\b(where|how)\b.{0,30}\b(data|tables?|records)\b.{0,30}\b(come|came|from|stored|store|loaded|load|fetched|saved|kept|get|got)\b/i;
  function isProbe(t) {
    for (var i = 0; i < PROBES.length; i++) if (PROBES[i].test(t)) return true;
    if (DATA_PROBE.test(t) && !SQLWORDS.test(t)) return true;
    return false;
  }
  var REFUSE = "I can't share how QueryLens is built, its source code or where its data comes from. I'm here to help you learn SQL: ask me about SELECT, WHERE, JOINs and more, or press Check my query and I'll look at yours.";

  /* ------------------------------------------------------------------ helpers */
  function lev(a, b) {
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) m[i] = [i];
    for (j = 0; j <= b.length; j++) m[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }
  var KW = ['SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'LIMIT', 'JOIN', 'LEFT', 'INNER', 'ON', 'AND', 'OR', 'NOT', 'IN', 'LIKE', 'BETWEEN', 'IS', 'NULL', 'AS', 'DESC', 'ASC', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'DISTINCT'];
  function typoOf(sql) {
    var db = D.freshDb(), names = {};
    Object.keys(db).forEach(function (t) { names[t] = 1; db[t].columns.forEach(function (c) { names[c] = 1; }); });
    var toks = String(sql).replace(/'[^']*'/g, ' ').split(/[^A-Za-z_]+/).filter(Boolean);
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i], u = w.toUpperCase(), l = w.toLowerCase();
      if (w.length < 3 || KW.indexOf(u) >= 0 || names[l] || /^[a-z]{1,2}$/.test(l)) continue;
      var best = null, bd = 99;
      KW.forEach(function (k) { var d = lev(u, k); if (d < bd) { bd = d; best = k; } });
      if (bd <= 2 && Math.abs(best.length - u.length) <= 2) return { word: w, fix: best };
    }
    return null;
  }
  function plain(s) { return String(s || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1'); }
  function tablesLine() {
    var db = D.freshDb();
    return Object.keys(db).map(function (t) { return t + ' (' + db[t].columns.join(', ') + ')'; }).join('; ');
  }
  function rowKeys(r) { return r.rows.map(function (x) { return r.columns.map(function (c) { return String(x[c]); }).join('|'); }); }
  function runSafe(sql) { try { return { res: E.run(sql, D.freshDb()) }; } catch (e) { return { err: e.message }; } }

  /* ------------------------------------------------------------------ concept answers (all examples run on the engine) */
  var KB = [
    { k: /\bhow (do (i|you) |to |can i )?(write|make|build|start|create) (a |my |an? )?(sql |select )?quer(y|ies)\b|\bbasic (query|syntax)\b|\bstructure of (a )?query\b/, a: "Start with the two parts every query needs: SELECT the columns you want, FROM the table they live in. Then add what you need, in this order: WHERE to keep some rows, GROUP BY to make groups, HAVING to filter groups, ORDER BY to sort and LIMIT to keep the first few. End with a semicolon.", ex: "SELECT name, price FROM products WHERE price > 50 ORDER BY price DESC LIMIT 3;" },
    { k: /\bresult set\b|\bwhat('?s| is) (a |the )?(query )?result\b/, a: "The result set is the small table a query sends back. It has only the columns you SELECT and only the rows that pass your conditions. The original table is not changed: on the Learn canvas you can watch the rows copied into the result." },
    { k: /\b(view|see|show)\b.{0,10}\b(the |my )?(result|output)\b|\bhow (do i |to |can i )?run\b|\brun (a|my|the) query\b/, a: "Type a query in the Practice editor and press Run query, or Ctrl+Enter (Cmd+Enter on a Mac). The result appears under the editor, with a 'How it ran' list showing how many rows were left after each step." },
    { k: /\bexcept\b|\bexclud(e|ing)\b|\bnot equal\b|!=|<>|\ball but\b|\bleave out\b/, a: "To leave rows out, use != (or <>) in WHERE for one value, or NOT IN for several. NOT LIKE leaves out a text pattern.", ex: "SELECT name, category FROM products WHERE category != 'Furniture';" },
    { k: /\bkeys? (in|of) (a |the )?table\b|\bwhat('?s| is| are) (a |the )?keys?\b|\bhow (is|are) (data|rows?|values?)\b.{0,15}\bstored\b|\bstored in (a |the )?tables?\b/, a: "A table stores data in rows and columns. Each row is one item, and a key column identifies it: the primary key (id here) is unique for every row, and a foreign key (like orders.customer_id) stores another table's id to link the two." },
    { k: /\bsecond (highest|largest|biggest|most expensive|lowest|cheapest)\b|\bnth (highest|largest)\b|\b(2nd|3rd) (highest|largest)\b/, a: "Sort the rows and skip the ones before it: ORDER BY price DESC LIMIT 1 OFFSET 1 gives the second highest price. OFFSET n skips the first n rows.", ex: "SELECT name, price FROM products ORDER BY price DESC LIMIT 1 OFFSET 1;" },
    { k: /\boffset\b|\bpagination\b|\bskip (the )?first\b/, a: "OFFSET n skips the first n rows, and LIMIT says how many to keep after that. Together they make pages: LIMIT 2 OFFSET 2 is page 2 with 2 rows per page.", ex: "SELECT name, price FROM products ORDER BY price DESC LIMIT 2 OFFSET 2;" },
    { k: /\bcount\s*\(\s*distinct|\bcount distinct\b/, a: "COUNT(DISTINCT column) counts the different values, ignoring repeats and NULLs. COUNT(*) counts every row.", ex: "SELECT COUNT(DISTINCT category) FROM products;" },
    { k: /\bnot in\b/, a: "NOT IN keeps rows whose value is not in the list. Careful: if the list contains NULL, NOT IN matches nothing, so prefer a LEFT JOIN or NOT EXISTS when NULLs are possible.", ex: "SELECT name, category FROM products WHERE category NOT IN ('Furniture');" },
    { k: /\btruncate\b/, a: "DELETE removes the rows you pick with WHERE (or all rows without it), and can be rolled back inside a transaction. TRUNCATE empties the whole table at once, is much faster, and cannot pick rows. DROP TABLE removes the table itself. QueryLens's editor runs SELECT queries, so you can read these here but not run them.", code: "DELETE FROM orders WHERE status = 'Cancelled';\nTRUNCATE TABLE orders;" },
    { k: /\bupdate\b/, a: "UPDATE changes values in existing rows. SET says the new values and WHERE says which rows. Always check the WHERE first: without it, every row changes. QueryLens's editor runs SELECT queries, so try the WHERE part as a SELECT to see which rows would change.", code: "UPDATE products SET price = 45 WHERE id = 1;" },
    { k: /\binsert\b|\badd (a )?(new )?rows?\b/, a: "INSERT INTO adds new rows. List the columns, then the values in the same order. QueryLens's editor runs SELECT queries, so you can read this here but not run it.", code: "INSERT INTO products (id, name, category, price, rating)\nVALUES (7, 'Vase', 'Decor', 35, 4.4);" },
    { k: /\bdelete\b|\bremove (a )?rows?\b/, a: "DELETE FROM removes rows that match WHERE. Without WHERE it removes every row, so write it as a SELECT first to check which rows match. QueryLens's editor runs SELECT queries only.", code: "DELETE FROM orders WHERE status = 'Cancelled';" },
    { k: /\bcreate table\b|\balter table\b|\bdrop table\b|\badd (a )?column\b/, a: "CREATE TABLE makes a new table and names its columns and their types. ALTER TABLE changes an existing table (for example adds a column) and DROP TABLE deletes it. QueryLens's editor runs SELECT queries only.", code: "CREATE TABLE products (\n  id INT PRIMARY KEY,\n  name VARCHAR(50) NOT NULL,\n  price DECIMAL(8,2)\n);" },
    { k: /\bddl\b|\bdml\b|\bdcl\b|\btcl\b|\bdql\b|\btypes of (sql )?commands\b/, a: "SQL commands come in groups. DQL reads data (SELECT). DML changes rows (INSERT, UPDATE, DELETE). DDL changes structure (CREATE, ALTER, DROP, TRUNCATE). DCL controls access (GRANT, REVOKE). TCL manages transactions (COMMIT, ROLLBACK). QueryLens teaches SELECT, the one you use most." },
    { k: /\bgrant\b|\brevoke\b|\bpermissions?\b|\bprivileges?\b/, a: "GRANT gives a user permission to do something on a table, like SELECT or UPDATE. REVOKE takes it back. Databases use this so each app or person can only do what they need.", code: "GRANT SELECT ON products TO report_user;\nREVOKE SELECT ON products FROM report_user;" },
    { k: /\btransactions?\b|\bcommit\b|\brollback\b|\bsavepoint\b|\bacid\b/, a: "A transaction groups several changes so they all happen or none do. BEGIN starts it, COMMIT saves the changes, ROLLBACK undoes them. ACID means transactions are Atomic (all or nothing), Consistent, Isolated from each other and Durable once committed.", code: "BEGIN;\nUPDATE products SET price = price - 10 WHERE id = 2;\nCOMMIT;" },
    { k: /\bsub[\s-]?quer(y|ies)\b|\bnested quer(y|ies)\b|\bquery inside (a |another )?query\b/, a: "A subquery is a query inside another query, in brackets. It can return a list for IN, or one value to compare with. QueryLens's editor does not run subqueries yet, but you can often get the same result with a JOIN, which it does run.", code: "SELECT name, price FROM products\nWHERE price > (SELECT AVG(price) FROM products);" },
    { k: /\bcte\b|\bcommon table expression\b|\bwith clause\b/, a: "A CTE (WITH name AS (...)) names a subquery so you can use it like a table in the main query. It makes long queries easier to read. QueryLens's editor does not run WITH yet.", code: "WITH cheap AS (SELECT * FROM products WHERE price < 60)\nSELECT name FROM cheap;" },
    { k: /\bexists\b/, a: "EXISTS (subquery) is true when the subquery returns at least one row. NOT EXISTS finds rows with no match, like customers with no orders. In QueryLens, use LEFT JOIN with IS NULL for the same result.", ex: "SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;", code: "SELECT name FROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);" },
    { k: /\bunion\b|\bintersect\b|\bexcept (operator|keyword|clause)\b|\bwhat('?s| is) except\b/, a: "UNION stacks the rows of two queries into one result and removes duplicates (UNION ALL keeps them). Both queries need the same number of columns. INTERSECT keeps rows in both, EXCEPT keeps rows in the first only. QueryLens's editor does not run these yet.", code: "SELECT city FROM customers\nUNION\nSELECT 'Online';" },
    { k: /\bcase\b.{0,15}\bwhen\b|\bcase (statement|expression)\b|\bif else\b.{0,15}\bsql\b|\bconditional (column|logic)\b/, a: "CASE WHEN ... THEN ... ELSE ... END picks a value per row, like an if/else. It is handy for labels such as 'cheap' or 'expensive'. QueryLens's editor does not run CASE yet.", code: "SELECT name,\n  CASE WHEN price >= 100 THEN 'expensive' ELSE 'normal' END AS label\nFROM products;" },
    { k: /\bcoalesce\b|\bifnull\b|\bnvl\b|\bisnull\b|\breplace null\b/, a: "COALESCE(a, b) returns the first value that is not NULL, so COALESCE(phone, 'none') shows 'none' instead of NULL. IFNULL and NVL do the same in some databases. QueryLens's editor does not run COALESCE yet; use IS NULL to find the missing values.", ex: "SELECT name FROM customers WHERE phone IS NULL;", code: "SELECT name, COALESCE(phone, 'none') FROM customers;" },
    { k: /\bwindow functions?\b|\bover\s*\(|\bpartition by\b|\brow[\s_]?number\b|\bdense[\s_]?rank\b|\brank\s*\(|\brank\b.{0,10}\bfunction\b|\blag\b|\blead\b|\brunning total\b/, a: "Window functions calculate across related rows without squeezing them into one, using OVER (...). ROW_NUMBER numbers rows, RANK and DENSE_RANK rank them (DENSE_RANK leaves no gaps after ties), and SUM(...) OVER (ORDER BY ...) gives running totals. QueryLens's editor does not run these yet.", code: "SELECT name, price,\n  DENSE_RANK() OVER (ORDER BY price DESC) AS rnk\nFROM products;" },
    { k: /\bright join\b|\bfull (outer )?join\b|\bouter join\b/, a: "An outer join keeps rows that have no match. LEFT JOIN keeps all left rows, RIGHT JOIN keeps all right rows (the same as a LEFT JOIN with the tables swapped), and FULL OUTER JOIN keeps unmatched rows from both sides. Missing columns become NULL. QueryLens runs LEFT JOIN.", ex: "SELECT c.name, o.id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id;" },
    { k: /\bself[\s-]?join\b/, a: "A self join joins a table to itself, using two aliases so you can tell the copies apart. It is used for things like pairing products in the same category.", ex: "SELECT a.name, b.name FROM products a JOIN products b ON a.category = b.category WHERE a.id < b.id;" },
    { k: /\bcross join\b|\bcartesian\b/, a: "A CROSS JOIN pairs every row of one table with every row of the other, so 6 products x 6 customers gives 36 rows. It is rarely what you want; a JOIN with ON keeps only the matching pairs." },
    { k: /\b(sql|a|database|create|materiali[sz]ed)\s+views?\b|\bviews? (in sql|vs|and tables?)\b|\bwhat('?s| is| are) (a )?views?\b/, a: "A view is a saved query with a name. You SELECT from it like a table, but it stores no data of its own: it runs its query each time. Views hide complex joins and can limit which columns people see.", code: "CREATE VIEW cheap_products AS\nSELECT name, price FROM products WHERE price < 60;" },
    { k: /\bindex(es|ing)?\b|\bindices\b/, a: "An index is a lookup structure on one or more columns, like a book index, so the database can find rows without reading the whole table. It speeds up WHERE, JOIN and ORDER BY on those columns, but makes inserts and updates a little slower.", code: "CREATE INDEX idx_orders_customer ON orders (customer_id);" },
    { k: /\bnormali[sz](e|ed|ation)\b|\b(1nf|2nf|3nf|bcnf)\b|\bnormal forms?\b|\bdenormali/, a: "Normalisation means storing each fact once and linking tables with keys, instead of repeating data. That is why orders stores customer_id instead of the customer's name and city. 1NF: one value per cell. 2NF and 3NF: every column depends on the whole key and nothing but the key." },
    { k: /\bconstraints?\b|\bnot null (constraint|column)\b|\bunique (constraint|key)\b|\bcheck constraint\b|\bdefault value\b/, a: "Constraints are rules the database enforces: PRIMARY KEY (unique id), FOREIGN KEY (must point at a real row), NOT NULL (value required), UNIQUE (no repeats), CHECK (a condition like price > 0) and DEFAULT (value used when none is given)." },
    { k: /\bdata ?types?\b|\bvarchar\b|\bchar\b|\binteger\b|\bdecimal\b|\bboolean\b|\bdatetime\b|\btimestamp\b/, a: "Each column has a data type. Common ones: INT for whole numbers, DECIMAL(p,s) for exact money values, VARCHAR(n) for text up to n characters (CHAR(n) is always padded to n), DATE and TIMESTAMP for dates and times, and BOOLEAN for true or false." },
    { k: /\bdates?\b|\btimes?\b.{0,10}\bsql\b|\bnow\(\)|\bcurrent_date\b|\bdatediff\b|\bextract\b/, a: "Dates are compared like numbers: WHERE order_date >= '2026-01-01'. Functions differ between databases, for example CURRENT_DATE, EXTRACT(YEAR FROM d) or DATEDIFF. The QueryLens tables have no date columns, so practise the same comparisons on price or rating.", code: "SELECT * FROM orders WHERE order_date >= '2026-01-01';" },
    { k: /\bround\b|\bceil(ing)?\b|\bfloor\b|\babs\b|\bmath\b|\barithmetic\b|\bmultiply\b/, a: "You can do maths in SELECT with + - * /, for example price * qty. ROUND(x, 2) rounds to 2 decimals, and CEIL, FLOOR and ABS work as in maths. QueryLens runs + - * / (ROUND is not available here yet).", ex: "SELECT o.id, p.name, p.price * o.qty AS total FROM orders o JOIN products p ON o.product_id = p.id;" },
    { k: /\bconcat\b|\bconcatenat|\|\||\bupper\b|\blower\b|\bsubstring\b|\btrim\b|\blength\b|\bstring functions?\b|\btext functions?\b/, a: "Text functions change text values: UPPER and LOWER change case, LENGTH counts characters, SUBSTRING takes part of it, TRIM removes spaces, and CONCAT (or ||) joins text. QueryLens's editor does not run these yet; LIKE is the text tool it does run.", ex: "SELECT name FROM products WHERE name LIKE '%a%';", code: "SELECT UPPER(name), LENGTH(name) FROM products;" },
    { k: /\bstored procedures?\b|\bprocedures?\b|\buser[\s-]defined functions?\b|\btriggers?\b/, a: "A stored procedure is a named set of SQL statements saved in the database and run with CALL. A function returns a value you can use inside a query. A trigger runs automatically when rows are inserted, updated or deleted, for example to log changes." },
    { k: /\bschema\b|\berd\b|\bentity relationship\b|\bdatabase design\b/, a: "A schema is the plan of a database: its tables, their columns and how they link with keys. QueryLens's schema: " + tablesLine() + ". orders.customer_id points to customers.id and orders.product_id points to products.id." },
    { k: /\bwhat('?s| is) (sql|it) used for\b|\bis sql (a )?programming language\b|\bsql vs\b|\bmysql\b|\bpostgres(ql)?\b|\bsqlite\b|\bsql server\b|\boracle\b|\bnosql\b/, a: "SQL is a query language, not a general programming language: you describe the data you want and the database works out how to get it. MySQL, PostgreSQL, SQLite, SQL Server and Oracle are databases that all speak SQL, with small differences. NoSQL databases store data in other shapes, like documents." },
    { k: /\bwhat('?s| is)?\s+(is\s+)?sql\b|\bsql stands\b|\bfull form of sql\b/, a: "SQL (Structured Query Language) is the language apps use to ask a database for data. You write a query like SELECT name FROM products; and the database sends back the matching rows." },
    { k: /\b(what('?s| is| are)?|define|explain|meaning of)\b.{0,12}\b(a |an |the )?databases?\b/, a: "A database is where an app keeps its data, organised into tables. The page you see is just a view: it sends a query, the database answers with rows, and the page draws them." },
    { k: /\b(what('?s| is)?|define|explain)\b.{0,12}\b(a |the )?(table|row|column|record|field)s?\b|\btable.{0,10}(vs|and).{0,10}(row|column)/, a: "A table is a grid of data. Each row is one item (one product, one customer). Each column is one kind of detail about it (name, price, city). In QueryLens you have three tables: products, customers and orders." },
    { k: /\b(what('?s| is)?|define|explain)\b.{0,12}\b(a |the )?quer(y|ies)\b/, a: "A query is a question you ask the database in SQL. It says which columns you want, from which table, and optionally which rows to keep and how to sort them.", ex: "SELECT name, price FROM products WHERE price > 50;" },
    { k: /select\s*\*|\bstar\b.{0,15}select|\ball columns\b|what does \*|\*\s*(mean|do|stand)/, a: "SELECT * means every column. It is handy for a quick look, but when you only need some columns, list them: SELECT name, price FROM products;", ex: "SELECT * FROM products;" },
    { k: /\bdistinct\b|\bunique values\b|\bremove duplicates?\b/, a: "DISTINCT removes duplicate rows from the result. SELECT DISTINCT category FROM products; gives each category once.", ex: "SELECT DISTINCT category FROM products;" },
    { k: /\bselect\b|\bchoose columns?\b|\bpick columns?\b/, a: "SELECT chooses which columns come back. List them after SELECT, separated by commas, then say which table with FROM.", ex: "SELECT name, price FROM products;" },
    { k: /\bwhere\s+vs\.?\s+having\b|\bhaving\s+vs\.?\s+where\b|\bdifference.{0,25}(where|having)\b/, a: "WHERE filters individual rows before they are grouped. HAVING filters groups after GROUP BY, usually on a total like COUNT or SUM. So 'only furniture' goes in WHERE, and 'only categories with 2 or more products' goes in HAVING.", ex: "SELECT category, COUNT(*) FROM products GROUP BY category HAVING COUNT(*) >= 2;" },
    { k: /\bhaving\b/, a: "HAVING filters groups after GROUP BY. Use it with totals, because WHERE cannot see COUNT or SUM.", ex: "SELECT category, COUNT(*) FROM products GROUP BY category HAVING COUNT(*) >= 2;" },
    { k: /\bwhere\b.{0,25}\b(result|data|rows?)\b.{0,25}\b(come|from)\b|\bwhere do(es)? (the )?(result|rows?)\b/, a: "The result is built from the tables. FROM says which table to read, WHERE keeps the rows that match, and SELECT picks the columns you see. Watch it happen on the canvas in the Learn tab." },
    { k: /\bwhere\b(?!\s+(do|does|did|is|are|can|should|to\s+put|to\s+find))|\bfilter\b/, a: "WHERE keeps only the rows that match a condition, for example WHERE price > 50. Rows that do not match are left out of the result.", ex: "SELECT name, price FROM products WHERE price > 50;" },
    { k: /\bbetween\s+\d|\bbetween\s+'|\bwhat('?s| is| does)?\s+between\b|\bbetween\s+(operator|keyword|clause|work|do)|\buse between\b|^\s*between\b/, a: "BETWEEN a AND b keeps values from a to b, and both ends are included. price BETWEEN 50 AND 100 is the same as price >= 50 AND price <= 100.", ex: "SELECT name, price FROM products WHERE price BETWEEN 50 AND 100;" },
    { k: /\binclusive\b|\bboundary\b|(>=|<=).{0,20}(vs|and|or).{0,20}[<>]/, a: "> and < leave out the exact value, while >= and <= include it. If a question says 'both included' or 'at least', you need >= or <=, or BETWEEN.", ex: "SELECT name, price FROM products WHERE price >= 60;" },
    { k: /\band\b.{0,12}\bor\b|\bor\b.{0,12}\band\b|\bcombine conditions?\b|\bmultiple conditions?\b|\bboth conditions?\b/, a: "AND needs both conditions to be true. OR needs at least one. Mixing them? Use brackets so the meaning is clear.", ex: "SELECT name, category, price FROM products WHERE category = 'Furniture' AND price > 80;" },
    { k: /\bin\s*\(|\bin operator\b|\bwhat is in\b|\bmatch (any|one) of\b|\blist of values\b/, a: "IN checks against a list of values. category IN ('Decor', 'Kitchen') means the category is either one. It is shorter than writing OR twice.", ex: "SELECT name, category FROM products WHERE category IN ('Decor', 'Kitchen');" },
    { k: /\blike\b|\bwildcard\b|\bpattern match|\bstarts? with\b|\bcontains?\b/, a: "LIKE matches text patterns. % stands for any number of characters, and _ for exactly one. name LIKE 'C%' means names starting with C.", ex: "SELECT name FROM customers WHERE name LIKE 'A%';" },
    { k: /\bis null\b|\bnull\b|\bmissing values?\b|\bempty values?\b|\b= null\b/, a: "NULL means 'no value'. You cannot test it with = because NULL is not equal to anything, not even itself. Use IS NULL, or IS NOT NULL for the opposite.", ex: "SELECT name FROM customers WHERE phone IS NULL;" },
    { k: /\border by\b|\bsort(ing)?\b|\bascending\b|\bdescending\b|\bhighest first\b|\blowest first\b/, a: "ORDER BY sorts the result. The default is smallest first (ASC). Add DESC for largest first. You can sort by two columns: ORDER BY category, price DESC.", ex: "SELECT name, price FROM products ORDER BY price DESC;" },
    { k: /\blimit\b|\btop\s*\d+\b|\bfirst\s*\d+ rows\b|\bonly\s+\d+ rows\b/, a: "LIMIT n keeps only the first n rows of the result. Combine it with ORDER BY to get a top list, because without ORDER BY 'first' has no real meaning.", ex: "SELECT name, price FROM products ORDER BY price DESC LIMIT 3;" },
    { k: /\bcount\b|\bhow many rows\b|\bnumber of rows\b/, a: "COUNT(*) counts rows. With GROUP BY it counts rows in each group, for example how many orders each status has.", ex: "SELECT status, COUNT(*) FROM orders GROUP BY status;" },
    { k: /\bsum\b|\btotal of\b|\badd up\b/, a: "SUM(column) adds up the values in a column. With GROUP BY you get one total per group.", ex: "SELECT product_id, SUM(qty) AS units FROM orders GROUP BY product_id;" },
    { k: /\bavg\b|\baverage\b|\bthe mean\b|\bmean (value|of)\b/, a: "AVG(column) gives the average of the values. With GROUP BY you get one average per group.", ex: "SELECT category, AVG(price) FROM products GROUP BY category;" },
    { k: /\bmin\b|\bmax\b|\bminimum\b|\bmaximum\b|\bcheapest\b|\bmost expensive\b/, a: "MIN(column) gives the smallest value and MAX(column) the largest.", ex: "SELECT MIN(price), MAX(price) FROM products;" },
    { k: /\baggregate|\baggregation\b/, a: "Aggregate functions (COUNT, SUM, AVG, MIN, MAX) squeeze many rows into one value. With GROUP BY you get one value per group. They cannot be used in WHERE, so use HAVING to filter on them." },
    { k: /\bgroup by\b|\bgrouping\b|\bper (category|status|city|customer)\b/, a: "GROUP BY puts rows with the same value into one group, so you can count or total each group. Every column you SELECT must be in GROUP BY or inside COUNT, SUM, AVG, MIN or MAX.", ex: "SELECT category, COUNT(*) FROM products GROUP BY category;" },
    { k: /\balias\b|\bas keyword\b|\brename (a )?column\b|\bwhat does as do\b|\bnickname\b/, a: "AS gives a column or table a nicer name for this query only. SUM(qty) AS units labels the total 'units'. For tables, an alias like orders o lets you write o.id.", ex: "SELECT name, price * 2 AS double_price FROM products;" },
    { k: /\bleft join\b|\bkeep (the )?unmatched\b|\bnever ordered\b/, a: "LEFT JOIN keeps every row from the left table, even with no match on the right. Unmatched rows get NULL for the right-hand columns, so WHERE right.id IS NULL finds the ones with no match.", ex: "SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;" },
    { k: /\binner join\b.{0,30}\b(vs|and|or|difference)\b|\bdifference.{0,30}\bjoin\b/, a: "A plain JOIN (inner join) keeps only rows that have a match on both sides. LEFT JOIN also keeps left rows with no match, filling the right side with NULL.", ex: "SELECT c.name, o.id FROM customers c JOIN orders o ON o.customer_id = c.id;" },
    { k: /\bjoins?\b|\bjoining\b|\bconnect(ing)? tables\b|\bcombine tables\b|\bmultiple tables\b/, a: "JOIN connects rows from two tables using a matching value. ON says which columns match, for example orders.customer_id = customers.id. Then you can SELECT columns from both tables.", ex: "SELECT o.id, c.name FROM orders o JOIN customers c ON o.customer_id = c.id;" },
    { k: /\bon clause\b|\bwhat does on do\b/, a: "ON says how two tables match in a JOIN. Usually it compares a foreign key to the id it points at, like o.customer_id = c.id." },
    { k: /\bprimary key\b|\bforeign key\b|\bwhat is an id\b|\bkeys? (in|of) (a |the )?table\b|\bwhat('?s| is| are) (a |the )?keys?\b/, a: "A primary key (here the id column) identifies each row uniquely. A foreign key is a column that stores another table's id, like orders.customer_id pointing to customers.id. Joins follow those links." },
    { k: /\bduplicate.{0,20}(join|result)|\b(join|result).{0,20}duplicate|\bmore rows than expected\b/, a: "A join returns one row for every matching pair. If one customer has three orders, that customer appears three times. That is normal. Use GROUP BY or DISTINCT if you want each one once." },
    { k: /\bsingle quotes?\b|\bdouble quotes?\b|\bquotes?\b|\bstring(s)?\b.{0,10}\bquote/, a: "Text values go in single quotes: WHERE city = 'Bengaluru'. Without quotes, SQL thinks the word is a column name. Numbers do not need quotes.", ex: "SELECT name FROM customers WHERE city = 'Bengaluru';" },
    { k: /\bsemicolon\b|\bend (of )?(a )?(query|statement)\b/, a: "The semicolon ends a query. It is good practice to add it, and it matters most when you write more than one query together." },
    { k: /\bcase[\s-]?sensitive|\buppercase\b|\blowercase\b|\bcapital letters\b/, a: "SQL keywords like SELECT and WHERE are not case sensitive, so select works too. Capitals are just a habit that makes queries easier to read. Text values in quotes are what you compare, so write them as stored." },
    { k: /\border of (the )?clauses|\bclause order\b|\bwhat order\b.{0,20}\b(write|clauses?)\b|\bexecution order\b|\border of execution\b|\blogical order\b/, a: "You write the clauses in this order: SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT. The database works in this order: FROM and JOIN first, then WHERE, GROUP BY, HAVING, then SELECT, ORDER BY and LIMIT." },
    { k: /\bmultiple columns\b.{0,20}\bsort|\bsort.{0,20}\b(two|2|multiple) columns\b/, a: "List more than one column in ORDER BY. The second column breaks ties in the first: ORDER BY category, price DESC.", ex: "SELECT name, category, price FROM products ORDER BY category, price DESC;" }
  ];
  function certAnswer() { return 'The certificate unlocks at 100%: finish all ' + TOTAL_STEPS + ' lesson steps and solve all ' + TOTAL_CH + ' challenges. Then open the Progress tab, type your name, pick a design and download it as PNG or PDF.'; }
  function kbFind(t) {
    var l = t.toLowerCase();
    if (/\bcertificate\b|\bcertified\b|\b100\s?%\b/.test(l)) return { a: certAnswer() };
    if (/\bwhat (tables|columns)\b|\bwhich tables\b|\bavailable tables\b|\btable names\b/.test(l)) return { a: 'You can query three tables: ' + tablesLine() + '.' };
    for (var i = 0; i < KB.length; i++) if (KB[i].k.test(l)) return KB[i];
    return null;
  }

  /* ------------------------------------------------------------------ query diagnosis */
  var attempts = {}, answerAsked = {};
  function sideNotes(sql, hint) {
    var n = [];
    if ((/=\s*null\b/i.test(sql) || /\bnull\b\s*=/i.test(sql)) && !/IS NULL/.test(hint || '')) n.push("Careful: = NULL never matches anything. Use IS NULL (or IS NOT NULL).");
    if (/\bwhere\b.*\b(count|sum|avg|min|max)\s*\(/i.test(sql) && !/having/i.test(sql)) n.push('Totals like COUNT or SUM cannot be filtered in WHERE. Use HAVING after GROUP BY.');
    return n;
  }
  function explainError(sql, msg) {
    var out = [msg], ty = typoOf(sql);
    if (/Expected \w+ but found/i.test(msg) && ty) out = ['"' + ty.word + '" is not a SQL keyword. Did you mean ' + ty.fix + '?'];
    else if (/Unexpected character """/.test(msg)) out = ['Text values use single quotes, not double quotes. Write \'Furniture\' instead of "Furniture".'];
    else if (/Unexpected character/.test(msg) && /[\u201c\u201d\u2018\u2019]/.test(sql)) out = ['That looks like a curly quote. Type plain single quotes: \'like this\'.'];
    return out.join(' ');
  }
  function compare(ch, got) {
    var want = E.run(ch.sql, D.freshDb());
    if (got.columns.length !== want.columns.length) return { ok: false, kind: 'cols', want: want, got: got };
    if (got.rows.length !== want.rows.length) return { ok: false, kind: 'rows', want: want, got: got };
    var a = rowKeys(got), b = rowKeys(want);
    var same = ch.ordered ? JSON.stringify(a) === JSON.stringify(b) : JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort());
    if (same) return { ok: true, want: want, got: got };
    if (ch.ordered && JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort())) return { ok: false, kind: 'order', want: want, got: got };
    return { ok: false, kind: 'values', want: want, got: got };
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function challengeNudge(ch, cmp, sql) {
    var g = cmp.got, w = cmp.want;
    if (cmp.kind === 'cols') return 'Your result has ' + plural(g.columns.length, 'column') + ' but the question needs ' + w.columns.length + '. Read the question again: which details does it ask for?';
    if (cmp.kind === 'rows') {
      var gk = rowKeys(g), wk = rowKeys(w), missing = wk.filter(function (x) { return gk.indexOf(x) < 0; });
      var strict = /[<>](?!=)/.test(sql.replace(/<>/g, ''));
      if (g.rows.length < w.rows.length && strict && /between|>=|<=/i.test(ch.sql)) return 'You return ' + g.rows.length + ' of the ' + w.rows.length + ' rows expected. The question says the limits are included. What happens to a value that equals a limit when you use > or <?';
      if (g.rows.length < w.rows.length) return 'You return ' + g.rows.length + ' rows but ' + w.rows.length + ' are expected, so a condition is leaving out too much. Check each condition against the question.';
      return 'You return ' + g.rows.length + ' rows but ' + w.rows.length + ' are expected, so something extra gets through. Is there a condition you still need to add?';
    }
    if (cmp.kind === 'order') return 'The right rows are there, but in the wrong order. Which clause controls the order, and which direction does the question want?';
    return 'The number of rows is right, but some values differ. Re-read the question and check your conditions and columns.';
  }
  function diagnose(ctx, wantLevel) {
    var sql = (ctx.sql || '').trim();
    if (!sql) return { text: ctx.challenge ? 'Type your query in the box first, then ask me to check it. If you do not know where to start, ask for a hint.' : 'Write a query in the editor first, then ask me to check it.' };
    var r = runSafe(sql), notes = sideNotes(sql, ctx.challenge && ctx.challenge.hint);
    if (r.err) return { text: explainError(sql, r.err), kind: 'error' };
    var ch = ctx.challenge;
    if (!ch) {
      var res = r.res, t = 'Your query runs and returns ' + plural(res.rows.length, 'row') + ' with ' + plural(res.columns.length, 'column') + ' (' + res.columns.join(', ') + ').';
      if (!res.rows.length) t += ' Zero rows means no row matched: check your conditions and the exact spelling of text values.';
      return { text: [t].concat(notes).join(' '), kind: 'ok' };
    }
    var cmp = compare(ch, r.res);
    if (cmp.ok) { var strictNote = (/[<>](?!=)/.test(sql.replace(/<>/g, '')) && /between|>=|<=/i.test(ch.sql)) ? ' Note: > and < skip values equal to the limit. It works on this data, but BETWEEN or >= and <= would include them.' : ''; return { text: 'Correct! Your query returns exactly what the question asks for.' + strictNote + (notes.length ? ' ' + notes.join(' ') : '') + ' Press Check answer to save it to your progress.', kind: 'correct' }; }
    attempts[ch.id] = (attempts[ch.id] || 0) + 1;
    var lv = Math.min(Math.max(attempts[ch.id], wantLevel || 1), 3);
    if (lv === 1) return { text: challengeNudge(ch, cmp, sql), kind: 'nudge', meta: 'help level 1 of 3 (nudge)' };
    if (lv === 2) return { text: 'Hint: ' + ch.hint + ' ' + notes.join(' '), kind: 'hint', meta: 'help level 2 of 3 (hint)' };
    return { text: 'Here is the answer. Compare it with yours and spot the difference, then type it yourself.', code: ch.sql, kind: 'answer', meta: 'help level 3 of 3' };
  }

  /* ------------------------------------------------------------------ main reply */
  var GREET = /^\s*(hi|hello|hey|hii+|good (morning|afternoon|evening)|namaste)\b[\s!.,]*$/i;
  function reply(text, ctx) {
    ctx = ctx || {};
    var t = String(text || '').trim();
    if (!t) return { text: 'Type or say a question first.', kind: 'empty' };
    if (isProbe(t)) return { text: REFUSE, kind: 'refused' };
    var l = t.toLowerCase();
    if (GREET.test(t)) return { text: 'Hi! Ask me about any SQL topic, or press Check my query and I will look at yours.', kind: 'chat' };
    if (/\b(thanks|thank you|thx|great|awesome)\b/.test(l) && l.length < 40) return { text: "You're welcome! Keep going, you are doing well.", kind: 'chat' };
    if (/\bwho (are|r) you\b|\bwhat can you do\b|\bhow can you help\b|\bwhat do you do\b/.test(l)) return { text: 'I am Lens, the SQL mentor in QueryLens. I can check your query, give hints, explain SQL ideas and walk you through a lesson step. I only cover SQL and the QueryLens lessons.', kind: 'chat' };
    if (/\bwho (made|designed|created|owns)\b.{0,15}\b(you|this|querylens)\b/.test(l) && !/\b(built|code|coded|with|using)\b/.test(l)) return { text: 'QueryLens was designed and built by Akash B V.', kind: 'chat' };
    if (/\b(show|give|tell|reveal|see|want)\b.{0,18}\b(answer|solution)\b|\bgive up\b|\bjust tell me\b|\bwhat('?s| is) the (answer|solution)\b/.test(l) && ctx.challenge) {
      var id = ctx.challenge.id;
      if ((attempts[id] || 0) >= 2 || answerAsked[id]) return { text: 'Here is the answer for challenge #' + id + '. Read why it works, then type it yourself.', code: ctx.challenge.sql, kind: 'answer', meta: 'help level 3 of 3' };
      answerAsked[id] = 1;
      return { text: 'Try once or twice first, you learn far more that way. Press Check my query for a nudge, or ask for a hint. If you still want the answer, ask me again.', kind: 'gate', meta: 'answer unlocks after 2 tries, or on a second ask' };
    }
    if (/\b(show|give|tell|reveal|see|want)\b.{0,18}\b(answer|solution)\b|\bwhat('?s| is) the (answer|solution)\b/.test(l) && !ctx.challenge) {
      if (ctx.step && ctx.step.sql) return { text: 'This step has no question to answer, but here is the query it runs. Try changing it in Practice.', code: ctx.step.sql, ex: ctx.step.sql, kind: 'step' };
      return { text: 'Answers belong to the Challenges tab: open a challenge, try it, and I can nudge you, give the hint, then show the answer. In Practice, press Check my query and I will tell you what your query returns.', kind: 'chat' };
    }
    if (/\bhint\b|\bstuck\b|\bhelp me\b|\bi (do not|don't|dont) (know|get|understand)\b|\bno idea\b/.test(l) && !/\bexplain\b/.test(l)) {
      if (ctx.challenge) { var d0 = diagnose(ctx, 2); if (d0.kind === 'nudge') d0 = { text: 'Hint: ' + ctx.challenge.hint, kind: 'hint', meta: 'help level 2 of 3 (hint)' }; return d0; }
      if (ctx.sql && ctx.tab === 'practice') return diagnose(ctx);
    }
    if (/\bcheck\b|\breview\b|\bwhat('?s| is) wrong\b|\bwhy .{0,25}(error|wrong|fail|not work|empty|zero|no rows)\b|\bfix\b|\bdebug\b|\bmy (query|answer|code|sql)\b|\bmy answer\b|\bis (this|it|my) (query |answer |sql |code )?(right|correct|ok|okay|wrong)\b|\bam i (right|correct)\b/.test(l)) return diagnose(ctx);
    if (/\bexplain (this|the) (step|lesson|page)\b|\bwhat('?s| is) this (step|lesson|page)\b|\bsummar(y|ise|ize)\b|\bwhat am i (learning|looking)\b|\b(code|sql|query) (for|in|of) this (step|lesson)\b/.test(l)) {
      if (ctx.step) {
        var st = ctx.step, tx = plain(st.text).replace(/\s+/g, ' '), first = (tx.match(/[^.!?]+[.!?]+/g) || [tx]).slice(0, 3).join(' ').trim();
        return { text: 'This step is "' + st.title + '". ' + first + (ctx.tab === 'learn' ? ' Press the Next button when you are ready.' : ''), code: st.sql || null, ex: st.sql || null, kind: 'step' };
      }
      return { text: 'Open a lesson in the Learn tab and I can walk you through each step.', kind: 'chat' };
    }
    var kb = kbFind(t);
    if (kb) return { text: kb.a, code: kb.code || kb.ex || null, ex: kb.ex || null, kind: 'concept' };
    return { text: "I am not sure about that one. I cover SQL: queries, filtering, sorting, grouping, joins, subqueries, changing data, keys, indexes and more, and I can check your query. You can rephrase, tap one of the buttons, or copy your question to ask any AI chat.", kind: 'fallback' };
  }
  function aiPrompt(question, ctx) {
    var s = "I am learning SQL on a small practice site. Tables: " + tablesLine() + '.\n';
    if (ctx.challenge) s += 'I am solving this task: "' + ctx.challenge.ask + '"\n';
    if (ctx.sql) { s += 'My query:\n' + ctx.sql.trim() + '\n'; var r = runSafe(ctx.sql); s += r.err ? 'It shows this error: ' + r.err + '\n' : 'It returns ' + r.res.rows.length + ' rows.\n'; }
    s += 'My question: ' + question + '\nPlease explain it simply with a small example, and do not just give me the final answer.';
    return s;
  }
  var api = { reply: reply, aiPrompt: aiPrompt, isProbe: isProbe, refusal: REFUSE, KB: KB, totalSteps: TOTAL_STEPS, resetAttempts: function () { attempts = {}; answerAsked = {}; } };
  root.QLMentor = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  /* ================================================================== UI (browser only) */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var LS = { get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var css = '' +
    '.lens-fab{position:fixed;right:18px;bottom:18px;z-index:70;display:flex;align-items:center;gap:8px;padding:11px 16px;border-radius:999px;border:none;cursor:pointer;background:var(--btn1,#2f5bea);color:#fff;font:600 14px/1 Inter,system-ui,sans-serif;box-shadow:0 6px 22px rgba(20,30,70,.28)}' +
    '.lens-fab:hover{filter:brightness(1.08)}.lens-fab svg{width:18px;height:18px}' +
    '.lens-panel{position:fixed;right:18px;bottom:18px;z-index:71;width:380px;max-width:calc(100vw - 20px);height:min(600px,calc(100vh - 36px));height:min(600px,calc(100dvh - 36px));display:none;flex-direction:column;background:var(--panel,#fff);color:var(--ink,#141a2e);border:1px solid var(--line,#dde3f0);border-radius:16px;box-shadow:0 14px 48px rgba(10,20,50,.32);overflow:hidden}' +
    '.lens-panel.open{display:flex;animation:lensIn .24s cubic-bezier(.2,.8,.2,1);transform-origin:100% 100%}' +
    '@keyframes lensIn{from{opacity:0;transform:translateY(14px) scale(.94)}}' +
    '.lens-h{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--line,#dde3f0);background:var(--panel2,#eef2fa)}' +
    '.lens-av{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,var(--btn1,#3563f0),var(--btn2,#2147c9));color:#fff;display:flex;align-items:center;justify-content:center;flex:none;position:relative}' +
    '.lens-av.talk::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid var(--blue,#2f5bea);animation:lensPulse 1s ease-out infinite}' +
    '@keyframes lensPulse{from{opacity:.9;transform:scale(.9)}to{opacity:0;transform:scale(1.25)}}' +
    '.lens-t{flex:1;min-width:0}.lens-t b{display:block;font-size:14px}.lens-t small{font-size:11.5px;color:var(--muted,#69728c)}' +
    '.lens-ib{background:transparent;border:none;color:var(--ink,#141a2e);cursor:pointer;width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center}' +
    '.lens-ib:hover{background:var(--blue-l,#dfe7fd)}.lens-ib svg{width:18px;height:18px}' +
    '.lens-log{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:9px}' +
    '.lens-m{align-self:flex-start;background:var(--blue-ll,#eff3fe);border:1px solid var(--line,#dde3f0);border-radius:14px 14px 14px 3px;padding:8px 11px;font-size:13.5px;line-height:1.5;max-width:94%}' +
    '.lens-u{align-self:flex-end;background:var(--blue,#2f5bea);color:#fff;border-radius:14px 14px 3px 14px;padding:8px 11px;font-size:13.5px;max-width:86%}' +
    '.lens-ok{border-color:var(--ok,#16a34a)}.lens-no{border-color:var(--warn,#d97706)}' +
    '.lens-code{display:block;margin-top:6px;padding:7px 9px;border-radius:8px;background:var(--code,#141a2e);color:var(--codeink,#e3e9f7);font:12.5px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word}' +
    '.lens-meta{margin-top:4px;font-size:11px;color:var(--muted,#69728c)}' +
    '.lens-act{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}' +
    '.lens-chip{font-size:12px;padding:5px 10px;border-radius:999px;border:1px solid var(--line,#dde3f0);background:var(--panel,#fff);color:var(--ink,#141a2e);cursor:pointer}' +
    '.lens-chip:hover{background:var(--blue-l,#dfe7fd)}' +
    '.lens-chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 8px}' +
    '.lens-in{display:flex;gap:4px;margin:6px 12px 12px;padding:4px 4px 4px 14px;border:1.5px solid var(--line,#dde3f0);border-radius:999px;background:var(--panel,#fff);align-items:center;transition:border-color .15s,box-shadow .15s}' +
    '.lens-in:focus-within{border-color:var(--blue,#2f5bea);box-shadow:0 0 0 3px color-mix(in srgb,var(--blue,#2f5bea) 18%,transparent)}' +
    '.lens-in input{flex:1;min-width:0;padding:7px 0;border:0;outline:0;background:transparent;color:var(--ink,#141a2e);font:14px Inter,system-ui,sans-serif}' +
    '.lens-in .lens-ib{border-radius:50%}' +
    '.lens-mic.on{background:#dc2626;color:#fff;animation:lensPulse2 1.1s ease-in-out infinite}@keyframes lensPulse2{50%{opacity:.65}}' +
    '.lens-send{background:var(--blue,#2f5bea);color:#fff}.lens-send:hover{background:var(--btn2,#2147c9)}' +
    '.lens-err{padding:0 12px;font-size:12.5px;color:var(--bad,#dc2626);min-height:0}' +
    '@media(max-width:640px){main{padding-bottom:84px!important}}' +
    '@media(max-width:640px){' +
      '.lens-panel{left:auto;right:10px;bottom:10px;width:min(340px,calc(100vw - 20px));max-width:none;height:min(46vh,400px);height:min(46dvh,400px);border-radius:20px;border-width:1.5px;box-shadow:0 18px 50px -12px rgba(10,20,50,.45)}' +
      '.lens-h{padding:7px 8px 7px 10px;gap:8px;background:var(--panel,#fff)}.lens-av{width:28px;height:28px}.lens-av svg{width:15px;height:15px}' +
      '.lens-t b{font-size:13.5px}.lens-t small{display:block;font-size:10.5px}.lens-ib{width:30px;height:30px}.lens-ib svg{width:16px;height:16px}' +
      '.lens-log{padding:10px;gap:7px}' +
      '.lens-m{font-size:12.5px;line-height:1.45;padding:7px 10px;border:0;background:var(--panel2,#eef2fa);border-radius:14px 14px 14px 4px;max-width:92%}' +
      '.lens-m.lens-ok{box-shadow:inset 3px 0 0 var(--ok,#16a34a)}.lens-m.lens-no{box-shadow:inset 3px 0 0 var(--warn,#d97706)}' +
      '.lens-u{font-size:12.5px;padding:7px 10px;border-radius:14px 14px 4px 14px}' +
      '.lens-code{font-size:11.5px;padding:6px 8px;margin-top:5px}.lens-meta{font-size:10.5px}' +
      '.lens-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:2px 10px 2px;gap:5px}.lens-chips::-webkit-scrollbar{display:none}' +
      '.lens-chip{flex:none;font-size:11.5px;padding:4px 9px}' +
      '.lens-in{margin:6px 10px 10px;padding:3px 3px 3px 12px}.lens-in input{font-size:16px;padding:5px 0}' +
      '.lens-in .lens-ib{width:32px;height:32px}' +
      '.lens-fab{right:14px;bottom:14px;padding:0;width:50px;height:50px;justify-content:center}.lens-fab span{display:none}.lens-fab svg{width:22px;height:22px}' +
    '}' +
    '@media(max-width:640px) and (max-height:560px){.lens-panel{height:calc(100vh - 20px);height:calc(100dvh - 20px)}}' +
    '@media(prefers-reduced-motion:reduce){.lens-av.talk::after,.lens-mic.on,.lens-panel.open{animation:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ICON = {
    lens: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  var fab = el('button', 'lens-fab'); fab.setAttribute('aria-label', 'Ask Lens, your SQL mentor'); fab.innerHTML = ICON.chat + '<span>Ask Lens</span>';
  var panel = el('section', 'lens-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Lens, your SQL mentor');
  var head = el('div', 'lens-h'), av = el('div', 'lens-av'); av.innerHTML = ICON.lens; av.setAttribute('aria-hidden', 'true');
  var ttl = el('div', 'lens-t'); ttl.appendChild(el('b', null, 'Lens')); ttl.appendChild(el('small', null, 'Your SQL mentor. Runs in your browser.'));
  var bVoice = el('button', 'lens-ib'), bClose = el('button', 'lens-ib');
  bClose.innerHTML = ICON.x; bClose.setAttribute('aria-label', 'Close Lens');
  head.appendChild(av); head.appendChild(ttl); head.appendChild(bVoice); head.appendChild(bClose);
  var log = el('div', 'lens-log'); log.setAttribute('aria-live', 'polite');
  var chips = el('div', 'lens-chips');
  var inRow = el('div', 'lens-in'), inp = el('input'), bMic = el('button', 'lens-ib lens-mic'), bSend = el('button', 'lens-ib lens-send');
  inp.type = 'text'; inp.placeholder = 'Ask about SQL...'; inp.setAttribute('aria-label', 'Ask Lens a question'); inp.maxLength = 300;
  bMic.innerHTML = ICON.mic; bMic.setAttribute('aria-label', 'Ask with your voice'); bMic.setAttribute('aria-pressed', 'false');
  bSend.innerHTML = ICON.send; bSend.setAttribute('aria-label', 'Send');
  inRow.appendChild(inp); inRow.appendChild(bMic); inRow.appendChild(bSend);
  var err = el('div', 'lens-err'); err.setAttribute('role', 'alert');
  [head, log, chips, err, inRow].forEach(function (n) { panel.appendChild(n); });
  document.body.appendChild(fab); document.body.appendChild(panel);

  /* ---- context from the page */
  var lastChal = null;
  document.addEventListener('focusin', function (e) { var c = e.target && e.target.closest ? e.target.closest('.chal') : null; if (c) lastChal = c.dataset.id; });
  function route() { var p = (location.hash || '#/learn/1').replace(/^#\/?/, '').split('/'); return { tab: p[0] || 'learn', a: +p[1] || 1, b: +p[2] || 1 }; }
  function context() {
    var r = route(), ctx = { tab: r.tab };
    if (r.tab === 'practice') { var ed = document.getElementById('ed'); ctx.sql = ed ? ed.value : ''; }
    else if (r.tab === 'challenges') {
      var cards = [].slice.call(document.querySelectorAll('.chal')), card = cards.filter(function (c) { return c.dataset.id === lastChal; })[0] ||
        cards.filter(function (c) { var s = c.querySelector('.solved'); return s && s.hidden; })[0] || cards[0];
      if (card) { var ch = D.CHALLENGES.filter(function (c) { return String(c.id) === card.dataset.id; })[0]; ctx.challenge = ch; var ta = card.querySelector('textarea'); ctx.sql = ta ? ta.value : ''; }
    } else if (r.tab === 'learn') { var ls = D.LESSONS[r.a - 1]; if (ls && ls.steps[r.b - 1]) ctx.step = ls.steps[r.b - 1]; }
    return ctx;
  }
  function chipSet() {
    var t = route().tab;
    if (t === 'challenges') return ['Check my query', 'Give me a hint', 'Show me the answer', 'What is BETWEEN?'];
    if (t === 'practice') return ['Check my query', 'What tables can I use?', 'Why is it an error?', 'Explain GROUP BY'];
    if (t === 'progress') return ['How do I get the certificate?', 'What tables can I use?'];
    if (t === 'cheatsheet') return ['What is a JOIN?', 'WHERE vs HAVING', 'What is NULL?'];
    return ['Explain this step', 'What is a query?', 'What tables can I use?'];
  }
  function renderChips() {
    chips.textContent = '';
    chipSet().forEach(function (c) { var b = el('button', 'lens-chip', c); b.onclick = function () { ask(c); }; chips.appendChild(b); });
  }

  /* ---- voice out (reuses the site's voice picker, which prefers a female voice when the device has one) */
  var voiceOn = LS.get('ql-lens-voice', '1') !== '0';
  function paintVoice() {
    bVoice.innerHTML = voiceOn ? ICON.spk : ICON.mute;
    bVoice.setAttribute('aria-label', voiceOn ? 'Turn Lens voice off' : 'Turn Lens voice on'); bVoice.title = voiceOn ? 'Voice on' : 'Voice off';
  }
  function speakable(t) { return String(t || '').replace(/\s+/g, ' ').replace(/[*`]/g, '').slice(0, 320); }
  function say(text) {
    if (!voiceOn || !root.QLSound || !QLSound.canSpeak) return;
    var go = function () { av.classList.add('talk'); if (!QLSound.speak(speakable(text), function () { av.classList.remove('talk'); })) av.classList.remove('talk'); };
    try { if (!speechSynthesis.getVoices().length) { var done = false, f = function () { if (done) return; done = true; go(); }; speechSynthesis.addEventListener('voiceschanged', f, { once: true }); setTimeout(f, 700); } else go(); } catch (e) { av.classList.remove('talk'); }
  }
  bVoice.onclick = function () { voiceOn = !voiceOn; LS.set('ql-lens-voice', voiceOn ? '1' : '0'); paintVoice(); if (!voiceOn && root.QLSound) { QLSound.stop(); av.classList.remove('talk'); } else say('Voice is on.'); };

  /* ---- messages */
  function addUser(t) { log.appendChild(el('div', 'lens-u', t)); log.scrollTop = log.scrollHeight; }
  function addLens(r, ctx, question) {
    var m = el('div', 'lens-m' + (r.kind === 'correct' ? ' lens-ok' : (r.kind === 'nudge' || r.kind === 'hint' || r.kind === 'error') ? ' lens-no' : ''));
    m.appendChild(document.createTextNode(r.text));
    if (r.code) m.appendChild(el('code', 'lens-code', r.code));
    if (r.meta) m.appendChild(el('div', 'lens-meta', r.meta));
    var act = el('div', 'lens-act');
    if (r.ex) { var b = el('button', 'lens-chip', 'Try it in Practice'); b.onclick = function () { try { localStorage.setItem('ql-draft', JSON.stringify(r.ex)); } catch (e) {} location.hash = '#/practice'; }; act.appendChild(b); }
    if (r.kind === 'fallback') {
      var cp = el('button', 'lens-chip', 'Copy my question for an AI chat');
      cp.onclick = function () { var txt = aiPrompt(question || '', ctx || {}); var ok = function () { cp.textContent = 'Copied! Paste it into any AI chat'; }; try { navigator.clipboard.writeText(txt).then(ok, function () { fallbackCopy(txt); ok(); }); } catch (e) { fallbackCopy(txt); ok(); } };
      act.appendChild(cp);
    }
    if (act.childNodes.length) m.appendChild(act);
    log.appendChild(m); log.scrollTop = log.scrollHeight; say(r.text);
  }
  function fallbackCopy(t) { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); }
  function ask(text) {
    var q = String(text || inp.value).trim(); err.textContent = '';
    if (!q) { err.textContent = 'Type or say a question first.'; return; }
    inp.value = ''; addUser(q);
    var ctx = context(); addLens(reply(q, ctx), ctx, q);
  }
  bSend.onclick = function () { ask(); }; inp.onkeydown = function (e) { if (e.key === 'Enter') ask(); }; inp.oninput = function () { err.textContent = ''; };

  /* ---- voice in */
  var SR = root.SpeechRecognition || root.webkitSpeechRecognition, rec = null, listening = false;
  if (!SR) { bMic.style.display = 'none'; }
  function stopListen() { listening = false; bMic.classList.remove('on'); bMic.setAttribute('aria-pressed', 'false'); }
  function micNotice() {
    var m = el('div', 'lens-m'); m.appendChild(document.createTextNode('Before you speak: voice questions are turned into text by your browser\'s speech service. In Chrome and Edge that means your audio is sent to the browser vendor to be converted. Your SQL and lessons are not sent. Typing never leaves your device.'));
    var a = el('div', 'lens-act'), ok = el('button', 'lens-chip', 'Allow voice questions'), no = el('button', 'lens-chip', 'No, I will type');
    ok.onclick = function () { LS.set('ql-lens-mic', '1'); ok.parentNode.parentNode.removeChild(ok.parentNode); startListen(); }; no.onclick = function () { a.remove(); };
    a.appendChild(ok); a.appendChild(no); m.appendChild(a); log.appendChild(m); log.scrollTop = log.scrollHeight;
  }
  function startListen() {
    if (!SR) return;
    if (listening) { try { rec.stop(); } catch (e) {} return; }
    if (LS.get('ql-lens-mic', '0') !== '1') { micNotice(); return; }
    if (root.QLSound) QLSound.stop(); av.classList.remove('talk');
    rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
    var final = '';
    rec.onstart = function () { listening = true; bMic.classList.add('on'); bMic.setAttribute('aria-pressed', 'true'); inp.placeholder = 'Listening...'; err.textContent = ''; };
    rec.onresult = function (e) { var s = ''; for (var i = e.resultIndex; i < e.results.length; i++) { s += e.results[i][0].transcript; if (e.results[i].isFinal) final = s; } inp.value = s; };
    rec.onerror = function (e) {
      var c = e.error, msg = "Sorry, I could not use the microphone.";
      if (c === 'not-allowed' || c === 'service-not-allowed') msg = 'Microphone is blocked. Allow it in your browser\'s site settings, then tap the mic again.';
      else if (c === 'no-speech') msg = "I did not hear anything. Tap the mic and try again.";
      else if (c === 'audio-capture') msg = 'No microphone was found on this device.';
      else if (c === 'network') msg = 'Voice questions need an internet connection. You can still type.';
      else if (c === 'aborted') msg = '';
      err.textContent = msg;
    };
    rec.onend = function () { stopListen(); inp.placeholder = 'Ask about SQL...'; var t = (final || inp.value).trim(); if (t) { inp.value = t; ask(); } };
    try { rec.start(); } catch (e) { stopListen(); }
  }
  bMic.onclick = startListen;

  /* ---- open / close */
  var introDone = false;
  function open() {
    panel.classList.add('open'); fab.style.display = 'none'; renderChips();
    if (!introDone) {
      introDone = true;
      var intro = "Hi, I'm Lens, your SQL mentor. I can check your query, give you hints, and explain any step. Tap the microphone to ask me out loud, or type your question. I only cover SQL and the QueryLens lessons.";
      addLens({ text: intro, kind: 'chat' }, {}, '');
    }
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
  }
  function close() { panel.classList.remove('open'); fab.style.display = ''; if (root.QLSound) QLSound.stop(); av.classList.remove('talk'); if (listening && rec) { try { rec.abort(); } catch (e) {} } stopListen(); fab.focus(); }
  fab.onclick = open; bClose.onclick = close;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('open')) close(); });
  window.addEventListener('hashchange', function () { if (panel.classList.contains('open')) renderChips(); });
  paintVoice();
})(typeof window !== 'undefined' ? window : globalThis);
