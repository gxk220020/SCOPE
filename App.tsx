
import React, { useState } from 'react';
import { UserPreferences, JobListing } from './types';
import { findAndAnalyzeJobs, sendNotification, generateNotificationContent } from './services/geminiService';

const Header = () => (
  <header className="sticky top-0 z-50 px-6 py-4">
    <div className="max-w-7xl mx-auto flex items-center justify-between glass rounded-2xl px-6 py-3 border border-white/5 shadow-2xl">
      <div className="flex items-center space-x-3">
        <div className="relative">
          <div className="absolute inset-0 bg-indigo-500 blur-lg opacity-40 animate-pulse"></div>
          <div className="relative bg-gradient-to-br from-indigo-500 to-purple-600 p-2.5 rounded-xl shadow-inner">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>
        <h1 className="text-xl font-black tracking-tighter text-white uppercase">
          SCO<span className="text-indigo-400">PE</span>
        </h1>
      </div>
      <div className="hidden sm:flex items-center space-x-3">
        <div className="flex items-center space-x-1.5 text-[9px] font-black tracking-widest text-indigo-400 uppercase bg-indigo-500/10 px-3 py-1.5 rounded-full border border-indigo-500/20">
          <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse"></span>
          <span>Smart Search Active</span>
        </div>
      </div>
    </div>
  </header>
);

