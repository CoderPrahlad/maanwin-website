import SlidePuzzle from '../components/SlidePuzzle';
import {useLanguage} from '../Language';
﻿
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register, getMe } from '../api/auth';
import {AuthHeader,EyeIcon} from './AuthHeader';
import useAuthStore from '../store/authStore';
import './AuthPages.css';

function PhoneIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="1.5" width="14" height="21" rx="2.5"/><rect x="10" y="18.5" width="4" height="1.5" rx=".75" fill="#20235e"/></svg>;
}
function LockIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><rect x="3" y="10" width="18" height="12" rx="2.5" fill="currentColor"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/><circle cx="12" cy="16" r="1.5" fill="#20235e" stroke="none"/></svg>;
}
function InviteIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="2" width="15" height="17" rx="2" opacity=".65"/><circle cx="9" cy="8" r="2"/><path d="M5 15c0-2 2-3 4-3s4 1 4 3"/><circle cx="17" cy="17" r="5"/></svg>;
}

export default function Register() {
  const {t,lang}=useLanguage();
  const navigate = useNavigate();
  const setAuth = useAuthStore(s => s.setAuth);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referral, setReferral] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('activate') || new URLSearchParams(window.location.search).get('ref') || ''
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [puzzle, showPuzzle] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const validPhone = /^[6-9]\d{9}$/.test(phone);

  async function handleRegister(e) {
    e.preventDefault();
    setError('');

    if (!validPhone) return setError('Enter a valid 10-digit mobile number.');
    if (password.length < 8 || password.length > 12) return setError('Use 8-12 characters. Numbers only are allowed.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    if (!agreed) return setError('Please accept the Privacy Agreement.');

    showPuzzle(true);
  }

  async function submitVerified(proof) {
    setLoading(true);
    try {
      const { data } = await register(phone, password, referral.trim(), proof);
      setAuth(null, data.accessToken, data.refreshToken);

      const me = await getMe();
      setAuth(me.data, data.accessToken, data.refreshToken);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.response?.data?.code === 'PUZZLE') return err.response.data.error;
      showPuzzle(false);
      setError(err.response?.data?.error || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-screen khelv-register">
      {puzzle && <SlidePuzzle action="register" busy={loading} submit={submitVerified} cancel={()=>showPuzzle(false)}/>}
      <AuthHeader back="/login" title={t('Register')}/>
      <main className="auth-body">
        {/^AP[A-F0-9]{18}$/i.test(referral) && <p className="auth-context">Activate your player ID with the same phone number and choose your own password.</p>}
        {error && <div className="auth-error" role="alert">{t(error)}</div>}

          <form onSubmit={handleRegister}>
            <div className="auth-field">
              <label htmlFor="reg-phone">
                <PhoneIcon /> {t('Phone number')}
              </label>
              <div className="auth-phone">
                <div className="auth-prefix">+91</div>
                <input
                  id="reg-phone"
                  className="auth-input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder={lang.id==='en'?'Enter your phone number':t('Phone number')}
                  maxLength={10}
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="reg-password">
                <LockIcon /> {t('Set password')}
              </label>
              <div className="auth-password">
                <input
                  id="reg-password"
                  className="auth-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={lang.id==='en'?'Password: 8-12 characters':t('Set password')}
                  autoComplete="new-password"
                  minLength={8} maxLength={12}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <EyeIcon hidden={!showPassword} />
                </button>
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="reg-confirm">
                <LockIcon /> {t('Confirm password')}
              </label>
              <div className="auth-password">
                <input
                  id="reg-confirm"
                  className="auth-input"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder={lang.id==='en'?'Enter the password again':t('Confirm password')}
                  autoComplete="new-password"
                  minLength={8} maxLength={12} value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  <EyeIcon hidden={!showConfirm} />
                </button>
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="reg-referral">
                <InviteIcon /> {t('Invite code')}
              </label>
              <input
                id="reg-referral"
                className="auth-input"
                type="text"
                placeholder={t('Invite code')+' ('+t('optional')+')'}
                value={referral}
                onChange={e => setReferral(e.target.value)}
              />
            </div>

            <label className="auth-agreement">
              <input
                type="checkbox"
                checked={agreed}
                onChange={e => setAgreed(e.target.checked)}
                required
              />
              <span>
                {t('I have read and agree')}{' '}
                <span className="khelv-privacy-text">
                  [ {t('Privacy Agreement')} ]
                </span>
              </span>
            </label>

            <button className="auth-primary" type="submit" disabled={loading}>
              {loading ? <span role="status"><i className="club-pending" aria-hidden="true"/> Loading&hellip;</span> : t('Register')}
            </button>

            <Link to="/login" className="auth-secondary">
              {lang.id==='en'?'Password Login':t('Log in')}
            </Link>
          </form>
      </main>
    </div>
  );
}
