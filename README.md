# Ember & Olive

Restaurant site: static frontend + Express backend + email/SMS confirmations + Python report.

## Run locally
    npm install
    cp .env.example .env     # set ADMIN_TOKEN (and SMTP_* to send real email)
    npm start
- Site:  http://localhost:3000
- Admin: http://localhost:3000/admin.html (sign in with ADMIN_TOKEN)

Without SMTP settings, the confirmation email is printed in the server console instead of sent.

## Python report
    python report.py --url http://localhost:3000 --token YOUR_ADMIN_TOKEN

## Deploy (Render, Railway, Fly.io)
Build: `npm install`  Start: `npm start`  Set the .env values as environment variables.
Note: reservations live in data/reservations.json. On hosts with an ephemeral disk, attach a
persistent disk or switch to a database (SQLite/Postgres) before going live.
