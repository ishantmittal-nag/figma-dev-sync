import { useState } from 'react'
import LoginPage from './components/LoginPage'
import WelcomePage from './components/WelcomePage'

function App() {
  const [user, setUser] = useState(null)

  if (user) {
    return <WelcomePage username={user} onLogout={() => setUser(null)} />
  }

  return <LoginPage onLogin={(username) => setUser(username)} />
}

export default App
