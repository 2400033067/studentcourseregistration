// src/App.tsx
import React from 'react'
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom'
import CoursesPage from './pages/CoursesPage'
import CourseDetailPage from './pages/CourseDetailPage'
import SchedulePage from './pages/SchedulePage'
import AuthPage from './pages/AuthPage'
import ProfilePage from './pages/ProfilePage'
import { AppProvider } from './state/context'

export default function App(){
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50 text-slate-900">
          <header className="bg-white shadow-sm">
            <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-6">
              <Link to="/courses" className="font-bold text-indigo-600 text-lg">Student Scheduler</Link>
              <nav className="flex gap-3">
                <Link to="/courses" className="text-sm text-slate-600 hover:text-indigo-600">Courses</Link>
                <Link to="/schedule" className="text-sm text-slate-600 hover:text-indigo-600">Schedule</Link>
                <Link to="/profile" className="text-sm text-slate-600 hover:text-indigo-600">Profile</Link>
              </nav>
              <div className="ml-auto" />
              <AuthStatus />
            </div>
          </header>

          <main className="max-w-7xl mx-auto px-4 py-8">
            <Routes>
              <Route path="/" element={<Navigate to="/courses" replace/>} />
              <Route path="/courses" element={<CoursesPage/>} />
              <Route path="/courses/:id" element={<CourseDetailPage/>} />
              <Route path="/schedule" element={<SchedulePage/>} />
              <Route path="/auth/*" element={<AuthPage/>} />
              <Route path="/profile" element={<ProfilePage/>} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AppProvider>
  )
}

function AuthStatus(){
  const {state,actions} = React.useContext(AppContext)
  return (
    <div className="flex items-center gap-3">
      {state.user ? (
        <>
          <span className="text-sm">{state.user.name}</span>
          <button className="text-sm px-3 py-1 bg-indigo-600 text-white rounded" onClick={()=>actions.logout()}>Logout</button>
        </>
      ) : (
        <Link to="/auth/login" className="text-sm px-3 py-1 border rounded">Login</Link>
      )}
    </div>
  )
}


// src/state/context.tsx
import React from 'react'

export const AppContext = React.createContext<any>(null)

const initialDB = {
  users: [],
  courses: [
    { id:'CSE101', title:'Intro to Programming', credits:3, sections:[{id:'A', instructor:'Dr Rao', days:['Mon','Wed'], start:'09:00', end:'10:30'},{id:'B', instructor:'Ms Iyer', days:['Tue','Thu'], start:'11:00', end:'12:30'}] },
    { id:'MTH110', title:'Calculus I', credits:4, sections:[{id:'A', instructor:'Dr Mehta', days:['Mon','Wed','Fri'], start:'10:45', end:'12:00'}] }
  ],
  enrollments: []
}

