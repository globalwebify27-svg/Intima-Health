"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Video,
  FlaskConical,
  HeartHandshake,
  Calendar as CalendarIcon,
  Clock,
  ShieldCheck,
  CreditCard,
  MapPin,
  Building2,
  AlertCircle,
  X,
  User,
  Star,
  Activity,
  Mail,
  Phone
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBookingModal } from "@/store/useBookingModal";
import { useServices } from "@/store/useServices";
import { getServiceIcon } from "@/lib/service-icons";
import { initiateHdfcCheckout } from "@/lib/payments/client";

const cities = [
  { id: "pune", name: "Pune", description: "Maharashtra's premium wellness hub" },
  { id: "mumbai", name: "Mumbai", description: "Bandra and Andheri luxury centers" },
  { id: "delhi", name: "New Delhi", description: "Vasant Vihar clinical flagship" }
];

const clinics = [
  { id: "pune-kalyani", name: "Kalyani Nagar Care Center", cityId: "pune", address: "102 Kalyani Nagar, Pune" },
  { id: "pune-main", name: "Pune Intimacy Clinic", cityId: "pune", address: "Sector 4, Koregaon Park, Pune" },
  { id: "mumbai-bandra", name: "Bandra Premium Clinic", cityId: "mumbai", address: "Linking Road, Bandra West, Mumbai" },
  { id: "mumbai-andheri", name: "Andheri Health Center", cityId: "mumbai", address: "Lokhandwala, Andheri West, Mumbai" },
  { id: "delhi-vasant", name: "Vasant Vihar Premium Clinic", cityId: "delhi", address: "Vasant Vihar, New Delhi" },
  { id: "delhi-cp", name: "Connaught Place Clinic", cityId: "delhi", address: "Radial Road, Connaught Place, New Delhi" }
];

const conditions = [
  { id: "ed", name: "Erectile Dysfunction (ED)", spec: "Urology" },
  { id: "pe", name: "Premature Ejaculation (PE)", spec: "Urology" },
  { id: "low-libido", name: "Low Libido", spec: "Sexual Medicine" },
  { id: "sti", name: "STI Testing & Prevention", spec: "Urology" },
  { id: "fertility", name: "Fertility Concerns", spec: "Urology" },
  { id: "couples", name: "Relationship & Couple Therapy", spec: "Sexual Medicine" }
];

const timeSlots = ["09:00 AM", "10:30 AM", "01:00 PM", "03:45 PM", "05:00 PM"];

interface Doctor {
  _id: string;
  name: string;
  specialization: string;
  experience: number;
  fees: number;
  bio: string;
  rating?: number;
  conditions?: string[];
  avatar?: string;
  qualifications?: string[];
}

