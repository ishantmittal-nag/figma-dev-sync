import './Input.css'

function Input({ label, type = 'text', value, onChange, id, error }) {
  return (
    <div className="input-group">
      <label className="input-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`input-field${error ? ' input-field--error' : ''}`}
        type={type}
        value={value}
        onChange={onChange}
      />
      {error && <span className="input-error">{error}</span>}
    </div>
  )
}

export default Input
