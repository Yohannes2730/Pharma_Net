
# Pharma-Net Backend
____________________________
Production-oriented REST API for **Tena-Net**, a pharmacy and healthcare platform connecting patients, pharmacies, pharmacy administrators, pharmacists, and platform administrators.

The backend is built with **NestJS + Fastify + TypeScript**, with **Better Auth** for authentication, **Prisma + PostgreSQL** for data persistence, and Redis, Docker, Nginx, Google Maps, and WebSockets planned as supporting infrastructure.

---

## Overview

Pharma-Net provides the backend services required to connect patients with pharmacies and pharmacists.

The platform supports:

- Patient registration and account management
- Pharmacy registration and approval
- Pharmacy administration
- Pharmacist management
- Medicine management and approval
- Pharmacy inventory management
- Prescription upload and review
- Shopping cart and checkout
- Order management and tracking
- Medication reminders
- Patient–pharmacist messaging
- Notifications
- Role-based dashboards
- Platform administration
- Search, filtering, sorting, and pagination
- Pharmacy and medicine discovery

The API is designed to integrate with the existing **Next.js frontend** through REST endpoints.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| **NestJS** | Backend application framework |
| **Fastify** | HTTP server adapter |
| **TypeScript** | Application language |
| **Better Auth** | Authentication and session management |
| **Prisma ORM** | Database access and ORM |
| **PostgreSQL** | Primary relational database |
| **Redis** | Temporary/cache data |
| **Docker** | Containerization |
| **Nginx** | Reverse proxy / load balancing |
| **REST API** | Frontend/backend communication |
| **WebSockets** | Real-time communication |
| **Google Maps** | Pharmacy/location services |

The project specification requires Better Auth to handle registration, login, logout, sessions, password hashing, password management, session validation, and account management. NestJS handles application-specific authorization and business logic.

---

## Architecture

```text
                    Next.js Frontend
                           │
                           ▼
                    Better Auth
                           │
                           ▼
                    NestJS + Fastify
                           │
              ┌────────────┴────────────┐
              │                         │
       Authentication              Authorization
              │                         │
              └────────────┬────────────┘
                           ▼
                     Application
                       Services
                           │
                           ▼
                        Prisma
                           │
                           ▼
                      PostgreSQL
```

Supporting infrastructure:

```text
                    Nginx
                      │
                      ▼
              NestJS / Fastify
                 │          │
                 ▼          ▼
             PostgreSQL    Redis
```

---

## User Roles

Pharma-Net uses exactly four application roles:

### Patient

Patients can:

- Search pharmacies
- Search medicines
- View medicine details
- Upload prescriptions
- Manage their cart
- Create orders
- Track orders
- Manage medication reminders
- Message pharmacists
- Manage their profile

### Pharmacy Admin

A Pharmacy Admin manages one pharmacy.

They can:

- Manage pharmacy information
- Manage inventory
- Manage orders
- Review prescriptions
- Create pharmacists
- Activate/deactivate pharmacists
- Approve medicines
- Communicate with patients

A Pharmacy Admin cannot access another pharmacy.

### Pharmacist

Pharmacists belong to exactly one pharmacy.

They can:

- Review prescriptions
- Process orders
- Create and edit medicines
- Manage inventory
- Add notes
- Request prescription clarification
- Reject prescriptions
- Communicate with patients

Pharmacists are created by Pharmacy Admins and cannot publicly register.

### Super Admin

The Super Admin has platform-wide access.

They can:

- Manage patients
- Manage pharmacies
- Manage pharmacists
- Approve pharmacies
- Reject pharmacies
- Suspend pharmacies
- Activate pharmacies
- View approvals
- View platform activity
- View platform statistics
- Manage platform settings

Public registration is available only for **Patients and Pharmacies**. Pharmacists are created by Pharmacy Admins, while Super Admin accounts are created administratively.

---

## Backend Structure

```text
Backend/
│
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   │
│   ├── auth/
│   ├── users/
│   ├── patients/
│   ├── pharmacies/
│   ├── pharmacists/
│   ├── medicines/
│   ├── inventory/
│   ├── prescriptions/
│   ├── orders/
│   ├── reminders/
│   ├── messages/
│   ├── approvals/
│   ├── notifications/
│   ├── dashboard/
│   ├── prisma/
│   ├── common/
│   └── config/
│
├── .env
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── package.json
└── tsconfig.json
```

The project specification separates authentication, users, patients, pharmacies, pharmacists, medicines, inventory, prescriptions, orders, reminders, messaging, notifications, dashboards, Prisma, common infrastructure, and configuration into dedicated modules.

---

## Core Features

### Authentication

Better Auth manages:

- Registration
- Login
- Logout
- Sessions
- Password hashing
- Password management
- Account management
- Session validation

NestJS guards enforce application-level authorization.

---

### Pharmacy Management

Pharmacies go through an approval workflow:

