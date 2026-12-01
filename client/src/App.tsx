import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import BoardPage from './pages/BoardPage';
import Boards from './pages/Boards';

function NotFound() {
  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <p className="font-display text-7xl font-extrabold">404</p>
      <Link to="/" className="mt-6 inline-block font-semibold underline">
        Back to boards
      </Link>
    </div>
  );
}

export default function App() {
  return (
    // HashRouter keeps deep links working on static hosts like GitHub Pages.
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Boards />} />
          <Route path="board/:id" element={<BoardPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
