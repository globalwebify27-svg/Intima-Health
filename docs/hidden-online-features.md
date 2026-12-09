# Hidden Online & Payment Features

This document lists all online consultation and online payment UI elements that were temporarily hidden (without removing any underlying code) so they can be easily re-enabled when live APIs / online payments are ready.

---

## 1. Hero Section — Online Appointment Button
- **File:** `src/components/sections/Hero.tsx` (around line 91)
- **What was changed:** Added `hidden` to the `motion.div` wrapper around the **Online Appointment** button (`openBooking({ appointmentType: "online" })`).
- **How to re-enable:** Remove `hidden` from `className="hidden w-full sm:w-auto"`.

---

## 2. Booking Modal — Online Consultation Service
- **File:** `src/components/layout/BookingModal.tsx` (around lines 641–645)
- **What was changed:** Added `const isOnlineService = service.name?.toLowerCase().includes("online");` and applied `${isOnlineService ? "hidden" : "flex"}` to the service `<button>`.
- **How to re-enable:** Replace `${isOnlineService ? "hidden" : "flex"}` with `flex`.

---

## 3. Booking Modal — Pay Online (UPI/Card) Option
- **File:** `src/components/layout/BookingModal.tsx` (around lines 104 & 1268)
- **What was changed:**
  - Changed default `paymentMethod` in `formData` from `"Online"` to `"Cash"`.
  - Changed `flex` to `hidden` on the **Pay Online (UPI/Card)** `<label>`.
- **How to re-enable:**
  - Change `hidden` back to `flex` on the **Pay Online (UPI/Card)** `<label>`.
  - Optionally change default `paymentMethod` back to `"Online"`.

---

## 4. Patient Dashboard — Pay Consultation Fee Button
- **File:** `src/components/patient/UpcomingAppointmentsSlider.tsx` (around lines 178–192)
- **What was changed:** Added `hidden` to the **Pay Consultation Fee** `<Button>` and rendered a **View Appointment Details** `<Button>` (navigating to `/patient/appointments`) in its place.
- **How to re-enable:** Remove `hidden` from the **Pay Consultation Fee** `<Button>` and remove the **View Appointment Details** `<Button>`.

---

## 5. Patient Appointments Page — Pay Now Button
- **File:** `src/app/patient/appointments/page.tsx` (around line 51)
- **What was changed:** Changed `flex` to `hidden` on `PayNowButton`.
- **How to re-enable:** Change `hidden` back to `flex` on `PayNowButton`.

---

## 6. Patient Appointments Page — Pending Payment Badge Click-to-Pay
- **File:** `src/app/patient/appointments/page.tsx` (around lines 163–171)
- **What was changed:** Commented out `onClick={handlePayPending}`, removed `cursor-pointer hover:bg-destructive/85`, and changed `title` to `"Pay at Clinic"` on the `Pending` `<Badge>`.
- **How to re-enable:** Uncomment `onClick={handlePayPending}`, restore `cursor-pointer hover:bg-destructive/85 transition-colors`, and restore `title="Click to Pay Now"` (and `<CreditCard className="w-3 h-3 opacity-80" />` if desired).
