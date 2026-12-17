import React, { useState, useRef, useEffect } from 'react';
import { CheckCircle, ChevronRight, ChevronLeft, Compass, Download, LifeBuoy, Mail, MapPin, Phone, Sailboat, ShieldCheck, ShipWheel, Users, Wrench, Upload, X, FileText, Menu, Anchor } from 'lucide-react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { collection, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from './firebase';
import { useBooking } from './BookingContext';

export default function Home() {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY,[0, 1000], [0, 400]);
  const location = useLocation();

  const [isAdmin, setIsAdmin] = useState(false);
  const { openBookingModal } = useBooking();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user && user.email === 'ace@keelstandard.com') {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
    });

    return () => {
      unsubscribeAuth();
    };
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
        <div className="max-w-7xl mx-auto px-6 md:px-8 h-16 md:h-20 flex items-center justify-between">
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

      {/* SECTION 1: THE HERO */}
      <section className="relative bg-admiralty-blue text-hull-white overflow-hidden min-h-[90vh] flex items-center pt-20">
        {/* Parallax Background Image */}
        <motion.div 
          style={{ y }}
          className="absolute -inset-[50px] md:-inset-[200px] bg-[url('https://images.unsplash.com/photo-1534447677768-be436bb09401?q=80&w=2094&auto=format&fit=crop')] bg-cover bg-[position:85%_center] md:bg-center opacity-40"
        ></motion.div>
        
        {/* Gradient Overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-admiralty-blue/60 via-admiralty-blue/40 to-admiralty-blue"></div>
        
        <div className="relative max-w-5xl mx-auto px-6 sm:px-8 md:px-12 py-24 md:py-32 flex flex-col items-center text-center w-full">
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="mb-8 p-4 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm"
          >
            <img src="/KeelStandardMarkGold.png" alt="Keel Standard Maritime LLC - Luxury Vessel Relocation" className="w-12 h-12 object-contain" />
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="font-serif text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-semibold tracking-tight mb-6 max-w-4xl leading-tight"
          >
            Professional Vessel Relocation & Charter Operations
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="text-standard-gold font-medium tracking-widest uppercase text-sm md:text-base mb-4"
          >
            USCG Licensed Master Captain Services for Owners and Brokers
          </motion.p>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8"
          >
            <button 
              onClick={() => openBookingModal('selection')}
              className="inline-flex items-center justify-center px-8 py-4 text-sm font-semibold tracking-wide uppercase bg-standard-gold text-admiralty-blue hover:bg-yellow-400 transition-colors duration-300 rounded-sm w-full sm:w-auto"
            >
              Get an Estimate
              <ChevronRight className="ml-2 w-4 h-4" />
            </button>
            <Link 
              to="/profile"
              className="inline-flex items-center justify-center px-8 py-4 text-sm font-semibold tracking-wide uppercase border-2 border-white/20 text-hull-white hover:bg-white/10 transition-colors duration-300 rounded-sm w-full sm:w-auto"
            >
              View Captain's Profile
            </Link>
          </motion.div>
        </div>
      </section>

      {/* SECTION 3: LOCAL & TRUSTWORTHY (CTA) */}
      <section className="py-20 md:py-32 bg-[#F8F9FA]">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 md:px-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <ShieldCheck className="w-16 h-16 text-standard-gold mx-auto mb-8" />
            <h2 className="font-serif text-3xl md:text-4xl font-bold mb-8 text-admiralty-blue">
              A Trusted Partner for Maritime Operations
            </h2>
            <p className="text-base sm:text-lg md:text-xl text-steel-grey leading-relaxed sm:leading-loose text-left sm:text-center">
              Keel Standard provides bespoke vessel relocation and USCG-licensed contract captain services. Whether you require a Master for safe offshore trans-oceanic deliveries, complex coastal transits, or heavy weather relocations, we protect your assets and represent your brand with uncompromising professionalism.
            </p>
          </motion.div>
        </div>
      </section>

      {/* SECTION 4: CORE SERVICES */}
      <section id="services" className="py-20 md:py-32 bg-white border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 md:px-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="font-serif text-3xl md:text-4xl font-bold mb-6 text-admiralty-blue">
              Vessel Relocation & Contract Captain Services
            </h2>
            <p className="text-base sm:text-lg text-gray-600 max-w-3xl mx-auto leading-relaxed sm:leading-loose text-left sm:text-center">
              Professional maritime solutions for private boat owners, yacht brokerages, and charter fleets. We provide the reliable, USCG-licensed expertise needed to safely deliver your vessel or scale your operations.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {/* Vessel Delivery */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-[#F8F9FA] p-8 md:p-10 rounded-sm shadow-sm border-t-4 border-t-standard-gold border-x border-b border-x-gray-100 border-b-gray-100 hover:shadow-md transition-all duration-300 flex flex-col h-full"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="p-4 bg-white rounded-full shadow-sm border border-gray-100">
                  <Compass className="w-8 h-8 text-admiralty-blue" strokeWidth={1.5} />
                </div>
                <h3 className="font-serif text-2xl font-bold text-admiralty-blue">Vessel Delivery & Relocation</h3>
              </div>
              <p className="text-gray-600 text-base leading-relaxed mb-6 flex-grow">
                Dependable vessel delivery and operational support designed for private owners and yacht brokers. We handle the logistics so you can focus on your destination or your next sale.
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-standard-gold shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Safe, timely coastal and offshore vessel deliveries</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-standard-gold shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">New owner orientation and vessel familiarization</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-standard-gold shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Professional sea trials for prospective buyers</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-standard-gold shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Detailed vessel condition reporting and log keeping</span>
                </li>
              </ul>
              <button 
                onClick={() => openBookingModal('estimate')}
                className="mt-auto w-full py-3 border-2 border-admiralty-blue text-admiralty-blue font-semibold rounded-sm hover:bg-admiralty-blue hover:text-white transition-colors"
              >
                Request Delivery Estimate
              </button>
            </motion.div>
            
            {/* Charter Captain */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-[#F8F9FA] p-8 md:p-10 rounded-sm shadow-sm border-t-4 border-t-admiralty-blue border-x border-b border-x-gray-100 border-b-gray-100 hover:shadow-md transition-all duration-300 flex flex-col h-full"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="p-4 bg-white rounded-full shadow-sm border border-gray-100">
                  <Anchor className="w-8 h-8 text-admiralty-blue" strokeWidth={1.5} />
                </div>
                <h3 className="font-serif text-2xl font-bold text-admiralty-blue">Charter Fleet Operations</h3>
              </div>
              <p className="text-gray-600 text-base leading-relaxed mb-6 flex-grow">
                Seamless integration with your existing charter business. We provide the professional, guest-focused captains needed to maintain your schedule and reputation.
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-admiralty-blue shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Relief captains for peak seasons or unexpected absences</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-admiralty-blue shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Exceptional guest experiences that elevate your brand</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-admiralty-blue shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Strict adherence to USCG regulations and company safety protocols</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-admiralty-blue shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700">Impeccable vessel care and post-charter reporting</span>
                </li>
              </ul>
              <button 
                onClick={() => openBookingModal('partnership')}
                className="mt-auto w-full py-3 bg-admiralty-blue text-white font-semibold rounded-sm hover:bg-admiralty-blue/90 transition-colors"
              >
                Discuss Fleet Partnership
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 6: THE FOOTER */}
      <footer className="bg-admiralty-blue text-steel-grey py-16 border-t border-white/10">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <img src="/KeelStandardMarkGold.png" alt="Keel Standard Maritime LLC - Professional Yacht Delivery" className="w-8 h-8 object-contain" />
                <span className="font-serif text-xl font-semibold text-hull-white tracking-wide">Keel Standard Maritime LLC</span>
              </div>
              <p className="max-w-sm">
                Marine vessel solutions, commercial deliveries, and charter operations.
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
