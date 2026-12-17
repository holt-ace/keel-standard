import React, { createContext, useState, useContext, ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import BookingModal from './BookingModal';

export type BookingPath = 'selection' | 'estimate' | 'partnership' | 'inquiry' | 'credentials';

interface BookingContextType {
  openBookingModal: (path?: BookingPath) => void;
  closeBookingModal: () => void;
}

const BookingContext = createContext<BookingContextType | undefined>(undefined);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPath, setCurrentPath] = useState<BookingPath>('selection');

  const openBookingModal = (path: BookingPath = 'selection') => {
    setCurrentPath(path);
    setIsOpen(true);
  };
  const closeBookingModal = () => setIsOpen(false);

  return (
    <BookingContext.Provider value={{ openBookingModal, closeBookingModal }}>
      {children}
      <AnimatePresence>
        {isOpen && <BookingModal isOpen={isOpen} onClose={closeBookingModal} initialPath={currentPath} />}
      </AnimatePresence>
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const context = useContext(BookingContext);
  if (context === undefined) {
    throw new Error('useBooking must be used within a BookingProvider');
  }
  return context;
}
