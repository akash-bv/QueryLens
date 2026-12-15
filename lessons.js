/* Lessons for QueryLens. Every step is plain data: text + (optionally) a SQL query that the engine really runs.
   A step may also change the database ("mutate") to show data changing underneath. */
(function (root) {
  'use strict';

  function freshDb() {
    return {
      products: {
        columns: ['id', 'name', 'category', 'price', 'rating'],
        rows: [
          { id: 1, name: 'Lamp', category: 'Lighting', price: 40, rating: 4.6 },
          { id: 2, name: 'Desk', category: 'Furniture', price: 120, rating: 4.8 },
          { id: 3, name: 'Chair', category: 'Furniture', price: 75, rating: 4.1 },
          { id: 4, name: 'Mug', category: 'Kitchen', price: 12, rating: 4.9 },
          { id: 5, name: 'Rug', category: 'Decor', price: 60, rating: 3.9 },
          { id: 6, name: 'Shelf', category: 'Furniture', price: 90, rating: 4.3 }
        ]
      },
      customers: {
        columns: ['id', 'name', 'city', 'phone'],
        rows: [
          { id: 1, name: 'Asha', city: 'Bengaluru', phone: '555-0101' },
          { id: 2, name: 'Ben', city: 'Mumbai', phone: null },
          { id: 3, name: 'Chitra', city: 'Chennai', phone: '555-0103' },
          { id: 4, name: 'Dev', city: 'Bengaluru', phone: '555-0104' },
          { id: 5, name: 'Esha', city: 'Delhi', phone: null },
          { id: 6, name: 'Farid', city: 'Mumbai', phone: '555-0106' }
        ]
      },
      orders: {
        columns: ['id', 'customer_id', 'product_id', 'qty', 'status'],
        rows: [
          { id: 1, customer_id: 1, product_id: 1, qty: 2, status: 'Delivered' },
          { id: 2, customer_id: 1, product_id: 4, qty: 3, status: 'Delivered' },
          { id: 3, customer_id: 2, product_id: 2, qty: 1, status: 'Shipped' },
          { id: 4, customer_id: 3, product_id: 3, qty: 2, status: 'Delivered' },
          { id: 5, customer_id: 3, product_id: 1, qty: 1, status: 'Cancelled' },
          { id: 6, customer_id: 4, product_id: 6, qty: 1, status: 'Delivered' },
          { id: 7, customer_id: 1, product_id: 5, qty: 1, status: 'Shipped' },
          { id: 8, customer_id: 2, product_id: 4, qty: 4, status: 'Delivered' },
          { id: 9, customer_id: 4, product_id: 2, qty: 1, status: 'Delivered' },
          { id: 10, customer_id: 3, product_id: 6, qty: 2, status: 'Shipped' }
        ]
      }
    };
  }

  var LESSONS = [
    {
      id: 1, group: 'Tables & Queries', title: 'How apps talk to databases', blurb: 'Why a page needs a query before it can show anything.',
      steps: [
        { title: 'A page with nothing to show', kind: 'concept', app: 'loading',
          text: 'You open a shop. The page frame is already there: a title, a filter chip and empty card slots. But it holds no products yet.\n\nThe products live in a table called `products` inside the database, which is a separate program, often on another machine. The page cannot reach into that table by itself. It has to ask.',
          sql: null, note: 'The page is open, but it has not asked for anything yet.' },
        { title: 'The page sends a query', kind: 'query', app: 'loading', run: false,
          text: 'The page sends a short message to the database: a **query**. This one says "give me every column of every row in `products`".\n\n`SELECT` chooses what to return, `*` means all columns and `FROM` names the table.',
          sql: 'SELECT * FROM products;', status: 'sent, waiting…' },
        { title: 'Rows come back', kind: 'result', app: 'cards', run: true,
          text: 'The database finds the rows and returns them as a **result set**: a small table, separate from the original.\n\nThe page turns each row into a card. The table itself never left the database; only a copy of the answer travelled.',
          sql: 'SELECT * FROM products;' },
        { title: 'The data changes underneath', kind: 'change', app: 'cards', run: true, stale: true,
          mutate: function (db) { db.products.rows[0].price = 55; db.products.rows.push({ id: 7, name: 'Vase', category: 'Decor', price: 25, rating: 4.4 }); },
          text: 'While you were reading, someone raised the Lamp to 55 and added a Vase. The database is up to date.\n\nYour page is not: it is still showing the answer it got a moment ago. A result set is a **snapshot**, not a live window.',
          sql: 'SELECT * FROM products;', note: 'The page shows an older snapshot.' },
        { title: 'Refresh asks again', kind: 'result', app: 'cards', run: true, fresh: true,
          mutate: function (db) { db.products.rows[0].price = 55; db.products.rows.push({ id: 7, name: 'Vase', category: 'Decor', price: 25, rating: 4.4 }); },
          text: 'Refreshing simply sends the same query again. The database answers with what is true now: the new price and the new row.\n\nThat is the whole loop. **Page asks, database answers, page draws.**',
          sql: 'SELECT * FROM products;' }
      ]
    },
    {
      id: 2, group: 'Tables & Queries', title: 'Choosing columns with SELECT', blurb: 'Ask only for the fields the page actually needs.',
      steps: [
        { title: 'Everything is wasteful', kind: 'concept', app: 'cards', run: true,
          text: 'The last query returned **every** column. A product card only needs a name and a price, so rating and category are travelling for nothing.\n\nOn a big table, that waste adds up.',
          sql: 'SELECT * FROM products;' },
        { title: 'Name the columns', kind: 'query', app: 'cards', run: true,
          text: 'Replace `*` with the columns you want, separated by commas. The result now has only two columns, and the cards are just as useful.',
          sql: 'SELECT name, price FROM products;' },
        { title: 'Rename with AS', kind: 'query', app: 'cards', run: true,
          text: '`AS` gives a column a friendlier name in the result. The table is not changed: only the label in the answer.',
          sql: 'SELECT name AS product, price AS cost FROM products;' },
        { title: 'Unique values with DISTINCT', kind: 'query', app: 'list', run: true,
          text: 'Three products are Furniture, but you want the list of categories once each. `DISTINCT` removes repeated rows from the result.',
          sql: 'SELECT DISTINCT category FROM products;' }
      ]
    },
    {
      id: 3, group: 'Tables & Queries', title: 'Filtering rows with WHERE', blurb: 'Keep only the rows that match a condition.',
      steps: [
        { title: 'A filter chip is a condition', kind: 'concept', app: 'cards', run: true,
          text: 'On the shop page you tap the chip **Furniture**. The page does not hide cards on its own: it sends a new query that only asks for those rows.',
          sql: 'SELECT name, category FROM products;' },
        { title: 'WHERE keeps matching rows', kind: 'query', app: 'cards', run: true,
          text: '`WHERE` goes after `FROM`. Each row is tested; rows where the condition is true stay, the rest are dropped before the result is built. Text values go in single quotes.',
          sql: "SELECT name, category FROM products\nWHERE category = 'Furniture';" },
        { title: 'Compare numbers', kind: 'query', app: 'cards', run: true,
          text: 'Numbers compare with `>`, `<`, `>=`, `<=`, `=` and `!=`. No quotes around numbers.',
          sql: 'SELECT name, price FROM products\nWHERE price > 60;' },
        { title: 'Combine with AND', kind: 'query', app: 'cards', run: true,
          text: '`AND` means both conditions must be true. Cheap **and** well rated is a smaller set than either alone.',
          sql: 'SELECT name, price, rating FROM products\nWHERE price < 80 AND rating >= 4.5;' },
        { title: 'Either one with OR', kind: 'query', app: 'cards', run: true,
          text: '`OR` means at least one condition is true. Use `IN` as shorthand when you are comparing one column to a list.',
          sql: "SELECT name, category FROM products\nWHERE category IN ('Decor', 'Kitchen');" }
      ]
    },
    {
      id: 4, group: 'Tables & Queries', title: 'Sorting and limiting', blurb: 'Put results in order and keep only the top few.',
      steps: [
        { title: 'Results have no promised order', kind: 'concept', app: 'cards', run: true,
          text: 'Without instructions, rows come back in whatever order is convenient for the database. If the order matters, you must ask for it.',
          sql: 'SELECT name, price FROM products;' },
        { title: 'ORDER BY sorts', kind: 'query', app: 'cards', run: true,
          text: '`ORDER BY price` sorts from smallest to largest. Add `DESC` to flip it.',
          sql: 'SELECT name, price FROM products\nORDER BY price DESC;' },
        { title: 'LIMIT keeps the top few', kind: 'query', app: 'cards', run: true,
          text: '`LIMIT 3` stops after three rows. Combined with `ORDER BY`, this is a "top 3" list. Without the sort, `LIMIT` just keeps three arbitrary rows.',
          sql: 'SELECT name, rating FROM products\nORDER BY rating DESC\nLIMIT 3;' },
        { title: 'Filter, sort, limit together', kind: 'query', app: 'cards', run: true,
          text: 'Clauses always run in the written order of the query: pick the table, filter with `WHERE`, sort, then cut with `LIMIT`. This reads as: the two cheapest pieces of furniture.',
          sql: "SELECT name, price FROM products\nWHERE category = 'Furniture'\nORDER BY price\nLIMIT 2;" }
      ]
    },
    {
      id: 5, group: 'Summaries', title: 'Counting and grouping', blurb: 'Turn many rows into a few numbers.',
      steps: [
        { title: 'Sometimes you want a number', kind: 'concept', app: 'stat', run: true,
          text: 'A dashboard rarely wants every row. It wants "how many products?" or "what is the average price?". The database can compute that for you and send back a single row.',
          sql: 'SELECT COUNT(*) FROM products;' },
        { title: 'Aggregate functions', kind: 'query', app: 'stat', run: true,
          text: '`COUNT`, `SUM`, `AVG`, `MIN` and `MAX` each collapse many rows into one value. You can use several at once.',
          sql: 'SELECT COUNT(*) AS items, AVG(price) AS avg_price, MAX(price) AS priciest\nFROM products;' },
        { title: 'One answer per group', kind: 'query', app: 'list', run: true,
          text: '`GROUP BY category` makes one bucket per category and computes the aggregates inside each bucket. The result has one row per bucket.',
          sql: 'SELECT category, COUNT(*) AS items\nFROM products\nGROUP BY category;' },
        { title: 'Groups, then sort', kind: 'query', app: 'list', run: true,
          text: 'You can sort the groups by their computed values. Here: categories ordered by their average price, highest first.',
          sql: 'SELECT category, AVG(price) AS avg_price\nFROM products\nGROUP BY category\nORDER BY avg_price DESC;' }
      ]
    },
    {
      id: 6, group: 'Smarter filters', title: 'More ways to filter', blurb: 'Ranges, patterns and missing values.',
      steps: [
        { title: 'A range with BETWEEN', kind: 'query', app: 'cards', run: true,
          text: '`BETWEEN 50 AND 100` keeps values from 50 to 100, **including both ends**. It is shorthand for `price >= 50 AND price <= 100`.',
          sql: 'SELECT name, price FROM products\nWHERE price BETWEEN 50 AND 100;' },
        { title: 'Patterns with LIKE', kind: 'query', app: 'list', run: true, tables: ['customers'],
          text: '`LIKE` matches text against a pattern. `%` stands for any amount of text and `_` for exactly one character. `\'B%\'` means "starts with B". The match ignores upper or lower case.',
          sql: "SELECT name, city FROM customers\nWHERE city LIKE 'B%';" },
        { title: 'Missing values are NULL', kind: 'concept', app: 'list', run: true, tables: ['customers'],
          text: 'Ben and Esha have an **empty** phone cell. In a database, "we do not know" is stored as a special value called `NULL`. It is not zero and not an empty text: it means "unknown".',
          sql: 'SELECT name, phone FROM customers;' },
        { title: 'IS NULL, never = NULL', kind: 'query', app: 'list', run: true, tables: ['customers'],
          text: 'Comparing anything with an unknown value gives "unknown", never true. So `phone = NULL` finds **nothing**, even for the empty cells. Use `IS NULL` to find missing values, and `IS NOT NULL` to find the ones that exist.',
          sql: 'SELECT name FROM customers\nWHERE phone IS NULL;' },
        { title: 'Flip a test with NOT', kind: 'query', app: 'list', run: true, tables: ['customers'],
          text: '`NOT` goes in front of `IN`, `LIKE` and `BETWEEN` to reverse them. This keeps customers whose city is **not** in the list.',
          sql: "SELECT name, city FROM customers\nWHERE city NOT IN ('Bengaluru', 'Mumbai');" }
      ]
    },
    {
      id: 7, group: 'Summaries', title: 'Filtering groups with HAVING', blurb: 'WHERE filters rows. HAVING filters groups.', tables: ['orders'],
      steps: [
        { title: 'Two kinds of filter', kind: 'concept', app: 'list', run: true,
          text: 'Here every status becomes one group with its own count. Suppose you now want only the groups with more than 2 orders.\n\n`WHERE` cannot do that: it runs **before** the groups exist, so it can only look at single rows. To filter on a number a group computed, you need `HAVING`.',
          sql: 'SELECT status, COUNT(*) AS orders\nFROM orders\nGROUP BY status;' },
        { title: 'WHERE first, then group', kind: 'query', app: 'list', run: true,
          text: '`WHERE` throws away unwanted **rows** first. Only Delivered orders go into the groups, so each customer is counted on delivered orders alone.',
          sql: "SELECT customer_id, COUNT(*) AS orders\nFROM orders\nWHERE status = 'Delivered'\nGROUP BY customer_id;" },
        { title: 'HAVING keeps big groups', kind: 'query', app: 'list', run: true,
          text: '`HAVING` runs **after** grouping and tests each group. Only customers with 3 or more orders stay. You write the aggregate again inside `HAVING`.',
          sql: 'SELECT customer_id, COUNT(*) AS orders\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 3;' },
        { title: 'Use both, then sort', kind: 'query', app: 'list', run: true,
          text: 'A real query often uses all of them. Read it in run order: drop cancelled orders (`WHERE`), group by product, keep groups with more than 2 units (`HAVING`), then sort.',
          sql: "SELECT product_id, SUM(qty) AS units\nFROM orders\nWHERE status != 'Cancelled'\nGROUP BY product_id\nHAVING SUM(qty) > 2\nORDER BY units DESC;" }
      ]
    },
    {
      id: 8, group: 'Joins', title: 'Joins: connecting tables', blurb: 'Bring related rows from different tables together.', tables: ['customers', 'orders'],
      steps: [
        { title: 'Data lives in separate tables', kind: 'concept', app: 'list', run: true, tables: ['customers', 'orders'],
          text: 'An order does not store the customer\'s name. It stores `customer_id`, a number that points to a row in `customers`. That way a name is written once and never gets out of date.\n\nThe price of that tidy design: one table alone cannot tell you **who** placed order 1.',
          sql: 'SELECT id, customer_id, product_id, qty\nFROM orders;' },
        { title: 'JOIN matches rows by a key', kind: 'query', app: 'list', run: true, tables: ['customers', 'orders'],
          text: '`JOIN customers ON orders.customer_id = customers.id` means: for every order, find the customer row whose `id` equals that order\'s `customer_id`, and glue the two rows together.\n\nWhen two tables both have a column called `id`, put the table name in front: `orders.id`.',
          sql: 'SELECT orders.id, customers.name, orders.qty\nFROM orders\nJOIN customers ON orders.customer_id = customers.id;' },
        { title: 'Aliases keep it short', kind: 'query', app: 'list', run: true, tables: ['customers', 'orders'],
          text: 'Write a short nickname after the table name: `orders o`, `customers c`. Then `o.id` and `c.name` say exactly which table you mean, with far less typing.',
          sql: 'SELECT o.id, c.name, o.qty\nFROM orders o\nJOIN customers c ON o.customer_id = c.id\nORDER BY o.id;' },
        { title: 'Chain a third table', kind: 'query', app: 'list', run: true, tables: ['customers', 'orders', 'products'],
          text: 'You can keep joining. Each `JOIN ... ON ...` adds one more table. This one answers: **who bought what, and how many?**',
          sql: 'SELECT o.id, c.name AS customer, p.name AS product, o.qty\nFROM orders o\nJOIN customers c ON o.customer_id = c.id\nJOIN products p ON o.product_id = p.id\nORDER BY o.id;' },
        { title: 'Join, then calculate', kind: 'query', app: 'list', run: true, tables: ['customers', 'orders', 'products'],
          text: 'Once the tables are joined, everything you learned still works. `price * qty` is the value of one order line, `SUM` adds them up per customer, and `WHERE` keeps only delivered orders.',
          sql: "SELECT c.name, SUM(p.price * o.qty) AS spent\nFROM orders o\nJOIN customers c ON o.customer_id = c.id\nJOIN products p ON o.product_id = p.id\nWHERE o.status = 'Delivered'\nGROUP BY c.name\nORDER BY spent DESC;" }
      ]
    },
    {
      id: 9, group: 'Joins', title: 'LEFT JOIN: keep the unmatched', blurb: 'Do not lose rows that have no partner.', tables: ['customers', 'orders'],
      steps: [
        { title: 'JOIN quietly drops people', kind: 'concept', app: 'list', run: true,
          text: 'A plain `JOIN` (also called `INNER JOIN`) only keeps rows that found a match. Esha and Farid never ordered anything, so they have no partner row and **vanish** from the result.',
          sql: 'SELECT c.name, o.id AS order_id\nFROM customers c\nJOIN orders o ON o.customer_id = c.id;' },
        { title: 'LEFT JOIN keeps the left side', kind: 'query', app: 'list', run: true,
          text: '`LEFT JOIN` keeps **every** row from the table on the left (`customers`). When there is no match, the columns from the right table are filled with `NULL`, shown as empty cells.',
          sql: 'SELECT c.name, o.id AS order_id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id;' },
        { title: 'Find who never ordered', kind: 'query', app: 'list', run: true,
          text: 'Here is the classic trick. After a `LEFT JOIN`, rows that found no match have `NULL` on the right side. Filtering `WHERE o.id IS NULL` keeps exactly those: customers with no orders.',
          sql: 'SELECT c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;' }
      ]
    },
    {
      id: 10, group: 'Joins', title: 'Putting it all together', blurb: 'One query that uses everything you learned.', tables: ['customers', 'orders', 'products'],
      steps: [
        { title: 'Revenue by category', kind: 'query', app: 'list', run: true,
          text: 'Join orders to products, ignore cancelled orders, group by category, add up price times quantity and sort the biggest first. That is a complete business question answered in six lines.',
          sql: "SELECT p.category, SUM(p.price * o.qty) AS revenue\nFROM orders o\nJOIN products p ON o.product_id = p.id\nWHERE o.status != 'Cancelled'\nGROUP BY p.category\nORDER BY revenue DESC;" },
        { title: 'Best customers', kind: 'query', app: 'list', run: true,
          text: 'Three tables, a calculation, a group, a `HAVING` to ignore one-off buyers, a sort and a `LIMIT`: the top three customers by spend.',
          sql: 'SELECT c.name, c.city, COUNT(*) AS orders, SUM(p.price * o.qty) AS spent\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nJOIN products p ON o.product_id = p.id\nGROUP BY c.name, c.city\nHAVING COUNT(*) >= 2\nORDER BY spent DESC\nLIMIT 3;' },
        { title: 'Read it in run order', kind: 'concept', app: 'list', run: true,
          text: 'You **write** `SELECT` first, but the database **runs** it in this order:\n\n**FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT**\n\nThat is why `WHERE` cannot use a name you gave with `AS` in `SELECT`, and why `HAVING` can use `COUNT(*)`. Look at the **How it ran** box on the right: it shows how many rows were left after each stage.',
          sql: 'SELECT c.name, c.city, COUNT(*) AS orders, SUM(p.price * o.qty) AS spent\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nJOIN products p ON o.product_id = p.id\nGROUP BY c.name, c.city\nHAVING COUNT(*) >= 2\nORDER BY spent DESC\nLIMIT 3;' }
      ]
    }
  ];

  var CHEATS = [
    { t: 'SELECT', d: 'Choose columns to return.', c: 'SELECT name, price FROM products;' },
    { t: 'WHERE', d: 'Keep only rows that match.', c: "SELECT * FROM products\nWHERE category = 'Furniture';" },
    { t: 'AND / OR / NOT', d: 'Combine conditions.', c: 'SELECT * FROM products\nWHERE price > 50 AND rating >= 4.5;' },
    { t: 'IN', d: 'Match any value in a list.', c: "SELECT * FROM products\nWHERE category IN ('Decor','Kitchen');" },
    { t: 'BETWEEN', d: 'A range, both ends included.', c: 'SELECT name, price FROM products\nWHERE price BETWEEN 50 AND 100;' },
    { t: 'LIKE', d: 'Pattern match. % is any text, _ is one character.', c: "SELECT * FROM customers\nWHERE name LIKE '%a%';" },
    { t: 'IS NULL', d: 'Find missing values. Never write = NULL.', c: 'SELECT name FROM customers\nWHERE phone IS NULL;' },
    { t: 'ORDER BY', d: 'Sort the result. DESC = high to low. Several columns allowed.', c: 'SELECT * FROM products\nORDER BY category, price DESC;' },
    { t: 'LIMIT / OFFSET', d: 'Keep the first N rows, optionally skipping some.', c: 'SELECT * FROM products\nORDER BY rating DESC\nLIMIT 3 OFFSET 1;' },
    { t: 'DISTINCT', d: 'Remove duplicate rows.', c: 'SELECT DISTINCT category FROM products;' },
    { t: 'COUNT / AVG / SUM', d: 'Collapse many rows into one number.', c: 'SELECT COUNT(*), AVG(price) FROM products;' },
    { t: 'GROUP BY', d: 'One result row per group.', c: 'SELECT category, COUNT(*) AS items\nFROM products\nGROUP BY category;' },
    { t: 'HAVING', d: 'Filter groups after they are counted.', c: 'SELECT customer_id, COUNT(*) AS orders\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) >= 3;' },
    { t: 'Maths in a query', d: 'Use + - * / on columns, also inside SUM.', c: 'SELECT name, price * 2 AS double_price\nFROM products;' },
    { t: 'JOIN', d: 'Match rows from two tables by a key. Only matches stay.', c: 'SELECT o.id, c.name\nFROM orders o\nJOIN customers c ON o.customer_id = c.id;' },
    { t: 'LEFT JOIN', d: 'Keep every left row, even with no match (NULL on the right).', c: 'SELECT c.name, o.id AS order_id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id;' },
    { t: 'Find the unmatched', d: 'LEFT JOIN + IS NULL finds rows with no partner.', c: 'SELECT c.name FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;' },
    { t: 'Run order', d: 'FROM, JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT.', c: 'SELECT category, COUNT(*) AS n\nFROM products\nWHERE price > 20\nGROUP BY category\nHAVING COUNT(*) > 1\nORDER BY n DESC\nLIMIT 5;' }
  ];

  var PRACTICE_IDEAS = [
    { label: 'Everything', sql: 'SELECT * FROM products;' },
    { label: 'Furniture only', sql: "SELECT name, price FROM products\nWHERE category = 'Furniture';" },
    { label: 'Top 3 rated', sql: 'SELECT name, rating FROM products\nORDER BY rating DESC\nLIMIT 3;' },
    { label: 'Average per category', sql: 'SELECT category, AVG(price) AS avg_price\nFROM products\nGROUP BY category;' },
    { label: 'Who ordered what', sql: 'SELECT o.id, c.name, p.name AS product, o.qty\nFROM orders o\nJOIN customers c ON o.customer_id = c.id\nJOIN products p ON o.product_id = p.id;' },
    { label: 'Customers with no orders', sql: 'SELECT c.name FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;' },
    { label: 'Spend per customer', sql: 'SELECT c.name, SUM(p.price * o.qty) AS spent\nFROM orders o\nJOIN customers c ON o.customer_id = c.id\nJOIN products p ON o.product_id = p.id\nGROUP BY c.name\nORDER BY spent DESC;' }
  ];

  /* Challenges: the checker runs the learner's query and the reference query on the same data and compares the rows.
     ordered:true means the row order must match too. */
  var CHALLENGES = [
    { id: 1, level: 'Easy', title: 'Names and prices', ask: 'Show the name and price of every product.', hint: 'SELECT two columns FROM products.', sql: 'SELECT name, price FROM products;' },
    { id: 2, level: 'Easy', title: 'Mid-range products', ask: 'Show the name and price of products that cost between 50 and 100 (both included).', hint: 'Use BETWEEN in WHERE.', sql: 'SELECT name, price FROM products WHERE price BETWEEN 50 AND 100;' },
    { id: 3, level: 'Easy', title: 'Bengaluru customers', ask: 'List the names of customers who live in Bengaluru.', hint: "WHERE city = 'Bengaluru'. Text goes in single quotes.", sql: "SELECT name FROM customers WHERE city = 'Bengaluru';" },
    { id: 4, level: 'Easy', title: 'No phone number', ask: 'List the names of customers who have no phone number on file.', hint: 'Missing values need IS NULL, not = NULL.', sql: 'SELECT name FROM customers WHERE phone IS NULL;' },
    { id: 5, level: 'Easy', title: 'Top 3 by price', ask: 'Show the name and price of the 3 most expensive products, highest first.', hint: 'ORDER BY price DESC, then LIMIT 3.', sql: 'SELECT name, price FROM products ORDER BY price DESC LIMIT 3;', ordered: true },
    { id: 6, level: 'Medium', title: 'Orders per status', ask: 'For each order status, show the status and how many orders have it.', hint: 'GROUP BY status and use COUNT(*).', sql: 'SELECT status, COUNT(*) FROM orders GROUP BY status;' },
    { id: 7, level: 'Medium', title: 'Busy products', ask: 'Show each product_id with the total quantity ordered (all statuses), but only products with more than 2 units in total. Biggest total first, and when totals tie, lower product_id first.', hint: 'SUM(qty), GROUP BY product_id, HAVING, then ORDER BY units DESC, product_id.', sql: 'SELECT product_id, SUM(qty) AS units FROM orders GROUP BY product_id HAVING SUM(qty) > 2 ORDER BY units DESC, product_id;', ordered: true },
    { id: 8, level: 'Medium', title: 'Who bought what', ask: 'Show each order id with the customer name and the product name, sorted by order id.', hint: 'Join orders to customers and to products. Use aliases.', sql: 'SELECT o.id, c.name, p.name FROM orders o JOIN customers c ON o.customer_id = c.id JOIN products p ON o.product_id = p.id ORDER BY o.id;', ordered: true },
    { id: 9, level: 'Medium', title: 'Never ordered', ask: 'List the names of customers who have never placed an order.', hint: 'LEFT JOIN orders, then keep rows where the order id IS NULL.', sql: 'SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;' },
    { id: 10, level: 'Hard', title: 'Spend per customer', ask: 'For delivered orders only, show each customer name with the total they spent (price x qty). Highest spender first.', hint: 'Join three tables, WHERE status is Delivered, GROUP BY the name, SUM(p.price * o.qty).', sql: "SELECT c.name, SUM(p.price * o.qty) AS spent FROM orders o JOIN customers c ON o.customer_id = c.id JOIN products p ON o.product_id = p.id WHERE o.status = 'Delivered' GROUP BY c.name ORDER BY spent DESC;", ordered: true },
    { id: 11, level: 'Hard', title: 'Revenue per category', ask: 'Ignoring cancelled orders, show each product category with its revenue (price x qty). Highest first.', hint: 'Join orders to products, WHERE status != Cancelled, GROUP BY category.', sql: "SELECT p.category, SUM(p.price * o.qty) AS revenue FROM orders o JOIN products p ON o.product_id = p.id WHERE o.status != 'Cancelled' GROUP BY p.category ORDER BY revenue DESC;", ordered: true },
    { id: 12, level: 'Hard', title: 'Best city', ask: 'Which city has the most delivered orders? Show the city and the count, top 1 only.', hint: 'Join orders to customers, filter Delivered, GROUP BY city, ORDER BY the count, LIMIT 1.', sql: "SELECT c.city, COUNT(*) AS n FROM orders o JOIN customers c ON o.customer_id = c.id WHERE o.status = 'Delivered' GROUP BY c.city ORDER BY n DESC LIMIT 1;", ordered: true }
  ];

  var api = { LESSONS: LESSONS, CHEATS: CHEATS, PRACTICE_IDEAS: PRACTICE_IDEAS, CHALLENGES: CHALLENGES, freshDb: freshDb };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QLData = api;
})(typeof window !== 'undefined' ? window : globalThis);