export function AppProvider({children}:{children:React.ReactNode}){
  const [db,setDb] = React.useState(()=>{
    try{ const raw = localStorage.getItem('ss_db'); if(raw) return JSON.parse(raw) }catch(e){}
    localStorage.setItem('ss_db', JSON.stringify(initialDB)); return initialDB
  })
  const [user,setUser] = React.useState(()=>{
    try{ const raw = sessionStorage.getItem('ss_user'); if(raw) return JSON.parse(raw) }catch(e){}
    return null
  })

  React.useEffect(()=>{ localStorage.setItem('ss_db', JSON.stringify(db)) },[db])

  function login(email:string,password:string){
    const u = db.users.find((x:any)=>x.email===email && x.password===password)
    if(u){ setUser(u); sessionStorage.setItem('ss_user', JSON.stringify(u)); return {ok:true}};
    return {ok:false, error:'Invalid credentials'}
  }
  function register(name:string,email:string,password:string){
    if(db.users.some((x:any)=>x.email===email)) return {ok:false,error:'User exists'}
    const u = {id:'u'+Date.now(), name, email, password}
    setDb(d=>({...d, users:[...d.users,u]}))
    setUser(u); sessionStorage.setItem('ss_user', JSON.stringify(u));
    return {ok:true}
  }
  function logout(){ setUser(null); sessionStorage.removeItem('ss_user') }

  function addEnrollment(userId:string, courseId:string, sectionId:string){
    // basic validations
    const course = db.courses.find((c:any)=>c.id===courseId)
    if(!course) return {ok:false,error:'Course not found'}
    const userEnrolls = db.enrollments.filter((e:any)=>e.userId===userId)
    if(userEnrolls.some((e:any)=>e.courseId===courseId)) return {ok:false,error:'Already added'}
    // conflict check
    const section = course.sections.find((s:any)=>s.id===sectionId)
    const conflict = userEnrolls.some((e:any)=>{
      const c = db.courses.find((cc:any)=>cc.id===e.courseId)
      const s = c.sections.find((ss:any)=>ss.id===e.sectionId)
      const daysIntersect = s.days.some((d:any)=> section.days.includes(d))
      if(!daysIntersect) return false
      return (s.start < section.end) && (section.start < s.end)
    })
    if(conflict) return {ok:false,error:'Time conflict'}
    const enr = {id:'enr'+Date.now(), userId, courseId, sectionId}
    setDb(d=>({...d, enrollments:[...d.enrollments, enr]}))
    return {ok:true}
  }

  function removeEnrollment(id:string){ setDb(d=>({...d, enrollments: d.enrollments.filter((e:any)=>e.id!==id)})) }
  function updateEnrollment(id:string,sectionId:string){ setDb(d=>({...d, enrollments: d.enrollments.map((e:any)=> e.id===id ? {...e,sectionId} : e)})); return {ok:true} }

  const actions = { login, register, logout, addEnrollment, removeEnrollment, updateEnrollment }
  const state = { db, user }
  return <AppContext.Provider value={{state, actions}}>{children}</AppContext.Provider>
}

// src/pages/CoursesPage.tsx
import React from 'react'
import { Link } from 'react-router-dom'
import { AppContext } from '../state/context'

