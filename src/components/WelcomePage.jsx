import Button from './Button'
import './WelcomePage.css'

function WelcomePage({ username, onLogout }) {
  return (
    <div className="welcome-page">
      <div className="welcome-card">
        <h1 className="welcome-greeting">Hello, {username}</h1>
        <p className="welcome-text">You are now signed in.</p>
        <Button onClick={onLogout}>Log out</Button>
      </div>
    </div>
  )
}

export default WelcomePage
