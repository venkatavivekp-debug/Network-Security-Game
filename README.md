# Network Security Game

A sender chooses how to protect a message. A receiver must satisfy the server’s
access policy before reading it. A separate graph simulator explores how much
connectivity survives an attack and what a limited recovery budget can restore.

The project adapts the sender/receiver workflow and network game in
*Game-Theoretic Framework for Resilient Network Security and Recovery: Insights
from UAV-Enabled Disaster Recovery*. The web console, adaptive policy, behavior
profiles and administrator recovery are extensions. See the
[requirements audit](docs/requirements-audit.md) for the differences.

## Messaging

Register a sender and a receiver in separate browser profiles. In **Messaging**,
address a message by receiver username and choose a protection mode.
The inbox shows the enforced mode, risk and recovery state.

| Mode | What happens |
| --- | --- |
| NORMAL | The server encrypts the payload with AES-GCM. The intended receiver can decrypt without a puzzle. |
| SHCS | Strong Hiding Commitment Scheme demonstration. A second encryption layer includes sender, receiver and timestamp. No separate receiver key entry. |
| CPHS | Cryptographic Puzzle Hiding Scheme demonstration. A per-message key is gated by a timed challenge. |
| ADAPTIVE | A weighted policy selects one of the three paths. The server can also strengthen an explicit choice. |

CPHS offers arithmetic, sequence completion, Base64 decoding and a bounded
SHA-256 nonce search. Wrong answers consume attempts. Expiry prevents solving;
the sender can issue a new message. Exhaustion puts the message on hold.

## Risk and recovery

The policy considers failed logins, device and login-time signals, recent
puzzle failures and the administrator’s threat setting. High risk requires
CPHS; critical risk can also require review. Profiles track behavior, not a
trained model.

The admin SOC shows risk, holds and audit events without a plaintext view.
Releasing a hold requires password confirmation valid for five minutes in
that session. An unsolved puzzle gets a new three-minute window and reset
attempts. Release alone does not solve it.

## Architecture and controls

React 19, TypeScript and Vite serve the console. Spring Boot, Spring Security
and Spring Data JPA handle sessions, policy decisions and MySQL persistence.
The server processes plaintext and holds encryption keys.

- BCrypt passwords, session rotation at login, HttpOnly and SameSite cookies.
- Role and recipient checks, message row locks, input limits and rate limits.
- Custom request header with restricted CORS, CSP and sanitized API errors.
- Signed puzzle submissions, decrypts and admin writes with timestamps,
  session nonces and a 64 KiB body limit.

The browser obtains the session HMAC key from `/security/integrity-key`.
This detects altered or replayed signed requests, not XSS or a stolen session.
Use TLS. These controls are OWASP-informed, not certification.

## Simulation and results

Launch a run in **Simulation** to see saved connectivity and utility results.
The animation illustrates phases; the engine allocates defense before attack,
then spends a recovery budget. Simulations do not set live message pressure.
The admin threat slider does; the in-memory default after restart is 0.20.

**Evaluation** compares modes on paired graphs. Each cell is mean
**compromise / resilience**. Lower compromise and higher resilience are better.

| Intensity | NORMAL | SHCS | CPHS | ADAPTIVE |
| --- | --- | --- | --- | --- |
| 0.20 | 0.342 / 0.626 | 0.259 / 0.726 | 0.212 / 0.786 | 0.342 / 0.626 |
| 0.50 | 0.520 / 0.373 | 0.384 / 0.518 | 0.295 / 0.636 | 0.384 / 0.518 |
| 0.85 | 0.718 / 0.250 | 0.547 / 0.361 | 0.420 / 0.471 | 0.547 / 0.361 |

Seed 20260424, 20 nodes, 35 edges, REDUNDANCY, 30 runs per cell.
The 360 executions reuse 30 starting draws. ADAPTIVE selected NORMAL at 0.20
and SHCS at 0.50 and 0.85. CPHS had the lowest modeled loss but the highest
effort score (14.334 versus 0.150 for SHCS). These are simulator proxies.
[Reproduce the results](data/evaluation/README.md), including the original
baseline, formulas and 20-seed paired intervals.

## Run locally

Use Java 21, Maven 3.9, Node 22.12+ and MySQL 8.4. From the repository root,
start an isolated database with Docker. Set a disposable password first.

```sh
export DB_USERNAME=nsg
export DB_PASSWORD="$(openssl rand -hex 16)"
export DB_URL='jdbc:mysql://127.0.0.1:33316/nsg?useSSL=false&allowPublicKeyRetrieval=true'
docker run --rm -d --name nsg-local -p 127.0.0.1:33316:3306 \
  -e MYSQL_RANDOM_ROOT_PASSWORD=yes -e MYSQL_DATABASE=nsg \
  -e MYSQL_USER="$DB_USERNAME" -e MYSQL_PASSWORD="$DB_PASSWORD" mysql:8.4
```

Wait for MySQL to accept connections. In the same shell:

```sh
cd backend
mvn -q clean verify
SPRING_PROFILES_ACTIVE=dev SERVER_ADDRESS=127.0.0.1 mvn -q spring-boot:run
```

In another terminal from the repository root:

```sh
cd frontend
npm ci
npm run lint
npm run build
npm run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173. The Vite proxy uses port 8080.
The backend initializes missing tables and validates the schema on startup.
Stop both processes with Ctrl+C. `docker stop nsg-local` discards the test database.
[Browser verification and admin fixture](docs/requirements-audit.md#browser-check).

## Limits

- Only use dev with disposable data. Its keys are public. Outside dev provide
  independent Base64 AES keys via `APP_CRYPTO_MASTER_KEY` and `APP_CRYPTO_SHCS_KEY`,
  database credentials, HTTPS and an explicit trusted origin if needed.
- Educational puzzle wrapping and header hiding are not production protocols
  or end-to-end encryption. Older rows and schemas need separate migration.
- Limits, nonces and admin confirmations are process-local. Simulation history
  is shared among authorized demo users. Use synthetic data only.
- No formal equilibrium solver, dice protocol, RF transmission or UAV field trials.
