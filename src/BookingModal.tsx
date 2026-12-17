import React, { useState, useEffect, useRef } from "react";
import {
  MapPin,
  Briefcase,
  Phone,
  Mail,
  Printer,
  FileSignature,
  ExternalLink,
  Calculator,
  Loader2,
  X,
  CheckCircle,
  ZoomIn,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import {
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { collection, addDoc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";
import { APIProvider, useMapsLibrary } from "@vis.gl/react-google-maps";
import { InlineWidget } from "react-calendly";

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

const API_KEY =
  (import.meta as any).env.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  "";
const hasValidKey = Boolean(API_KEY) && API_KEY !== "YOUR_API_KEY";

function PlaceAutocomplete({
  onPlaceSelect,
  value,
}: {
  onPlaceSelect: (place: any) => void;
  value: string;
}) {
  const placesLib = useMapsLibrary("places");
  const inputRef = useRef<HTMLInputElement>(null);
  const onPlaceSelectRef = useRef(onPlaceSelect);

  useEffect(() => {
    onPlaceSelectRef.current = onPlaceSelect;
  }, [onPlaceSelect]);

  useEffect(() => {
    if (!placesLib || !inputRef.current) return;
    const autocomplete = new placesLib.Autocomplete(inputRef.current, {
      fields: ["geometry", "formatted_address", "name"],
    });

    const listener = autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace();
      if (place && (place.formatted_address || place.name)) {
        onPlaceSelectRef.current({
          displayName: place.formatted_address || place.name,
        });
      } else if (inputRef.current) {
        onPlaceSelectRef.current({ displayName: inputRef.current.value });
      }
    });

    return () => {
      if (listener) {
        listener.remove();
      } else {
        google.maps.event.clearInstanceListeners(autocomplete);
      }
    };
  }, [placesLib]);

  return (
    <input
      ref={inputRef}
      value={value}
      onChange={(e) => onPlaceSelect({ displayName: e.target.value })}
      className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue"
      placeholder="Enter a location"
    />
  );
}

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPath?:
    "selection" | "estimate" | "partnership" | "inquiry" | "credentials";
}