export function BookingModal() {
  const { isOpen, closeBooking, prefilledData } = useBookingModal();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loggedInUser, setLoggedInUser] = useState<any>(null);

  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [clinicsList, setClinicsList] = useState<any[]>([]);
  const [loadingClinics, setLoadingClinics] = useState(false);
  const { services, loading: loadingServices, fetchServices } = useServices();
  const [realSlots, setRealSlots] = useState<any[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [whatsappMsg, setWhatsappMsg] = useState("");

  const [formData, setFormData] = useState({
    service: "",
    city: "",
    clinic: "",
    condition: "",
    doctorId: "",
    date: "",
    time: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dob: "",
    paymentMethod: "Cash",
    // payment card mock fields
    cardName: "",
    cardNumber: "",
    cardExpiry: "",
    cardCvv: "",
    isExistingPatient: false,
  });

  const [otpStep, setOtpStep] = useState<'phone' | 'otp' | 'verified'>('phone');
  const [otpCode, setOtpCode] = useState("");
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Reset steps and form when modal is closed
  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setFormData(prev => ({ ...prev, service: "", city: "", clinic: "", doctorId: "", date: "", time: "", condition: "" }));
      setErrorMsg("");
      setSuccessMsg("");
      setRealSlots([]);
      setWhatsappMsg("");
      setOtpStep('phone');
      setOtpCode("");
      setOtpError("");
      setEmailError("");
      setLoggedInUser(null);
    } else {
      // Fetch services
      fetchServices();

      if (prefilledData) {
        setFormData(prev => ({
          ...prev,
          city: prefilledData.city?.toLowerCase() || "",
          clinic: prefilledData.clinic || "",
          doctorId: prefilledData.doctorId || "",
          service: prefilledData.service || "",
        }));
      }

      // Check if user is logged in
      fetch("/api/auth/me")
        .then(res => res.json())
        .then(async data => {
          if (data.success && data.user && data.user.role === 'PATIENT') {
            const profileRes = await fetch("/api/patients/profile");
            const profileData = await profileRes.json();
            if (profileData.success && profileData.profile) {
              setLoggedInUser(profileData.profile);
              setFormData(prev => ({
                ...prev,
                isExistingPatient: true,
                phone: profileData.profile.phone || "",
                firstName: profileData.profile.name?.split(' ')[0] || '',
                lastName: profileData.profile.name?.split(' ').slice(1).join(' ') || '',
                email: profileData.profile.email || ''
              }));
              setOtpStep('verified');
            }
          }
        })
        .catch(err => console.error("Error fetching user:", err));
    }
  }, [isOpen]);

  // Auto-match and select service based on prefilledData (service ID or appointmentType)
  useEffect(() => {
    if (!isOpen || services.length === 0) return;

    if (prefilledData?.service) {
      const match = services.find(
        s => s._id === prefilledData.service || s.name.toLowerCase() === prefilledData.service?.toLowerCase()
      );
      if (match) {
        setFormData(prev => ({ ...prev, service: match._id }));
        setStep(prev => (prev === 1 ? 2 : prev));
      }
    } else if (prefilledData?.appointmentType) {
      const isOnlineType = prefilledData.appointmentType === "online";
      const match = services.find(s => {
        const name = s.name.toLowerCase();
        return isOnlineType
          ? name.includes("online") || name.includes("video")
          : name.includes("walk-in") || name.includes("walk in") || name.includes("physical") || name.includes("clinic");
      });
      if (match) {
        setFormData(prev => ({ ...prev, service: match._id }));
      }
      setStep(1); // Online starts on Clinics (Step 1), Walk-in starts on City (Step 1)
    }
  }, [isOpen, services, prefilledData]);

  // Fetch clinics list when modal opens
  useEffect(() => {
    if (isOpen) {
      setLoadingClinics(true);
      fetch("/api/clinics")
        .then(res => res.json())
        .then(json => {
          if (json.success && json.data) {
            setClinicsList(json.data);
          }
        })
        .catch(err => console.error("Error loading clinics:", err))
        .finally(() => setLoadingClinics(false));
    }
  }, [isOpen]);

  // Fetch doctors list when clinic is selected
  useEffect(() => {
    if (isOpen && formData.clinic) {
      setLoadingDocs(true);
      fetch(`/api/doctors?clinicId=${formData.clinic}`)
        .then(res => res.json())
        .then(json => {
          if (json.success && json.data) {
            setDoctorsList(json.data);
          }
        })
        .catch(err => console.error("Error loading doctors:", err))
        .finally(() => setLoadingDocs(false));
    }
  }, [isOpen, formData.clinic]);

  // Fetch available slots when doctor and date are selected
  useEffect(() => {
    if (isOpen && formData.doctorId && formData.date) {
      setLoadingSlots(true);
      setErrorMsg("");
      fetch(`/api/doctors/${formData.doctorId}/slots?date=${formData.date}`)
        .then(res => res.json())
        .then(json => {
          if (json.success && json.data) {
            setRealSlots(json.data);
          } else {
            setRealSlots([]);
          }
        })
        .catch(err => {
          console.error("Error loading slots:", err);
          setRealSlots([]);
        })
        .finally(() => setLoadingSlots(false));
    } else {
      setRealSlots([]);
    }
  }, [isOpen, formData.doctorId, formData.date]);

  // Auto-resolve city if clinic is prefilled but city is missing
  useEffect(() => {
    if (formData.clinic && !formData.city && clinicsList.length > 0) {
      const clinicObj = clinicsList.find(c => c._id === formData.clinic);
      if (clinicObj && clinicObj.city) {
        setFormData(prev => ({ ...prev, city: clinicObj.city.toLowerCase() }));
      }
    }
  }, [clinicsList, formData.clinic, formData.city]);

  const selectedService = services.find(s => s._id === formData.service);
  const isOnlineFlow = prefilledData?.appointmentType === 'online' || (selectedService?.name?.toLowerCase().includes('online') && prefilledData?.appointmentType !== 'walk-in');
  const isWalkInFlow = prefilledData?.appointmentType === 'walk-in' || (selectedService?.name?.toLowerCase().includes('walk-in') && prefilledData?.appointmentType !== 'online');
  const isWalkIn = isWalkInFlow;
  const isOnline = isOnlineFlow;

  const currentView = isOnlineFlow
    ? (step === 1 ? 'clinics' : step === 2 ? 'doctor' : step === 3 ? 'schedule' : 'payment')
    : isWalkInFlow
      ? (step === 1 ? 'city' : step === 2 ? 'clinics' : step === 3 ? 'doctor' : step === 4 ? 'schedule' : 'payment')
      : (step === 1 ? 'services' : step === 2 ? 'city' : step === 3 ? 'clinics' : step === 4 ? 'doctor' : step === 5 ? 'schedule' : 'payment');

  const stepsList = isOnlineFlow
    ? ["Clinics", "Doctor", "Schedule", "Payment"]
    : isWalkInFlow
      ? ["City", "Clinics", "Doctor", "Schedule", "Payment"]
      : ["Services", "City", "Clinics", "Doctor", "Schedule", "Payment"];
  const totalSteps = stepsList.length;

  const nextStep = () => setStep((s) => Math.min(s + 1, totalSteps));
  const prevStep = () => setStep((s) => Math.max(s - 1, 1));

  const updateForm = (key: string, value: string | boolean) => {
    setFormData(prev => {
      const updated = { ...prev, [key]: value };
      if (key === "city") {
        updated.clinic = "";
        updated.doctorId = "";
      }
      if (key === "clinic") {
        updated.doctorId = "";
      }
      return updated;
    });
  };

  const isStepValid = () => {
    if (currentView === 'services') return !!formData.service;
    if (currentView === 'city') return !!formData.city;
    if (currentView === 'clinics') return !!formData.clinic;
    if (currentView === 'doctor') return !!formData.doctorId;
    if (currentView === 'schedule') return !!formData.date && !!formData.time;
    if (currentView === 'payment') {
      if (formData.isExistingPatient) {
        return !!formData.phone && otpStep === 'verified';
      }
      return !!formData.firstName && !!formData.lastName && !!formData.phone && otpStep === 'verified' && !emailError;
    }
    return true;
  };

  const formatSlotTime = (time24: string) => {
    let [hoursStr, minutesStr] = time24.split(":");
    let hours = parseInt(hoursStr, 10);
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, "0")}:${minutesStr} ${ampm}`;
  };

  const getAvailableTimeSlots = () => {
    let availableSlots = realSlots.filter(s => s.available);

    if (formData.date) {
      const now = new Date();
      // Get current local date in YYYY-MM-DD format
      const localDate = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

      if (formData.date === localDate) {
        const currentTimeInMinutes = now.getHours() * 60 + now.getMinutes();
        const bufferMinutes = 15; // 15-minute buffer for doctor appointments

        availableSlots = availableSlots.filter(s => {
          const [hours, minutes] = s.start.split(':').map(Number);
          const slotTimeInMinutes = hours * 60 + minutes;
          // Filter out slots that have passed OR are too close (within the buffer)
          return slotTimeInMinutes > (currentTimeInMinutes + bufferMinutes);
        });
      }
    }

    return availableSlots.map(s => formatSlotTime(s.start));
  };

  // Derive cities list from real clinics
  const derivedCities = Array.from(new Set(clinicsList.map(c => c.city).filter(Boolean))).map(cityName => ({
    id: cityName.toLowerCase(),
    name: cityName,
    description: `Wellness hubs in ${cityName}`
  }));

  const filteredClinics = clinicsList.filter(c => c.city && c.city.toLowerCase() === formData.city);
  const displayedClinics = isOnlineFlow ? clinicsList : filteredClinics;
  const displayDoctors = doctorsList;

  const handleSendOtp = async () => {
    const phoneRegex = /^[6-9]\d{9}$/;
    if (!formData.phone || !phoneRegex.test(formData.phone)) {
      setOtpError("Please enter a valid 10-digit WhatsApp number.");
      return;
    }
    setLoadingOtp(true);
    setOtpError("");
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: formData.phone, isExistingPatient: formData.isExistingPatient }),
      });
      const data = await res.json();
      if (data.success) {
        setOtpStep('otp');
        setResendTimer(30);
      } else {
        throw new Error(data.message || "Failed to send OTP.");
      }
    } catch (err: any) {
      setOtpError(err.message || "Something went wrong.");
    } finally {
      setLoadingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setLoadingOtp(true);
    setOtpError("");
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: formData.phone, otp: otpCode }),
      });
      const data = await res.json();
      if (data.success) {
        setOtpStep('verified');
        if (formData.isExistingPatient) {
          if (data.user?.name) {
            const parts = data.user.name.split(' ');
            updateForm('firstName', parts[0] || '');
            updateForm('lastName', parts.slice(1).join(' ') || '');
          }
          if (data.user?.email && !data.user.email.endsWith('@intima.app')) {
            updateForm('email', data.user.email);
          }
        }
      } else {
        throw new Error(data.message || "Invalid OTP code.");
      }
    } catch (err: any) {
      setOtpError(err.message || "Failed to verify OTP.");
    } finally {
      setLoadingOtp(false);
    }
  };

  const handleConfirmBooking = async () => {
    const nameRegex = /^[A-Za-z\s]+$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^[6-9]\d{9}$/;

    if (!formData.phone || !phoneRegex.test(formData.phone)) {
      setErrorMsg("Please enter a valid WhatsApp number (exactly 10 digits).");
      return;
    }

    if (otpStep !== 'verified') {
      setErrorMsg("Please verify your phone number first.");
      return;
    }

    if (!formData.isExistingPatient) {
      if (!formData.firstName || formData.firstName.trim().length < 2 || !nameRegex.test(formData.firstName)) {
        setErrorMsg("Please enter a valid first name (letters only, min 2 characters).");
        return;
      }
      if (!formData.lastName || formData.lastName.trim().length < 2 || !nameRegex.test(formData.lastName)) {
        setErrorMsg("Please enter a valid last name (letters only, min 2 characters).");
        return;
      }
      if (formData.email && formData.email.trim() !== "" && !emailRegex.test(formData.email)) {
        setErrorMsg("Please enter a valid email address.");
        return;
      }
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      if (formData.paymentMethod === "Cash") {
        setSubmitting(true);
        // 1. Create booking for cash
        const res = await fetch("/api/booking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (!data.success) {
          throw new Error(data.message || "Failed to submit booking.");
        }
        setSuccessMsg("Appointment booked provisionally! Cash payment at clinic.");
        setWhatsappMsg("Your appointment has been scheduled provisionally. Please complete the cash payment at the clinic 15 minutes before your time slot.");
        setSubmitting(false);
        if (typeof window !== "undefined") window.dispatchEvent(new Event("refresh-dashboard"));
      } else {
        setSubmitting(true);
        // Get fee from selected service
        const selectedService = services.find(s => s._id === formData.service);
        if (!selectedService || !selectedService.price) {
          throw new Error("Could not determine service price. Please try selecting the service again.");
        }

        // 1. Validate slot & reserve hold without creating confirmed appointment yet
        const res = await fetch("/api/booking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...formData, paymentMethod: "Online" })
        });
        const bookingData = await res.json();

        if (!bookingData.success || (!bookingData.pendingBooking && !bookingData.data?._id)) {
          throw new Error(bookingData.message || "Failed to submit booking.");
        }

        // 2. Initiate HDFC SmartGateway hosted payment session (holds slot for 5 mins; books on success)
        const { paymentUrl } = await initiateHdfcCheckout(
          bookingData.pendingBooking
            ? {
              entityType: "appointment_booking",
              pendingBooking: bookingData.pendingBooking,
            }
            : {
              entityType: "appointment",
              entityId: bookingData.data._id,
            }
        );

        if (typeof window !== "undefined") window.dispatchEvent(new Event("refresh-dashboard"));
        window.location.href = paymentUrl;
        return;
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An error occurred.");
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeBooking}
            className="fixed inset-0 bg-background/80 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 350 }}
            className="relative z-10 w-full max-w-2xl bg-card border border-border shadow-2xl rounded-3xl md:rounded-[2.5rem] flex flex-col max-h-[92dvh] md:max-h-[85vh] overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 p-4 sm:p-5 md:p-6 border-b border-border">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl md:text-2xl font-bold font-serif text-foreground">
                    {isWalkIn
                      ? "Book Walk-in Appointment"
                      : isOnline
                        ? "Book Online Appointment"
                        : "Book Appointment"}
                  </h2>
                  {isWalkIn && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      <Building2 className="w-3 h-3" /> Clinic Visit
                    </span>
                  )}
                  {isOnline && !isWalkIn && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30">
                      <Video className="w-3 h-3" /> Video Call
                    </span>
                  )}
                </div>
                <p className="text-[10px] md:text-xs text-muted-foreground mt-1">
                  {isWalkIn
                    ? "Schedule an in-person physical consultation at our clinic"
                    : isOnline
                      ? "Confidential, 15-min video consultation with a verified specialist"
                      : "Multi-step clinic checkout wizard"}
                </p>
              </div>
              <button
                onClick={closeBooking}
                className="p-2 md:p-2.5 rounded-full bg-muted/60 text-muted-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 md:w-5 md:h-5" />
              </button>
            </div>

            {/* Progress indicators - Desktop */}
            <div className="hidden md:flex shrink-0 px-6 pt-4 pb-2 gap-1 items-center justify-between text-[10px] font-semibold text-muted-foreground border-b border-border/50">
              {stepsList.map((name, index) => {
                const isActive = step >= index + 1;
                return (
                  <div key={name} className="flex items-center gap-1.5 shrink-0">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center border text-[9px] ${isActive ? "bg-primary border-primary text-white" : "border-border"
                      }`}>
                      {index + 1}
                    </span>
                    <span className={isActive ? "text-primary" : ""}>{name}</span>
                    {index < stepsList.length - 1 && <span className="text-border">/</span>}
                  </div>
                );
              })}
            </div>

            {/* Progress indicators - Mobile */}
            <div className="md:hidden shrink-0 px-4 sm:px-5 py-3 flex items-center justify-between border-b border-border/50 bg-muted/20">
              <div className="text-xs font-bold text-foreground">
                Step {step} of {stepsList.length}: <span className="text-primary">{stepsList[step - 1]}</span>
              </div>
              <div className="flex gap-1">
                {stepsList.map((_, i) => (
                  <div key={i} className={`h-1.5 w-1.5 rounded-full ${step >= i + 1 ? "bg-primary" : "bg-muted-foreground/30"}`} />
                ))}
              </div>
            </div>

            {/* Content area */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 md:p-8">
              <AnimatePresence mode="wait">
                {/* Step 1: Services */}
                {currentView === 'services' && (
                  <motion.div
                    key="services"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold font-serif">Select Service Type</h3>
                      {prefilledData?.appointmentType && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                          {prefilledData.appointmentType === "online" ? "Online Consultation" : "Walk-in Consultation"}
                        </span>
                      )}
                    </div>
                    {loadingServices ? (
                      <div className="py-8 text-center text-xs text-muted-foreground">Loading services...</div>
                    ) : services.filter(s => s.status === "Active" && s.type !== "Therapy").length === 0 ? (
                      <div className="py-8 text-center text-xs text-muted-foreground">No services available.</div>
                    ) : (
                      services.filter(s => s.status === "Active" && s.type !== "Therapy").map((service) => {
                        const Icon = getServiceIcon(service.icon);
                        const isOnlineService = service.name?.toLowerCase().includes("online");
                        return (
                          <button
                            key={service._id}
                            onClick={() => updateForm('service', service._id)}
                            className={`w-full ${isOnlineService ? "hidden" : "flex"} items-center p-4 rounded-2xl border text-left transition-all ${formData.service === service._id
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-border hover:border-primary/40 hover:bg-muted"
                              }`}
                          >
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 mr-4 ${formData.service === service._id ? "bg-primary text-white" : "bg-muted text-foreground"
                              }`}>
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="flex-1">
                              <h4 className="text-sm font-bold">{service.name}</h4>
                              <p className="text-muted-foreground text-xs mt-0.5">{service.description}</p>
                            </div>
                            <div className="font-bold text-sm text-primary">₹{service.price}</div>
                          </button>
                        );
                      })
                    )}
                  </motion.div>
                )}

                {/* Step 2: City */}
                {currentView === 'city' && (
                  <motion.div
                    key="city"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    <div>
                      <h3 className="text-lg font-bold font-serif mb-1">Choose Your City</h3>
                      <p className="text-xs text-muted-foreground">
                        {isWalkIn
                          ? "Select your city to locate our physical clinic branches for your walk-in visit."
                          : "Select your city to connect with licensed regional specialists."}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {loadingClinics ? (
                        <div className="col-span-2 sm:col-span-3 py-8 text-center text-xs text-muted-foreground">Loading cities...</div>
                      ) : derivedCities.length === 0 ? (
                        <div className="col-span-2 sm:col-span-3 py-8 text-center text-xs text-muted-foreground">No clinic locations found.</div>
                      ) : (
                        derivedCities.map((city) => {
                          const isLocked = prefilledData?.city && prefilledData.city.toLowerCase() !== city.id;
                          return (
                            <button
                              key={city.id}
                              onClick={() => !isLocked && updateForm('city', city.id)}
                              disabled={!!isLocked}
                              className={`flex flex-col items-center text-center p-3 sm:p-5 rounded-2xl border transition-all ${formData.city === city.id
                                ? "border-primary bg-primary/5 shadow-sm"
                                : isLocked
                                  ? "border-border/50 opacity-50 cursor-not-allowed grayscale"
                                  : "border-border hover:border-primary/40 hover:bg-muted"
                                }`}
                            >
                              <MapPin className={`w-5 h-5 sm:w-6 sm:h-6 mb-2 sm:mb-3 ${formData.city === city.id ? "text-primary" : "text-muted-foreground"}`} />
                              <h4 className="text-sm font-bold mb-1">{city.name}</h4>
                              <p className="text-[9px] sm:text-[10px] text-muted-foreground leading-relaxed">{city.description}</p>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Step: Clinics */}
                {currentView === 'clinics' && (
                  <motion.div
                    key="clinics"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    <div>
                      <h3 className="text-lg font-bold font-serif mb-1">
                        {isOnlineFlow ? "Select Clinic" : "Select Clinic Location"}
                      </h3>
                      {isOnlineFlow && (
                        <p className="text-xs text-muted-foreground mb-3">
                          Choose any of our clinic centers to connect with their specialized doctors for your online video consultation.
                        </p>
                      )}
                    </div>
                    {loadingClinics ? (
                      <div className="py-8 text-center text-xs text-muted-foreground">Loading clinics...</div>
                    ) : displayedClinics.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {isOnlineFlow ? "No clinics currently available." : "No clinics registered in this city."}
                      </p>
                    ) : (
                      displayedClinics.map((clinic) => {
                        const isLocked = prefilledData?.clinic && prefilledData.clinic !== clinic._id;
                        return (
                          <button
                            key={clinic._id}
                            onClick={() => {
                              if (!isLocked) {
                                updateForm('clinic', clinic._id);
                                if (clinic.city) {
                                  setFormData(prev => ({ ...prev, clinic: clinic._id, city: clinic.city.toLowerCase() }));
                                }
                              }
                            }}
                            disabled={!!isLocked}
                            className={`w-full flex items-start gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-2xl border text-left transition-all ${formData.clinic === clinic._id
                              ? "border-primary bg-primary/5 shadow-sm"
                              : isLocked
                                ? "border-border/50 opacity-50 cursor-not-allowed grayscale"
                                : "border-border hover:border-primary/40 hover:bg-muted"
                              }`}
                          >
                            <Building2 className={`w-5 h-5 mt-0.5 shrink-0 ${formData.clinic === clinic._id ? "text-primary" : "text-muted-foreground"}`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <h4 className="text-sm font-bold text-foreground break-words leading-snug">{clinic.name}</h4>
                                {clinic.city && (
                                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-muted text-foreground/80 border border-border shrink-0">
                                    {clinic.city}
                                  </span>
                                )}
                              </div>
                              <p className="text-muted-foreground text-xs mt-1 break-words leading-relaxed">{clinic.address}</p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </motion.div>
                )}

                {/* Doctor List */}
                {currentView === 'doctor' && (
                  <motion.div
                    key="doctor"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    <h3 className="text-lg font-bold font-serif mb-4">Choose Your Doctor</h3>
                    {loadingDocs ? (
                      <div className="py-8 text-center text-xs text-muted-foreground">Loading available doctors...</div>
                    ) : displayDoctors.length === 0 ? (
                      <div className="py-8 text-center text-xs text-muted-foreground">No doctors registered in this clinic.</div>
                    ) : (
                      displayDoctors.map((doc) => {
                        const isLocked = prefilledData?.doctorId && prefilledData.doctorId !== doc._id;
                        return (
                          <button
                            key={doc._id}
                            onClick={() => !isLocked && updateForm('doctorId', doc._id)}
                            disabled={!!isLocked}
                            className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center gap-4 ${formData.doctorId === doc._id
                              ? "border-primary bg-primary/5 shadow-sm"
                              : isLocked
                                ? "border-border/50 opacity-50 cursor-not-allowed grayscale"
                                : "border-border hover:border-primary/40 hover:bg-muted"
                              }`}
                          >
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0 overflow-hidden">
                              {doc.avatar ? (
                                <img
                                  src={doc.avatar}
                                  alt={doc.name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                    const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                                    if (fallback) fallback.style.display = "flex";
                                  }}
                                />
                              ) : null}
                              <span
                                className="w-full h-full items-center justify-center"
                                style={{ display: doc.avatar ? "none" : "flex" }}
                              >
                                {doc.name.split(' ').pop()?.[0]}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-bold break-words">{doc.name}</h4>
                              <p className="text-xs text-muted-foreground break-words">
                                {[
                                  doc.qualifications?.join(", "),
                                  doc.specialization
                                ].filter(Boolean).join(" • ")}
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-0.5 break-words leading-relaxed">{doc.bio}</p>
                            </div>
                            <div className="text-right">
                              <div className="flex items-center gap-0.5 mt-0.5">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                <span className="text-[10px] font-bold">{doc.rating || '5.0'}</span>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </motion.div>
                )}

                {/* Date & Time */}
                {currentView === 'schedule' && (
                  <motion.div
                    key="schedule"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    <h3 className="text-lg font-bold font-serif mb-4">Select Date & Time</h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-xs font-semibold flex items-center gap-2">
                          <CalendarIcon className="w-3.5 h-3.5 text-primary" /> Select Date
                        </label>
                        <input
                          type="date"
                          value={formData.date}
                          onChange={(e) => updateForm('date', e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                          max={new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]}
                          className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                      </div>

                      {formData.date && (
                        <div className="space-y-2 pt-2">
                          <label className="text-xs font-semibold flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-primary" /> Available Slots
                          </label>
                          {loadingSlots ? (
                            <div className="text-xs text-muted-foreground py-4 text-center">Loading available slots...</div>
                          ) : getAvailableTimeSlots().length === 0 ? (
                            <div className="text-xs text-rose-500 font-semibold py-4 text-center">No slots available for this date. Please select another date.</div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {getAvailableTimeSlots().map((time) => (
                                <button
                                  key={time}
                                  onClick={() => updateForm('time', time)}
                                  className={`py-2.5 px-4 rounded-xl border transition-all text-xs font-semibold ${formData.time === time
                                    ? "bg-primary text-white border-primary shadow-sm"
                                    : "bg-background border-border hover:border-primary/50 text-foreground"
                                    }`}
                                >
                                  {time}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Patient Details & Payment */}
                {currentView === 'payment' && (
                  <motion.div
                    key="payment"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-4"
                  >
                    {whatsappMsg ? (
                      <div className="space-y-6 text-center py-6">
                        {/* Status Icon */}
                        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-2 shadow-inner ${formData.paymentMethod === "Cash" ? "bg-amber-500/10 text-amber-500" : "bg-emerald-500/10 text-emerald-500"
                          }`}>
                          {formData.paymentMethod === "Cash" ? <AlertCircle className="w-12 h-12" /> : <CheckCircle2 className="w-12 h-12" />}
                        </div>

                        {/* Booking Title */}
                        <div className="space-y-2 mt-4">
                          <h3 className="text-2xl font-bold font-serif text-foreground">
                            {formData.paymentMethod === "Cash" ? "Booking Initiated!" : "Booking Confirmed!"}
                          </h3>
                          {formData.paymentMethod === "Cash" ? (
                            <div className="space-y-3 max-w-md mx-auto">
                              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-sm text-amber-700 font-medium">
                                Your appointment is provisionally held. <span className="font-bold">Please pay at the clinic to confirm your slot.</span>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Prefer paying online? You can complete the payment anytime from your <span className="font-semibold text-primary">Patient Dashboard</span>.
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">Your appointment has been successfully scheduled and paid.</p>
                          )}
                        </div>

                        {/* Mobile App Callout Card */}
                        <div className="border border-primary/25 bg-gradient-to-br from-primary/5 to-purple-500/5 rounded-[2rem] p-6 space-y-4 max-w-md mx-auto shadow-sm text-left">
                          {!formData.isExistingPatient && (
                            <>
                              <div className="flex items-center justify-center gap-2 mb-1">
                                <span className="text-xs font-bold uppercase tracking-widest text-primary bg-primary/10 px-3.5 py-1 rounded-full">Patient Account Created</span>
                              </div>

                              <p className="text-xs text-muted-foreground leading-relaxed text-center">
                                We've automatically created your patient profile. Your receipt have been dispatched to your registered WhatsApp number.
                              </p>

                              <div className="h-px bg-border/50 my-2" />
                            </>
                          )}

                          <div className="space-y-2">
                            <p className="text-xs font-bold text-foreground">Get the Mobile App</p>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                              Download our mobile app to track your appointment history, view digital prescriptions, and join your video consultations directly.
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-lg font-bold font-serif mb-4">Checkout & Secure Booking</h3>

                        {successMsg && (
                          <div className="p-3 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 text-xs font-semibold rounded-xl border border-emerald-200/50 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" /> {successMsg}
                          </div>
                        )}
                        {errorMsg && (
                          <div className="p-3 bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 text-xs font-semibold rounded-xl border border-rose-200/50 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" /> {errorMsg}
                          </div>
                        )}

                        <div className="space-y-4">
                          {/* Patient info fields */}
                          {!loggedInUser ? (
                            <div className="border border-border/80 rounded-2xl p-4 bg-muted/20 space-y-3">
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-primary">Patient Info</h4>
                                <div className="flex items-center gap-3">
                                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                                    <input
                                      type="radio"
                                      name="patientType"
                                      checked={!formData.isExistingPatient}
                                      onChange={() => {
                                        updateForm('isExistingPatient', false);
                                        setOtpStep('phone');
                                        setOtpCode("");
                                        setOtpError("");
                                      }}
                                      className="accent-primary"
                                    />
                                    New Patient
                                  </label>
                                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                                    <input
                                      type="radio"
                                      name="patientType"
                                      checked={formData.isExistingPatient}
                                      onChange={() => {
                                        updateForm('isExistingPatient', true);
                                        setOtpStep('phone');
                                        setOtpCode("");
                                        setOtpError("");
                                      }}
                                      className="accent-primary"
                                    />
                                    Existing Patient
                                  </label>
                                </div>
                              </div>

                              {!formData.isExistingPatient ? (
                                <>
                                  <div className="space-y-4 mt-2">
                                    <div className="grid grid-cols-2 gap-3">
                                      <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                          <User className="h-3.5 w-3.5 text-muted-foreground/70" />
                                        </div>
                                        <input
                                          type="text"
                                          value={formData.firstName}
                                          onChange={(e) => {
                                            const val = e.target.value.replace(/[^A-Za-z\s]/g, '');
                                            updateForm('firstName', val);
                                          }}
                                          className="bg-background/50 border border-border/60 hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-xl pl-9 pr-3 py-2.5 text-xs w-full transition-all focus:outline-none"
                                          placeholder="Enter first name"
                                        />
                                      </div>
                                      <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                          <User className="h-3.5 w-3.5 text-muted-foreground/70" />
                                        </div>
                                        <input
                                          type="text"
                                          value={formData.lastName}
                                          onChange={(e) => {
                                            const val = e.target.value.replace(/[^A-Za-z\s]/g, '');
                                            updateForm('lastName', val);
                                          }}
                                          className="bg-background/50 border border-border/60 hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-xl pl-9 pr-3 py-2.5 text-xs w-full transition-all focus:outline-none"
                                          placeholder="Enter last name"
                                        />
                                      </div>
                                    </div>
                                    <div className="space-y-4">
                                      <div className="flex flex-col relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none z-10 h-[38px]">
                                          <Mail className="h-3.5 w-3.5 text-muted-foreground/70" />
                                        </div>
                                        <input
                                          type="email"
                                          value={formData.email}
                                          onBlur={(e) => {
                                            if (e.target.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.target.value)) {
                                              setEmailError("Invalid email address format.");
                                            } else {
                                              setEmailError("");
                                            }
                                          }}
                                          onChange={(e) => {
                                            updateForm('email', e.target.value);
                                            if (emailError) setEmailError("");
                                          }}
                                          className={`bg-background/50 border ${emailError ? 'border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/20' : 'border-border/60 hover:border-primary/40 focus:border-primary focus:ring-primary/30'} rounded-xl pl-9 pr-3 py-2.5 text-xs w-full transition-all focus:outline-none focus:ring-1`}
                                          placeholder="Enter your email address (optional)"
                                        />
                                        {emailError && <span className="text-[10px] text-rose-500 font-medium mt-1.5 px-1">{emailError}</span>}
                                      </div>

                                      <div className="flex flex-col space-y-3 p-3 rounded-2xl bg-muted/30 border border-border/40">
                                        <div className="flex gap-2 relative">
                                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Phone className="h-3.5 w-3.5 text-muted-foreground/70" />
                                          </div>
                                          <input
                                            type="tel"
                                            value={formData.phone}
                                            onChange={(e) => {
                                              let val = e.target.value.replace(/\D/g, '');
                                              if (val.length > 0 && !/^[6-9]/.test(val[0])) {
                                                val = '';
                                              }
                                              updateForm('phone', val);
                                              if (otpStep !== 'phone') setOtpStep('phone');
                                            }}
                                            disabled={otpStep === 'verified' || loadingOtp}
                                            maxLength={10}
                                            className="bg-background/80 border border-border/60 hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-xl pl-9 pr-3 py-2.5 text-xs w-full transition-all focus:outline-none flex-1 disabled:opacity-60"
                                            placeholder="Enter WhatsApp number"
                                          />
                                          {otpStep === 'phone' && (
                                            <button
                                              type="button"
                                              onClick={handleSendOtp}
                                              disabled={loadingOtp || formData.phone.length !== 10}
                                              className="bg-primary text-primary-foreground px-5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shadow-sm disabled:opacity-50 hover:bg-primary/90 transition-all active:scale-95"
                                            >
                                              {loadingOtp ? "Sending..." : "Verify"}
                                            </button>
                                          )}
                                          {otpStep === 'verified' && (
                                            <div className="bg-emerald-50 text-emerald-600 px-4 py-2.5 rounded-xl text-xs font-bold border border-emerald-200/60 flex items-center gap-1.5 whitespace-nowrap shadow-sm">
                                              <ShieldCheck className="w-4 h-4" /> Verified
                                            </div>
                                          )}
                                        </div>

                                        {otpStep === 'otp' && (
                                          <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            className="space-y-2 pt-1"
                                          >
                                            <div className="flex gap-2">
                                              <input
                                                type="text"
                                                value={otpCode}
                                                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                                                maxLength={6}
                                                className="bg-background border border-primary/30 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl px-4 py-2.5 text-sm font-medium w-full tracking-[0.25em] text-center transition-all focus:outline-none flex-1 shadow-sm"
                                                placeholder="Enter 6-digit OTP"
                                              />
                                              <button
                                                type="button"
                                                onClick={handleVerifyOtp}
                                                disabled={loadingOtp || otpCode.length < 4}
                                                className="bg-primary text-primary-foreground px-6 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shadow-md disabled:opacity-50 hover:bg-primary/90 transition-all active:scale-95"
                                              >
                                                {loadingOtp ? "Verifying..." : "Confirm OTP"}
                                              </button>
                                            </div>
                                            <div className="flex items-center justify-end px-1">
                                              <button
                                                type="button"
                                                onClick={handleSendOtp}
                                                disabled={resendTimer > 0 || loadingOtp}
                                                className="text-[10px] font-bold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline disabled:opacity-60 transition-all ml-auto"
                                              >
                                                {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
                                              </button>
                                            </div>
                                          </motion.div>
                                        )}

                                        {otpError && (
                                          <p className="text-[11px] text-rose-500 font-medium px-1 mt-1">{otpError}</p>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div className="space-y-3">
                                  <div className="flex gap-2">
                                    <input
                                      type="tel"
                                      value={formData.phone}
                                      onChange={(e) => {
                                        let val = e.target.value.replace(/\D/g, '');
                                        if (val.length > 0 && !/^[6-9]/.test(val[0])) {
                                          val = '';
                                        }
                                        updateForm('phone', val);
                                        if (otpStep !== 'phone') setOtpStep('phone');
                                      }}
                                      disabled={otpStep === 'verified' || loadingOtp}
                                      maxLength={10}
                                      className="bg-background border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary flex-1 disabled:opacity-50"
                                      placeholder="Enter WhatsApp number"
                                    />
                                    {otpStep === 'phone' && (
                                      <button
                                        type="button"
                                        onClick={handleSendOtp}
                                        disabled={loadingOtp || formData.phone.length !== 10}
                                        className="bg-primary text-primary-foreground px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap disabled:opacity-50"
                                      >
                                        {loadingOtp ? "Sending..." : "Verify"}
                                      </button>
                                    )}
                                    {otpStep === 'verified' && (
                                      <div className="bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-xs font-bold border border-emerald-200 flex items-center gap-1.5 whitespace-nowrap">
                                        <ShieldCheck className="w-3.5 h-3.5" /> Verified
                                      </div>
                                    )}
                                  </div>

                                  {otpStep === 'verified' && (
                                    <div className="grid grid-cols-2 gap-3 mt-3">
                                      <input
                                        type="text"
                                        value={formData.firstName}
                                        disabled
                                        className="bg-muted border border-border rounded-xl px-3 py-2 text-xs opacity-70 cursor-not-allowed"
                                        placeholder="Enter first name"
                                      />
                                      <input
                                        type="text"
                                        value={formData.lastName}
                                        disabled
                                        className="bg-muted border border-border rounded-xl px-3 py-2 text-xs opacity-70 cursor-not-allowed"
                                        placeholder="Enter last name"
                                      />
                                    </div>
                                  )}

                                  {otpStep === 'otp' && (
                                    <div className="space-y-2">
                                      <div className="flex gap-2">
                                        <input
                                          type="text"
                                          value={otpCode}
                                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                                          maxLength={6}
                                          className="bg-background border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary flex-1 tracking-widest text-center"
                                          placeholder="Enter 6-digit OTP"
                                        />
                                        <button
                                          type="button"
                                          onClick={handleVerifyOtp}
                                          disabled={loadingOtp || otpCode.length < 4}
                                          className="bg-primary text-primary-foreground px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap disabled:opacity-50"
                                        >
                                          {loadingOtp ? "Verifying..." : "Confirm"}
                                        </button>
                                      </div>
                                      <div className="text-right">
                                        <button
                                          type="button"
                                          onClick={handleSendOtp}
                                          disabled={resendTimer > 0 || loadingOtp}
                                          className="text-[10px] font-bold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline disabled:cursor-not-allowed"
                                        >
                                          {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {otpError && (
                                    <p className="text-xs text-rose-500 font-medium">{otpError}</p>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="border border-border/80 rounded-2xl p-4 bg-muted/20 space-y-3">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-primary">Patient Info</h4>
                              <div className="text-sm font-medium text-foreground">
                                Booking as <span className="font-bold">{loggedInUser.name}</span> ({loggedInUser.phone})
                              </div>
                            </div>
                          )}

                          {/* Payment method selector only for Walk-in Consultation */}
                          {isWalkIn && (
                            <div className="border border-border/80 rounded-2xl p-4 bg-muted/20 space-y-3">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-primary">Payment Method</h4>
                              <div className="flex gap-4">
                                <label className="hidden items-center gap-2 text-xs font-medium cursor-pointer">
                                  <input
                                    type="radio"
                                    name="paymentMethodModal"
                                    value="Online"
                                    checked={formData.paymentMethod === "Online"}
                                    onChange={(e) => updateForm('paymentMethod', e.target.value)}
                                    className="accent-primary"
                                  />
                                  Pay Online (UPI/Card)
                                </label>
                                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                                  <input
                                    type="radio"
                                    name="paymentMethodModal"
                                    value="Cash"
                                    checked={formData.paymentMethod === "Cash"}
                                    onChange={(e) => updateForm('paymentMethod', e.target.value)}
                                    className="accent-primary"
                                  />
                                  Pay in Cash (At Clinic)
                                </label>
                              </div>

                              {formData.paymentMethod === "Cash" && (
                                <div className="p-3 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-medium rounded-xl border border-amber-500/25 flex gap-2 items-start mt-2">
                                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                                  <div>
                                    <span className="font-bold">Provisional Booking:</span> Your appointment is held provisionally. Please arrive at the clinic at least 15 minutes prior to your time slot to complete the cash payment at the reception desk. Failure to do so may result in automatic cancellation of your slot.
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer Buttons */}
            <div className="shrink-0 p-4 sm:p-6 border-t border-border flex justify-between items-center gap-3 bg-muted/10">
              {whatsappMsg ? (
                <div />
              ) : step > 1 ? (
                <Button variant="ghost" disabled={submitting} onClick={prevStep} className="rounded-full text-xs">
                  <ChevronLeft className="w-4 h-4 mr-1.5" /> Back
                </Button>
              ) : (
                <div />
              )}

              {whatsappMsg ? (
                <Button
                  onClick={() => {
                    closeBooking();
                    if (window.location.pathname === "/patient/dashboard") {
                      window.location.reload();
                    } else {
                      router.push("/patient/dashboard");
                    }
                  }}
                  className="rounded-full px-8 bg-primary hover:bg-primary/95 text-white text-xs font-bold"
                >
                  Go to Dashboard
                </Button>
              ) : step < totalSteps ? (
                <Button
                  onClick={nextStep}
                  disabled={!isStepValid()}
                  className="rounded-full px-6 text-xs"
                >
                  Continue <ChevronRight className="w-4 h-4 ml-1.5" />
                </Button>
              ) : (
                <Button
                  onClick={handleConfirmBooking}
                  disabled={submitting || !isStepValid()}
                  className={`rounded-full px-8 shadow-xl text-white text-xs font-bold ${formData.paymentMethod === "Cash" ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
                >
                  {submitting ? "Processing..." : formData.paymentMethod === "Cash" ? "Confirm Provisional Booking" : "Pay & Book Appointment"}
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