export default function CoursesPage(){
  const {state} = React.useContext(AppContext)
  const [query,setQuery] = React.useState('')
  const list = state.db.courses.filter((c:any)=> c.title.toLowerCase().includes(query.toLowerCase()) || c.id.toLowerCase().includes(query.toLowerCase()))
  return (
    <div className="grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2">
        <div className="card">
          <div className="flex items-center gap-4">
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search courses" className="flex-1" />
            <Link to="/auth/register" className="btn">Create account</Link>
          </div>
          <div className="mt-6">
            {list.map((c:any)=> (
              <div key={c.id} className="course">
                <div>
                  <div className="font-semibold">{c.title} <span className="text-sm text-slate-500">{c.id}</span></div>
                  <div className="text-sm text-slate-500">Credits: {c.credits}</div>
                </div>
                <div className="flex items-center gap-3">
                  <Link to={`/courses/${c.id}`} className="btn ghost">Open</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <aside>
        <div className="card">
          <h4 className="font-semibold">Legend</h4>
          <p className="text-sm text-slate-500">Click a course to view sections and schedule it using the guided wizard.</p>
        </div>
      </aside>
    </div>
  )
}

// src/pages/CourseDetailPage.tsx
import React from 'react'
import { useParams } from 'react-router-dom'
import { AppContext } from '../state/context'
import Wizard from '../ui/Wizard'

export default function CourseDetailPage(){
  const {state,actions} = React.useContext(AppContext)
  const { id } = useParams()
  const course = state.db.courses.find((c:any)=>c.id===id)
  if(!course) return <div className="card">Not found</div>
  return (
    <div className="card">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold">{course.title} <span className="text-sm text-slate-500">{course.id}</span></h2>
          <div className="text-sm text-slate-500">Credits: {course.credits}</div>
        </div>
      </div>
      <div className="mt-6 space-y-4">
        {course.sections.map((s:any)=> (
          <div key={s.id} className="course">
            <div>
              <div className="font-semibold">Section {s.id} • {s.instructor}</div>
              <div className="text-sm text-slate-500">{s.days.join(', ')} • {s.start} - {s.end}</div>
            </div>
            <div>
              <Wizard course={course} defaultSection={s.id} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// src/ui/Wizard.tsx
import React from 'react'
import { AppContext } from '../state/context'

export default function Wizard({course, defaultSection}:{course:any, defaultSection?:string}){
  const {state,actions} = React.useContext(AppContext)
  const [open,setOpen] = React.useState(false)
  const [step,setStep] = React.useState(1)
  const [subject,setSubject] = React.useState(course.title)
  const [sectionId,setSectionId] = React.useState(defaultSection||'')
  const [msg,setMsg] = React.useState<string|null>(null)

  function start(){ setOpen(true); setStep(state.user ? 2 : 1) }
  function close(){ setOpen(false); setStep(1); setMsg(null) }

  function doLogin(email:string,password:string){
    const r = actions.login(email,password)
    if(r.ok) setStep(2)
    else setMsg(r.error)
  }

  function finalize(){
    if(!state.user){ setMsg('Please login'); return }
    if(!sectionId){ setMsg('Select a time slot'); return }
    const r = actions.addEnrollment(state.user.id, course.id, sectionId)
    if(!r.ok) setMsg(r.error)
    else { setMsg('Scheduled'); setTimeout(()=>close(),1200) }
  }

  return (
    <>
      <button className="btn" onClick={start}>Schedule</button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="w-full max-w-2xl mx-4">
            <div className="card">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold">Schedule {course.id}</h3>
                  <div className="text-sm text-slate-500">Step {step} / 4</div>
                </div>
                <div className="flex gap-2">
                  <button className="btn ghost" onClick={close}>Cancel</button>
                </div>
              </div>

              <div className="mt-4">
                {step===1 && (
                  <div>
                    <h4 className="font-semibold">Login</h4>
                    <LoginInline onSubmit={doLogin} />
                    {msg && <div className="text-red-600 mt-2">{msg}</div>}
                  </div>
                )}

                {step===2 && (
                  <div>
                    <h4 className="font-semibold">Subject name</h4>
                    <input value={subject} onChange={e=>setSubject(e.target.value)} />
                    <div className="flex justify-end gap-2 mt-4">
                      <button className="btn ghost" onClick={()=>setStep(1)}>Back</button>
                      <button className="btn" onClick={()=>setStep(3)}>Next</button>
                    </div>
                  </div>
                )}

                {step===3 && (
                  <div>
                    <h4 className="font-semibold">Select time slot</h4>
                    <div className="mt-2 space-y-2">
                      {course.sections.map((s:any)=> (
                        <label key={s.id} className={`block p-3 rounded border ${sectionId===s.id? 'border-indigo-300 bg-indigo-50':''}`}>
                          <input type="radio" name="slot" checked={sectionId===s.id} onChange={()=>setSectionId(s.id)} />
                          <strong className="ml-2">Section {s.id}</strong>
                          <div className="text-sm text-slate-500 ml-2">{s.days.join(', ')} • {s.start}-{s.end}</div>
                        </label>
                      ))}
                    </div>
                    <div className="flex justify-between mt-4">
                      <button className="btn ghost" onClick={()=>setStep(2)}>Back</button>
                      <button className="btn" onClick={()=>setStep(4)}>Next</button>
                    </div>
                  </div>
                )}

                {step===4 && (
                  <div>
                    <h4 className="font-semibold">Confirm & Schedule</h4>
                    <div className="mt-3 p-3 bg-gray-50 rounded">
                      <div className="font-semibold">{subject} • {course.id}</div>
                      <div className="text-sm text-slate-500">Section: {sectionId}</div>
                    </div>
                    <div className="flex justify-between mt-4">
                      <button className="btn ghost" onClick={()=>setStep(3)}>Back</button>
                      <button className="btn" onClick={finalize}>Schedule</button>
                    </div>
                    {msg && <div className="text-red-600 mt-2">{msg}</div>}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function LoginInline({onSubmit}:{onSubmit:(e:string,p:string)=>void}){
  const [email,setEmail] = React.useState('')
  const [password,setPassword] = React.useState('')
  return (
    <form onSubmit={e=>{ e.preventDefault(); onSubmit(email,password) }}>
      <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
      <input placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
      <div className="flex justify-end gap-2 mt-3">
        <button className="btn" type="submit">Login</button>
      </div>
    </form>
  )
}

// src/pages/SchedulePage.tsx
import React from 'react'
import { AppContext } from '../state/context'

export default function SchedulePage(){
  const {state,actions} = React.useContext(AppContext)
  if(!state.user) return <div className="card">Please <a href="/auth/login">login</a></div>
  const mine = state.db.enrollments.filter((e:any)=>e.userId===state.user.id).map((e:any)=>({...e, course: state.db.courses.find((c:any)=>c.id===e.courseId)}))
  return (
    <div>
      <div className="card">
        <h3 className="font-semibold">Your Schedule</h3>
        <div className="mt-4 space-y-3">
          {mine.map((m:any)=> (
            <div key={m.id} className="flex justify-between items-center">
              <div>
                <div className="font-semibold">{m.course.title} <span className="text-sm text-slate-500">{m.course.id}</span></div>
                <div className="text-sm text-slate-500">Section {m.sectionId}</div>
              </div>
              <div>
                <button className="btn ghost" onClick={()=>actions.removeEnrollment(m.id)}>Drop</button>
              </div>
            </div>
          ))}
          {mine.length===0 && <div className="text-sm text-slate-500">No courses yet</div>}
        </div>
      </div>
    </div>
  )
}

// src/pages/AuthPage.tsx
import React from 'react'
import { Routes, Route, Link, useNavigate } from 'react-router-dom'
import { AppContext } from '../state/context'

export default function AuthPage(){
  return (
    <Routes>
      <Route path="login" element={<LoginForm/>} />
      <Route path="register" element={<RegisterForm/>} />
    </Routes>
  )
}

function LoginForm(){
  const {actions} = React.useContext(AppContext)
  const nav = useNavigate()
  const [email,setEmail] = React.useState('')
  const [password,setPassword] = React.useState('')
  const [err,setErr] = React.useState<string|null>(null)
  function submit(e:any){ e.preventDefault(); const r = actions.login(email,password); if(r.ok) nav('/courses'); else setErr(r.error) }
  return (
    <div className="card max-w-md">
      <h3 className="font-semibold">Login</h3>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input placeholder="Password" value={password} type="password" onChange={e=>setPassword(e.target.value)} />
        {err && <div className="text-red-600">{err}</div>}
        <div className="flex justify-end">
          <button className="btn" type="submit">Login</button>
        </div>
        <div className="text-sm text-slate-500">No account? <Link to="/auth/register" className="text-indigo-600">Register</Link></div>
      </form>
    </div>
  )
}

function RegisterForm(){
  const {actions} = React.useContext(AppContext)
  const nav = useNavigate()
  const [name,setName] = React.useState('')
  const [email,setEmail] = React.useState('')
  const [password,setPassword] = React.useState('')
  const [err,setErr] = React.useState<string|null>(null)
  function submit(e:any){ e.preventDefault(); const r = actions.register(name,email,password); if(r.ok) nav('/courses'); else setErr(r.error) }
  return (
    <div className="card max-w-md">
      <h3 className="font-semibold">Register</h3>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <input placeholder="Full name" value={name} onChange={e=>setName(e.target.value)} />
        <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input placeholder="Password" value={password} type="password" onChange={e=>setPassword(e.target.value)} />
        {err && <div className="text-red-600">{err}</div>}
        <div className="flex justify-end">
          <button className="btn" type="submit">Create account</button>
        </div>
      </form>
    </div>
  )
}

// src/pages/ProfilePage.tsx
import React from 'react'
import { AppContext } from '../state/context'

export default function ProfilePage(){
  const {state} = React.useContext(AppContext)
  if(!state.user) return <div className="card">Please login</div>
  return (
    <div className="card max-w-md">
      <h3 className="font-semibold">Profile</h3>
      <div className="mt-3">
        <div><strong>{state.user.name}</strong></div>
        <div className="text-sm text-slate-500">{state.user.email}</div>
      </div>
    </div>
  )
}

// tailwind & vite notes (place in project root)
/*
package.json (scripts):
{
  "name":"student-scheduler",
  "private":true,
  "scripts":{
    "dev":"vite",
    "build":"vite build",
    "preview":"vite preview"
  }
}

Install:
npm init -y
npm i react react-dom react-router-dom
npm i -D vite tailwindcss postcss autoprefixer
npx tailwindcss init -p

Tailwind config: content: ['./index.html','./src/**/*.{ts,tsx}']
Add @tailwind base; @tailwind components; @tailwind utilities; to src/index.css

To run: npm run dev
*/