const StepIndicator = ({ step }: { step: number }) => (
  <div className="flex items-center justify-center space-x-8 mb-16">
    {[1, 2, 3].map((s) => (
      <div key={s} className="flex items-center">
        <div className="relative flex flex-col items-center group">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm transition-all duration-500 border-2 ${
            step >= s 
              ? 'bg-indigo-600 text-white border-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.4)] scale-110' 
              : 'bg-slate-900 text-slate-600 border-slate-800'
          }`}>
            {step > s ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
            ) : s}
          </div>
          <span className={`absolute -bottom-8 whitespace-nowrap text-[9px] font-black uppercase tracking-[0.2em] transition-colors ${
            step >= s ? 'text-indigo-400' : 'text-slate-700'
          }`}>
            {s === 1 ? 'Upload' : s === 2 ? 'Details' : 'Matches'}
          </span>
        </div>
        {s < 3 && (
          <div className="w-12 h-[2px] bg-slate-800 rounded-full overflow-hidden mx-2">
            <div className={`h-full transition-all duration-1000 bg-indigo-500 ${step > s ? 'w-full' : 'w-0'}`} />
          </div>
        )}
      </div>
    ))}
  </div>
);

export default function App() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeBase64, setResumeBase64] = useState<string>('');
  const [preferences, setPreferences] = useState<UserPreferences>({
    companyName: '',
    jobTitle: '',
    location: '',
    notificationMethod: 'email',
    notificationHandle: ''
  });
  const [results, setResults] = useState<JobListing[]>([]);
  const [notified, setNotified] = useState(false);
  const [generatedMsg, setGeneratedMsg] = useState<string>('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        setError('Please upload a PDF file.');
        return;
      }
      setResumeFile(file);
      setError(null);
      
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        setResumeBase64(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const startAnalysis = async () => {
    if (!resumeBase64 || !preferences.companyName || !preferences.jobTitle) {
      setError('Please fill out all fields.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const matchedJobs = await findAndAnalyzeJobs(
        preferences,
        resumeBase64,
        resumeFile?.type || 'application/pdf'
      );
      setResults(matchedJobs);
      
      if (matchedJobs.length > 0) {
        const msg = await generateNotificationContent(preferences.notificationMethod, matchedJobs);
        setGeneratedMsg(msg);
      }
      
      setStep(3);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendNotification = async () => {
    setLoading(true);
    try {
      await sendNotification(preferences.notificationMethod, preferences.notificationHandle, generatedMsg);
      setNotified(true);
    } catch (err) {
      setError('Could not send notification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pb-20 relative selection:bg-indigo-500/30">
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden bg-[#020617]">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] bg-indigo-600/10 blur-[150px] rounded-full animate-pulse"></div>
        <div className="absolute -bottom-[20%] -right-[10%] w-[60%] h-[60%] bg-purple-600/10 blur-[150px] rounded-full animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <Header />
      
      <main className="max-w-2xl mx-auto px-6 mt-6">
        <StepIndicator step={step} />

        {step === 1 && (
          <div className="glass-card rounded-[2.5rem] p-10 border border-white/5 shadow-2xl animate-float">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-black mb-4 gradient-text tracking-tighter uppercase">Your Resume</h2>
              <p className="text-slate-400 text-sm font-medium">Upload your PDF resume to see which jobs match your skills.</p>
            </div>
            
            <div className="flex flex-col items-center">
              <label className="w-full relative group cursor-pointer">
                <div className="absolute -inset-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-[2.2rem] blur opacity-20 group-hover:opacity-50 transition duration-700"></div>
                <div className="relative flex flex-col items-center px-6 py-20 bg-slate-950/60 rounded-[2rem] border border-white/5 group-hover:border-indigo-500/50 transition-all duration-500">
                  <div className="w-24 h-24 mb-8 bg-slate-900 rounded-3xl flex items-center justify-center border border-white/5 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-2xl">
                    <svg className="w-12 h-12 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <span className="text-xl font-black text-white mb-2">Click to Upload</span>
                  <span className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.3em]">PDF Files Only</span>
                  <input type="file" className="hidden" accept="application/pdf" onChange={handleFileChange} />
                </div>
              </label>
              
              {resumeFile && (
                <div className="mt-8 flex items-center space-x-3 text-emerald-400 bg-emerald-400/5 border border-emerald-400/20 px-8 py-4 rounded-[1.5rem] text-xs font-black uppercase tracking-widest shadow-lg">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full animate-ping"></div>
                  <span>Resume Uploaded</span>
                </div>
              )}

              {error && (
                <div className="mt-8 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl">
                  <p className="text-rose-400 text-xs font-black uppercase tracking-widest text-center">{error}</p>
                </div>
              )}

              <button 
                disabled={!resumeFile}
                onClick={() => setStep(2)}
                className={`mt-10 w-full py-5 rounded-2xl font-black text-xs uppercase tracking-[0.3em] shadow-2xl transition-all duration-500 ${
                  resumeFile 
                    ? 'bg-indigo-600 text-white hover:bg-indigo-500 active:scale-95 shadow-indigo-600/30' 
                    : 'bg-slate-900 text-slate-700 cursor-not-allowed border border-white/5'
                }`}
              >
                Next Step
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="glass-card rounded-[2.5rem] p-10 border border-white/5">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-black mb-4 gradient-text tracking-tighter uppercase">Search Details</h2>
              <p className="text-slate-400 text-sm font-medium">Tell us where you want to work and what you're looking for.</p>
            </div>

            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-2">Company Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Google" 
                    className="w-full bg-slate-950/80 border border-white/10 text-white px-6 py-5 rounded-[1.5rem] focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-slate-800 font-bold"
                    value={preferences.companyName}
                    onChange={(e) => setPreferences({...preferences, companyName: e.target.value})}
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-2">Job Title</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Software Engineer" 
                    className="w-full bg-slate-950/80 border border-white/10 text-white px-6 py-5 rounded-[1.5rem] focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-slate-800 font-bold"
                    value={preferences.jobTitle}
                    onChange={(e) => setPreferences({...preferences, jobTitle: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-2">Location</label>
                <input 
                  type="text" 
                  placeholder="e.g. Remote or San Francisco" 
                  className="w-full bg-slate-950/80 border border-white/10 text-white px-6 py-5 rounded-[1.5rem] focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-slate-800 font-bold"
                  value={preferences.location}
                  onChange={(e) => setPreferences({...preferences, location: e.target.value})}
                />
              </div>

              <div className="pt-10 border-t border-white/5">
                <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] mb-8 text-center">Where to send updates?</h3>
                <div className="flex gap-4 mb-6">
                  {['email', 'telegram'].map((method) => (
                    <button 
                      key={method}
                      onClick={() => setPreferences({...preferences, notificationMethod: method as any})}
                      className={`flex-1 py-5 rounded-2xl border transition-all duration-500 text-[10px] font-black uppercase tracking-[0.2em] ${
                        preferences.notificationMethod === method 
                          ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400 shadow-[inset_0_0_20px_rgba(99,102,241,0.1)]' 
                          : 'bg-slate-950/40 border-white/5 text-slate-600 hover:border-slate-700'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
                <input 
                  type="text" 
                  placeholder={preferences.notificationMethod === 'email' ? 'Enter your email...' : 'Enter your Telegram handle...'}
                  className="w-full bg-slate-950/80 border border-white/10 text-white px-6 py-5 rounded-[1.5rem] focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-slate-800 font-bold"
                  value={preferences.notificationHandle}
                  onChange={(e) => setPreferences({...preferences, notificationHandle: e.target.value})}
                />
              </div>

              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 p-5 rounded-2xl">
                  <p className="text-rose-400 text-[10px] font-black uppercase tracking-widest text-center leading-relaxed">{error}</p>
                </div>
              )}

              <div className="flex space-x-6 pt-6">
                <button 
                  onClick={() => setStep(1)}
                  className="px-8 py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-500 bg-slate-900 border border-white/5 hover:text-white transition-all"
                >
                  Back
                </button>
                <button 
                  disabled={loading}
                  onClick={startAnalysis}
                  className="flex-1 py-5 bg-gradient-to-r from-indigo-600 to-indigo-700 rounded-2xl font-black text-xs text-white uppercase tracking-[0.3em] shadow-2xl transition-all hover:shadow-indigo-500/40 active:scale-95 flex items-center justify-center space-x-4"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                      <span className="animate-pulse">Searching...</span>
                    </>
                  ) : (
                    <span>Find My Jobs</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-10 pb-20">
            <div className="flex items-center justify-between glass-card p-8 rounded-[2rem] border border-white/5 shadow-2xl">
              <div>
                <h2 className="text-3xl font-black text-white tracking-tighter uppercase">Best Matches</h2>
                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">We found some great fits for you</p>
              </div>
              <button 
                onClick={() => { setNotified(false); setStep(2); }}
                className="px-6 py-3 rounded-xl bg-slate-900 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-white border border-white/5 transition-all"
              >
                New Search
              </button>
            </div>

            {results.length === 0 ? (
              <div className="glass-card p-24 rounded-[2.5rem] text-center border border-white/5 shadow-inner">
                <div className="w-24 h-24 bg-slate-900 rounded-[2rem] flex items-center justify-center mx-auto mb-8 border border-white/5 text-slate-700">
                  <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <p className="text-slate-400 font-bold text-sm tracking-wide mb-6">No jobs found this time. Try changing the title or company.</p>
                <button onClick={() => setStep(2)} className="text-indigo-400 font-black text-[10px] uppercase tracking-[0.3em] hover:text-indigo-300 transition-colors underline underline-offset-8">Edit Search</button>
              </div>
            ) : (
              results.map((job, idx) => (
                <div key={idx} className="glass-card rounded-[2.5rem] overflow-hidden group hover:border-indigo-500/50 transition-all duration-700 relative border border-white/5 shadow-2xl">
                  <div className="scanner-line"></div>
                  <div className="p-10">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
                      <div className="flex-1">
                        <div className="inline-flex items-center px-4 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[9px] font-black text-indigo-400 uppercase tracking-[0.2em] mb-4">
                          Top Match {idx + 1}
                        </div>
                        <h3 className="text-3xl font-black text-white group-hover:text-indigo-400 transition-colors tracking-tighter leading-none">{job.title}</h3>
                        <div className="flex items-center text-slate-500 text-[10px] font-black mt-4 tracking-[0.1em] uppercase">
                          <span className="text-indigo-300/80">{job.company}</span>
                          <span className="mx-3 opacity-20">|</span>
                          <span>{job.location}</span>
                        </div>
                      </div>
                      <div className="relative group/score">
                        <div className="absolute -inset-2 bg-indigo-500 rounded-3xl blur opacity-20 group-hover/score:opacity-40 transition duration-500"></div>
                        <div className="relative flex flex-col items-center justify-center bg-indigo-600 rounded-3xl p-5 min-w-[110px] shadow-2xl">
                          <span className="text-4xl font-black text-white leading-none tracking-tighter">{job.score}%</span>
                          <span className="text-[9px] uppercase font-black text-indigo-200 mt-2 tracking-widest">Match Score</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-slate-950/80 border border-white/5 rounded-[2rem] p-8 mb-6 relative overflow-hidden group/feedback">
                      <div className="absolute -bottom-4 -right-4 text-indigo-500/10 rotate-12 transition-transform group-hover/feedback:scale-125">
                         <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d="M14.017 21L14.017 18C14.017 16.8954 14.9124 16 16.017 16H19.017V14H17.017C15.3601 14 14.017 12.6569 14.017 11V7C14.017 5.34315 15.3601 4 17.017 4H21.017V11H19.017C19.017 12.1046 18.1216 13 17.017 13H16.017V14H19.017C20.6739 14 22.017 15.3431 22.017 17V21H14.017ZM3.01697 21L3.01697 18C3.01697 16.8954 3.9124 16 5.01697 16H8.01697V14H6.01697C4.36012 14 3.01697 12.6569 3.01697 11V7C3.01697 5.34315 4.36012 4 6.01697 4H10.017V11H8.01697C8.01697 12.1046 7.12154 13 6.01697 13H5.01697V14H8.01697C9.67383 14 11.017 15.3431 11.017 17V21H3.01697Z" /></svg>
                      </div>
                      <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] mb-5">Why this fits</h4>
                      <p className="text-slate-300 text-sm leading-relaxed font-semibold relative z-10 italic">
                        "{job.matchReason}"
                      </p>
                    </div>

                    {job.sources && job.sources.length > 0 && (
                      <div className="mb-10 px-8">
                        <h4 className="text-[8px] font-black text-slate-600 uppercase tracking-[0.3em] mb-3">Job Sources</h4>
                        <div className="flex flex-wrap gap-2">
                          {job.sources.map((source, sIdx) => (
                            <a 
                              key={sIdx} 
                              href={source.uri} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-[8px] font-bold text-indigo-400/60 hover:text-indigo-400 bg-indigo-400/5 px-3 py-1.5 rounded-full border border-indigo-400/10 transition-all uppercase tracking-tighter"
                            >
                              {source.title.length > 30 ? source.title.substring(0, 30) + '...' : source.title}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-white/5 pt-8">
                      <a 
                        href={job.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="group/link inline-flex items-center px-8 py-4 bg-white text-black font-black text-[10px] uppercase tracking-[0.3em] rounded-2xl hover:bg-indigo-500 hover:text-white transition-all duration-500 shadow-xl"
                      >
                        View Full Job Post
                        <svg className="w-4 h-4 ml-3 group-hover/link:translate-x-1.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                        </svg>
                      </a>
                    </div>
                  </div>
                </div>
              ))
            )}

            {results.length > 0 && (
              <div className="relative group overflow-hidden glass-card rounded-[2.5rem] p-12 text-center border border-white/10">
                <div className="absolute inset-0 bg-indigo-600/5 group-hover:bg-indigo-600/10 transition-colors duration-1000"></div>
                <div className="relative z-10">
                  <h3 className="text-3xl font-black mb-3 text-white tracking-tighter uppercase">Get Notified</h3>
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-10">Send these matches to your phone or email.</p>
                  
                  <div className="bg-slate-950/80 border border-white/5 rounded-3xl p-8 mb-10 max-h-56 overflow-y-auto font-mono text-xs text-indigo-300 whitespace-pre-wrap text-left shadow-inner custom-scrollbar custom-preview">
                    {generatedMsg || 'Drafting your message...'}
                  </div>
                  
                  {notified ? (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-[2rem] p-8 text-center animate-pulse shadow-inner">
                      <h3 className="text-2xl font-black text-emerald-400 mb-2 tracking-tighter uppercase">Success!</h3>
                      <p className="text-emerald-500/70 text-[10px] font-black uppercase tracking-widest">
                        {preferences.notificationMethod === 'email' 
                          ? 'Check your inbox for the results.' 
                          : 'Message copied! Telegram bridge is open.'}
                      </p>
                    </div>
                  ) : (
                    <button 
                      onClick={handleSendNotification}
                      disabled={loading || !generatedMsg}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white font-black py-5 px-16 rounded-2xl shadow-2xl shadow-indigo-600/30 active:scale-95 transition-all flex items-center justify-center space-x-4 mx-auto text-[11px] uppercase tracking-[0.4em] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <span>Send results now</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="mt-auto text-center py-12 px-6">
        <div className="inline-flex items-center space-x-3 text-[9px] font-black text-slate-700 uppercase tracking-[0.4em]">
          <span>Built with Smart AI</span>
          <span className="w-1.5 h-1.5 bg-slate-800 rounded-full"></span>
          <span>Scope Career Tools</span>
        </div>
      </footer>
    </div>
  );
}
