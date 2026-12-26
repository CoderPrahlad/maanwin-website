import SlidePuzzle from '../components/SlidePuzzle';
import {useLanguage} from '../Language';

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {AuthHeader,EyeIcon} from './AuthHeader';
import ForgotPassword from './ForgotPassword';
import { login, getMe } from '../api/auth';
import useAuthStore from '../store/authStore';
import './AuthPages.css';

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="5" y="1.5" width="14" height="21" rx="2.5" />
      <rect x="10" y="18.5" width="4" height="1.5" rx=".75" fill="#20235e" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <rect x="3" y="10" width="18" height="12" rx="2.5" fill="currentColor" />
      <path d="M7 10V7a5 5 0 0 1 10 0v3" />
      <circle cx="12" cy="16" r="1.5" fill="#20235e" stroke="none" />
    </svg>
  );
}

export default function Login() {
  const {t,lang}=useLanguage();
  const location=useLocation();
  const destination=location.state;
  const recovering=location.hash==='#forgot-password'||location.pathname==='/forgot-password';
  const [resetDone,setResetDone]=useState(false);
  const walletAction = ['deposit','withdraw'].includes(destination?.walletAction) ? destination.walletAction : null;
  const navigate = useNavigate();
  const setAuth = useAuthStore(s => s.setAuth);

  const [viewer, setViewer] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [puzzle, showPuzzle] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setResetDone(false);
    setError('');

    if (viewer && !/^[a-z][a-z0-9_-]{3,14}$/i.test(phone)) {
      setError('Enter the viewer ID created by your administrator.');
      return;
    }
    if (!viewer && !/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    showPuzzle(true);
  }

  async function submitVerified(proof) {
    setLoading(true);

    try {
      const { data } = await login(phone, password, proof);

      setAuth(null, data.accessToken, data.refreshToken);

      const me = await getMe();

      setAuth(me.data, data.accessToken, data.refreshToken);

      if (walletAction && me.data?.demo) {
        showPuzzle(false);
        setError('Sign in with your INR wallet account to continue.');
      }
      else if(walletAction) navigate(walletAction==='withdraw'?'/account?view=Withdraw':'/wallet',{replace:true});
      else if(destination?.support) navigate('/account?view=Support',{replace:true});
      else if(destination?.walletDeposit) navigate('/wallet?amount=1000',{replace:true});
      else if(destination?.launchGame && /^[-a-z0-9_]+$/i.test(destination.launchGame))
        navigate('/game/'+destination.launchGame,{replace:true});
      else navigate('/', { replace: true, state:{welcome:true} });
    } catch (err) {
      if (err.response?.data?.code === 'PUZZLE') return err.response.data.error;
      showPuzzle(false);
      setError(
        err.response?.data?.error ||
        'Invalid phone number or password.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-screen khelv-login">
      {puzzle && <SlidePuzzle action="login" busy={loading} submit={submitVerified} cancel={()=>showPuzzle(false)}/>}

      <AuthHeader back="/" title={t('Log in')}/>
      {recovering&&<ForgotPassword initialPhone={viewer?'':phone} PhoneIcon={PhoneIcon} LockIcon={LockIcon}
        close={updatedPhone=>{
          if(updatedPhone){
            setViewer(false);
            setPhone(updatedPhone);
            setPassword('');
            setError('');
            setResetDone(true);
          }
          if(location.hash==='#forgot-password'&&destination?.fromLoginReset)navigate(-1);
          else navigate('/login',{replace:true});
        }}/>}
      <main className="auth-body">
        {resetDone&&<p className="auth-context" role="status">Password updated. Sign in with your new password.</p>}
        {(walletAction||destination?.support)&&<p className="auth-context">
          {walletAction?(walletAction==='withdraw'?'Sign in with your phone to withdraw.':'Sign in with your phone to deposit.'):'Sign in to contact support.'}
        </p>}
        {error && (
          <div className="auth-error" role="alert">
            {t(error)}
          </div>
        )}

        <form onSubmit={handleLogin}>

          {/* PHONE */}
          <div className="auth-field">
            <label htmlFor="login-phone">
              <PhoneIcon /> {t(viewer ? 'Viewer ID' : 'Phone number')}
            </label>

            <div className={viewer ? '' : 'auth-phone'}>
              {!viewer && <div className="auth-prefix">+91</div>}
              <input
                id="login-phone"
                className="auth-input"
                type={viewer ? 'text' : 'tel'}
                inputMode={viewer ? 'text' : 'numeric'}
                autoComplete="username"
                autoCapitalize="none"
                placeholder={viewer?t('Viewer ID'):lang.id==='en'?'Enter your phone number':t('Phone number')}
                maxLength={viewer ? 15 : 10}
                value={phone}
                onChange={e => setPhone(viewer ? e.target.value.trim() : e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>
          </div>

          {/* PASSWORD */}
          <div className="auth-field">
            <label htmlFor="login-password">
              <LockIcon /> {t('Password')}
            </label>

            <div className="auth-password">
              <input
                id="login-password"
                className="auth-input"
                type={showPassword ? 'text' : 'password'}
                placeholder={lang.id==='en'?'Please enter the password':t('Password')}
                autoComplete="current-password"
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

          {/* REMEMBER / FORGOT */}
          <div className="auth-actions">
            <label className="auth-check">
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
              />
              <span>{t('Remember password')}</span>
            </label>

            {!walletAction&&<button type="button" className="auth-switch" onClick={()=>{
              setViewer(!viewer); setPhone(''); setError('');
            }}>{t(viewer?'Phone number':'Viewer ID')}</button>}
            <Link to={{search:location.search,hash:'#forgot-password'}} state={{...destination,fromLoginReset:true}} aria-haspopup="dialog">
              {lang.id==='en'?'Forgot Password':t('Forgot password?')}
            </Link>
          </div>

          {/* LOGIN BUTTON */}
          <button
            className="auth-primary"
            type="submit"
            disabled={loading}
          >
            {loading ? <span role="status"><i className="club-pending" aria-hidden="true"/> Loading&hellip;</span> : lang.id==='en'?'Login':t('Log in')}
          </button>

          {/* REGISTER BUTTON */}
          <Link to="/register" className="auth-secondary">
            {lang.id==='en'?'Register Now':t('Register')}
          </Link>

        </form>
      </main>
    </div>
  );
}
