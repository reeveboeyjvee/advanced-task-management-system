# Advanced Task Management System — Project Overview

- A feature-rich task management application built with **React** and **TypeScript**.
- It goes well beyond a basic To-Do List: Users can manage projects, organize complex
  tasks, track progress, assign work, and visualize their workload through multiple views.

## Project Overview

- **Duration:** 3–4 weeks
- **Working style:** Independent, AI-assisted development
- **Primary tools:** Visual Studio Code, React, TypeScript

## Objective

Take a complex software project from an ambiguous starting point to a reliable, polished, working product, including implementation, testing, debugging, and documentation.

## Core Features

- **Task management:** Create, edit, duplicate, archive, and delete tasks, with priorities, statuses, dates, assignees, subtasks, comments, recurring tasks, and bulk operations.
- **Dependencies and scheduling:** task dependencies, circular dependency detection, schedule conflict warnings, overdue and upcoming deadline tracking.
- **Multiple views:** List, Kanban board, Calendar, Dashboard, and Timeline/Gantt, all using the same underlying data.
- **Projects and organization:** multiple projects, sections, tags, and project progress.
- **Search, filters, and saved views:** global search, combined filters, sorting, grouping, custom saved views, rename, edit, delete saved views, preserve relevant view state, handle empty search results and invalid filter.
- **User experience:** responsive layout for desktop, tablet and mobile, reusable components, light and dark themes, form validation, keyboard accessibility, toast notifications, dialogs, dropdowns and menus, thoughtful handling of long titles, large task lists, missing data, clear visual hierarchy, consistent spacing, accessible labels, focus states and semantic HTML.

## Advanced Features

- Import and export: Export project data and import validated JSON or CSV files.
- Audit history: Track important changes and allow users to inspect who changed what and when.
- Notifications: Implement in-app notifications for deadlines, assignments, or relevant task changes.
- Keyboard command palette: Provide searchable commands for navigation and task operations.

## Tech Stack

- React
- TypeScript (strict mode)
- Vite
- React Router
- Backend and database: Supabase with Auth
- Libraries:
  - Drag and Drop: @dnd-kit/react
  - Calendars: FullCalendar
  - Charts: Recharts
  - Date Handling: date-fns
  - UI Components: N/A
  - State management: React Hooks (Context + useReducer)
  - Timeline/Gantt: @jaeungkim/gantt-chart
  - Avatar/Profile Picture Adjustment and Cropping: React Easy Crop
- Form Validation: TypeScript based-validation w/ reusable validation functions

## Environment Variables

1. VITE_SUPABASE_URL - Supabase project URL used to connect the frontend to Supabase.
2. VITE_SUPABASE_PUBLISHABLE_KEY - Supabase client key used by the frontend for authenticated Supabase requests.

## Documentation

- AI Usage Log
- Architecture Document
- Business Rules
- Feature Checklist
- Implementation Plan
- Testing Report
