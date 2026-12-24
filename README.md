# GopiTech HRMS — Employee Work Tracking & Reporting System

A complete, role-based **MERN Stack** HRMS application built for **GopiTech**. It provides separate dashboards for the **Managing Director (MD / Super Admin)** and **Employees**, daily attendance & work tracking, **task-based productivity analytics**, and automated corporate **PDF & Excel reporting** generated dynamically from live MongoDB records.

---

## Features

### MD / Super Admin
- Secure JWT + bcrypt login with role-based access control.
- Executive Dashboard with all 7 KPI cards (Total Employees, Present, Absent, Completed Tasks, In-Progress Tasks, Pending Tasks, Daily Report Submission Status).
- 4 interactive Recharts visualizations: Employee-wise Productivity (task-based, **not** login duration), Daily Task Completion, Weekly Performance, and Monthly Performance.
- **Not Submitted** alert banner showing employees missing today's daily work report.
- Full Employee Management (Add, Edit, View Profile, Deactivate/Activate, Reset Password).
- Attendance Monitoring with date/status filters, manual mark/override, and one-click Attendance PDF.
- Tasks Tracker (assign, filter, update status, delete) and Pending Tasks PDF export.
- Dedicated Reports & Automatic PDF/Excel Generation page supporting all **6 report types**:
  1. Individual Employee Daily Report PDF
  2. All Employees Daily Summary PDF (explicitly flags `"Not Submitted"`)
  3. Weekly Employee Performance PDF
  4. Monthly Employee Performance PDF
  5. Attendance Report PDF
  6. Pending Tasks Report PDF
- Manager Remarks review workflow on submitted daily work reports + supporting document downloads.

### Employee Portal
- Secure personal login (strictly isolated — employees can only access their own records & files).
- Personal Dashboard with Check-In / Check-Out attendance widget, task KPIs, productivity score, and 7-day task chart.
- Attendance history & daily mark check-in / check-out.
- Daily Work Report submission with dynamic lists for Completed, In-Progress, and Pending tasks (auto-synced to MongoDB `Tasks` collection) and multi-file supporting document uploads (PDF, DOC/DOCX, XLS/XLSX, PNG/JPG, TXT/CSV up to 10 MB each).
- Personal Tasks page and Previous Work History with MD remarks visibility.
- Profile & Change Password page.

---

## Tech Stack

- **Frontend**: React 18, Vite, React Router v6, Tailwind CSS, Recharts, Axios, Lucide React, react-hot-toast
- **Backend**: Node.js, Express.js, JWT, bcryptjs, Multer, express-validator, Helmet, CORS, express-rate-limit
- **Database**: MongoDB with Mongoose ODM
- **Reporting**: PDFKit (corporate branded PDFs with tables, KPIs & page numbers) + ExcelJS (`.xlsx` workbooks with Summary sheet)

---

## Project Structure

```text
c:\HRMS\
├── package.json
├── README.md
├── backend/
│   ├── config/          # db.js, constants.js
│   ├── controllers/     # auth, employee, attendance, task, report, dashboard
│   ├── middleware/      # auth.js, upload.js, errorHandler.js, validate.js
│   ├── models/          # User, Employee, Attendance, Task, DailyWorkReport
│   ├── routes/          # Express API routers
│   ├── seed/            # seed.js (1 MD + 10 employees + 14 days history)
│   ├── utils/           # dateUtils, reportDataService, pdfGenerator, excelGenerator
│   ├── uploads/         # Private uploaded attachments (gitignored)
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend/
    ├── src/
    │   ├── assets/      # GopiTech SVG logo
    │   ├── components/  # common/, charts/, employees/
    │   ├── context/     # AuthContext.jsx
    │   ├── hooks/       # useAsync.js, useDebounce.js
    │   ├── layouts/     # MDLayout.jsx, EmployeeLayout.jsx
    │   ├── pages/       # auth/, md/, employee/, NotFoundPage.jsx
    │   ├── services/    # api.js, hrmsService.js
    │   ├── utils/       # constants.js
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    └── vite.config.js
```

---

## Prerequisites & Setup (Windows)

### 1. Install Node.js (LTS) & MongoDB
If not yet installed on your machine:
- **Node.js LTS (v18+):** Download from https://nodejs.org or run `winget install OpenJS.NodeJS.LTS`
- **MongoDB:** Install MongoDB Community Server locally (`winget install MongoDB.Server`) **or** create a free MongoDB Atlas cluster.

### 2. Configure Environment Variables

**Backend (`backend/.env`):** Copy `backend/.env.example` to `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/gopitech_hrms
JWT_SECRET=replace_this_with_a_long_random_secret_key_min_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
MAX_FILE_SIZE_MB=10
UPLOAD_DIR=./uploads
```

**Frontend (`frontend/.env`):** Optional (Vite proxies `/api` to `http://localhost:5000` in dev mode):
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install Dependencies
```powershell
cd c:\HRMS\backend
npm install

cd c:\HRMS\frontend
npm install
```

### 4. Seed MongoDB (1 MD + 10 Employees + 14 Days Real Records)
Ensure MongoDB is running, then run:
```powershell
cd c:\HRMS\backend
npm run seed
```

