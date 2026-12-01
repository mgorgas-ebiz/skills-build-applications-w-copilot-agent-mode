# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Build route-specific React components that use the shared `getJson` API client and render accessible loading, success, empty, and error states.
- Logic tier decision: Keep HTTP routing in `src/routes/api.ts` and service behavior in `src/services/octofitService.ts`, with deliberate 4xx responses for invalid input.
- Data tier decision: Define required fields and ObjectId relationships in Mongoose schemas, and keep shared MongoDB connection handling in `src/config/database.ts`.
- Activity tracking approach: Validate `userId`, `teamId`, activity type, and positive minutes in the service; verify both referenced records exist and store computed points plus a current timestamp.
- Team management approach: Require a team name and mascot, validate member ObjectIds and existing users, default missing members to an empty array, and associate created members with the team.
- Leaderboard approach: Aggregate activity points by team in MongoDB, match totals to team names, sort by total points descending, and assign 1-based ranks.
- Workout suggestions approach: Resolve the seeded user by email, inspect recent activities and fitness goals, select the matching workout focus, and return a reason describing the recommendation.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Result: Passed, 5 of 5 tests.
  - Failure meaning: Mongoose schemas lack required identity, relationship, validation, or seed behavior.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Result: Passed, 4 of 4 tests.
  - Failure meaning: Routes or services fail activity/team validation, leaderboard aggregation, or workout recommendation behavior.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Result: Passed, 15 of 15 tests.
  - Failure meaning: React routes do not render API data or do not provide accessible loading, empty, success, or error states.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Result: Passed TypeScript compilation with no emitted JavaScript.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Result: Passed TypeScript compilation and Vite production build.
