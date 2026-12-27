import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { GuestTablePage } from '../features/guest-access/pages/GuestTablePage.tsx';
import { PublicRootPage } from '../features/public-site/pages/PublicRootPage.tsx';
import { GuestProviders } from './providers.tsx';

export default function App() {
  return (
    <GuestProviders>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicRootPage />} />
          <Route path="/guest/table/:qrId" element={<GuestTablePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </GuestProviders>
  );
}
