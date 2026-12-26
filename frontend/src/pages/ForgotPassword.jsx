import {useEffect,useRef,useState} from 'react';
import {forgotPassword,resetPassword} from '../api/auth';
import {EyeIcon} from './AuthHeader';
import './ForgotPassword.css';

function PasswordField({id,placeholder,LockIcon}){
  const [visible,setVisible]=useState(false);
  return <div className="auth-field">
    <label htmlFor={id}><LockIcon/>{placeholder}</label>
    <div>
      <input className="auth-input" id={id} name={id} type={visible?'text':'password'}
        autoComplete="new-password" required minLength={8} maxLength={12} placeholder={placeholder}/>
      <button className="auth-eye" type="button" aria-label={visible?'Hide password':'Show password'}
        onClick={()=>setVisible(!visible)}><EyeIcon hidden={!visible}/></button>
    </div>
  </div>;
}

export default function ForgotPassword({initialPhone,close,PhoneIcon,LockIcon}){
  const dialog=useRef(null);
  const [phone,setPhone]=useState(initialPhone);
  const [otp,setOtp]=useState('');
  const [busy,setBusy]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);

  async function request(action,form){
    if(busy)return;
    setError('');
    setNotice('');
    if(!/^[6-9]\d{9}$/.test(phone))return setError('Enter a valid 10-digit mobile number.');
    setBusy(action);
    try{
      if(action==='send'){
        await forgotPassword(phone);
        setNotice('If this mobile number is registered, a verification code will be sent.');
        dialog.current?.querySelector('#reset-code').focus();
      }else{
        const fields=new FormData(form);
        const password=fields.get('reset-new');
        if(password!==fields.get('reset-confirm'))return setError('Passwords do not match.');
        await resetPassword(phone,otp,password);
        if(dialog.current?.open)close(phone);
      }
    }catch(err){
      setError(err.response?.data?.error||'Request failed. Please try again.');
    }finally{setBusy('');}
  }

  return <dialog className="reset-dialog" ref={dialog} aria-labelledby="reset-title"
    onCancel={e=>{e.preventDefault();close();}}>
    <div className="reset-sheet">
      <h2 id="reset-title" tabIndex={-1}>Set Login Password</h2>
      <form onSubmit={e=>{e.preventDefault();request('complete',e.currentTarget);}}>
        <div className="auth-field">
          <label htmlFor="reset-number"><PhoneIcon/>Phone number</label>
          <div>
            <span className="auth-prefix">+91</span>
            <input className="auth-input" id="reset-number" type="tel" inputMode="numeric" autoComplete="tel-national"
              placeholder="Enter your phone number" maxLength={10} required readOnly={!!busy} value={phone}
              onChange={e=>{setPhone(e.target.value.replace(/\D/g,''));setOtp('');setNotice('');setError('');}}/>
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="reset-code">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M3 4Q9 4 12 1Q15 4 21 4V13Q21 20 12 23Q3 20 3 13Z"/>
              <path d="m8 12 3 3 5-6" fill="none" stroke="#131a2a" strokeWidth="2"/>
            </svg>Verification code
          </label>
          <div>
            <input className="auth-input" id="reset-code" inputMode="numeric" autoComplete="one-time-code"
              placeholder="Enter verification" required minLength={6} maxLength={6} value={otp}
              onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/>
            <button type="button" className="reset-send" disabled={!!busy} onClick={()=>request('send')}>
              {busy==='send'?'Sending…':'Send'}
            </button>
          </div>
        </div>
        <PasswordField id="reset-new" placeholder="Enter 8-12 characters" LockIcon={LockIcon}/>
        <PasswordField id="reset-confirm" placeholder="Re-enter password" LockIcon={LockIcon}/>
        {notice&&<p role="status">{notice}</p>}
        {error&&<p role="alert">{error}</p>}
        <button type="submit" className="auth-primary" disabled={!!busy}>
          {busy==='complete'?'Updating…':'Complete'}
        </button>
      </form>
    </div>
    <button type="button" className="reset-close" aria-label="Close password reset" onClick={()=>close()}>
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="20" cy="20" r="18.5"/><path d="M11 11 29 29M11 29 29 11"/>
      </svg>
    </button>
  </dialog>;
}
