# SplitEasy

A shared expense splitter for hostel roommates and trip groups, built with the MERN stack.

When friends share costs, different people pay for different things, and working out who owes whom by hand is slow and causes arguments. In SplitEasy, members record who paid, how much and for whom. The app works out everyone's balance and suggests a short list of payments that settles the group.

![Demo: Amit and Bina add two expenses to a Goa trip, see who owes whom, and settle up](docs/demo.gif)

The demo above plays at 1.5x speed. [Watch the full video](docs/demo.mp4) (1 minute, no sound).

## Contents

- [Features](#features)
- [Technologies](#technologies)
- [Architecture](#architecture)
- [Setup](#setup)
- [Run the app](#run-the-app)
- [Tests](#tests)
- [API](#api)
- [Screenshots](#screenshots)
- [AI development experience](#ai-development-experience)
- [Bugs found and fixed](#bugs-found-and-fixed)
- [Known limitations](#known-limitations)

## Features

- Register, log in and log out, with sessions that survive a page refresh
- Create groups and add registered users by email
- Add, view and delete expenses, split equally or by custom amounts
- See who gets money back and who owes
- Get suggested payments that settle the whole group
- Record payments and see the payment history
- Clear loading, empty and error states, on desktop and on phones

**Settlement simplification:** if A owes B and B owes C the same amount, SplitEasy suggests one payment from A to C.

### Worked example

Amit, Bina and Chirag split a trip equally. Amit pays Rs 3,000 for the hotel and Bina pays Rs 600 for food.

| Member | Paid | Share | Balance |
|---|---|---|---|
| Amit | 3,000 | 1,200 | gets back 1,800 |
| Bina | 600 | 1,200 | owes 600 |
| Chirag | 0 | 1,200 | owes 1,200 |

SplitEasy suggests: Chirag pays Amit Rs 1,200, and Bina pays Amit Rs 600.

## Technologies

| Part | Technology |
|---|---|
| Frontend | React, Vite, React Router, Axios, plain CSS |
| Backend | Node.js, Express |
| Database | MongoDB with Mongoose |
| Authentication | JSON Web Tokens, bcrypt password hashing |
| Validation and security | express-validator, helmet, cors, express-rate-limit |
| Tests | Jest, Supertest, mongodb-memory-server, Node's built-in test runner |

## Architecture

```
React (Vite)  -- HTTP + JSON -->  Express API  -- Mongoose -->  MongoDB
port 5173                         port 5000
```

Each API request passes through these steps. Any error goes to one central handler, which returns `{ "message": "..." }`.

```
Route -> Login check -> Group membership check -> Validation -> Controller -> Service -> Model
```

```
server/
  src/
    routes/        URLs and the middleware for each one
    middleware/    login check, group membership, validation, errors
    validators/    input rules
    controllers/   read the request, send the response
    services/      money logic as pure functions, with no database or Express code
    models/        Mongoose schemas
  tests/           unit and API tests
client/
  src/
    api/           all calls to the backend
    context/       the logged-in user
    components/    forms and lists
    pages/         one file per screen
    utils/         money conversion, form handling, errors
```

### Design decisions

- **Money is stored as whole paise.** Decimals such as `0.1 + 0.2` are not exact in JavaScript, but whole numbers are. When Rs 100 is split between 3 people, the shares are 33.34, 33.33 and 33.33, so no paisa is lost.
- **Balances are calculated, never stored.** They always come from the expenses and payments, so they cannot go out of sync.
- **Splits are stored inside their expense,** because they are always read together.
- **Settlements match the largest debtor with the largest creditor and repeat.** A group of `n` people needs at most `n - 1` payments. This keeps the list short but is not always the mathematical minimum.

## Setup

You need:

- [Node.js](https://nodejs.org) 22.12 or newer (even-numbered versions)
- A MongoDB database. A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster works without installing anything.

**1. Get the code and install the packages**

```
git clone https://github.com/Ayushmahajan15/spliteasy.git
cd spliteasy
npm install --prefix server
npm install --prefix client
```

**2. Create the two `.env` files**

macOS, Linux or Git Bash:

```
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Windows PowerShell:

```
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

**3. Fill in `server/.env`**

| Variable | Value |
|---|---|
| `PORT` | API port, `5000` by default |
| `NODE_ENV` | `development` |
| `MONGO_URI` | Your MongoDB connection string, with `/spliteasy` as the database name |
| `JWT_SECRET` | A long random string. Create one with the command below. |
| `JWT_EXPIRES_IN` | How long a login lasts, `1d` by default |
| `CLIENT_URL` | Address of the frontend, `http://localhost:5173` by default |

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

An Atlas connection string looks like this:

```
mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/spliteasy?retryWrites=true&w=majority
```

In Atlas, also create a database user and add your IP address under Network Access. `client/.env` works without changes.

## Run the app

Use two terminals, both in the `spliteasy` folder.

```
npm run dev --prefix server
```

```
npm run dev --prefix client
```

Open http://localhost:5173. To try the worked example, register three users, create a group as the first one, and add the other two by email.

If the server cannot connect to Atlas, first check that your current IP address is allowed there. On mobile data it can change often.

## Tests

```
npm test --prefix server
npm test --prefix client
npm run lint --prefix client
```

- **Server: 162 tests** covering the split, balance and settlement logic, every API route and its access rules, and 1,000 generated groups that check the money rules. They use a temporary in-memory database, never your real one. The first run downloads a MongoDB binary, so it takes longer.
- **Client: 4 tests** for converting between rupees and paise.

The main workflows were also checked in a real browser: login, groups, both split types, settling the worked example with two users, error messages, keyboard use and a 360px wide screen.

## API

Base URL: `http://localhost:5000/api`. Every route except the first three needs an `Authorization: Bearer <token>` header. Amounts are in paise.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Server and database status |
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Log in |
| GET | `/auth/me` | Current user |
| GET, POST | `/groups` | List my groups, create a group |
| GET | `/groups/:groupId` | Group and its members |
| POST | `/groups/:groupId/members` | Add a member by email (creator only) |
| GET, POST | `/groups/:groupId/expenses` | List or add expenses |
| DELETE | `/groups/:groupId/expenses/:expenseId` | Delete an expense (only the person who added it) |
| GET | `/groups/:groupId/balances` | Balances and suggested payments |
| GET, POST | `/groups/:groupId/settlements` | Payment history, record a payment (payer or receiver only) |

## Screenshots

![Goa trip balances and suggested payments](docs/screenshots/balances.png)

| Dashboard | Expenses |
|---|---|
| ![Dashboard listing two groups](docs/screenshots/dashboard.png) | ![Expense list with each share](docs/screenshots/expenses.png) |

| Custom split | After settling up |
|---|---|
| ![Custom split form showing the amount left to assign](docs/screenshots/custom-split.png) | ![Every balance settled](docs/screenshots/settled.png) |

## AI development experience

This project was built with AI assistance, using two tools:

- **Code0 (CodeZero)**, with Claude Code as its agent, for the four activities below. Code0 first wrote a plan for each one, and code was written only after the plan was approved.
- **Claude Code directly**, for the project setup, groups, balances and settlements backend, the remaining frontend, code reviews, browser testing and this README.

### 1. Authentication API

- **Task:** plan and build registration, login, the current-user route and login rate limiting.
- **How Code0 helped:** it split the work into six tasks, wrote the code and added 18 API tests.
- **What I verified:** I registered a user from PowerShell, used the token on `/auth/me`, and confirmed that a duplicate email and a wrong password are rejected with the right messages.
- **Outcome:** working authentication, with passwords stored only as bcrypt hashes.

### 2. Expenses API and security review

- **Task:** build equal and custom splits and the expense routes, then review them for security.
- **How Code0 helped:** it built the feature with unit and API tests. Its own review then found three defects: a very long list of people could keep the server busy, some invalid IDs caused a 500 error, and other bad requests returned 500 instead of a 4xx status.
- **What I verified:** I opened both worked example expenses in MongoDB Atlas and confirmed that the three stored shares add up exactly to each amount: 300000 paise for the hotel and 60000 paise for the food.
- **Also checked with Claude Code:** requests to the running API with an amount above the maximum, an oversized body, a broken URL, and an attempt to delete another person's expense were all refused.
- **Outcome:** all three defects fixed and covered by tests, and a maximum of Rs 1 crore per expense added.

### 3. Trying to break the settlement logic

- **Task:** add test cases that could expose mistakes in the balance and settlement services.
- **How Code0 helped:** it added 22 tests, including 1,000 random groups generated from a fixed seed, so any failure can be repeated.
- **What I verified:** I ran the full server test suite myself, and all 162 tests passed.
- **Also checked with Claude Code:** the logic was broken on purpose in three ways in a temporary copy, and tests failed each time, which shows that they catch real mistakes.
- **Outcome:** no bugs found, and much stronger evidence that the logic is correct.

### 4. Expense form and list

- **Task:** build the React components for adding, viewing and deleting expenses.
- **How Code0 helped:** it built the form, the list and exact rupee-to-paise conversion, with tests.
- **What I verified:** I used the app in the browser with my own account, created a group and added a Rs 100 expense. It appeared in the list with the correct payer, amount and share.
- **Also checked with Claude Code:** in a real browser with a temporary database, Rs 100 between 3 people gave shares of 33.34, 33.33 and 33.33. A custom split with the wrong total showed "Shares must add up to the total amount" and saved nothing. Delete appeared only for the person who added the expense.
- **Outcome:** members can add, view and delete expenses in the browser, with a live "left to assign" amount for custom splits.

## Bugs found and fixed

| Bug | Cause | Fix |
|---|---|---|
| Server could not connect to Atlas | `MONGO_URI=` was pasted twice, and the public IP address kept changing | Corrected `.env` and updated the Atlas access list |
| A very long split could keep the server busy for seconds | The validation library compares every item in a list with every other item | Splits larger than the group are rejected first |
| An expense ID starting with `0x` could cause a 500 error | The validation library and Mongoose disagree about valid IDs | Uses Mongoose's own check |
| Oversized requests and broken URLs returned 500 | The error handler did not recognise these errors | Returns 413 or 400 with a clear message |
| After logging out on a group page, the next user landed on that group | The page change was applied after the user was cleared | Both updates are applied together |
| An email typed quickly after adding a member was wiped | The form waited for the balances to reload before clearing | The form clears straight away |

## Known limitations

- The login token is kept in `localStorage`, which a malicious script could read. Secure httpOnly cookies are the stronger option.
- Suggested payments are not always the smallest possible number.
- Only registered users can be added to a group.
- Expenses cannot be edited, and members cannot be removed.
- "Settle up" records the full suggested amount. The API accepts part payments, but the page has no field for them. Recorded payments cannot be undone.
- Two people recording the same payment at the same moment could create a duplicate.
- Rupees only.

Possible next steps: editing expenses, categories, percentage splits, email invitations and multiple currencies.
