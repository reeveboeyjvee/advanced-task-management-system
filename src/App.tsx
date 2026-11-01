import { Routes, Route, NavLink } from 'react-router'
import './App.css'

function Dashboard() {
  return <h1>Dashboard</h1>
}

function MyTasks() {
  return <h1>My Tasks</h1>
}

function Board() {
  return <h1>Board</h1>
}

function Calendar() {
  return <h1>Calendar</h1>
}

function Timeline() {
  return <h1>Timeline</h1>
}

function Projects() {
  return <h1>Projects</h1>
}

function Team() {
  return <h1>Team</h1>
}

function NotFound() {
  return <h1>404 - Page Not Found</h1>
}

function App() {
  return (
    <div>
      <nav>
        <NavLink to="/">Dashboard</NavLink>
        {' | '}
        <NavLink to="/tasks">My Tasks</NavLink>
        {' | '}
        <NavLink to="/board">Board</NavLink>
        {' | '}
        <NavLink to="/calendar">Calendar</NavLink>
        {' | '}
        <NavLink to="/timeline">Timeline</NavLink>
        {' | '}
        <NavLink to="/projects">Projects</NavLink>
        {' | '}
        <NavLink to="/team">Team</NavLink>
      </nav>

      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tasks" element={<MyTasks />} />
          <Route path="/board" element={<Board />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/team" element={<Team />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}

export default App