```text
Registration
     │
     ▼
  PENDING
     │
     ├──► APPROVED
     │
     └──► REJECTED
              │
        APPROVED
              │
              ▼
         SUSPENDED
              │
              ▼
           ACTIVE
```

Only Super Admins can approve or reject pharmacies.

---

### Medicine Management

Medicines created by pharmacists require Pharmacy Admin approval:

```text
Pharmacist
    │
    ▼
Create Medicine
    │
    ▼
  PENDING
    │
    ▼
Pharmacy Admin Review
    │
    ▼
 APPROVED
    │
    ▼
Visible to Patients
```

Only active and approved medicines are publicly visible.

---

### Inventory

Inventory is pharmacy-specific and supports:

- Stock quantity
- Reorder threshold
- Batch number
- Expiration date
- Stock status

Stock states:

```text
IN_STOCK
LOW_STOCK
OUT_OF_STOCK
EXPIRED
INACTIVE
```

Pharmacy staff cannot modify inventory belonging to another pharmacy.

---

### Prescription Management

Patients can upload prescriptions for pharmacist review.

Workflow:

```text
Patient Upload
      │
      ▼
PENDING_REVIEW
      │
      ▼
UNDER_REVIEW
      │
      ├──► VERIFIED
      ├──► REJECTED
      └──► CLARIFICATION_REQUIRED
```

Prescription rejection requires a reason, and clarification requests require a message/reason.

---

### Orders

Order workflow:

```text
PLACED
   │
   ▼
PRESCRIPTION_VERIFIED
   │
   ▼
PREPARING
   │
   ▼
READY
   │
   ▼
OUT_FOR_DELIVERY
   │
   ▼
DELIVERED
```

Patients can access only their own orders, while pharmacy staff can access only orders belonging to their pharmacy.

---

### Cart & Checkout

Checkout validates:

1. Cart contents
2. Medicine availability
3. Medicine approval
4. Stock
5. Pharmacy status
6. Prescription requirements
7. Subtotal
8. Delivery fee
9. Order creation
10. Order items
11. Stock reservation/reduction
12. Cart clearing

Payment is **demo-only**.

Supported methods:

- `CASH_ON_DELIVERY`
- `MOBILE_MONEY_DEMO`
- `CARD_DEMO`
- `PHARMACY_PICKUP`

No real payment provider is connected.

---

## Authorization

Authorization is enforced server-side.

Every protected request must verify:

1. User is authenticated
2. User is active
3. User has the required role
4. User owns or can access the resource
5. Pharmacy-scoped users belong to the correct pharmacy

Example:

```text
Request
   │
   ▼
Better Auth Session
   │
   ▼
Authentication Guard
   │
   ▼
Role Guard
   │
   ▼
Ownership / Pharmacy Scope
   │
   ▼
Controller
   │
   ▼
Service
   │
   ▼
Prisma
   │
   ▼
PostgreSQL
```

Frontend role checks are never treated as sufficient authorization.

---

## API Response Format

### Success

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful"
}
```

### Pagination

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### Error

```json
{
  "success": false,
  "message": "Resource not found",
  "error": "NOT_FOUND"
}
```

Internal database errors and stack traces must not be exposed through API responses.

---

## Main API Groups

```text
/api/auth
/api/patients
/api/pharmacies
/api/medicines
/api/inventory
/api/prescriptions
/api/orders
/api/cart
/api/pharmacists
/api/reminders
/api/conversations
/api/notifications
/api/dashboard
/api/admin
/api/health
```

Example endpoints:

```text
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me

GET    /api/patients/me
PATCH  /api/patients/me

POST   /api/pharmacies/register
GET    /api/pharmacies
GET    /api/pharmacies/:id
PATCH  /api/pharmacies/:id

GET    /api/medicines
GET    /api/medicines/:id

GET    /api/inventory
POST   /api/inventory
PATCH  /api/inventory/:id
DELETE /api/inventory/:id

POST   /api/prescriptions
GET    /api/prescriptions
GET    /api/prescriptions/:id

POST   /api/orders
GET    /api/orders
GET    /api/orders/:id
PATCH  /api/orders/:id/status

GET    /api/cart
POST   /api/cart/items
PATCH  /api/cart/items/:id
DELETE /api/cart/items/:id

GET    /api/reminders
POST   /api/reminders

GET    /api/conversations
POST   /api/conversations

GET    /api/notifications

GET    /api/dashboard/patient
GET    /api/dashboard/pharmacy
GET    /api/dashboard/pharmacist
GET    /api/dashboard/admin

GET    /api/health
```

---

## Database

The backend uses PostgreSQL through Prisma ORM.

Core entities include:

```text
User
Account
Session
Pharmacy
PharmacistProfile
Medicine
Inventory
Prescription
PrescriptionReview
Order
OrderItem
Cart
CartItem
Reminder
Conversation
Message
ApprovalRequest
Notification
ActivityLog
```

The database uses proper relationships and foreign keys to maintain data integrity.

---

## Environment Variables

Create a local `.env` file:

```env
NODE_ENV=development
PORT=3000

DATABASE_URL=

BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000

FRONTEND_URL=http://localhost:3001
```

Never commit `.env` to Git.

Use `.env.example` for required environment variables.

---

## Installation

Clone the repository and switch to the backend branch:

```bash
git clone https://github.com/Yohannes2730/Pharma_Net.git
cd Pharma_Net
git checkout backend
cd Backend
```

Install dependencies:

```bash
npm install
```

Generate the Prisma client:

```bash
npx prisma generate
```

Validate the Prisma schema:

```bash
npx prisma validate
```

---

## Database Setup

Run migrations:

```bash
npx prisma migrate dev
```

Seed development data:

```bash
npx prisma db seed
```

The seed should contain fictional development data for:

- Patients
- Pharmacies
- Pharmacy Admins
- Pharmacists
- Medicines
- Prescriptions
- Orders
- Reminders
- Conversations
- Notifications
- Approval requests

No real medical or personal information should be used.

---

## Development

Start the development server:

```bash
npm run start:dev
```

The API runs on:

```text
http://localhost:3000
```

---

## Production

Build the application:

```bash
npm run build
```

Start production mode:

```bash
npm run start:prod
```

---

## Docker

The backend is designed to be Docker-ready.

Required files:

```text
Dockerfile
docker-compose.yml
```

Development architecture:

```text
NestJS
   │
   ▼
PostgreSQL
```

Only necessary containers should be introduced.

---

## File Uploads

Prescription uploads use a storage abstraction so the business logic is not tied to a specific provider.

The architecture can support:

- Local storage
- Amazon S3
- Cloudinary
- Supabase Storage

Large binary files should not be stored directly in PostgreSQL.

---

## Security

The backend implements:

- Request validation
- Role-based authorization
- Resource ownership checks
- Pharmacy isolation
- Secure Better Auth sessions
- CORS configuration
- Safe error responses
- Environment-based secrets
- No passwords in API responses
- No sensitive authentication information in logs

---

## Testing

Important test areas include:

### Authentication

- Login
- Logout
- Current user
- Unauthorized requests
- Role restrictions

### Pharmacy

- Registration
- Approval
- Rejection
- Suspension

### Medicine

- Creation
- Approval
- Public visibility

### Prescriptions

- Upload
- Review
- Approval
- Rejection
- Clarification
- Pharmacy isolation

### Orders

- Cart
- Checkout
- Stock validation
- Status transitions
- Order ownership

### Authorization

Verify that:

- Patients cannot access admin endpoints
- Pharmacists cannot access another pharmacy
- Pharmacy Admins cannot access another pharmacy
- Patients cannot modify another patient's data

---

## Frontend Integration

The backend is designed to integrate with the existing Next.js frontend through service abstractions:

```text
authService
pharmacyService
medicineService
prescriptionService
orderService
inventoryService
pharmacistService
userService
messageService
reminderService
approvalService
```

The frontend should be able to replace mock implementations with REST API implementations without redesigning its existing page structure and components.

---

## Development Workflow

Recommended development flow:

```text
Feature
   │
   ▼
Controller
   │
   ▼
Service
   │
   ▼
Prisma
   │
   ▼
PostgreSQL
```

For protected resources:

```text
Request
   │
   ▼
Better Auth Session
   │
   ▼
Authentication Guard
   │
   ▼
Role Guard
   │
   ▼
Ownership / Pharmacy Scope
   │
   ▼
Controller
   │
   ▼
Service
   │
   ▼
Prisma
```

Business logic should remain in services rather than controllers.

---

## Validation Before Completion

Before considering the backend complete, verify:

```bash
npm run build
npx prisma validate
npx prisma generate
```

All commands must complete successfully with **zero TypeScript/build errors**.

---

## Project Status

**Status:** 🚧 In Development

Current backend foundation:

- [x] NestJS project
- [x] TypeScript
- [x] Fastify
- [x] Git repository
- [x] Backend GitHub branch
- [ ] Better Auth integration
- [ ] Prisma schema
- [ ] PostgreSQL integration
- [ ] Role authorization
- [ ] Pharmacy management
- [ ] Medicine management
- [ ] Inventory
- [ ] Prescription workflow
- [ ] Cart and checkout
- [ ] Orders
- [ ] Reminders
- [ ] Messaging
- [ ] Notifications
- [ ] Dashboards
- [ ] Docker deployment
- [ ] Production deployment

---

## Repository

GitHub:

https://github.com/Yohannes2730/Pharma_Net

Backend branch:

```text
backend
```

---

## Important Project Rules

- Do not invent additional user roles.
- Do not put business logic inside controllers.
- Do not trust frontend authorization.
- Enforce ownership and pharmacy isolation server-side.
- Do not expose passwords or authentication secrets.
- Do not connect real payment providers.
- Do not implement medical diagnosis.
- Do not use real medical information in development data.
- Do not store large prescription files directly in PostgreSQL.
- Keep the API compatible with the existing Next.js frontend.

---

## License

This project is currently under development for educational and project purposes.
