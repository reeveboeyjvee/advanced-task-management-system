# Advanced Task Management System (TaskHub)

TaskHub is a task and project management application developed as an internship project. It provides tools for organizing projects, managing tasks, tracking progress, and collaborating with team members.

## Features

- **Task Management** — Create, edit, delete, archive, restore, and duplicate tasks.
- **Project Management** — Organize tasks into projects and sections.
- **Multiple Views** — Manage tasks through List, Kanban Board, Calendar, and Timeline views.
- **Dashboard** — View task statistics and progress charts.
- **Task Dependencies** — Define task dependencies and validate dependency relationships.
- **Team Collaboration** — Manage teams, members, and shared projects.
- **Task Details** — Add descriptions, comments, tags, checklists, and audit history.
- **Notifications** — Receive task-related notifications.
- **Saved Views** — Save task filters and viewing preferences.
- **Import and Export** — Import and export data using JSON and CSV.
- **User Settings** — Configure application preferences and account settings.
- **Responsive Interface** — Supports desktop, tablet, and mobile screen sizes.

## Technology Stack

### Core Technologies

| Technology | Purpose |
|---|---|
| React 19 | Builds the user interface using reusable components. |
| React DOM | Renders React components in the browser. |
| TypeScript | Provides static type checking and improves code reliability. |
| Vite | Provides the development server and production build tools. |

### React and Application Libraries

| Library | Purpose |
|---|---|
| React Router | Handles application routing and navigation between pages. |
| Recharts | Creates dashboard charts and data visualizations. |
| FullCalendar (`@fullcalendar/react`) | Displays tasks and scheduled items in a calendar interface. |
| `@jaeungkim/gantt-chart` | Provides Gantt chart functionality for viewing task timelines. |
| `@dnd-kit/react` | Supports drag-and-drop interactions, including task organization. |
| React Easy Crop (`react-easy-crop`) | Allows users to crop images, such as profile pictures. |
| date-fns | Provides date formatting, calculations, and manipulation utilities. |

### Backend and Database

| Technology | Purpose |
|---|---|
| Supabase | Provides backend services for the application. |
| PostgreSQL | Stores application data in a relational database. |
| Supabase Auth | Handles user authentication and account management. |
| Supabase JavaScript Client (`@supabase/supabase-js`) | Connects the frontend application to Supabase services, including authentication and database operations. |

### Testing Libraries

| Library | Purpose |
|---|---|
| Vitest | Runs automated tests. |
| React Testing Library | Tests React components and their user-facing behaviour. |
| Testing Library DOM | Provides DOM testing utilities. |
| Testing Library jest-dom | Provides additional DOM element assertions. |
| Testing Library user-event | Simulates user interactions during tests. |
| jsdom | Provides a browser-like DOM environment for automated tests. |

### Development and Code Quality Tools

| Tool | Purpose |
|---|---|
| ESLint | Identifies potential code issues and enforces code quality rules. |
| TypeScript ESLint | Provides ESLint support for TypeScript files. |
| Prettier | Formats source code consistently. |
| Vite React Plugin | Provides React support during Vite development and builds. |

## Prerequisites

Before running the application, install:

