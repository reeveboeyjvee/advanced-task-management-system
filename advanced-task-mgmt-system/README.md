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
- **Import and Export** — Import and export task data using JSON and CSV.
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

1. Create a `.env` file in the application root directory.
2. Copy the contents of `.env.example` into `.env`.
3. Replace the placeholder values with your Supabase project credentials.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

The application uses these environment variables to connect to Supabase.

**Security notes:**

- Do not commit your `.env` file.
- Do not expose your Supabase service role key in frontend environment variables.
- Only use the publishable key for the frontend application.
- Keep server-side secrets in Supabase Edge Function secrets.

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
4. Execute the SQL files **in numerical order**, starting with `001`.
5. Confirm that the required tables, functions, triggers, policies, and storage configuration have been created.

These migration files are intended to establish the project database schema. Apply them only to a fresh or appropriately prepared database; do not blindly execute them against an existing database containing application data.

The migration files are provided in the repository for database setup and documentation.

## Seed Data

The project includes sample data in:

```text
supabase/seed.sql
```

The seed script creates fictional demonstration data, including:

- Sample projects
- Project sections
- Tasks
- Task dependencies

### Preparing the Seed Script

Before running the seed script:

1. Open `supabase/seed.sql` in VS Code.
2. Find the `seed_owner_email` variable.
3. Replace the placeholder email with the email address of an existing user registered in your Supabase project.

```sql
seed_owner_email TEXT := 'your-existing-supabase-user@example.com';
```

4. Save the file.
5. Execute the seed script in the Supabase SQL Editor after the database migrations have been applied.

The seed script uses predefined UUIDs and is intended to be run once on a database without the sample records. Running it repeatedly may cause duplicate-record errors.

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

The `delete-account` function allows an authenticated user to delete their own account.

The function validates the user's access token before performing the account deletion. It uses the Supabase service role key on the server side.

When deploying this function, configure the required secrets securely in the Supabase project. Never expose the service role key in the frontend.

### `create-notification`

The `create-notification` function is retained in the repository for reference but is disabled.

It returns HTTP `410 Gone` because task notifications are now handled by database triggers.

Do not use this function for creating notifications.

## Project Structure

```text
advanced-task-mgmt-system/
├── public/                  # Public static assets
├── src/
│   ├── api/                 # Supabase API functions
│   ├── assets/              # Application assets
│   ├── components/          # Shared UI components
│   ├── features/            # Feature-specific modules
│   ├── hooks/               # Custom React hooks
│   ├── logic/               # Application business logic
│   ├── pages/                # Application pages
│   ├── state/                # Application state management
│   ├── styles/               # Stylesheets
│   ├── test/                 # Test setup
│   ├── types/                # TypeScript types
│   ├── utils/                # Utility functions
│   ├── App.tsx               # Root application component
│   └── main.tsx               # Application entry point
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
- Verify that the Supabase URL and publishable key are correct.
- Restart the development server after changing environment variables.

### Missing database tables or functions

- Confirm that all migration files were applied in numerical order.
- Check the Supabase SQL Editor for migration errors.

### Seed script errors

- Confirm that the specified seed owner email belongs to an existing Supabase user.
- Ensure the database migrations have been applied.
- Run the seed script only once on a database without the sample records.

### Build errors

- Run `npm install` to ensure dependencies are installed.
- Run `npm run build` to identify TypeScript or production build errors.

## License

This project was developed for educational and internship purposes.
