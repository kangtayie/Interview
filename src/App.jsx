import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import StepIndicator from './components/StepIndicator.jsx';
import Home from './pages/Home.jsx';
import Setup from './pages/Setup.jsx';
import Questions from './pages/Questions.jsx';
import Interview from './pages/Interview.jsx';
import Result from './pages/Result.jsx';

export default function App() {
  const { pathname } = useLocation();
  const showSteps = pathname !== '/';

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">AI</span> 모의면접
        </Link>
        {showSteps && <StepIndicator pathname={pathname} />}
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/setup" element={<Setup />} />
          <Route path="/questions" element={<Questions />} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/result" element={<Result />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