- [Node.js](https://nodejs.org/) (LTS version recommended)
- npm (included with Node.js)
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (required for deploying the Edge Function)
- A Supabase project

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/reeveboeyjvee/advanced-task-management-system.git
   ```

2. Navigate to the application directory:

   ```bash
   cd advanced-task-management-system/advanced-task-mgmt-system
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

## Environment Configuration

1. Create a `.env` file directly inside the `advanced-task-mgmt-system` application folder, alongside `package.json` and `.env.example`.
2. Copy the contents of `.env.example` into `.env`.
3. Replace the placeholder values with your Supabase project credentials.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

The application uses these environment variables to connect to Supabase.

### Creating a Supabase Project

Before configuring the database, create a new Supabase project:

1. Sign in to the [Supabase Dashboard](https://supabase.com/dashboard).
2. Click **New project**.
3. Select an organization.
4. Enter a project name.
5. Set a strong database password and select a region close to your users.
6. Under **Data Access**, configure the following settings:
   - **Enable Data API:** Enabled
   - **Grant API access to new tables automatically:** Enabled
   - **Enable RLS on new tables automatically:** Enabled
7. Under **Advanced Configuration**, select **Postgres (Default)** as the Postgres type.
8. Click **Create new project** and wait for the project to finish provisioning.

After the project is created, proceed to the following steps to configure your application credentials.

### Finding Your Supabase Credentials

The application requires your Supabase Project URL and Publishable Key to connect to the backend.

1. Sign in to the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open the Supabase project you created.
3. Navigate to **Project Settings → API Keys**.
4. Under **Publishable and secret API keys**, locate the **Publishable key** and copy it. It starts with `sb_publishable_`.
5. To obtain your Project URL, press **Ctrl + K** to open the dashboard search.
6. Search for **Copy API URL** and select it to copy your Project URL.
7. Open your application's `.env` file and replace the placeholder values:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

8. Save the `.env` file.

**Security notes:**
- Use the Publishable Key for the frontend application.
- Never expose secret keys (`sb_secret_`) or service role keys in frontend code.
- Ensure database access is protected by appropriate Row Level Security (RLS) policies.
- Do not commit your `.env` file to GitHub.

## Database Setup

The project includes SQL migration files in:

```text
supabase/migrations/
```

The migrations are organized in the following order:

1. `001_initial_schema.sql` — Creates the database tables and initial schema.
2. `002_database_functions.sql` — Defines database functions.
3. `003_database_triggers.sql` — Defines database triggers.
4. `004_row_level_security.sql` — Configures Row Level Security (RLS) policies.
5. `005_storage_and_scheduled_jobs.sql` — Configures storage policies and scheduled database jobs.

### Applying the Migrations

For a fresh Supabase database:

1. Open your Supabase project.
2. Navigate to the SQL Editor.
3. Open each migration file from the repository.
4. Execute the SQL files **in numerical order**, according to their filenames.
5. Confirm that the required tables, functions, triggers, policies, and storage configuration have been created.

These migration files are intended to establish the project database schema. Apply them only to a fresh or appropriately prepared database, do not blindly execute them against an existing database containing application data.

The migration files are provided in the repository for database setup and documentation.

## Seed Data

The project includes a seed script located at:

```text
supabase/seed.sql
```

The seed script inserts fictional demonstration data into the database, including:

- Sample projects
- Project sections
- Sample tasks
- Task dependencies

### Preparing the Seed Script

Before executing the seed script, you must create a user in your Supabase project.

1. Open your Supabase project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Navigate to **Authentication → Users**.
3. Click **Add user → Create new user**.
4. Enter an email address and password for the user.
5. Enable **Auto Confirm User** if you want to skip email verification for this test account.
6. Click **Create user**.

### Configuring the Seed Owner Email

The seed script requires an existing authenticated user to own the sample projects and associated data.

1. Open `supabase/seed.sql` in VS Code.
2. Find the `seed_owner_email` variable.
3. Replace the placeholder email with the exact email address of the user you created in **Authentication → Users**.

```sql
seed_owner_email TEXT := 'your-existing-supabase-user@example.com';
```

4. Save the file.

### Executing the Seed Script

1. Open your Supabase project's **SQL Editor**.
2. Open the updated `supabase/seed.sql` file in VS Code.
3. Copy the entire SQL script.
4. Paste it into the Supabase SQL Editor.
5. Click **Run** to insert the sample data.

**Important:**
- Apply all database migrations before executing the seed script.
- The specified email must belong to an existing user in your Supabase project's Authentication users.
- The seed script uses predefined UUIDs and is intended to be executed once on a database without the sample records.
- Running the script repeatedly may cause duplicate-record errors.

## Running Locally

Start the development server:

```bash
npm run dev
```

Open the URL displayed in the terminal. The default development port is:

```text
http://localhost:5173/
```

The Vite development server is configured to listen on port `5173` and host `0.0.0.0`.

## Testing

The project uses Vitest and React Testing Library for automated testing.

Run all tests once:

```bash
npm run test:run
```

Run tests in watch mode:

```bash
npm run test
```

The test configuration is included in `vite.config.ts` and uses:

- `jsdom` as the test environment
- `src/test/setup.ts` as the setup file
- CSS processing enabled

Automated tests cover application logic, API functions, task management components, task dependencies, filtering, sorting, notifications, audit history, and date utilities.

## Code Quality

Run ESLint:

```bash
npm run lint
```

Check formatting:

```bash
npm run format:check
```

Format the source files:

```bash
npm run format
```

## Production Build

To check TypeScript and create a production build:

```bash
npm run build
```

The generated production files are placed in the `dist` directory.

To preview the production build locally:

```bash
npm run preview
```

## Supabase Edge Functions

The project includes Edge Function source files in:

```text
supabase/functions/
```

### `delete-account`

The `delete-account` function allows an authenticated user to delete their own Supabase Auth account.

The function:

- Validates the user's access token before processing the request.
- Identifies the authenticated user from the access token.
- Uses the Supabase Admin API to delete that user's account.
- Returns an appropriate HTTP response based on the operation's result.

The function uses the following Supabase environment variables:

| Environment Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Connects to the Supabase project. |
| `SUPABASE_ANON_KEY` | Creates a client to validate the user's access token. |
| `SUPABASE_SERVICE_ROLE_KEY` | Creates an admin client to delete the authenticated user's account. |

These are Supabase-provided environment variables and are automatically available to deployed Edge Functions. They do not need to be added to the frontend `.env` file or manually configured as custom secrets.

**Prerequisites**

Before deploying the function, ensure that:

- You have access to the Supabase project and permission to deploy Edge Functions.
- The database migrations have been applied to the Supabase project.
- The updated `validate_task_assignee()` function in `002_database_functions.sql` is present in the database.

For an existing database where the original migration has already been applied, update the function definition separately rather than rerunning the entire migration file.

**Deploying the Function**

Supabase CLI (included as a project development dependency; used through `npx` for deploying Edge Functions)

1. Open CMD in the application root directory.

2. Install the project dependencies:

   ```bash
   npm install
   ```

3. Sign in to the Supabase CLI:

   ```bash
   npx supabase login
   ```

4. Retrieve your Supabase project reference:

   ```bash
   npx supabase projects list
   ```

5. Link the local project to your Supabase project, replacing `YOUR_PROJECT_REF` with your actual project reference:

   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

6. Deploy the account deletion function:

   ```bash
   npx supabase functions deploy delete-account
   ```

7. Open the Supabase Dashboard, navigate to Edge Functions, and confirm that `delete-account` appears in the deployed functions list.

**Security considerations:**

- The service role key bypasses Row Level Security and must never be exposed to the frontend.
- The function verifies the user's access token before performing account deletion.
- The function deletes the authenticated user's account rather than accepting an arbitrary user ID from the request.

### `create-notification`

The `create-notification` function is retained in the repository for reference but is disabled.

It returns HTTP `410 Gone` because task notifications are now handled by database triggers.

This function does not need to be deployed or used.

## Project Structure

```text
advanced-task-mgmt-system/
├── public/                    # Public static assets
├── src/
│   ├── api/                   # Supabase API functions
│   ├── assets/                # Application assets
│   ├── components/            # Shared UI components
│   ├── features/              # Feature-specific modules
│   ├── hooks/                 # Custom React hooks
│   ├── logic/                 # Application business logic
│   ├── pages/                 # Application pages
│   ├── state/                 # Application state management
│   ├── styles/                # Stylesheets
│   ├── test/                  # Test setup
│   ├── types/                 # TypeScript types
│   ├── utils/                 # Utility functions
│   ├── App.tsx                # Root application component
│   ├── main.tsx               # Application entry point
│   └── vite-env.d.ts          # Provides Vite-specific TypeScript types
├── supabase/
│   ├── functions/             # Supabase Edge Functions
│   ├── migrations/            # Database migration SQL files
│   └── seed.sql               # Sample database data
├── .env.example               # Environment variable template
├── package.json               # Dependencies and scripts
├── vite.config.ts             # Vite and Vitest configuration
└── README.md                  # Project documentation
```

## Troubleshooting

### Supabase connection errors

- Confirm that `.env` exists in the application root.
- Verify that the Supabase Project URL and publishable key are correct.
- Restart the development server after changing environment variables.

### Missing database tables or functions

- Confirm that all migration files were applied in numerical order.
- Check the Supabase SQL Editor for migration errors.

### Seed script errors

- Confirm that the specified seed owner email belongs to an existing Supabase user.
- Ensure the database migrations have been applied.
- Run the seed script only once on a database without the sample records.

### Account deletion errors

If account deletion fails with a database error such as `Database error deleting user`, check the following:

- Confirm that the `delete-account` Edge Function has been deployed to your Supabase project.
- Check the Supabase Edge Function logs and database logs to identify the underlying error.
- Verify that `validate_task_assignee()` in `supabase/migrations/002_database_functions.sql` contains the account-deletion cleanup exception.

**Task Assignment Validation During Account Deletion**

The `validate_task_assignee()` database function validates task assignments before database records are inserted or updated.

When a user deletes their account, PostgreSQL automatically sets the `created_by` field of tasks created by that user to `NULL` because of the foreign key's `ON DELETE SET NULL` behaviour.

This automatic update can trigger the task assignment validation function. Without an exception, the function may reject the update because there is no authenticated user during the automatic database cleanup.

To prevent this issue, `validate_task_assignee()` includes a specific exception that:

- Allows the automatic `created_by` cleanup during account deletion.
- Requires the existing task assignee to remain unchanged.
- Requires the existing project assignment to remain unchanged.
- Preserves the normal authentication and task assignment validation rules for other operations.

This allows account deletion to proceed without weakening the normal task assignment validation.

The updated function definition is included in `supabase/migrations/002_database_functions.sql` so that fresh database installations also contain this correction.

### Build errors

- Run `npm install` to ensure dependencies are installed.
- Run `npm run build` to identify TypeScript or production build errors.

## License

This project was developed for internship purposes.
