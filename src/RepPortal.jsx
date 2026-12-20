import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Eye, EyeOff, LogOut, LockKeyhole } from 'lucide-react'
import Brand from './Brand'
import Sales from './Sales'
import './reps.css'

const endpoint = '/api/admin/rep/'
const setupKey = () => new URLSearchParams(location.hash.slice(1)).get('activate') || ''

export default function RepPortal({ request }) {
  const [setup, setSetup] = useState(setupKey)
  const [rep, setRep] = useState(null)
  const [checking, setChecking] = useState(!setup)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [visible, show] = useState(false)
  const serial = useRef(0)
  useEffect(() => {
    function clear() {
      serial.current++
      setRep(null)
      setChecking(false)
      show(false)
    }
    function invitation() {
      const key = setupKey()
      if (key) {
        clear()
        setSetup(key)
        setError('')
        history.replaceState(null, '', '/admin/rep')
      }
    }
    window.addEventListener('sessionexpired', clear)
    window.addEventListener('hashchange', invitation)
    invitation()
    return () => {
      window.removeEventListener('sessionexpired', clear)
      window.removeEventListener('hashchange', invitation)
    }
  }, [])
  useEffect(() => {
    if (setup) return
    let disposed = false
    async function verify() {
      const version = serial.current
      try {
        const { rep: current } = await request(endpoint + 'session')
        if (!disposed && version === serial.current && current.id !== rep?.id) setRep(current)
      } catch (e) {
        if (!disposed && version === serial.current && e.status !== 401) {
          setRep(null)
          setError('Could not verify access. Sign in again when connected.')
        }
      } finally {
        if (!disposed) setChecking(false)
      }
    }
    const resume = () => {
      if (!document.hidden) verify()
    }
    if (!rep && checking) verify()
    if (!rep)
      return () => {
        disposed = true
      }
    const timer = setInterval(resume, 30000)
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    return () => {
      disposed = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', resume)
    }
  }, [setup, rep, checking])
  async function submit(event) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const password = f.get('password')
    if (setup && password !== f.get('repeat')) {
      setError('The two passwords must match.')
      return
    }
    const version = ++serial.current
    setBusy(true)
    setError('')
    try {
      const answer = await request(
        endpoint + (setup ? 'activate' : 'login'),
        'POST',
        setup ? { token: setup, password } : { email: f.get('email'), password },
      )
      if (version === serial.current) {
        setRep(answer.rep)
        setSetup('')
        show(false)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function signOut() {
    setBusy(true)
    serial.current++
    try {
      await request(endpoint + 'logout', 'POST', {})
      setError('')
      setRep(null)
    } catch {
      setError('Sign-out could not be confirmed. Retry before leaving this device.')
    } finally {
      setBusy(false)
    }
  }
  if (checking)
    return (
      <p className="p-empty" role="status">
        Checking your sign-in…
      </p>
    )
  if (rep)
    return (
      <>
        <header className="p-header rep-header">
          <div className="p-limit">
            <Brand />
            <span>
              {rep.name} <small>{rep.email}</small>
            </span>
            <button className="p-text" onClick={signOut} disabled={busy}>
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </header>
        <main className="p-admin p-limit">
          {error && (
            <p className="p-error" role="alert">
              {error}
            </p>
          )}
          <Sales key={rep.id} rep={rep} request={request} enquiries={[]} onSync={() => {}} />
        </main>
      </>
    )
  return (
    <div className="rep-login p-limit">
      <header>
        <Brand />
        <a href="/admin/sales" className="p-text">
          Owner sign in <ArrowUpRight size={16} />
        </a>
      </header>
      <main>
        <section>
          <span className="p-label">Foldline / Sales</span>
          <h1>{setup ? 'Set your password' : 'Sales sign in'}</h1>
          <p>
            {setup
              ? 'Use a unique passphrase of at least 15 characters. Your invitation works once and expires in 24 hours.'
              : 'Access your accounts, appointments and pitch kit.'}
          </p>
          <form key={setup ? 'activate' : 'login'} onSubmit={submit}>
            {!setup && (
              <label>
                Work email
                <input type="email" name="email" required maxLength={254} autoComplete="username" />
              </label>
            )}
            <div>
              <label htmlFor="rep-password">{setup ? 'New password' : 'Password'}</label>
              <div className="p-control">
                <input
                  name="password"
                  id="rep-password"
                  required
                  type={visible ? 'text' : 'password'}
                  minLength={setup ? 15 : 1}
                  maxLength={256}
                  autoComplete={setup ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="p-bare"
                  onClick={() => show(!visible)}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>
            {setup && (
              <label>
                Confirm password
                <input
                  type="password"
                  name="repeat"
                  required
                  minLength={15}
                  maxLength={256}
                  autoComplete="new-password"
                />
              </label>
            )}
            {error && (
              <div role="alert" className="p-error">
                {error}
              </div>
            )}
            <button className="p-button" disabled={busy}>
              {busy ? 'Please wait…' : setup ? 'Activate account' : 'Sign in'}
              <ArrowRight size={17} />
            </button>
          </form>
          {setup ? (
            <a className="p-text" href="/admin/rep">
              Use an existing login
            </a>
          ) : (
            <small>
              <LockKeyhole size={15} />
              For access or a password reset, ask the Foldline owner for a private setup link.
            </small>
          )}
        </section>
        <aside aria-hidden="true">
          <img src="/art/clipboard.webp" alt="" width="1200" height="1200" />
          <div>
            <span className="p-label">Sales practice &nbsp; / &nbsp; Galway</span>
            <h2>
              Was the call-out
              <br />
              already paid?
            </h2>
          </div>
        </aside>
      </main>
    </div>
  )
}
