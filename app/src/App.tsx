import { Routes, Route, Link } from 'react-router-dom'
import Dashboard from './components/Dashboard'
import ChatsExplorer from './components/ChatsExplorer'
import FilesExplorer from './components/FilesExplorer'
import Settings from './components/Settings'
import SettingsProjects from './components/SettingsProjects'

function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 py-3 border-b border-neutral-700 flex items-center gap-4">
        <Link to="/" className="text-neutral-100 no-underline font-semibold">
          GPT Export Explorer
        </Link>
        <Link to="/chats" className="text-neutral-500 no-underline hover:text-neutral-300">
          Chats
        </Link>
        <Link to="/files" className="text-neutral-500 no-underline hover:text-neutral-300">
          Files
        </Link>
        <Link to="/settings" className="text-neutral-500 no-underline hover:text-neutral-300">
          Settings
        </Link>
      </header>
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/chats" element={<ChatsExplorer />} />
          <Route path="/chats/*" element={<ChatsExplorer />} />
          <Route path="/files" element={<FilesExplorer />} />
          <Route path="/settings" element={<Settings />}>
            <Route path="projects" element={<SettingsProjects />} />
          </Route>
        </Routes>
      </main>
    </div>
  )
}

export default App
