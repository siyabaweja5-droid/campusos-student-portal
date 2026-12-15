import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useCampus} from '../context/CampusContext';

async function hashPassword(password,salt){
 const bytes=new TextEncoder().encode(`${salt}:${password}`);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest)).map(byte=>byte.toString(16).padStart(2,'0')).join('');
}

export default function Login(){
 const [mode,setMode]=useState('login');
 const [name,setName]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [err,setErr]=useState('');
 const [busy,setBusy]=useState(false);
 const {login}=useCampus();
 const go=useNavigate();

 async function submit(e){
  e.preventDefault();setErr('');setBusy(true);
  try{
   const cleanEmail=email.trim().toLowerCase();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)){setErr('Please enter a valid email address.');return}
   if(password.length<8){setErr('Password must be at least 8 characters long.');return}
   const accounts=JSON.parse(localStorage.getItem('campusAccounts')||'{}');
   if(mode==='signup'){
    if(name.trim().length<2){setErr('Please enter your full name.');return}
    if(password!==confirmPassword){setErr('Passwords do not match.');return}
    if(accounts[cleanEmail]){setErr('An account with this email already exists. Please sign in.');return}
    const salt=Array.from(crypto.getRandomValues(new Uint8Array(16))).map(byte=>byte.toString(16).padStart(2,'0')).join('');
    accounts[cleanEmail]={name:name.trim(),email:cleanEmail,salt,passwordHash:await hashPassword(password,salt)};
    localStorage.setItem('campusAccounts',JSON.stringify(accounts));
    login(name.trim(),cleanEmail);go('/dashboard');
   }else{
    const account=accounts[cleanEmail];
    if(!account||account.passwordHash!==await hashPassword(password,account.salt)){setErr('Incorrect email or password. Please try again.');return}
    login(account.name,account.email);go('/dashboard');
   }
  }catch(error){setErr('Something went wrong. Please try again.');}
  finally{setBusy(false)}
 }

 return <div className="login-wrap">
  <div className="login-left"><div className="login-brand"><span className="brand-icon">C</span> CampusOS</div><div className="hero-copy"><span className="eyebrow">THE CAMPUS, CONNECTED</span><h1>One place for<br/><em>everything campus.</em></h1><p>Your student campus experience. Learning, people, resources and student life — connected in one workspace.</p><div className="hero-points"><span>✦ Academic life</span><span>✦ Campus services</span><span>✦ Community</span></div></div><div className="hero-foot">CAMPUSOS · STUDENT PORTAL</div></div>
  <div className="login-right"><form className="login-card" onSubmit={submit}>
   <span className="eyebrow">STUDENT PORTAL</span><h2>{mode==='login'?'Welcome back':'Create your student account'}</h2><p className="muted">{mode==='login'?'Sign in with your registered email and password.':'Register with your email to access CampusOS.'}</p>
   {mode==='signup'&&<><label className="field-title" htmlFor="name">FULL NAME</label><input id="name" autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your full name" required minLength={2}/></>}
   <label className="field-title" htmlFor="email">UNIVERSITY EMAIL</label><input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@university.edu" required/>
   <label className="field-title" htmlFor="password">PASSWORD</label><input id="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8}/>
   {mode==='signup'&&<><label className="field-title" htmlFor="confirmPassword">CONFIRM PASSWORD</label><input id="confirmPassword" type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter your password" required minLength={8}/></>}
   {err&&<p className="error" role="alert">{err}</p>}
   <button className="primary full" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in to Student Portal':'Create student account'} <span>→</span></button>
   <p className="auth-switch">{mode==='login'?"Don't have an account? ":'Already registered? '}<button type="button" onClick={()=>{setMode(mode==='login'?'signup':'login');setErr('')}}>{mode==='login'?'Create account':'Sign in'}</button></p>
   <p className="demo-hint">Student demo authentication: account details are stored in this browser only. This is not production-grade university authentication.</p>
  </form></div>
 </div>;
}
