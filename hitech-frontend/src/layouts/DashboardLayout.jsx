import { useState } from 'react'
import { Menu, X } from 'lucide-react'

import SidebarV2 from './SidebarV2.jsx'
import TopbarV2 from './TopbarV2.jsx'

export default function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  function closeSidebar() {
    setSidebarOpen(false)
  }

  return (
    <div className="hitech-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="hitech-sidebar-overlay"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      )}

      <div
        id="hitech-navigation"
        className={`hitech-sidebar-container ${
          sidebarOpen ? 'is-open' : ''
        }`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') closeSidebar()
        }}
        onClick={(event) => {
          if (event.target.closest('a')) closeSidebar()
        }}
      >
        <button
          type="button"
          className="hitech-sidebar-close"
          aria-label="Close navigation"
          onClick={closeSidebar}
        >
          <X size={20} />
        </button>

        <SidebarV2 />
      </div>

      <div className="hitech-workspace">
        <header className="hitech-header">
          <button
            type="button"
            className="hitech-menu-toggle"
            aria-label="Toggle navigation"
            aria-controls="hitech-navigation"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <Menu size={22} />
          </button>

          <TopbarV2 />
        </header>

        <main className="hitech-main">
          {children}
        </main>
      </div>
    </div>
  )
}