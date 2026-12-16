import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom';
import { Message } from './components/Feedback';
import { Layout } from './components/Layout';
import { About } from './pages/About';
import { Assistant } from './pages/Assistant';
import { FacilityDetail } from './pages/FacilityDetail';
import { Home } from './pages/Home';
import { Privacy, Terms } from './pages/Legal';
import { Results } from './pages/Results';
import { Saved } from './pages/Saved';
import { AppStateProvider } from './state/AppState';
import { ThemeProvider } from './state/Theme';

const notFound = (
  <div className="wrap section">
    <Message title="Halaman tidak ditemukan">
      <Link to="/" className="button button-primary">Ke beranda</Link>
    </Message>
  </div>
);

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/cari', element: <Results /> },
      { path: '/rumah-sakit/:id', element: <FacilityDetail /> },
      { path: '/asisten', element: <Assistant /> },
      { path: '/tersimpan', element: <Saved /> },
      { path: '/tentang', element: <About /> },
      { path: '/privasi', element: <Privacy /> },
      { path: '/ketentuan', element: <Terms /> },
      { path: '*', element: notFound },
    ],
  },
]);

export function App() {
  return (
    <ThemeProvider>
      <AppStateProvider>
        <RouterProvider router={router} />
      </AppStateProvider>
    </ThemeProvider>
  );
}
