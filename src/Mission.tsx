import React, { useState, useEffect } from 'react';
import { MapPin, Compass, Phone, Mail, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { useBooking } from './BookingContext';

export default function Mission() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { openBookingModal } = useBooking();
  const location = useLocation();

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user && user.email === 'ace@keelstandard.com') {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        console.log("Login popup closed by user.");
      } else {
        console.error("Login error:", error);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="min-h-screen bg-hull-white font-sans text-admiralty-blue selection:bg-standard-gold selection:text-admiralty-blue">
      {/* STICKY FROSTED NAVBAR */}
      <motion.nav 
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="fixed top-0 left-0 right-0 w-full z-50 transition-all duration-300 backdrop-blur-md bg-admiralty-blue/90 border-b border-white/10 shadow-sm"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 md:h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 md:gap-3">
            <img src="/KeelStandardMarkGold.png" alt="Keel Standard Maritime LLC Logo" className="w-6 h-6 md:w-8 md:h-8 object-contain" />
            <span className="font-serif text-lg md:text-xl font-semibold text-hull-white tracking-wide">The Keel Standard</span>
          </Link>
          <div className="flex items-center gap-4 md:gap-6">
            <div className="hidden md:flex items-center gap-6">
              <Link to="/" className={`text-sm font-medium transition-colors ${location.pathname === '/' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Home</Link>
              <Link to="/mission" className={`text-sm font-medium transition-colors ${location.pathname === '/mission' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Mission</Link>
              {/* <Link to="/standard" className={`text-sm font-medium transition-colors ${location.pathname === '/standard' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Standard</Link> */}
              <Link to="/profile" className={`text-sm font-medium transition-colors ${location.pathname === '/profile' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Profile</Link>
            </div>
            <button 
              onClick={() => openBookingModal('selection')}
              className="inline-flex items-center justify-center px-4 md:px-6 py-2 md:py-2.5 text-xs md:text-sm font-semibold tracking-wide uppercase bg-standard-gold text-admiralty-blue hover:bg-yellow-400 transition-colors duration-300 rounded-sm shadow-sm shrink-0"
            >
              <span className="hidden sm:inline">Get an Estimate</span>
              <span className="sm:hidden">Estimate</span>
            </button>
            <button 
              className="md:hidden text-hull-white hover:text-standard-gold transition-colors"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 top-[64px] bg-black/60 md:hidden h-[100dvh] -z-10"
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="absolute top-full left-0 right-0 bg-admiralty-blue border-b border-white/10 shadow-2xl md:hidden overflow-hidden z-20"
              >
                <div className="flex flex-col px-6 py-6 space-y-6">
                  <Link 
                    to="/" 
                    className={`block text-lg font-medium transition-colors ${location.pathname === '/' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Home
                  </Link>
                  <Link 
                    to="/mission" 
                    className={`block text-lg font-medium transition-colors ${location.pathname === '/mission' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Mission
                  </Link>
                  {/* <Link 
                    to="/standard" 
                    className={`block text-lg font-medium transition-colors ${location.pathname === '/standard' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Standard
                  </Link> */}
                  <Link 
                    to="/profile" 
                    className={`block text-lg font-medium transition-colors ${location.pathname === '/profile' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Profile
                  </Link>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </motion.nav>

      {/* HEADER */}
      <section className="pt-32 pb-16 md:pt-40 md:pb-24 bg-admiralty-blue text-hull-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <img src="https://images.unsplash.com/photo-1505228395891-9a51e7e86bf6?q=80&w=3433&auto=format&fit=crop" alt="Pacific Ocean waves - Keel Standard Maritime" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
        </div>
        <div className="max-w-4xl mx-auto px-5 md:px-6 text-center relative z-10">
          <h1 className="font-serif text-3xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
            Mission
          </h1>
          <p className="text-standard-gold font-medium tracking-widest uppercase text-sm md:text-base mb-4">
            Absolute transparency and uncompromising seamanship
          </p>
        </div>
      </section>

      {/* CONTENT */}
      <section className="py-16 md:py-24 bg-hull-white">
        <div className="max-w-3xl mx-auto px-5 md:px-6">
          
          <div className="prose prose-lg md:prose-xl prose-slate max-w-none">
            <p className="text-steel-grey text-xl leading-relaxed mb-8 font-serif italic text-center">
              "Every sailor knows the feeling. It's the quiet solitude of a pre-dawn watch, the weight of responsibility in a rising wind, and the sound of water parting at the bow. It’s a feeling of profound self-reliance."
            </p>

           

            <p className="text-steel-grey text-lg leading-relaxed mb-6">
              Keel Standard Maritime is the culmination of my experience as an owner/operator, offshore sailor, and entrepreneur. It exists to be the exact resource I would demand if I were handing over the helm of my own boat.
            </p>

            <p className="text-steel-grey text-lg leading-relaxed mb-12">
              <strong className="text-admiralty-blue">For those that require yacht delivery or need a steadfast charter captain, you have found a reliable path forward.</strong>
            </p>

            <div className="border-t border-gray-200 pt-8 mt-12">
              <p className="text-admiralty-blue text-2xl font-serif font-bold mb-2">Welcome Aboard.</p>
              <p className="text-steel-grey text-lg font-semibold">Captain Asa Holt</p>
              <p className="text-steel-grey text-md">USCG Master / Founder, Keel Standard Maritime LLC</p>
            </div>

          </div>

        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-admiralty-blue text-steel-grey py-16 border-t border-white/10">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <img src="/KeelStandardMarkGold.png" alt="Keel Standard Maritime LLC - Professional Yacht Delivery" className="w-8 h-8 object-contain" />
                <span className="font-serif text-xl font-semibold text-hull-white tracking-wide">Keel Standard Maritime LLC</span>
              </div>
              <p className="max-w-sm">
                Providing verified professional marine delivery and relief services for high-value asset owners.
              </p>
            </div>
            
            <div className="flex flex-col gap-4 md:items-end">
              <div className="flex items-center gap-3 mt-2">
                <MapPin className="w-5 h-5 text-standard-gold shrink-0" strokeWidth={1.5} />
                <span>Maritime Operations</span>
              </div>
              <div className="flex items-center gap-3">
                <Compass className="w-5 h-5 text-standard-gold shrink-0" strokeWidth={1.5} />
                <span>Available for Deployment</span>
              </div>
              <div className="flex items-center gap-3 mt-4">
                <Mail className="w-5 h-5 text-standard-gold shrink-0" strokeWidth={1.5} />
                <button onClick={() => openBookingModal('selection')} className="text-hull-white hover:text-standard-gold transition-colors py-2 md:py-0 text-left font-medium">
                  Inquire Now
                </button>
              </div>
            </div>
          </div>
          
          <div className="pt-8 border-t border-white/10 text-sm text-center md:text-left flex flex-col md:flex-row justify-between items-center gap-4">
            <p>&copy; 2026 Keel Standard Maritime LLC. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <p className="text-xs opacity-60">Verified by The Keel Standard Protocol</p>
              {isAdmin ? (
                <button onClick={handleLogout} className="text-xs opacity-60 hover:opacity-100 transition-opacity">Admin Logout</button>
              ) : (
                <button onClick={handleLogin} className="text-xs opacity-30 hover:opacity-100 transition-opacity">Admin Login</button>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
