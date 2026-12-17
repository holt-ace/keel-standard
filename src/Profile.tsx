import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import {
  Anchor,
  Upload,
  X,
  FileText,
  ShieldCheck,
  LogOut,
  LogIn,
  CheckCircle,
  ZoomIn,
  ChevronUp,
  ChevronDown,
  Menu,
  MapPin,
  Compass,
  Phone,
  Mail,
  ExternalLink,
} from "lucide-react";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  query,
  orderBy,
  updateDoc,
} from "firebase/firestore";
import {
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { db, auth } from "./firebase";
import { useBooking } from "./BookingContext";

const GlobeTravelIcon = ({
  className,
  strokeWidth = 1.5,
}: {
  className?: string;
  strokeWidth?: number;
}) => (
  <svg
    className={className}
    strokeWidth={strokeWidth}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <g opacity="0.35">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      <path d="M2 12h20" />
    </g>
    <path
      d="M2 14c5-8 13-8 18-3"
      strokeDasharray="4 4"
      strokeWidth={Number(strokeWidth) + 0.5}
    />
    <circle cx="20" cy="11" r="2" fill="currentColor" stroke="none" />
  </svg>
);

const ShipWaterIcon = ({
  className,
  strokeWidth = 1.5,
}: {
  className?: string;
  strokeWidth?: number;
}) => (
  <svg
    className={className}
    strokeWidth={strokeWidth}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M2 18c1.33 0 2.67-2 4-2s2.67 2 4 2 2.67-2 4-2 2.67 2 4 2 2.67-2 4-2" />
    <path d="M3 17h15a3 3 0 0 0 2.5-1.3l1.5-2.7H4L3 17z" />
    <path d="M6 13h9a2 2 0 0 0 1.7-1l1.3-3H8L6 13z" />
    <path d="M10 9V6" />
    <path d="M13 9V5l3 1.5" />
    <path d="M9 11h5" />
  </svg>
);

const DiveFlagIcon = ({
  className,
  strokeWidth = 1.5,
}: {
  className?: string;
  strokeWidth?: number;
}) => (
  <svg
    className={className}
    strokeWidth={strokeWidth}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 4h16v12H4z" />
    <path d="M4 4l16 12" />
    <path d="M4 22V2" />
  </svg>
);

enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const getGridSpan = (name: string) => {
  const lowerName = name.toLowerCase();
  if (
    lowerName.includes("merchant") ||
    lowerName.includes("mmc") ||
    lowerName.includes("mariner")
  ) {
    return "md:col-span-2 md:row-span-2";
  }
  if (lowerName.includes("twic") || lowerName.includes("transportation")) {
    return "md:col-span-1 md:row-span-2";
  }
  return "md:col-span-1 md:row-span-1";
};

export default function Profile() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { openBookingModal } = useBooking();
  const [credentials, setCredentials] = useState<
    { id: string; name: string; data: string; type: string }[]
  >([]);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedCredential, setSelectedCredential] = useState<{
    id: string;
    name: string;
    data: string;
    type: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profileImages, setProfileImages] = useState<
    { id: string; data: string }[]
  >([]);
  const [isUploadingProfile, setIsUploadingProfile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const profileInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace("#", "");
      const element = document.getElementById(id);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user && user.email === "ace@keelstandard.com") {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
    });

    const unsubscribeDb = onSnapshot(
      collection(db, "credentials"),
      (snapshot) => {
        const creds: any[] = [];
        snapshot.forEach((doc) => {
          creds.push({ id: doc.id, ...doc.data() });
        });
        setCredentials(creds);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "credentials");
      },
    );

    const qProfile = query(collection(db, "profile_images"));
    const unsubscribeProfile = onSnapshot(
      qProfile,
      (snapshot) => {
        const imgs: any[] = [];
        snapshot.forEach((doc) => {
          imgs.push({ id: doc.id, ...doc.data() });
        });

        // Sort in memory: order first, then uploadedAt descending
        imgs.sort((a, b) => {
          const orderA =
            a.order !== undefined ? a.order : Number.MAX_SAFE_INTEGER;
          const orderB =
            b.order !== undefined ? b.order : Number.MAX_SAFE_INTEGER;
          if (orderA !== orderB) return orderA - orderB;

          const timeA = a.uploadedAt?.toMillis() || 0;
          const timeB = b.uploadedAt?.toMillis() || 0;
          return timeB - timeA;
        });

        setProfileImages(imgs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "profile_images");
      },
    );

    return () => {
      unsubscribeAuth();
      unsubscribeDb();
      unsubscribeProfile();
    };
  }, []);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code === "auth/popup-closed-by-user") {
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

  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 1200;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.7));
        };
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    if (e.target.files && e.target.files.length > 0) {
      setIsUploading(true);
      try {
        for (let i = 0; i < e.target.files.length; i++) {
          const file = e.target.files[i];
          let base64Data = "";

          if (file.type.startsWith("image/")) {
            base64Data = await compressImage(file);
          } else {
            const reader = new FileReader();
            const base64Promise = new Promise<string>((resolve, reject) => {
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = (error) => reject(error);
            });
            reader.readAsDataURL(file);
            base64Data = await base64Promise;
          }

          if (base64Data.length > 1000000) {
            setUploadError(
              `File ${file.name} is too large even after compression. Please upload a file smaller than 700KB.`,
            );
            continue;
          }

          await addDoc(collection(db, "credentials"), {
            name: file.name || "Unknown",
            type: file.type || "application/octet-stream",
            data: base64Data,
            uploadedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        setUploadError(
          "Failed to upload credential. The file might be too large or invalid.",
        );
        handleFirestoreError(error, OperationType.CREATE, "credentials");
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    }
  };

  const removeCredential = async (id: string) => {
    try {
      await deleteDoc(doc(db, "credentials", id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `credentials/${id}`);
    }
  };

  const handleProfileImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setUploadError(null);
    if (e.target.files && e.target.files.length > 0) {
      setIsUploadingProfile(true);
      try {
        for (let i = 0; i < e.target.files.length; i++) {
          const file = e.target.files[i];
          const base64Data = await compressImage(file);
          await addDoc(collection(db, "profile_images"), {
            data: base64Data,
            uploadedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        setUploadError(
          "Failed to upload profile image. The file might be too large or invalid.",
        );
        handleFirestoreError(error, OperationType.CREATE, "profile_images");
      } finally {
        setIsUploadingProfile(false);
        if (profileInputRef.current) profileInputRef.current.value = "";
      }
    }
  };

  const removeProfileImage = async (id: string) => {
    try {
      await deleteDoc(doc(db, "profile_images", id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `profile_images/${id}`);
    }
  };

  const moveProfileImage = async (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === profileImages.length - 1) return;

    const newIndex = direction === "up" ? index - 1 : index + 1;
    const currentImage = profileImages[index];
    const targetImage = profileImages[newIndex];

    try {
      const updates = [];

      // Assign baseline order to all if any are missing
      const needsBaseline = profileImages.some(
        (img) => (img as any).order === undefined,
      );
      if (needsBaseline) {
        for (let i = 0; i < profileImages.length; i++) {
          if (i !== index && i !== newIndex) {
            updates.push(
              updateDoc(doc(db, "profile_images", profileImages[i].id), {
                order: i,
              }),
            );
          }
        }
      }

      // Swap the two
      updates.push(
        updateDoc(doc(db, "profile_images", currentImage.id), {
          order: newIndex,
        }),
      );
      updates.push(
        updateDoc(doc(db, "profile_images", targetImage.id), { order: index }),
      );

      await Promise.all(updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "profile_images");
    }
  };

  return (
    <div className="min-h-screen bg-hull-white font-sans text-admiralty-blue">
      {/* NAVBAR */}
      <nav className="fixed top-0 left-0 right-0 w-full z-50 transition-all duration-300 backdrop-blur-md bg-admiralty-blue/90 border-b border-white/10 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 md:px-8 h-16 md:h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 md:gap-3">
            <img
              src="/KeelStandardMarkGold.png"
              alt="Keel Standard Maritime LLC Logo"
              className="w-6 h-6 md:w-8 md:h-8 object-contain"
            />
            <span className="font-serif text-lg md:text-xl font-semibold text-hull-white tracking-wide">
              The Keel Standard
            </span>
          </Link>
          <div className="flex items-center gap-4 md:gap-6">
            <div className="hidden md:flex items-center gap-6">
              <Link
                to="/"
                className={`text-sm font-medium transition-colors ${location.pathname === "/" ? "text-standard-gold" : "text-hull-white hover:text-standard-gold"}`}
              >
                Home
              </Link>
              <Link
                to="/mission"
                className={`text-sm font-medium transition-colors ${location.pathname === "/mission" ? "text-standard-gold" : "text-hull-white hover:text-standard-gold"}`}
              >
                Mission
              </Link>
              {/* <Link to="/standard" className={`text-sm font-medium transition-colors ${location.pathname === '/standard' ? 'text-standard-gold' : 'text-hull-white hover:text-standard-gold'}`}>Standard</Link> */}
              <Link
                to="/profile"
                className={`text-sm font-medium transition-colors ${location.pathname === "/profile" ? "text-standard-gold" : "text-hull-white hover:text-standard-gold"}`}
              >
                Profile
              </Link>
            </div>
            <button
              onClick={() => openBookingModal("selection")}
              className="inline-flex items-center justify-center px-4 md:px-6 py-2 md:py-2.5 text-xs md:text-sm font-semibold tracking-wide uppercase bg-standard-gold text-admiralty-blue hover:bg-yellow-400 transition-colors duration-300 rounded-sm shadow-sm shrink-0"
            >
              <span className="hidden sm:inline">Get an Estimate</span>
              <span className="sm:hidden">Estimate</span>
            </button>
            <button
              className="md:hidden text-hull-white hover:text-standard-gold transition-colors"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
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
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="absolute top-full left-0 right-0 bg-admiralty-blue border-b border-white/10 shadow-2xl md:hidden overflow-hidden z-20"
              >
                <div className="flex flex-col px-6 py-6 space-y-6">
                  <Link
                    to="/"
                    className={`block text-lg font-medium transition-colors ${location.pathname === "/" ? "text-standard-gold" : "text-hull-white hover:text-standard-gold"}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Home
                  </Link>
                  <Link
                    to="/mission"
                    className={`block text-lg font-medium transition-colors ${location.pathname === "/mission" ? "text-standard-gold" : "text-hull-white hover:text-standard-gold"}`}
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
                    className={`block text-lg font-medium transition-colors ${location.pathname === "/profile" ? "text-standard-gold" : "text-hull-white hover:text-standard-gold"}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Profile
                  </Link>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </nav>

      {/* HEADER */}
      <section className="pt-32 pb-16 md:pt-40 md:pb-24 bg-admiralty-blue text-hull-white">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 md:px-12 text-center">
          <h1 className="font-serif text-3xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
            Captain Holt
          </h1>
          <p className="text-standard-gold font-medium tracking-widest uppercase text-sm md:text-base mb-4">
            Professional background and verified maritime documentation
          </p>
        </div>
      </section>

      {/* SECTION 2: THE STAT BAR */}
      <section className="bg-gradient-to-b from-white to-gray-50 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 md:px-12 py-16 md:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-0">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="flex flex-col items-center text-center px-6 md:border-r border-gray-200 last:border-0"
            >
              <ShipWaterIcon
                className="w-8 h-8 text-standard-gold mb-4"
                strokeWidth={1.5}
              />
              <span className="font-serif text-3xl md:text-4xl font-bold text-admiralty-blue mb-2">
                USCG Master
              </span>
              <span className="text-xs md:text-sm font-medium text-steel-grey uppercase tracking-wider">
                25 Ton
              </span>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="flex flex-col items-center text-center px-6 md:border-r border-gray-200 last:border-0"
            >
              <ShieldCheck
                className="w-8 h-8 text-standard-gold mb-4"
                strokeWidth={1.5}
              />
              <span className="font-serif text-3xl md:text-4xl font-bold text-admiralty-blue mb-2">
                Certified
              </span>
              <span className="text-xs md:text-sm font-medium text-steel-grey uppercase tracking-wider">
                TWIC / CPR / First Aid
              </span>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
              className="flex flex-col items-center text-center px-6 md:border-r border-gray-200 last:border-0"
            >
              <ShipWaterIcon
                className="w-8 h-8 text-standard-gold mb-4"
                strokeWidth={1.5}
              />
              <span className="font-serif text-3xl md:text-4xl font-bold text-admiralty-blue mb-2">
                USCG OUPV
              </span>
              <span className="text-xs md:text-sm font-medium text-steel-grey uppercase tracking-wider">
                100 Ton
              </span>
            </motion.div>
          </div>
        </div>
      </section>

      {/* THE COMMANDER'S BRIEF */}
      <section className="py-20 md:py-32 bg-[#F8F9FA]">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 md:px-12">
          <div className="flex flex-col md:flex-row gap-16 md:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="md:w-1/3 shrink-0 w-full flex flex-col"
            >
              <div className="relative mb-12 md:mb-0 w-full flex-1 min-h-[500px] md:min-h-0">
                <div className="w-full h-full">
                  {profileImages.length === 0 ? (
                    <div className="w-full h-full bg-gray-200 animate-pulse rounded-sm overflow-hidden shadow-lg border border-black/5">
                      <div className="absolute inset-0 ring-1 ring-inset ring-black/10"></div>
                    </div>
                  ) : (
                    <div className="w-full h-full relative bg-gray-200 rounded-sm shadow-sm group overflow-hidden">
                      <motion.img
                        src={profileImages[0].data}
                        alt="Captain Asa Holt"
                        className="object-cover w-full h-full transition-all duration-700 lg:group-hover:scale-105 lg:grayscale lg:group-hover:grayscale-0"
                        viewport={{ once: false, margin: "-20% 0px -20% 0px" }}
                      />
                      <div className="absolute inset-0 ring-1 ring-inset ring-black/10 pointer-events-none rounded-sm"></div>

                      {isAdmin && (
                        <div className="absolute top-2 right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-50">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeProfileImage(profileImages[0].id);
                            }}
                            className="bg-red-500/80 hover:bg-red-600 text-white p-1.5 rounded-full shadow-sm"
                            title="Remove Photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Floating Badge */}
                <div className="absolute -bottom-4 -right-4 md:-right-6 bg-admiralty-blue text-standard-gold p-3 rounded-full shadow-xl border-4 border-white z-[70] flex flex-col items-center justify-center w-20 h-20 md:w-24 md:h-24 transform hover:rotate-12 transition-transform duration-500">
                  <img
                    src="/KeelStandardMarkGold.png"
                    alt="Keel Standard Maritime LLC Logo"
                    className="w-5 h-5 md:w-6 md:h-6 mb-1 object-contain"
                  />
                  <span className="text-[8px] md:text-[9px] font-bold uppercase tracking-wider text-center leading-tight">
                    Your
                    <br />
                    Skipper
                  </span>
                </div>

                {/* Admin Upload Control */}
                {isAdmin && (
                  <div className="mt-10 flex flex-col items-center">
                    <button
                      onClick={() => profileInputRef.current?.click()}
                      disabled={isUploadingProfile}
                      className="flex items-center gap-2 bg-white border border-gray-200 text-admiralty-blue px-4 py-2 rounded-full shadow-sm hover:border-standard-gold transition-colors text-xs font-semibold uppercase tracking-wider"
                    >
                      <Upload className="w-4 h-4" />
                      {isUploadingProfile
                        ? "Uploading..."
                        : "Add Photo to Mosaic"}
                    </button>
                    {uploadError && (
                      <div className="mt-2 text-red-500 text-xs text-center max-w-xs">
                        {uploadError}
                      </div>
                    )}
                    <input
                      type="file"
                      ref={profileInputRef}
                      onChange={handleProfileImageUpload}
                      className="hidden"
                      accept="image/*"
                      multiple
                    />
                  </div>
                )}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="md:w-2/3 flex flex-col"
            >
              <h2 className="font-serif text-3xl md:text-4xl font-bold mb-8 text-admiralty-blue flex items-center">
                <span className="w-12 h-[2px] bg-standard-gold mr-4"></span>
                Captain Asa Holt
              </h2>

              <div className="space-y-6 text-steel-grey flex-1">
                <p className="text-base md:text-lg font-light leading-relaxed sm:leading-loose text-left">
                  My approach to the water is rooted in hands-on seamanship. My foundation was built in demanding, real-world environments.
                  Out on the ocean, conditions change without warning. I know
                  firsthand what it takes to adapt and keep a vessel moving
                  safely.
                </p>

                <div className="relative p-6 md:p-8 mt-10 bg-white border border-gray-100 shadow-sm rounded-sm">
                  <div className="absolute top-0 left-0 w-1 h-full bg-standard-gold"></div>
                  <Anchor className="absolute top-4 right-4 w-12 h-12 text-gray-50 opacity-50 pointer-events-none" />
                  <p className="text-base md:text-lg italic text-admiralty-blue leading-relaxed sm:leading-loose relative z-10 text-left">
                    "Handing over the helm requires a lot of trust. When you
                    work with me you aren't just hiring a delivery skipper.
                    You're getting someone who will treat your vessel with the
                    exact same respect and care that you do."
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* TECHNICAL QUALIFICATIONS */}
      <section className="py-20 md:py-32 bg-white border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 md:px-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="flex flex-col md:flex-row justify-between items-start md:items-end mb-16 gap-6"
          >
            <div>
              <h2 className="font-serif text-4xl md:text-5xl font-bold text-admiralty-blue mb-4">
                Core Competencies
              </h2>
              <p className="text-steel-grey text-base md:text-lg max-w-2xl">
                Verified technical skills, systems proficiencies, and maritime
                certifications.
              </p>
            </div>
          </motion.div>

          <div className="w-full">
            <div className="w-full">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="bg-[#F8F9FA] p-8 md:p-12 rounded-sm border border-gray-100"
              >
                <h3 className="text-2xl font-serif font-bold text-admiralty-blue mb-8 flex items-center">
                  <span className="w-6 h-[1px] bg-standard-gold mr-3"></span>
                  Technical Skills
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-10 text-steel-grey">
                  <div>
                    <strong className="text-sm font-semibold text-admiralty-blue uppercase tracking-wider block mb-4">
                      Navigation & Passagemaking
                    </strong>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Blue Water Routing
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Weather Routing
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Squall Tactics
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Power Management
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Offshore Provisioning
                      </span>
                    </div>
                  </div>
                  <div>
                    <strong className="text-sm font-semibold text-admiralty-blue uppercase tracking-wider block mb-4">
                      Mechanical & Electrical
                    </strong>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Diesel Troubleshooting
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Fuel & Cooling Systems
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        12V/24V Marine Electrical
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Solar & Hydro Power
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Watermaker Maintenance
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Offshore Comms
                      </span>
                    </div>
                  </div>
                  <div>
                    <strong className="text-sm font-semibold text-admiralty-blue uppercase tracking-wider block mb-4">
                      Seamanship & Handling
                    </strong>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Heavy Weather Sailing
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Solo Watchkeeping
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Sail Trim & Balance
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Anchoring & Ground Tackle
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Windvane Navigation
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Close-Quarters Maneuvering
                      </span>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-steel-grey shadow-sm hover:border-standard-gold transition-colors">
                        Jury Rigging
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* CREDENTIALS GALLERY */}
      <section
        id="verified-documentation"
        className="py-16 bg-[#F8F9FA] border-t border-gray-200 min-h-[50vh]"
      >
        <div className="max-w-7xl mx-auto px-6 sm:px-8 md:px-12">
          <div className="text-center mb-12">
            <h2 className="font-serif text-3xl font-bold text-admiralty-blue mb-4">
              Verified Documentation
            </h2>
            <p className="text-steel-grey">
              Official licenses, medical certificates, and credentials.
            </p>
          </div>

          {isAdmin && (
            <div className="mb-12 bg-white p-8 rounded-md border border-gray-200 text-center shadow-sm flex flex-col items-center">
              <h2 className="text-xl font-serif font-bold text-admiralty-blue mb-4">
                Manage Credentials
              </h2>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                multiple
                accept="image/*,application/pdf"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold tracking-wide uppercase border-2 border-admiralty-blue text-admiralty-blue hover:bg-admiralty-blue hover:text-hull-white transition-colors duration-300 rounded-sm disabled:opacity-50"
              >
                <Upload className="mr-2 w-4 h-4" />
                {isUploading ? "Uploading..." : "Upload New Credential"}
              </button>
              {uploadError && (
                <div className="mt-4 text-red-500 text-sm text-center max-w-md">
                  {uploadError}
                </div>
              )}
            </div>
          )}

          {credentials.length === 0 ? (
            <div className="text-center py-12 text-steel-grey">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>No credentials uploaded yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 auto-rows-[250px] grid-flow-row-dense">
              {credentials.map((cred) => (
                <motion.div
                  key={cred.id}
                  whileHover={{ y: -5 }}
                  className={`bg-white rounded-md shadow-md border border-gray-100 overflow-hidden flex flex-col cursor-pointer group ${getGridSpan(cred.name)}`}
                  onClick={() => setSelectedCredential(cred)}
                >
                  <div className="bg-gray-100 flex items-center justify-center overflow-hidden relative flex-1">
                    {cred.type.startsWith("image/") ? (
                      <motion.img
                        src={cred.data}
                        alt={cred.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-all duration-500 lg:group-hover:scale-105 lg:grayscale lg:group-hover:grayscale-0"
                        viewport={{ once: false, margin: "-10% 0px -10% 0px" }}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center py-16 w-full bg-red-50/30">
                        <div className="p-4 bg-red-100 rounded-full mb-3 lg:group-hover:scale-110 transition-transform duration-300">
                          <FileText className="w-10 h-10 text-red-600" />
                        </div>
                        <span className="text-xs font-bold tracking-wider uppercase text-red-800">
                          PDF Document
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-admiralty-blue/80 opacity-0 lg:group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-4 text-center hidden lg:flex">
                      <ZoomIn className="w-8 h-8 text-standard-gold mb-3 transform scale-50 lg:group-hover:scale-100 transition-transform duration-300" />
                      <h3 className="font-serif font-bold text-white mb-4">
                        {cred.name}
                      </h3>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCredential(cred);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-standard-gold text-admiralty-blue text-sm font-semibold rounded-sm hover:bg-white transition-colors"
                      >
                        <ZoomIn className="w-4 h-4" />
                        View Full Size
                      </button>
                    </div>
                  </div>
                  <div className="p-4 flex justify-between items-center bg-white border-t border-gray-100 shrink-0">
                    <h3 className="font-semibold text-sm truncate pr-4 text-admiralty-blue">
                      {cred.name}
                    </h3>
                    {isAdmin && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCredential(cred.id);
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors shrink-0"
                        title="Delete Credential"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-admiralty-blue text-steel-grey py-16 border-t border-white/10">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <img
                  src="/KeelStandardMarkGold.png"
                  alt="Keel Standard Maritime LLC - Professional Yacht Delivery"
                  className="w-8 h-8 object-contain"
                />
                <span className="font-serif text-xl font-semibold text-hull-white tracking-wide">
                  Keel Standard Maritime LLC
                </span>
              </div>
              <p className="max-w-sm">
                Professional marine vessel solutions for high-value asset
                owners.
              </p>
            </div>

            <div className="flex flex-col gap-4 md:items-end">
              <div className="flex items-center gap-3 mt-2">
                <MapPin
                  className="w-5 h-5 text-standard-gold shrink-0"
                  strokeWidth={1.5}
                />
                <span>Maritime Operations</span>
              </div>
              <div className="flex items-center gap-3">
                <Compass
                  className="w-5 h-5 text-standard-gold shrink-0"
                  strokeWidth={1.5}
                />
                <span>Available for Deployment</span>
              </div>
              <div className="flex items-center gap-3 mt-4">
                <Mail
                  className="w-5 h-5 text-standard-gold shrink-0"
                  strokeWidth={1.5}
                />
                <button
                  onClick={() => openBookingModal("selection")}
                  className="text-hull-white hover:text-standard-gold transition-colors py-2 md:py-0 text-left font-medium"
                >
                  Inquire Now
                </button>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 text-sm text-center md:text-left flex flex-col md:flex-row justify-between items-center gap-4">
            <p>
              &copy; {new Date().getFullYear()} Keel Standard Maritime LLC. All
              rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <p className="text-xs opacity-60">
                Verified by The Keel Standard Protocol
              </p>
              {isAdmin ? (
                <button
                  onClick={handleLogout}
                  className="text-xs opacity-60 hover:opacity-100 transition-opacity"
                >
                  Admin Logout
                </button>
              ) : (
                <button
                  onClick={handleLogin}
                  className="text-xs opacity-30 hover:opacity-100 transition-opacity"
                >
                  Admin Login
                </button>
              )}
            </div>
          </div>
        </div>
      </footer>

      {/* MODAL FOR VIEWING CREDENTIAL */}
      <AnimatePresence>
        {selectedCredential && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-admiralty-blue/90 backdrop-blur-md"
            onClick={() => setSelectedCredential(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-white rounded-md max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden relative shadow-2xl border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center p-5 border-b border-gray-100 bg-gray-50/80 backdrop-blur-sm">
                <h3 className="font-serif text-xl font-bold text-admiralty-blue truncate pr-8 flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-standard-gold" />
                  {selectedCredential.name}
                </h3>
                <button
                  onClick={() => setSelectedCredential(null)}
                  className="p-2 hover:bg-gray-200 rounded-full transition-colors absolute right-4 top-4 text-gray-500 hover:text-red-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-auto p-6 bg-gray-100/50 flex justify-center items-center min-h-[60vh]">
                {selectedCredential.type.startsWith("image/") ? (
                  <img
                    src={selectedCredential.data}
                    alt={selectedCredential.name}
                    className="max-w-full max-h-[70vh] object-contain shadow-lg rounded-sm ring-1 ring-black/5"
                  />
                ) : (
                  <iframe
                    src={selectedCredential.data}
                    className="w-full h-[70vh] border-0 shadow-lg bg-white rounded-sm ring-1 ring-black/5"
                    title={selectedCredential.name}
                  />
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
