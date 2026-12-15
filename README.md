# CampusOS – Student Portal

A student-only React campus portal built with React Hooks, Context API, React Router (`React.lazy` + `Suspense`), OpenStreetMap + Leaflet, and JSON Server.

## Features

- **Student Authentication**: Local student sign-up and sign-in with salted SHA-256 password hashing (no plain-text password storage).
- **Dynamic Student Overview**: Live cards synced with state for Overall Attendance, Total Subjects, Total Classes, GPA / SGPA, Pending Assignments, and Upcoming Classes, plus a **Daily Motivational Quote** widget (`dummyjson.com/quotes/random` with local fallback).
- **Interactive Campus Map**: OpenStreetMap + Leaflet map centered on Chitkara University, Rajpura (`30.515731, 76.658972`) with category filters, search, tile switcher, GPS location, and walking route preview.
- **Editable Timetable**: Edit subjects, days, start/end time slots, and classrooms; add or remove classes; Save/Cancel with JSON Server persistence.
- **Dynamic Attendance System**: Mark Present / Absent per subject with instant percentage and overall attendance recalculation, duplicate-click protection, 1-click Undo, and JSON Server persistence.
- **Marks & Dynamic GPA / SGPA**: Add subjects, add/edit/delete multiple assessments per subject with confirmation, configurable 10-point grade scale, and real-time credit-weighted GPA calculation.
- **Assignments**: Add, search, filter (`All`, `Pending`, `Submitted`), toggle submission status, and delete coursework.
- **Detailed Digital Library**: Demonstration catalog showing ISBN, branch, shelf/rack location, copy breakdown (`available`, `issued`, `total`), search, availability & branch filters, and book details modal.

## Run locally

Install dependencies:

```bash
npm install
```

Start JSON Server in terminal 1:

```bash
npm run api
```

Start Vite in terminal 2:

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). You can also run `npm run build` to verify the production build.
