import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './Home';
// import Standard from './Standard';
import Mission from './Mission';
import Profile from './Profile';
import { BookingProvider } from './BookingContext';

export default function App() {
  return (
    <BookingProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          {/* <Route path="/standard" element={<Standard />} /> */}
          <Route path="/mission" element={<Mission />} />
          <Route path="/profile" element={<Profile />} />
        </Routes>
      </BrowserRouter>
    </BookingProvider>
  );
}
