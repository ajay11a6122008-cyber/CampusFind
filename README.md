# CampusFind

**Lost Something? Find It Here!**

CampusFind is a campus lost-and-found application. Students can report lost or found items, view possible matches, submit ownership claims, and receive updates. Campus staff can review claims and coordinate safe returns.

## Project structure
- `public/` — responsive web interface
- `api/` — application API routes
- `lib/` — shared authentication, notification, and agent logic
- `migrations/` — PostgreSQL schema and demo seed migrations
- `hatchable.toml` — Hatchable deployment configuration

## Runtime
This project was built for the Hatchable platform. The API uses Hatchable-provided services for authentication, database access, storage, and notifications. It is not a standalone Node.js deployment without adapting those platform integrations.

## Setup notes
1. Import this repository into a Hatchable project or configure an equivalent runtime.
2. Apply the SQL migrations in order.
3. Configure authentication and required environment secrets in the hosting platform's secure settings.
4. Configure an AI provider and email delivery provider if those optional integrations are needed.
5. Review demo seed data before using real campus data.

## Security
Never commit real credentials, environment secrets, private item photos, or personal user data. Use the hosting platform's secret manager and a local `.env` file excluded by `.gitignore`.
