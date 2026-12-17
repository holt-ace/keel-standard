import React, { useState, useEffect } from 'react';
import { MapPin, Compass, Phone, Mail, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { useBooking } from './BookingContext';

export default function Standard() {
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
              <Link to="/standard" className={`text-sm font-medium transition-colors ${location.pathname === '/standard' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Standard</Link>
              <Link to="/profile" className={`text-sm font-medium transition-colors ${location.pathname === '/profile' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Profile</Link>
            </div>
            <button 
              onClick={openBookingModal}
              className="inline-flex items-center justify-center px-4 md:px-6 py-2 md:py-2.5 text-xs md:text-sm font-semibold tracking-wide uppercase bg-standard-gold text-admiralty-blue hover:bg-yellow-400 transition-colors duration-300 rounded-sm shadow-sm shrink-0"
            >
              <span className="hidden sm:inline">Book Captain Holt</span>
              <span className="sm:hidden">Book</span>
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
                  <Link 
                    to="/standard" 
                    className={`block text-lg font-medium transition-colors ${location.pathname === '/standard' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Standard
                  </Link>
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
      <section className="pt-32 pb-16 md:pt-40 md:pb-24 bg-admiralty-blue text-hull-white">
        <div className="max-w-4xl mx-auto px-5 md:px-6 text-center">
          <h1 className="font-serif text-3xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
            The Keel Standard
          </h1>
          <p className="text-standard-gold font-medium tracking-widest uppercase text-sm md:text-base mb-4">
            A sturdy approach to marine asset solutions and yacht delivery
          </p>
        </div>
      </section>

      {/* CONTENT */}
      <section className="py-16 md:py-24 bg-hull-white">
        <div className="max-w-3xl mx-auto px-5 md:px-6">
          
          <div className="mb-12">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue mb-4 flex items-center">
              <span className="w-8 h-[2px] bg-standard-gold mr-4"></span>
              1.0 Executive Summary
            </h2>
            <p className="text-steel-grey text-lg leading-relaxed mb-4">
              This document outlines the operational framework and strategic philosophy of Keel Standard Maritime LLC. The current marine delivery and contract crewing market is frequently characterized by a lack of accountability and unclear vetting protocols. These factors create significant friction and financial risk for owners of high-value marine assets.
            </p>
            <p className="text-steel-grey text-lg leading-relaxed">
              Keel Standard Maritime was founded to introduce a rigorous operational standard to address these inefficiencies. By integrating heavy-weather seamanship with vessel systems self-reliance and transparent daily reporting, Keel Standard establishes a new benchmark for accountability. Our ultimate objective is to serve as the industry’s definitive, direct solution for secure marine deliveries, relief crewing, and premium maritime experiences on the West Coast and beyond.
            </p>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue mb-4 flex items-center">
              <span className="w-8 h-[2px] bg-standard-gold mr-4"></span>
              2.0 Market Analysis: A Structural Failure in Vessel Stewardship
            </h2>
            <p className="text-steel-grey text-lg leading-relaxed mb-4">
              The relocation and management of third-party marine assets constitutes a high-value, high-liability market. However, its efficiency is severely constrained by a fundamental industry failure: the wide gap between a captain's ability to navigate and their capacity for vessel stewardship.
            </p>
            <p className="text-steel-grey text-lg leading-relaxed mb-6">
              This failure manifests in several critical ways:
            </p>
            <ul className="space-y-6 text-steel-grey text-lg list-none pl-0">
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">Information Asymmetry:</strong> Asset owners lack reliable means to assess a delivery captain’s ability to handle high-pressure emergencies.</span>
              </li>
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">Insular Networks:</strong> To mitigate risk, clients frequently rely on word-of-mouth marina networks or broker-preferred lists. This creates an echo chamber where asset owners often settle for available “good enough” operators rather than sourcing true offshore specialists, leaving their vessel vulnerable during long passages.</span>
              </li>
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">Lack of Accountability:</strong> The traditional delivery model often lacks a clear and verifiable standard of trust, exposing the asset to unnecessary wear and unforeseen risks.</span>
              </li>
            </ul>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue mb-6 flex items-center">
              <span className="w-8 h-[2px] bg-standard-gold mr-4"></span>
              3.0 The Solution: The Keel Standard Methodology
            </h2>
            <p className="text-steel-grey text-lg leading-relaxed mb-6">
              Keel Standard systematically resolves these core industry inefficiencies by operating directly under a proprietary, three-pillared methodology:
            </p>
            <div className="space-y-6">
              <div className="bg-[#F8F9FA] p-8 rounded-sm border border-gray-100 shadow-sm">
                <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-3">1. Transparent Operations</h3>
                <p className="text-steel-grey text-lg leading-relaxed">Keel Standard rejects the "black box" model of boat delivery. Clients receive detailed pre-voyage engineering audits, clearly defined route planning, and frequent updates. We transform the delivery process from a stressful waiting game into a transparent operation.</p>
              </div>
              <div className="bg-[#F8F9FA] p-8 rounded-sm border border-gray-100 shadow-sm">
                <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-3">2. Due Diligence</h3>
                <p className="text-steel-grey text-lg leading-relaxed">Keel Standard operations are backed by vessel systems expertise in marine diesel, cooling and fuel system diagnostics, 12V DC systems, and high load rigging dynamics. We mitigate catastrophic failure through continuous preventative auditing underway.</p>
              </div>
              <div className="bg-[#F8F9FA] p-8 rounded-sm border border-gray-100 shadow-sm">
                <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-3">3. Total Accountability</h3>
                <p className="text-steel-grey text-lg leading-relaxed">We view our relationship with the asset owner as a legal and moral stewardship. Operating on a strict merit-based philosophy of hands-on seamanship, our standards are not outsourced. We maintain rigorous standards regarding active USCG consortium testing, ongoing CPR/First aid training, and heavy-weather preparedness.</p>
              </div>
            </div>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue mb-4 flex items-center">
              <span className="w-8 h-[2px] bg-standard-gold mr-4"></span>
              4.0 Contractual Integrity and Risk Mitigation
            </h2>
            <p className="text-steel-grey text-lg leading-relaxed mb-6">
              Unlike typical freelance handshake agreements common in the recreational marine space, Keel Standard Maritime LLC functions as a sophisticated commercial entity safeguarding all parties involved.
            </p>
            <ul className="space-y-6 text-steel-grey text-lg list-none pl-0">
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">Structural Accountability:</strong> Deliveries and charter operations are bound by comprehensive Vessel Operation Agreements. These clearly define liability parameters, expense caps, wear-and-tear expectations, and strict parameters for operations before the vessel ever drops its lines.</span>
              </li>
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">Liability Mitigation:</strong> Keel Standard radically reduces risk likelihood before departure by implementing our stringent Pre-Departure Systems Checklist. Should the vessel’s safety be structurally compromised prior to leaving the dock, the standard is clear: we diagnose it, coordinate repairs, or do not sail. This philosophy of preventative risk-mitigation dramatically reduces in-transit disputes and liability claims.</span>
              </li>
            </ul>
          </div>

          <div className="mb-12">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue mb-4 flex items-center">
              <span className="w-8 h-[2px] bg-standard-gold mr-4"></span>
              5.0 Strategic Horizon
            </h2>
            <p className="text-steel-grey text-lg leading-relaxed mb-6">
              A foundational principle of Keel Standard Maritime is deliberate, reputation-driven scaling.
            </p>
            <ul className="space-y-6 text-steel-grey text-lg list-none pl-0 mb-10">
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">The Technical Edge:</strong> While the current market relies on disparate services, Keel Standard aims to act as a hyper-competent Swiss Army Knife for the asset owner. With capabilities spanning high-stress coastal transit to underway troubleshooting and minor underwater hull maintenance.</span>
              </li>
              <li className="flex items-start">
                <span className="text-standard-gold mr-4 mt-1 text-xl">•</span>
                <span><strong className="text-admiralty-blue font-semibold">Expansion:</strong> Keel Standard Maritime is positioned to initially dominate the high-trust boutique delivery market. Having established a flawless reputation with West Coast owners and brokers, Phase II of this initiative will parlay this earned capital into fleet acquisition; translating our unrivaled safety and capability standards into specialized, luxury day-charters, local training, and customizable scuba expeditions.</span>
              </li>
            </ul>
            
            <div className="border-l-4 border-standard-gold pl-6 py-4 bg-[#F8F9FA] rounded-r-sm">
              <p className="text-xl md:text-2xl font-serif text-admiralty-blue italic leading-relaxed">
                "The objective remains singular: we establish market dominance not through aggressive marketing, but through a demonstrably superior standard of maritime practice."
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-admiralty-blue text-steel-grey py-16 border-t border-white/10">
        <div className="max-w-5xl mx-auto px-5 md:px-6">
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