#### Default Seeded Accounts
| Role | Username | Email | Password |
|---|---|---|---|
| **MD / Super Admin** | `md.gopitech` | `md@gopitech.com` | `GopiTech@MD2026` |
| **Employee (GT-001)** | `arjun.karthik` | `arjun.karthik@gopitech.com` | `Employee@2026` |
| **Employees (GT-002 to GT-010)** | see `backend/seed/seed.js` | `*@gopitech.com` | `Employee@2026` |

### 5. Run the Application
Open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```powershell
cd c:\HRMS\backend
npm run dev
```

**Terminal 2 — Frontend UI (`http://localhost:5173`):**
```powershell
cd c:\HRMS\frontend
npm run dev
```

---

## MongoDB Collections

| Collection | Key Fields & Relationships |
|---|---|
| `users` | `username`, `email`, `password` (bcrypt), `fullName`, `role` (`md` / `employee`), `employee` → `Employee`, `isActive`, `lastLogin` |
| `employees` | `employeeId` (`GT-001`…), `name`, `email`, `phone`, `department`, `designation`, `joiningDate`, `status`, `user` → `User` |
| `attendances` | `employee` → `Employee`, `date` (`YYYY-MM-DD`, unique w/ employee), `loginTime`, `logoutTime`, `workDurationMinutes`, `status`, `notes` |
| `tasks` | `employee` → `Employee`, `report` → `DailyWorkReport`, `title`, `description`, `status` (`Completed` / `Pending` / `In Progress`), `priority`, `assignedDate`, `completedAt` |
| `dailyworkreports` | `employee` → `Employee`, `reportDate` (`YYYY-MM-DD`, unique w/ employee), `loginTime`, `logoutTime`, `workDescription`, `tasksAssigned`, `tasksCompleted[]`, `tasksPending[]`, `workInProgress[]`, `employeeRemarks`, `managerRemarks`, `attachments[]`, `status` |

---

## REST API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/login` — Authenticate MD or Employee, returns JWT
- `GET /api/auth/me` — Current user profile (Protected)
- `PUT /api/auth/change-password` — Update own password (Protected)
- `POST /api/auth/logout` — Logout acknowledgement (Protected)

### Dashboard (`/api/dashboard`)
- `GET /api/dashboard/md?date=YYYY-MM-DD` — MD summary cards + 4 chart datasets + Not Submitted list (MD only)
- `GET /api/dashboard/employee` — Employee personal KPIs, today's attendance, trend & recent reports (Employee)

### Employees (`/api/employees` — MD Only)
- `GET /api/employees` — Search/filter employees with live today status
- `GET /api/employees/:id` — Individual employee profile, stats, attendance, reports & tasks
- `POST /api/employees` — Create employee profile + User login atomically
- `PUT /api/employees/:id` — Update employee details & sync User account
- `PATCH /api/employees/:id/toggle-status` — Activate / Deactivate account
- `PATCH /api/employees/:id/reset-password` — Reset employee password
- `DELETE /api/employees/:id` — Soft deactivate (or `?permanent=true` to hard delete)

### Attendance (`/api/attendance`)
- `GET /api/attendance/today` — Employee today status
- `GET /api/attendance/my` — Employee personal history
- `POST /api/attendance/check-in` — Mark check-in
- `POST /api/attendance/check-out` — Mark check-out
- `GET /api/attendance` — All employees attendance (MD only)
- `POST /api/attendance/mark` — Mark/override attendance (MD only)

### Tasks (`/api/tasks`)
- `GET /api/tasks` — List tasks (Employees automatically scoped to own tasks)
- `POST /api/tasks` — Create/assign task
- `PUT /api/tasks/:id` — Update task (ownership checked)
- `DELETE /api/tasks/:id` — Delete task (ownership checked)

### Reports & Exports (`/api/reports`)
- `POST /api/reports/submit` — Submit/update daily work report with multipart files (Employee)
- `GET /api/reports/my` — Employee report history
- `GET /api/reports/all` — All reports (MD only)
- `GET /api/reports/not-submitted?date=YYYY-MM-DD` — Missing submissions list (MD only)
- `GET /api/reports/preview?reportType=...&employeeId=...&startDate=...&endDate=...` — Live report preview JSON (MD only)
- `GET /api/reports/export/pdf?...` — Download branded corporate PDF (MD only)
- `GET /api/reports/export/excel?...` — Download styled `.xlsx` workbook (MD only)
- `PATCH /api/reports/:id/remarks` — Add Manager (MD) remarks & mark Reviewed (MD only)
- `GET /api/reports/:id` — Single report details (ownership checked)
- `GET /api/reports/:id/attachments/:filename` — Authenticated file download (ownership + path-traversal checked)

---

## Productivity Score Formula

GopiTech HRMS measures meaningful output rather than raw login duration:

$$\text{Productivity Score} = 0.75 \times \min\!\left(100,\; \frac{\text{Completed} + 0.35 \times \text{In Progress}}{\text{Total Assigned}} \times 100\right) + 0.25 \times \min\!\left(100,\; \frac{\text{Reports Submitted}}{\text{Working Days}} \times 100\right)$$
