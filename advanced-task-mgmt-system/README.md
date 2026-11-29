# Advanced Task Management System

## Prerequisites

Before running the application, ensure you have installed:

- [Node.js](https://nodejs.org/) (LTS version recommended)
- npm (included with Node.js)
- A Supabase project with the required database configuration

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/reeveboeyjvee/advanced-task-management-system.git
   ```

2. Navigate to the project directory:

   ```bash
   cd advanced-task-management-system/advanced-task-mgmt-system
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

## Environment Configuration

1. Create a `.env` file in the project root directory.
2. Copy the contents of `.env.example` into `.env`.
3. Replace the placeholder values with your Supabase project credentials:

   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   ```

Do not commit your `.env` file or expose your credentials.

## Run Locally

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal, usually:

`http://localhost:5173/`

## Production Build

To check TypeScript and create a production build:

```bash
npm run build
```

The generated production files are placed in the `dist` directory.