import React, { useEffect, useState } from 'react';

const GoogleLogin = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [userToken, setUserToken] = useState(null);

  const CLIENT_ID = "263707866244-lmna5vub96ac8t6fcqp4rb5v78v97iah.apps.googleusercontent.com";
  const REDIRECT_URI = "https://stellardrive.up.railway.app"; 
  const BACKEND_API_URL = "https://stellardrive-api.up.railway.app/api/auth/google/";

  const handleGoogleLogin = () => {
    const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${CLIENT_ID}` +
      `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent('profile email')}` +
      `&access_type=online`;
    
    window.location.href = googleAuthUrl;
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');

    if (code) {
      setLoading(true);
      window.history.replaceState({}, document.title, window.location.pathname);

      fetch(BACKEND_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code: code }),
      })
      .then((response) => {
        if (!response.ok) throw new Error('Backend authentication failed');
        return response.json();
      })
      .then((data) => {
        const token = data.key || data.access_token; 
        setUserToken(token);
        localStorage.setItem('authToken', token);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
    }
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 font-sans">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-md border border-slate-100 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome Back</h2>
        <p className="mt-2 text-sm text-slate-500 mb-8">Sign in to your account using Google</p>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600 border border-red-100">
            {error}
          </div>
        )}

        {userToken ? (
          <div className="rounded-lg bg-emerald-50 p-4 text-emerald-800 border border-emerald-100">
            <p className="font-medium">🎉 Successfully authenticated!</p>
            <code className="mt-2 block rounded bg-emerald-900/5 p-1 text-xs font-mono text-emerald-700 break-all">
              Token: {userToken.substring(0, 20)}...
            </code>
          </div>
        ) : (
          <button 
            onClick={handleGoogleLogin} 
            disabled={loading} 
            className="inline-flex w-full items-center justify-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <span className="text-slate-500 animate-pulse">Connecting to backend...</span>
            ) : (
              <>
                <svg className="h-5 w-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v3.92h6.69c-.29 1.5-1.14 2.77-2.4 3.63v3.02h3.88c2.27-2.09 3.57-5.17 3.57-8.5z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.74-2.11-6.68-4.96H1.21v3.11C3.18 21.88 7.39 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.32 14.27c-.24-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.62H1.21C.44 8.17 0 9.91 0 11.75c0 1.84.44 3.58 1.21 5.13l4.11-3.11z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.93 1.19 15.22 0 12 0 7.39 0 3.18 2.12 1.21 5.62l4.11 3.11c.94-2.85 3.57-4.98 6.68-4.98z"/>
                </svg>
                Continue with Google
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};

export default GoogleLogin;