export default function BookingModal({
  isOpen,
  onClose,
  initialPath = "selection",
}: BookingModalProps) {
  if (!hasValidKey) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
        <div className="bg-white p-8 rounded-md max-w-lg w-full relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-500 hover:text-gray-800"
          >
            <X className="w-6 h-6" />
          </button>
          <h2 className="text-xl font-bold mb-4">
            Google Maps API Key Required
          </h2>
          <p>
            <strong>Step 1:</strong>{" "}
            <a
              href="https://console.cloud.google.com/google/maps-apis/credentials"
              target="_blank"
              rel="noopener"
              className="text-blue-600 underline"
            >
              Get an API Key
            </a>
          </p>
          <p>
            <strong>Step 2:</strong> Add your key as a secret in AI Studio:
          </p>
          <ul className="text-left leading-relaxed list-disc pl-5 mt-2">
            <li>
              Open <strong>Settings</strong> (⚙️ gear icon,{" "}
              <strong>top-right corner</strong>)
            </li>
            <li>
              Select <strong>Secrets</strong>
            </li>
            <li>
              Type <code>GOOGLE_MAPS_PLATFORM_KEY</code> as the secret name,
              press <strong>Enter</strong>
            </li>
            <li>
              Paste your API key as the value, press <strong>Enter</strong>
            </li>
          </ul>
          <p className="mt-4">
            The app rebuilds automatically after you add the secret.
          </p>
        </div>
      </div>
    );
  }

  const [isAdmin, setIsAdmin] = useState(false);

  const [bookingPath, setBookingPath] = useState<
    "selection" | "estimate" | "partnership" | "inquiry" | "credentials"
  >(initialPath);
  const [activeTab, setActiveTab] = useState<
    "estimate" | "readiness" | "contract"
  >("estimate");

  // Form State
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");

  const [vesselName, setVesselName] = useState("");
  const [vesselLength, setVesselLength] = useState("");
  const [vesselType, setVesselType] = useState("");
  const [vesselMake, setVesselMake] = useState("");
  const [vesselReg, setVesselReg] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [estimateError, setEstimateError] = useState<string | null>(null);

  const [departurePort, setDeparturePort] = useState("");
  const [destinationPort, setDestinationPort] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [arrivalDate, setArrivalDate] = useState("");
  // Load from local storage and user
  useEffect(() => {
    const saved = localStorage.getItem("keelStandardDraft");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.vesselName) setVesselName(parsed.vesselName);
        if (parsed.vesselLength) setVesselLength(parsed.vesselLength);
        if (parsed.vesselType) setVesselType(parsed.vesselType);
        if (parsed.vesselMake) setVesselMake(parsed.vesselMake);
        if (parsed.vesselReg) setVesselReg(parsed.vesselReg);
        if (parsed.departurePort) setDeparturePort(parsed.departurePort);
        if (parsed.destinationPort) setDestinationPort(parsed.destinationPort);
      } catch (e) {
        console.error("Failed to parse draft", e);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        if (!clientName && user.displayName) setClientName(user.displayName);
        if (!clientEmail && user.email) setClientEmail(user.email);
        setIsAdmin(user.email === "ace@keelstandard.com");
      }
    });
    return () => unsubscribe();
  }, [clientName, clientEmail]);

  useEffect(() => {
    const draft = {
      vesselName,
      vesselLength,
      vesselType,
      vesselMake,
      vesselReg,
      departurePort,
      destinationPort,
    };
    localStorage.setItem("keelStandardDraft", JSON.stringify(draft));
  }, [
    vesselName,
    vesselLength,
    vesselType,
    vesselMake,
    vesselReg,
    departurePort,
    destinationPort,
  ]);

  // Vessel Readiness State
  const [gearRadar, setGearRadar] = useState(true);
  const [gearAutopilot, setGearAutopilot] = useState(true);
  const [gearEpirb, setGearEpirb] = useState(true);
  const [gearLifeRaft, setGearLifeRaft] = useState(true);
  const [gearSpareFilters, setGearSpareFilters] = useState(true);
  const [gearSpareImpellers, setGearSpareImpellers] = useState(true);

  // Terms State
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Calculator State
  const [isEstimating, setIsEstimating] = useState(false);
  const [estimateData, setEstimateData] = useState<{
    nauticalMiles: number;
    routeNotes: string;
    estimatedDays: number;
    totalFees: number;
    isOffshore?: boolean;
  } | null>(null);

  // Credentials State
  const [credentials, setCredentials] = useState<
    { id: string; name: string; data: string; type: string }[]
  >([]);
  const [selectedCredential, setSelectedCredential] = useState<{
    id: string;
    name: string;
    data: string;
    type: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user && user.email === "ace@keelstandard.com") {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (bookingPath === "credentials") {
      const unsubscribeDb = onSnapshot(
        collection(db, "credentials"),
        (snapshot) => {
          const creds = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as { id: string; name: string; data: string; type: string }[];
          setCredentials(creds);
        },
        (error) => {
          console.error("Firestore Error: ", error);
        },
      );
      return () => unsubscribeDb();
    }
  }, [bookingPath]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!clientName.trim()) newErrors.clientName = "Name is required";
    if (!clientEmail.trim()) {
      newErrors.clientEmail = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
      newErrors.clientEmail = "Invalid email format";
    }
    if (!clientPhone.trim()) {
      newErrors.clientPhone = "Phone is required";
    } else if (!/^\+?[\d\s-]{10,}$/.test(clientPhone)) {
      newErrors.clientPhone = "Invalid phone format";
    }

    if (bookingPath === "estimate") {
      if (!vesselName.trim()) newErrors.vesselName = "Vessel name is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!validateForm()) {
      if (bookingPath === "estimate") {
        setSubmitError(
          "Please fill in all required fields correctly. Make sure you have filled out the Vessel Name on the 'Voyage Estimate' tab.",
        );
      } else {
        setSubmitError("Please fill in all required fields correctly.");
      }
      return;
    }
    setIsSubmitting(true);
    try {
      if (bookingPath === "estimate") {
        try {
          await addDoc(collection(db, "quote_requests"), {
            clientName,
            clientEmail,
            clientPhone,
            vesselName,
            vesselLength,
            vesselType,
            vesselMake,
            vesselReg,
            departurePort,
            destinationPort,
            departureDate,
            arrivalDate,
            estimateData,
            readiness: {
              gearRadar,
              gearAutopilot,
              gearEpirb,
              gearLifeRaft,
              gearSpareFilters,
              gearSpareImpellers,
            },
            termsAccepted,
            createdAt: new Date(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, "quote_requests");
        }

        const bookingData = {
          clientName,
          clientEmail,
          clientPhone,
          vesselName,
          vesselLength,
          vesselType,
          vesselMake,
          vesselReg,
          departurePort,
          destinationPort,
          departureDate,
          arrivalDate,
          estimateData,
          readiness: {
            gearRadar,
            gearAutopilot,
            gearEpirb,
            gearLifeRaft,
            gearSpareFilters,
            gearSpareImpellers,
          },
          termsAccepted,
        };

        try {
          const response = await fetch("/api/book", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(bookingData),
          });

          if (!response.ok) {
            throw new Error("Failed to send booking email");
          }
        } catch (emailError) {
          console.error("Error sending email via backend:", emailError);
          // Fallback to mailto if backend fails
          const subject = encodeURIComponent(
            `Voyage Commissioning Inquiry: ${vesselName} - ${clientName}`,
          );
          let bodyText = `NEW VOYAGE COMMISSIONING INQUIRY\n`;
          bodyText += `=================================\n\n`;

          bodyText += `CLIENT DETAILS\n`;
          bodyText += `---------------------------------\n`;
          bodyText += `Name: ${clientName}\nEmail: ${clientEmail}\nPhone: ${clientPhone}\n\n`;

          bodyText += `VESSEL DETAILS\n`;
          bodyText += `---------------------------------\n`;
          bodyText += `Name: ${vesselName}\n`;
          bodyText += `Type: ${vesselLength} ${vesselType}\n`;
          bodyText += `Make/Model: ${vesselMake || "Not specified"}\n`;
          bodyText += `Registration: ${vesselReg || "Not specified"}\n\n`;

          bodyText += `VOYAGE SCOPE\n`;
          bodyText += `---------------------------------\n`;
          bodyText += `From: ${departurePort}\n`;
          bodyText += `To: ${destinationPort}\n`;
          bodyText += `Target Dates: ${departureDate || "TBD"} to ${arrivalDate || "TBD"}\n\n`;

          if (estimateData) {
            bodyText += `AI PRELIMINARY ESTIMATE\n`;
            bodyText += `---------------------------------\n`;
            bodyText += `Distance: ${estimateData.nauticalMiles} NM\n`;
            bodyText += `Est. Days Underway: ${estimateData.estimatedDays} Days\n`;
            bodyText += `Est. Voyage Fee: $${estimateData.totalFees.toLocaleString()}\n`;
            bodyText += `Offshore Routing: ${estimateData.isOffshore ? "Yes (>300 NM)" : "No (Coastal)"}\n\n`;
          }

          bodyText += `VESSEL READINESS STATUS\n`;
          bodyText += `---------------------------------\n`;
          bodyText += `Radar: ${gearRadar ? "Operational" : "Needs Attention"}\n`;
          bodyText += `Autopilot: ${gearAutopilot ? "Operational" : "Needs Attention"}\n`;
          bodyText += `EPIRB: ${gearEpirb ? "Operational" : "Needs Attention (CRITICAL)"}\n`;
          bodyText += `Life Raft: ${gearLifeRaft ? "In Service" : "Needs Attention (CRITICAL)"}\n`;
          bodyText += `Spare Filters: ${gearSpareFilters ? "Onboard" : "Needs Attention"}\n`;
          bodyText += `Spare Impellers: ${gearSpareImpellers ? "Onboard" : "Needs Attention (CRITICAL)"}\n\n`;

          bodyText += `TERMS & CONDITIONS\n`;
          bodyText += `---------------------------------\n`;
          bodyText += `Accepted 50% Deposit Term: ${termsAccepted ? "Yes" : "No"}\n\n`;

          bodyText += `=================================\n`;
          bodyText += `Please review the above details to provide a final, binding quote.\n`;

          const body = encodeURIComponent(bodyText);
          window.location.href = `mailto:ace@keelstandard.com?subject=${subject}&body=${body}`;
        }
      } else {
        // Handle General Inquiry and Partnership
        try {
          await addDoc(collection(db, "inquiries"), {
            type: bookingPath,
            clientName,
            clientEmail,
            clientPhone,
            companyName: bookingPath === "partnership" ? vesselName : null,
            message: vesselMake,
            createdAt: new Date(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, "inquiries");
        }

        const inquiryData = {
          type: bookingPath,
          clientName,
          clientEmail,
          clientPhone,
          companyName: bookingPath === "partnership" ? vesselName : undefined,
          message: vesselMake,
        };

        try {
          const response = await fetch("/api/book", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(inquiryData),
          });

          if (!response.ok) {
            throw new Error("Failed to send inquiry email");
          }
        } catch (emailError) {
          console.error("Error sending email via backend:", emailError);
          // Fallback to mailto
          const subject = encodeURIComponent(
            `${bookingPath === "partnership" ? "Partnership" : "General"} Inquiry: ${clientName}`,
          );
          let bodyText = `NEW ${bookingPath === "partnership" ? "PARTNERSHIP" : "GENERAL"} INQUIRY\n`;
          bodyText += `=================================\n\n`;
          bodyText += `Name: ${clientName}\nEmail: ${clientEmail}\nPhone: ${clientPhone}\n`;
          if (bookingPath === "partnership") {
            bodyText += `Company: ${vesselName || "Not specified"}\n`;
          }
          bodyText += `\nMessage:\n${vesselMake || "No message provided."}\n`;

          const body = encodeURIComponent(bodyText);
          window.location.href = `mailto:ace@keelstandard.com?subject=${subject}&body=${body}`;
        }
      }

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        onClose();
      }, 5000);
    } catch (error) {
      console.error("Error submitting request:", error);
      setSubmitError(
        "There was an error submitting your request. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateEstimate = async () => {
    setEstimateError(null);
    if (!departurePort || !destinationPort || !vesselLength || !vesselType) {
      setEstimateError(
        "Please fill out Vessel Length, Vessel Type, Departure Port, and Destination Port to generate an estimate.",
      );
      return;
    }

    setIsEstimating(true);
    try {
      const response = await fetch("/api/estimate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          departurePort,
          destinationPort,
          vesselLength,
          vesselType,
          departureDate,
          arrivalDate,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error || "Failed to generate estimate. Please try again.",
        );
      }

      if (data.departurePortFull) setDeparturePort(data.departurePortFull);
      if (data.destinationPortFull)
        setDestinationPort(data.destinationPortFull);

      const days = data.estimatedDays || 1;
      const dayRate = data.isOffshore ? 1000 : 600;
      const totalFees = data.totalFees ?? days * dayRate;

      setEstimateData({
        ...data,
        totalFees,
      });
    } catch (error) {
      console.error("Error generating estimate:", error);
      setEstimateError(
        error instanceof Error && error.message
          ? error.message
          : "Failed to generate estimate. Please try again.",
      );
    } finally {
      setIsEstimating(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="bg-gray-50 rounded-lg shadow-2xl w-full max-w-5xl my-8 relative overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Modal Header */}
          <div className="sticky top-0 z-10 bg-admiralty-blue text-hull-white px-6 py-4 flex flex-col shadow-md">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/KeelStandardMarkGold.png"
                  alt="Keel Standard Maritime LLC Logo"
                  className="w-8 h-8 object-contain"
                />
                <div>
                  <h2 className="font-serif text-xl font-bold tracking-wide">
                    {bookingPath === "selection" && "How can we help you?"}
                    {bookingPath === "estimate" && "Voyage Commissioning"}
                    {bookingPath === "partnership" && "Work With Me"}
                    {bookingPath === "credentials" && "Captain's Credentials"}
                  </h2>
                  <p className="text-xs text-standard-gold font-medium tracking-wider uppercase">
                    {bookingPath === "selection" && "Select an option below"}
                    {bookingPath === "estimate" &&
                      "Offshore Delivery & Logistics"}
                    {bookingPath === "partnership" && "Charter & Brokerage"}
                    {bookingPath === "credentials" && "Verified Documentation"}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingPath === "estimate" && (
              <div className="flex items-center justify-between relative px-4 mt-4 pb-4">
                <div className="absolute left-10 right-10 top-4 h-[2px] bg-white/20 z-0"></div>

                {/* Step 1 */}
                <div
                  className="relative z-10 flex flex-col items-center gap-2 cursor-pointer"
                  onClick={() => setActiveTab("estimate")}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold transition-all duration-300 ${activeTab === "estimate" ? "bg-standard-gold text-admiralty-blue shadow-[0_0_15px_rgba(212,175,55,0.5)] scale-110" : "bg-admiralty-blue border-2 border-white/30 text-white/50 hover:border-white/60"}`}
                  >
                    1
                  </div>
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider transition-colors ${activeTab === "estimate" ? "text-standard-gold" : "text-white/50"}`}
                  >
                    Voyage Estimate
                  </span>
                </div>

                {/* Step 2 */}
                <div
                  className="relative z-10 flex flex-col items-center gap-2 cursor-pointer"
                  onClick={() => setActiveTab("contract")}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold transition-all duration-300 ${activeTab === "contract" ? "bg-standard-gold text-admiralty-blue shadow-[0_0_15px_rgba(212,175,55,0.5)] scale-110" : "bg-admiralty-blue border-2 border-white/30 text-white/50 hover:border-white/60"}`}
                  >
                    2
                  </div>
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider transition-colors ${activeTab === "contract" ? "text-standard-gold" : "text-white/50"}`}
                  >
                    Contact & Submit
                  </span>
                </div>

                {/* Step 3 */}
                <div
                  className="relative z-10 flex flex-col items-center gap-2 cursor-pointer"
                  onClick={() => setActiveTab("readiness")}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold transition-all duration-300 ${activeTab === "readiness" ? "bg-standard-gold text-admiralty-blue shadow-[0_0_15px_rgba(212,175,55,0.5)] scale-110" : "bg-admiralty-blue border-2 border-white/30 text-white/50 hover:border-white/60"}`}
                  >
                    3
                  </div>
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider transition-colors ${activeTab === "readiness" ? "text-standard-gold" : "text-white/50"}`}
                  >
                    Vessel Readiness
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Modal Content - Scrollable */}
          <div className="overflow-y-auto p-6 md:p-8 flex-1">
            {isSuccess ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
                <h3 className="text-2xl font-serif font-bold text-admiralty-blue mb-2">
                  Request Submitted Successfully
                </h3>
                <p className="text-steel-grey max-w-md mb-8">
                  Thank you for reaching out. Your request has been sent to our
                  team.
                </p>
                {submitError && (
                  <div className="mb-8 p-4 bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-sm max-w-md">
                    {submitError}
                  </div>
                )}
                <button
                  onClick={onClose}
                  className="px-6 py-2 bg-admiralty-blue text-white rounded-sm hover:bg-admiralty-blue/90 transition-colors"
                >
                  Close Window
                </button>
              </div>
            ) : bookingPath === "selection" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <button
                  onClick={() => setBookingPath("estimate")}
                  className="flex flex-col items-center text-center p-8 bg-white border border-gray-200 rounded-sm hover:border-standard-gold hover:shadow-md transition-all group"
                >
                  <Calculator className="w-12 h-12 text-admiralty-blue mb-4 group-hover:text-standard-gold transition-colors" />
                  <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-2">
                    Vessel Delivery Estimate
                  </h3>
                  <p className="text-sm text-steel-grey">
                    Calculate mileage and request a delivery quote.
                  </p>
                </button>
                <button
                  onClick={() => setBookingPath("partnership")}
                  className="flex flex-col items-center text-center p-8 bg-white border border-gray-200 rounded-sm hover:border-standard-gold hover:shadow-md transition-all group"
                >
                  <Briefcase className="w-12 h-12 text-admiralty-blue mb-4 group-hover:text-standard-gold transition-colors" />
                  <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-2">
                    Partnership Inquiry
                  </h3>
                  <p className="text-sm text-steel-grey">
                    Schedule a call for brokerages and charter fleets.
                  </p>
                </button>
              </div>
            ) : bookingPath === "credentials" ? (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-5xl mx-auto">
                <div className="text-center mb-8 border-b-2 border-admiralty-blue pb-6">
                  <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue uppercase tracking-wide">
                    Verified Documentation
                  </h2>
                  <p className="text-steel-grey mt-2 font-medium">
                    Official licenses, medical certificates, and credentials.
                  </p>
                </div>

                {credentials.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50 border border-gray-200 rounded-sm">
                    <p className="text-steel-grey">Loading credentials...</p>
                  </div>
                ) : (
                  <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
                    {credentials.map((cred) => (
                      <div
                        key={cred.id}
                        className="break-inside-avoid relative group overflow-hidden rounded-sm shadow-md border border-gray-200 bg-white"
                      >
                        {cred.type === "application/pdf" ? (
                          <div className="aspect-[3/4] bg-gray-100 flex flex-col items-center justify-center p-6 text-center">
                            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
                              <FileSignature className="w-8 h-8" />
                            </div>
                            <h3 className="font-serif font-bold text-admiralty-blue mb-2">
                              {cred.name}
                            </h3>
                            <p className="text-xs text-steel-grey mb-4">
                              PDF Document
                            </p>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCredential(cred);
                              }}
                              className="inline-flex items-center gap-2 px-4 py-2 bg-admiralty-blue text-white text-sm font-semibold rounded-sm hover:bg-admiralty-blue/90 transition-colors"
                            >
                              <ZoomIn className="w-4 h-4" />
                              View Document
                            </button>
                          </div>
                        ) : (
                          <div className="relative">
                            <img
                              src={cred.data}
                              alt={cred.name}
                              className="w-full h-auto object-cover"
                              loading="lazy"
                              decoding="async"
                            />
                            <div className="absolute inset-0 bg-admiralty-blue/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-4 text-center">
                              <ZoomIn className="w-8 h-8 text-standard-gold mb-3" />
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
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : bookingPath === "partnership" ? (
              <div className="bg-white p-6 md:p-10 shadow-sm border border-gray-200 rounded-md animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto min-h-[650px] relative">
                <div className="text-center mb-4 border-b-2 border-admiralty-blue pb-4">
                  <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue uppercase tracking-wide">
                    Work With Me
                  </h2>
                  <p className="text-steel-grey mt-2 font-medium">
                    Schedule an introductory call
                  </p>
                </div>

                <div className="h-[600px] w-full flex flex-col items-center justify-center">
                  {(import.meta as any).env.VITE_CALENDLY_URL ? (
                    <InlineWidget
                      url={(import.meta as any).env.VITE_CALENDLY_URL}
                      styles={{ height: "100%", width: "100%" }}
                      prefill={{
                        name: clientName,
                        email: clientEmail,
                      }}
                    />
                  ) : (
                    <div className="text-center p-8 border border-dashed border-gray-300 bg-gray-50 rounded-md">
                      <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-2">
                        Schedule a Call
                      </h3>
                      <p className="text-steel-grey mb-6">
                        The Calendly scheduling link has not been configured
                        yet. Please set up your{" "}
                        <strong>VITE_CALENDLY_URL</strong> in the application
                        settings.
                      </p>
                      <a
                        href="mailto:ace@keelstandard.com"
                        className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold tracking-wide uppercase bg-admiralty-blue text-white hover:bg-opacity-90 transition-colors rounded-sm"
                      >
                        Contact via Email Instead
                      </a>
                    </div>
                  )}
                </div>

                <div className="absolute top-6 left-6">
                  <button
                    onClick={() => setBookingPath("selection")}
                    className="px-4 py-2 border border-gray-300 text-steel-grey font-semibold rounded-sm hover:bg-gray-50 transition-colors"
                  >
                    Back
                  </button>
                </div>
              </div>
            ) : (
              <APIProvider apiKey={API_KEY} version="weekly">
                <div className="bg-white p-6 md:p-10 shadow-sm border border-gray-200 rounded-md">
                  <div className="text-center mb-8 border-b-2 border-admiralty-blue pb-6">
                    <h2 className="font-serif text-2xl md:text-3xl font-bold text-admiralty-blue uppercase tracking-wide">
                      Vessel Operation Agreement
                    </h2>
                    <p className="text-steel-grey mt-2 font-medium">
                      Keel Standard Maritime LLC
                    </p>
                  </div>

                  {activeTab === "estimate" && (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
                      {/* The Vessel */}
                      <div className="bg-gray-50 p-6 rounded-sm border border-gray-200">
                        <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-4 border-b border-gray-200 pb-2">
                          Vessel Information
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="md:col-span-2">
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Vessel Name *
                            </label>
                            <input
                              type="text"
                              placeholder="Vessel Name"
                              className={`w-full p-2 border rounded-sm focus:ring-1 focus:ring-admiralty-blue ${errors.vesselName ? "border-red-500" : "border-gray-300"}`}
                              value={vesselName}
                              onChange={(e) => setVesselName(e.target.value)}
                            />
                            {errors.vesselName && (
                              <p className="text-red-500 text-xs mt-1">
                                {errors.vesselName}
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Length Overall (ft)
                            </label>
                            <select
                              className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue"
                              value={vesselLength}
                              onChange={(e) => setVesselLength(e.target.value)}
                            >
                              <option value="">Select Length...</option>
                              <option value="30 ft or less">
                                30 ft or less
                              </option>
                              <option value="31 - 35 ft">31 - 35 ft</option>
                              <option value="36 - 40 ft">36 - 40 ft</option>
                              <option value="41 - 45 ft">41 - 45 ft</option>
                              <option value="46 - 50 ft">46 - 50 ft</option>
                              <option value="51 - 55 ft">51 - 55 ft</option>
                              <option value="56 - 60 ft">56 - 60 ft</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Vessel Type
                            </label>
                            <select
                              className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue"
                              value={vesselType}
                              onChange={(e) => setVesselType(e.target.value)}
                            >
                              <option value="">Select Type...</option>
                              <option value="Sailboat - Monohull">
                                Sailboat - Monohull
                              </option>
                              <option value="Sailboat - Catamaran">
                                Sailboat - Catamaran
                              </option>
                              <option value="Powerboat - Motor Yacht">
                                Powerboat - Motor Yacht
                              </option>
                              <option value="Powerboat - Trawler">
                                Powerboat - Trawler
                              </option>
                              <option value="Powerboat - Center Console">
                                Powerboat - Center Console
                              </option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Make / Model
                            </label>
                            <input
                              type="text"
                              placeholder="Make/Model"
                              className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue"
                              value={vesselMake}
                              onChange={(e) => setVesselMake(e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              USCG Doc / State Reg #
                            </label>
                            <input
                              type="text"
                              placeholder="Registration Number"
                              className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue"
                              value={vesselReg}
                              onChange={(e) => setVesselReg(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Scope of Voyage & Schedule */}
                      <div className="bg-gray-50 p-6 rounded-sm border border-gray-200">
                        <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-4 border-b border-gray-200 pb-2">
                          Scope of Voyage & Schedule
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                          <div className="space-y-4">
                            <div>
                              <label className="block text-sm font-semibold text-admiralty-blue mb-1">
                                Departure Port
                              </label>
                              <PlaceAutocomplete
                                value={departurePort}
                                onPlaceSelect={(place) =>
                                  setDeparturePort(place.displayName)
                                }
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-semibold text-admiralty-blue mb-1">
                                Destination Port
                              </label>
                              <PlaceAutocomplete
                                value={destinationPort}
                                onPlaceSelect={(place) =>
                                  setDestinationPort(place.displayName)
                                }
                              />
                            </div>
                          </div>
                          <div className="space-y-4">
                            <div>
                              <label className="block text-sm font-semibold text-admiralty-blue mb-1">
                                Target Departure Date
                              </label>
                              <input
                                type="date"
                                className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue text-steel-grey"
                                value={departureDate}
                                onChange={(e) =>
                                  setDepartureDate(e.target.value)
                                }
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-semibold text-admiralty-blue mb-1">
                                Target Arrival Date
                              </label>
                              <input
                                type="date"
                                className="w-full p-2 border border-gray-300 rounded-sm focus:ring-1 focus:ring-admiralty-blue text-steel-grey"
                                value={arrivalDate}
                                onChange={(e) => setArrivalDate(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                        <div className="bg-yellow-50 border-l-4 border-standard-gold p-4 mt-6">
                          <p className="text-sm text-admiralty-blue italic">
                            <strong>Important Caveat Clause:</strong> "Schedules
                            are estimates based on optimum conditions. Keel
                            Standard Maritime LLC makes no absolute guarantee of
                            a specific arrival date. Safety of the vessel and
                            crew supersedes any prior scheduling commitments."
                          </p>
                        </div>
                      </div>

                      {/* Interactive Estimator */}
                      <div className="bg-white p-6 rounded-sm border border-gray-200 shadow-sm">
                        <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-4 flex items-center gap-2">
                          <Calculator className="w-5 h-5 text-standard-gold" />
                          Rough Voyage Estimate
                        </h4>
                        <p className="text-xs text-steel-grey mb-6">
                          This is a preliminary estimate based on typical
                          conditions. Keel Standard Maritime operates 24/7
                          offshore when conditions permit. A final, binding
                          quote will be provided after a full vessel audit and
                          route review.
                        </p>

                        {!estimateData ? (
                          <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
                            <p className="text-sm text-steel-grey">
                              Fill out the vessel details, ports, and dates to
                              generate an estimate.
                            </p>

                            {estimateError && (
                              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-sm w-full max-w-md">
                                {estimateError}
                              </div>
                            )}

                            <button
                              onClick={generateEstimate}
                              disabled={isEstimating}
                              className="px-6 py-2.5 bg-standard-gold text-admiralty-blue font-semibold rounded-sm hover:bg-yellow-400 transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
                            >
                              {isEstimating ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Calculator className="w-4 h-4" />
                              )}
                              {isEstimating
                                ? "Analyzing Route..."
                                : "Generate Estimate"}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-4 text-sm">
                            <div className="bg-gray-50 p-4 border border-gray-200 rounded-sm mb-4">
                              <h5 className="font-semibold text-admiralty-blue mb-2">
                                Route Analysis
                              </h5>
                              <p className="text-steel-grey text-xs leading-relaxed">
                                {estimateData.routeNotes}
                              </p>
                            </div>

                            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                              <label className="font-medium text-steel-grey">
                                Est. Nautical Miles:
                              </label>
                              <span className="font-semibold text-admiralty-blue">
                                {estimateData.nauticalMiles} NM
                              </span>
                            </div>

                            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                              <label className="font-medium text-steel-grey">
                                Est. Days Underway:
                              </label>
                              <span className="font-bold text-admiralty-blue text-lg">
                                {estimateData.estimatedDays}{" "}
                                {estimateData.estimatedDays === 1
                                  ? "Day"
                                  : "Days"}
                              </span>
                            </div>

                            <div className="pt-4 border-t border-gray-200 mt-4 space-y-2 rate-box">
                              <div className="flex justify-between items-center font-semibold text-steel-grey">
                                <span className="text-lg">
                                  Est. Voyage Fee:
                                </span>
                                <span className="text-2xl text-admiralty-blue">
                                  ${estimateData.totalFees.toLocaleString()}
                                </span>
                              </div>
                            </div>

                            {estimateError && (
                              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-sm mt-4">
                                {estimateError}
                              </div>
                            )}

                            <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
                              <button
                                onClick={generateEstimate}
                                disabled={isEstimating}
                                className="text-xs text-admiralty-blue underline hover:text-standard-gold flex items-center gap-1"
                              >
                                {isEstimating ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : null}
                                Recalculate Estimate
                              </button>
                              <button
                                onClick={() => setActiveTab("contract")}
                                className="px-6 py-2 bg-admiralty-blue text-white text-sm font-semibold rounded-sm hover:bg-admiralty-blue/90 transition-colors shadow-sm"
                              >
                                Continue to Contact
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {activeTab === "readiness" && (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                      <div className="bg-gray-50 p-6 rounded-sm border border-gray-200">
                        <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-2 border-b border-gray-200 pb-2">
                          Vessel Readiness & Safety Gear
                        </h3>
                        <p className="text-sm text-steel-grey mb-6">
                          Please confirm the operational status of the following
                          critical safety and navigation equipment.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {[
                            {
                              label: "Radar System",
                              state: gearRadar,
                              setter: setGearRadar,
                              critical: false,
                            },
                            {
                              label: "Autopilot",
                              state: gearAutopilot,
                              setter: setGearAutopilot,
                              critical: false,
                            },
                            {
                              label: "EPIRB",
                              state: gearEpirb,
                              setter: setGearEpirb,
                              critical: true,
                            },
                            {
                              label: "Life Raft (In Service)",
                              state: gearLifeRaft,
                              setter: setGearLifeRaft,
                              critical: true,
                            },
                            {
                              label: "Spare Engine Filters",
                              state: gearSpareFilters,
                              setter: setGearSpareFilters,
                              critical: false,
                            },
                            {
                              label: "Spare Impellers",
                              state: gearSpareImpellers,
                              setter: setGearSpareImpellers,
                              critical: true,
                            },
                          ].map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between bg-white p-4 rounded-sm border border-gray-100 shadow-sm"
                            >
                              <span className="text-sm font-medium text-admiralty-blue flex items-center gap-2">
                                {item.label}
                                {item.critical && (
                                  <span className="text-[10px] uppercase tracking-wider bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                                    Critical
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => item.setter(!item.state)}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-standard-gold focus:ring-offset-2 ${item.state ? "bg-admiralty-blue" : "bg-gray-300"}`}
                              >
                                <span
                                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${item.state ? "translate-x-6" : "translate-x-1"}`}
                                />
                              </button>
                            </div>
                          ))}
                        </div>

                        {(!gearEpirb ||
                          !gearLifeRaft ||
                          !gearSpareImpellers) && (
                          <div className="mt-6 bg-yellow-50 border-l-4 border-standard-gold p-4">
                            <p className="text-sm text-admiralty-blue font-medium">
                              Note: To meet Keel Standard safety protocols,
                              missing critical gear may be provisioned locally
                              by the Captain prior to departure at the Owner’s
                              expense.
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between pt-4 border-t border-gray-200">
                        <button
                          onClick={() => setActiveTab("contract")}
                          className="text-steel-grey text-sm font-semibold hover:text-admiralty-blue transition-colors"
                        >
                          Back to Contact
                        </button>
                        <button
                          onClick={handleSubmit}
                          disabled={isSubmitting}
                          className="px-6 py-2 bg-admiralty-blue text-white text-sm font-semibold rounded-sm hover:bg-admiralty-blue/90 transition-colors shadow-sm disabled:opacity-70 flex items-center gap-2"
                        >
                          {isSubmitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle className="w-4 h-4" />
                          )}
                          Submit Request
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === "contract" && (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                      {/* Contact Information */}
                      <div className="bg-gray-50 p-6 rounded-sm border border-gray-200">
                        <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-4 border-b border-gray-200 pb-2">
                          Contact Information
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Full Name *
                            </label>
                            <input
                              type="text"
                              placeholder="Client Name"
                              className={`w-full p-2 border rounded-sm focus:ring-1 focus:ring-admiralty-blue ${errors.clientName ? "border-red-500" : "border-gray-300"}`}
                              value={clientName}
                              onChange={(e) => setClientName(e.target.value)}
                            />
                            {errors.clientName && (
                              <p className="text-red-500 text-xs mt-1">
                                {errors.clientName}
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Phone Number *
                            </label>
                            <input
                              type="tel"
                              placeholder="Phone Number"
                              className={`w-full p-2 border rounded-sm focus:ring-1 focus:ring-admiralty-blue ${errors.clientPhone ? "border-red-500" : "border-gray-300"}`}
                              value={clientPhone}
                              onChange={(e) => setClientPhone(e.target.value)}
                            />
                            {errors.clientPhone && (
                              <p className="text-red-500 text-xs mt-1">
                                {errors.clientPhone}
                              </p>
                            )}
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-xs font-medium text-steel-grey mb-1">
                              Email Address *
                            </label>
                            <input
                              type="email"
                              placeholder="Email Address"
                              className={`w-full p-2 border rounded-sm focus:ring-1 focus:ring-admiralty-blue ${errors.clientEmail ? "border-red-500" : "border-gray-300"}`}
                              value={clientEmail}
                              onChange={(e) => setClientEmail(e.target.value)}
                            />
                            {errors.clientEmail && (
                              <p className="text-red-500 text-xs mt-1">
                                {errors.clientEmail}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Contract Terms */}
                      <div className="bg-white p-6 rounded-sm border border-gray-200 shadow-sm">
                        <h3 className="font-serif text-xl font-bold text-admiralty-blue mb-6 border-b border-gray-200 pb-2">
                          Contract Terms
                        </h3>

                        <div className="space-y-8">
                          {/* Compensation & Fee Structure */}
                          <div>
                            <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-3">
                              Estimated Voyage Fees
                            </h4>
                            {estimateData ? (
                              <div className="space-y-3 text-steel-grey text-sm">
                                <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                  <span className="font-semibold text-lg">
                                    Estimated Voyage Fee:
                                  </span>
                                  <span className="font-bold text-xl text-admiralty-blue">
                                    ${estimateData.totalFees.toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-steel-grey italic">
                                Estimate not yet generated. Please return to the
                                Estimate tab.
                              </p>
                            )}
                            <div className="mt-4 p-3 bg-admiralty-blue/5 rounded-sm">
                              <p className="text-xs text-admiralty-blue">
                                <strong>Retainer / Upfront Fee:</strong> "Owner
                                agrees to pay 50% of the estimated voyage fees
                                into Contractor's account 48 hours prior to
                                departure."
                              </p>
                            </div>
                          </div>

                          {/* Master’s Prerogative */}
                          <div>
                            <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-3">
                              Master's Perogative
                            </h4>
                            <p className="text-steel-grey leading-relaxed text-sm text-justify">
                              "Captain Asa Holt shall serve as Master of the
                              Vessel and holds the final, unchallengeable
                              authority concerning all decisions related to the
                              safe navigation, operation, route planning, crew
                              requirements, and management of the Vessel. If the
                              Captain determines weather, sea state, or
                              mechanical integrity are unsuitable, the Captain
                              possesses sole discretion to delay departure, seek
                              a safe harbor, or alter the route."
                            </p>
                          </div>

                          {/* Vessel Seaworthiness & Pre-Departure Audit */}
                          <div>
                            <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-3">
                              Vessel Seaworthiness & Pre-Departure Audit
                            </h4>
                            <div className="space-y-3 text-steel-grey text-sm text-justify">
                              <p>
                                "Owner warrants the Vessel is legally
                                registered, fully insured for the planned
                                navigational limits, fundamentally seaworthy,
                                and equipped with required USCG safety
                                equipment."
                              </p>
                              <p>
                                <strong>The Breakdown Clause:</strong> "Prior to
                                departure, Keel Standard Maritime will execute a
                                proprietary Systems Audit. If mechanical or
                                structural deficiencies are discovered that
                                compromise safety, Captain reserves the right to
                                suspend the contract or require immediate
                                repairs at Owner's expense prior to departure."
                              </p>
                              <p>
                                <strong>En Route Failures:</strong> "If
                                mechanical breakdown occurs during transit,
                                Owner is fully responsible for parts, towage,
                                and labor. Captain will receive the agreed
                                Standby Rate for days spent waiting on
                                mechanical repairs."
                              </p>
                            </div>
                          </div>

                          {/* Insurance & Liability / Hold Harmless */}
                          <div>
                            <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-3">
                              Insurance & Liability / Hold Harmless
                            </h4>
                            <div className="space-y-3 text-steel-grey text-sm text-justify">
                              <p>
                                "Owner agrees to maintain comprehensive hull and
                                liability insurance on the Vessel for the
                                duration of the voyage, explicitly naming
                                Captain Asa Holt and Keel Standard Maritime LLC
                                as approved operators or additional insureds."
                              </p>
                              <p>
                                "Owner agrees to hold harmless and indemnify
                                Contractor from any claims, damages, or losses
                                arising from the operation of the Vessel, except
                                in cases of proven gross negligence or willful
                                misconduct by the Contractor."
                              </p>
                            </div>
                          </div>

                          {/* Provisioning & Expense Reconciliation */}
                          <div>
                            <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-3">
                              Provisioning & Expense Reconciliation
                            </h4>
                            <div className="space-y-3 text-steel-grey text-sm text-justify">
                              <p>
                                <strong>Vessel Expense Fund:</strong> All fuel,
                                transit dockage, canal fees, provisions
                                ($60/pp/pd), and return flights are the Owner's
                                financial responsibility.
                              </p>
                              <p>
                                Contractor will present a highly-detailed Final
                                Voyage Log and Expense Ledger within 48 hours of
                                delivery for the final invoice payment or refund
                                of unused funds.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Submit */}
                      <div className="bg-gray-50 p-6 rounded-sm border border-gray-200">
                        <div className="pt-2">
                          <h4 className="font-serif text-lg font-bold text-admiralty-blue mb-2">
                            Submit Contract Details
                          </h4>
                          <p className="text-xs text-steel-grey mb-6">
                            Once you have filled out the required information,
                            click below to submit your details and request a
                            final quote.
                          </p>

                          <div className="mb-6 bg-white p-4 border border-gray-200 rounded-sm shadow-sm flex items-start gap-3">
                            <div className="flex items-center h-5">
                              <input
                                id="terms"
                                type="checkbox"
                                checked={termsAccepted}
                                onChange={(e) =>
                                  setTermsAccepted(e.target.checked)
                                }
                                className="w-4 h-4 text-admiralty-blue bg-gray-100 border-gray-300 rounded focus:ring-standard-gold focus:ring-2"
                              />
                            </div>
                            <div className="text-sm">
                              <label
                                htmlFor="terms"
                                className="font-medium text-admiralty-blue"
                              >
                                Acknowledgment of Terms
                              </label>
                              <p className="text-xs text-steel-grey mt-1">
                                I understand that Keel Standard Maritime
                                operates exclusively on a premium service model.
                                To secure the Captain’s schedule and block out
                                other lucrative contracts, a 50% non-refundable
                                operational deposit is required upon mutual
                                agreement of the final quote.
                              </p>
                            </div>
                          </div>

                          {submitError && (
                            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-sm">
                              {submitError}
                            </div>
                          )}

                          <button
                            onClick={() => setActiveTab("readiness")}
                            disabled={!termsAccepted}
                            className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-admiralty-blue text-hull-white font-semibold rounded-sm hover:bg-admiralty-blue/90 transition-colors shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
                          >
                            Continue to Vessel Readiness
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </APIProvider>
            )}
          </div>
        </motion.div>
      </motion.div>

      {/* Credential Modal */}
      {selectedCredential && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
          onClick={() => setSelectedCredential(null)}
        >
          <div
            className="relative max-w-5xl w-full max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4 text-white">
              <h3 className="font-serif text-xl font-bold">
                {selectedCredential.name}
              </h3>
              <button
                onClick={() => setSelectedCredential(null)}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-black/50 rounded-lg flex items-center justify-center">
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
          </div>
        </div>
      )}
    </>
  );
}
